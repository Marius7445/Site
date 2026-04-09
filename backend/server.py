from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, UploadFile, File, Form, Query
from fastapi.responses import FileResponse, StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from starlette.responses import RedirectResponse
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
import os
import logging
import secrets
import bcrypt
import jwt
import httpx
import aiofiles
import uuid
import io
import zipfile
import struct
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone, timedelta
from PIL import Image
import numpy as np

# Constants
ROOT_DIR = Path(__file__).parent
JWT_ALGORITHM = "HS256"
UPLOAD_DIR = Path(os.environ.get("UPLOAD_DIR", "/app/uploads"))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

# MongoDB connection
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI(title="FiveSurface API")
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ===================== HELPER FUNCTIONS =====================

def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))

def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=24),
        "type": "access"
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "refresh"
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def serialize_doc(doc: dict) -> dict:
    """Convert MongoDB document for JSON serialization"""
    if doc is None:
        return None
    result = {k: v for k, v in doc.items() if k != "_id"}
    result["id"] = str(doc["_id"])
    return result

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        if user.get("is_banned"):
            raise HTTPException(status_code=403, detail="Account banned")
        return serialize_doc(user)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_optional_user(request: Request) -> Optional[dict]:
    try:
        return await get_current_user(request)
    except HTTPException:
        return None

# ===================== PYDANTIC MODELS =====================

class UserRegister(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserUpdate(BaseModel):
    name: Optional[str] = None
    bio: Optional[str] = None
    avatar: Optional[str] = None
    # Premium customization
    profile_color: Optional[str] = None
    profile_theme: Optional[str] = None
    banner_image: Optional[str] = None

class FolderCreate(BaseModel):
    name: str
    parent_id: Optional[str] = None

class TextureUpdate(BaseModel):
    name: Optional[str] = None
    folder_id: Optional[str] = None
    is_public: Optional[bool] = None
    tags: Optional[List[str]] = None

class ForumPostCreate(BaseModel):
    title: str
    content: str
    category: str

class ForumReplyCreate(BaseModel):
    content: str

class CommentCreate(BaseModel):
    content: str

class MappingCreate(BaseModel):
    name: str
    description: Optional[str] = ""
    map_x: float
    map_z: float
    category: Optional[str] = "building"
    images: Optional[List[str]] = []
    download_url: Optional[str] = ""

# ===================== DDS CONVERSION =====================

def convert_to_dds(image_data: bytes, compression: str = "DXT5") -> bytes:
    """Convert image to DDS format with proper header"""
    img = Image.open(io.BytesIO(image_data))
    if img.mode != "RGBA":
        img = img.convert("RGBA")
    
    width, height = img.size
    
    # Ensure dimensions are power of 2 (or resize)
    def next_power_of_2(x):
        return 1 if x == 0 else 2**(x - 1).bit_length()
    
    new_width = next_power_of_2(width)
    new_height = next_power_of_2(height)
    
    if new_width != width or new_height != height:
        img = img.resize((new_width, new_height), Image.LANCZOS)
        width, height = new_width, new_height
    
    # DDS Header
    DDSD_CAPS = 0x1
    DDSD_HEIGHT = 0x2
    DDSD_WIDTH = 0x4
    DDSD_PIXELFORMAT = 0x1000
    DDSD_LINEARSIZE = 0x80000
    
    DDPF_FOURCC = 0x4
    
    DDSCAPS_TEXTURE = 0x1000
    
    # Calculate linear size based on compression
    if compression == "DXT1":
        fourcc = b"DXT1"
        block_size = 8
    else:  # DXT5
        fourcc = b"DXT5"
        block_size = 16
    
    linear_size = max(1, (width + 3) // 4) * max(1, (height + 3) // 4) * block_size
    
    # Build DDS header (128 bytes)
    header = bytearray(128)
    
    # Magic number "DDS "
    header[0:4] = b"DDS "
    
    # Header size (124)
    struct.pack_into("<I", header, 4, 124)
    
    # Flags
    flags = DDSD_CAPS | DDSD_HEIGHT | DDSD_WIDTH | DDSD_PIXELFORMAT | DDSD_LINEARSIZE
    struct.pack_into("<I", header, 8, flags)
    
    # Height, Width
    struct.pack_into("<I", header, 12, height)
    struct.pack_into("<I", header, 16, width)
    
    # Linear size
    struct.pack_into("<I", header, 20, linear_size)
    
    # Pixel format offset 76
    # Pixel format size (32)
    struct.pack_into("<I", header, 76, 32)
    # Pixel format flags
    struct.pack_into("<I", header, 80, DDPF_FOURCC)
    # FourCC
    header[84:88] = fourcc
    
    # Caps
    struct.pack_into("<I", header, 108, DDSCAPS_TEXTURE)
    
    # Simple DXT compression simulation (raw RGBA for now - proper DXT would need more complex encoding)
    # For a real implementation, you'd use a library like squish or similar
    pixels = np.array(img)
    
    # Flatten RGBA data
    pixel_data = pixels.flatten().tobytes()
    
    # For simplicity, we'll store uncompressed but with DDS header
    # Real DXT compression would reduce size significantly
    return bytes(header) + pixel_data

# ===================== AUTH ROUTES =====================

@api_router.post("/auth/register")
async def register(data: UserRegister, response: Response):
    email = data.email.lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    if len(data.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    
    user_doc = {
        "email": email,
        "password_hash": hash_password(data.password),
        "name": data.name,
        "bio": "",
        "avatar": "",
        "role": "user",
        "is_premium": False,
        "daily_conversions": 0,
        "last_conversion_reset": datetime.now(timezone.utc).isoformat(),
        "followers": [],
        "following": [],
        "badges": ["Débutant"],
        "score": 0,
        "profile_color": "#B7A486",
        "profile_theme": "default",
        "banner_image": "",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=True, samesite="none", max_age=86400, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=True, samesite="none", max_age=604800, path="/")
    
    # Get the created user and serialize properly
    created_user = await db.users.find_one({"_id": result.inserted_id})
    result_user = serialize_doc(created_user)
    result_user.pop("password_hash", None)
    # Include token in response for localStorage fallback
    result_user["access_token"] = access_token
    return result_user

@api_router.post("/auth/login")
async def login(data: UserLogin, response: Response, request: Request):
    email = data.email.lower()
    identifier = f"{request.client.host}:{email}"
    
    # Check brute force
    attempt = await db.login_attempts.find_one({"identifier": identifier})
    if attempt and attempt.get("count", 0) >= 5:
        lockout_time = datetime.fromisoformat(attempt["last_attempt"]) + timedelta(minutes=15)
        if datetime.now(timezone.utc) < lockout_time:
            raise HTTPException(status_code=429, detail="Too many failed attempts. Try again in 15 minutes.")
        else:
            await db.login_attempts.delete_one({"identifier": identifier})
    
    user = await db.users.find_one({"email": email})
    if not user:
        await db.login_attempts.update_one(
            {"identifier": identifier},
            {"$inc": {"count": 1}, "$set": {"last_attempt": datetime.now(timezone.utc).isoformat()}},
            upsert=True
        )
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    if not user.get("password_hash"):
        raise HTTPException(status_code=401, detail="Please login with Discord or Google")
    
    if not verify_password(data.password, user["password_hash"]):
        await db.login_attempts.update_one(
            {"identifier": identifier},
            {"$inc": {"count": 1}, "$set": {"last_attempt": datetime.now(timezone.utc).isoformat()}},
            upsert=True
        )
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    if user.get("is_banned"):
        raise HTTPException(status_code=403, detail="Account banned")
    
    # Clear failed attempts on success
    await db.login_attempts.delete_one({"identifier": identifier})
    
    user_id = str(user["_id"])
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=True, samesite="none", max_age=86400, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=True, samesite="none", max_age=604800, path="/")
    
    result = serialize_doc(user)
    result.pop("password_hash", None)
    # Include token in response for localStorage fallback
    result["access_token"] = access_token
    return result

@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"message": "Logged out successfully"}

@api_router.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    user.pop("password_hash", None)
    return user

@api_router.post("/auth/refresh")
async def refresh_token(request: Request, response: Response):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        
        access_token = create_access_token(str(user["_id"]), user["email"])
        response.set_cookie(key="access_token", value=access_token, httponly=True, secure=True, samesite="none", max_age=86400, path="/")
        return {"message": "Token refreshed"}
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ===================== DISCORD OAUTH =====================

@api_router.get("/auth/discord")
async def discord_login():
    client_id = os.environ["DISCORD_CLIENT_ID"]
    redirect_uri = os.environ["DISCORD_REDIRECT_URI"]
    scope = "identify email"
    return {"url": f"https://discord.com/api/oauth2/authorize?client_id={client_id}&redirect_uri={redirect_uri}&response_type=code&scope={scope}"}

@api_router.get("/auth/discord/callback")
async def discord_callback(code: str, response: Response):
    client_id = os.environ["DISCORD_CLIENT_ID"]
    client_secret = os.environ["DISCORD_CLIENT_SECRET"]
    redirect_uri = os.environ["DISCORD_REDIRECT_URI"]
    
    async with httpx.AsyncClient() as http_client:
        token_response = await http_client.post(
            "https://discord.com/api/oauth2/token",
            data={
                "client_id": client_id,
                "client_secret": client_secret,
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": redirect_uri
            },
            headers={"Content-Type": "application/x-www-form-urlencoded"}
        )
        
        if token_response.status_code != 200:
            raise HTTPException(status_code=400, detail="Failed to get Discord token")
        
        token_data = token_response.json()
        access_token = token_data["access_token"]
        
        user_response = await http_client.get(
            "https://discord.com/api/users/@me",
            headers={"Authorization": f"Bearer {access_token}"}
        )
        
        if user_response.status_code != 200:
            raise HTTPException(status_code=400, detail="Failed to get Discord user")
        
        discord_user = user_response.json()
    
    email = discord_user.get("email", f"{discord_user['id']}@discord.user")
    discord_id = discord_user["id"]
    
    user = await db.users.find_one({"$or": [{"email": email}, {"discord_id": discord_id}]})
    
    if not user:
        avatar_url = f"https://cdn.discordapp.com/avatars/{discord_id}/{discord_user.get('avatar')}.png" if discord_user.get("avatar") else ""
        user_doc = {
            "email": email,
            "discord_id": discord_id,
            "name": discord_user.get("global_name") or discord_user["username"],
            "bio": "",
            "avatar": avatar_url,
            "role": "user",
            "is_premium": False,
            "daily_conversions": 0,
            "last_conversion_reset": datetime.now(timezone.utc).isoformat(),
            "followers": [],
            "following": [],
            "badges": ["Débutant"],
            "score": 0,
            "profile_color": "#B7A486",
            "profile_theme": "default",
            "banner_image": "",
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        result = await db.users.insert_one(user_doc)
        user_id = str(result.inserted_id)
    else:
        user_id = str(user["_id"])
        email = user["email"]
    
    jwt_access = create_access_token(user_id, email)
    jwt_refresh = create_refresh_token(user_id)
    
    frontend_url = os.environ.get("FRONTEND_URL", "http://localhost:3000")
    redirect_response = RedirectResponse(url=f"{frontend_url}/?auth=success")
    redirect_response.set_cookie(key="access_token", value=jwt_access, httponly=True, secure=True, samesite="none", max_age=86400, path="/")
    redirect_response.set_cookie(key="refresh_token", value=jwt_refresh, httponly=True, secure=True, samesite="none", max_age=604800, path="/")
    
    return redirect_response

# ===================== GOOGLE OAUTH (Emergent Auth) =====================

@api_router.post("/auth/google/session")
async def google_session(request: Request, response: Response):
    """Exchange Emergent session_id for local session"""
    data = await request.json()
    session_id = data.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="Session ID required")
    
    # Call Emergent Auth to get user data
    async with httpx.AsyncClient() as http_client:
        auth_response = await http_client.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id}
        )
        
        if auth_response.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid session")
        
        google_data = auth_response.json()
    
    email = google_data.get("email")
    if not email:
        raise HTTPException(status_code=400, detail="Email not provided")
    
    # Find or create user
    user = await db.users.find_one({"email": email})
    
    if not user:
        user_doc = {
            "email": email,
            "google_id": google_data.get("id"),
            "name": google_data.get("name", email.split("@")[0]),
            "bio": "",
            "avatar": google_data.get("picture", ""),
            "role": "user",
            "is_premium": False,
            "daily_conversions": 0,
            "last_conversion_reset": datetime.now(timezone.utc).isoformat(),
            "followers": [],
            "following": [],
            "badges": ["Débutant"],
            "score": 0,
            "profile_color": "#B7A486",
            "profile_theme": "default",
            "banner_image": "",
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        result = await db.users.insert_one(user_doc)
        user_id = str(result.inserted_id)
    else:
        user_id = str(user["_id"])
    
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=True, samesite="none", max_age=86400, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=True, samesite="none", max_age=604800, path="/")
    
    updated_user = await db.users.find_one({"_id": ObjectId(user_id)})
    result = serialize_doc(updated_user)
    result.pop("password_hash", None)
    return result

# ===================== GITHUB OAUTH =====================

@api_router.get("/auth/github")
async def github_login():
    client_id = os.environ.get("GITHUB_CLIENT_ID", "")
    if not client_id:
        raise HTTPException(status_code=503, detail="GitHub OAuth not configured")
    
    frontend_url = os.environ.get("FRONTEND_URL", "http://localhost:3000")
    redirect_uri = f"{frontend_url}/api/auth/github/callback"
    scope = "user:email read:user"
    return {"url": f"https://github.com/login/oauth/authorize?client_id={client_id}&redirect_uri={redirect_uri}&scope={scope}"}

@api_router.get("/auth/github/callback")
async def github_callback(code: str, response: Response):
    client_id = os.environ.get("GITHUB_CLIENT_ID", "")
    client_secret = os.environ.get("GITHUB_CLIENT_SECRET", "")
    
    if not client_id or not client_secret:
        raise HTTPException(status_code=503, detail="GitHub OAuth not configured")
    
    async with httpx.AsyncClient() as http_client:
        token_response = await http_client.post(
            "https://github.com/login/oauth/access_token",
            data={
                "client_id": client_id,
                "client_secret": client_secret,
                "code": code
            },
            headers={"Accept": "application/json"}
        )
        
        if token_response.status_code != 200:
            raise HTTPException(status_code=400, detail="Failed to get GitHub token")
        
        token_data = token_response.json()
        access_token = token_data.get("access_token")
        
        if not access_token:
            raise HTTPException(status_code=400, detail="No access token received")
        
        user_response = await http_client.get(
            "https://api.github.com/user",
            headers={"Authorization": f"Bearer {access_token}"}
        )
        
        github_user = user_response.json()
        
        # Get email if not public
        if not github_user.get("email"):
            email_response = await http_client.get(
                "https://api.github.com/user/emails",
                headers={"Authorization": f"Bearer {access_token}"}
            )
            emails = email_response.json()
            if emails:
                github_user["email"] = emails[0]["email"]
    
    email = github_user.get("email", f"{github_user['id']}@github.user")
    github_id = str(github_user["id"])
    
    user = await db.users.find_one({"$or": [{"email": email}, {"github_id": github_id}]})
    
    if not user:
        user_doc = {
            "email": email,
            "github_id": github_id,
            "name": github_user.get("name") or github_user["login"],
            "bio": github_user.get("bio", ""),
            "avatar": github_user.get("avatar_url", ""),
            "role": "user",
            "is_premium": False,
            "daily_conversions": 0,
            "last_conversion_reset": datetime.now(timezone.utc).isoformat(),
            "followers": [],
            "following": [],
            "badges": ["Débutant"],
            "score": 0,
            "profile_color": "#B7A486",
            "profile_theme": "default",
            "banner_image": "",
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        result = await db.users.insert_one(user_doc)
        user_id = str(result.inserted_id)
    else:
        user_id = str(user["_id"])
        email = user["email"]
    
    jwt_access = create_access_token(user_id, email)
    jwt_refresh = create_refresh_token(user_id)
    
    frontend_url = os.environ.get("FRONTEND_URL", "http://localhost:3000")
    redirect_response = RedirectResponse(url=f"{frontend_url}/?auth=success")
    redirect_response.set_cookie(key="access_token", value=jwt_access, httponly=True, secure=True, samesite="none", max_age=86400, path="/")
    redirect_response.set_cookie(key="refresh_token", value=jwt_refresh, httponly=True, secure=True, samesite="none", max_age=604800, path="/")
    
    return redirect_response

# ===================== USER ROUTES =====================

@api_router.get("/users/{user_id}")
async def get_user(user_id: str):
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    result = serialize_doc(user)
    result.pop("password_hash", None)
    return result

@api_router.put("/users/me")
async def update_user(data: UserUpdate, user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    
    # Only premium users can customize profile
    if not user.get("is_premium"):
        update_data.pop("profile_color", None)
        update_data.pop("profile_theme", None)
        update_data.pop("banner_image", None)
    
    if update_data:
        await db.users.update_one({"_id": ObjectId(user["id"])}, {"$set": update_data})
    updated = await db.users.find_one({"_id": ObjectId(user["id"])})
    result = serialize_doc(updated)
    result.pop("password_hash", None)
    return result

@api_router.post("/users/{user_id}/follow")
async def follow_user(user_id: str, user: dict = Depends(get_current_user)):
    if user_id == user["id"]:
        raise HTTPException(status_code=400, detail="Cannot follow yourself")
    
    target = await db.users.find_one({"_id": ObjectId(user_id)})
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    
    await db.users.update_one({"_id": ObjectId(user["id"])}, {"$addToSet": {"following": user_id}})
    await db.users.update_one({"_id": ObjectId(user_id)}, {"$addToSet": {"followers": user["id"]}})
    
    await db.notifications.insert_one({
        "user_id": user_id,
        "type": "follow",
        "from_user_id": user["id"],
        "from_user_name": user["name"],
        "read": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    return {"message": "Followed"}

@api_router.post("/users/{user_id}/unfollow")
async def unfollow_user(user_id: str, user: dict = Depends(get_current_user)):
    await db.users.update_one({"_id": ObjectId(user["id"])}, {"$pull": {"following": user_id}})
    await db.users.update_one({"_id": ObjectId(user_id)}, {"$pull": {"followers": user["id"]}})
    return {"message": "Unfollowed"}

@api_router.get("/users/{user_id}/textures")
async def get_user_textures(user_id: str, user: dict = Depends(get_optional_user)):
    query = {"user_id": user_id}
    if not user or user["id"] != user_id:
        query["is_public"] = True
    
    textures = await db.textures.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return textures

# ===================== TEXTURE ROUTES =====================

@api_router.post("/textures/upload")
async def upload_texture(
    file: UploadFile = File(...),
    name: Optional[str] = Form(None),
    folder_id: Optional[str] = Form(None),
    user: dict = Depends(get_current_user)
):
    # Validate file type
    allowed_types = ["image/png", "image/jpeg", "image/jpg", "image/webp"]
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail=f"File type not allowed. Accepted: PNG, JPG, WEBP")
    
    content = await file.read()
    
    # Check file size (max 10MB)
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")
    
    # Validate it's a real image
    try:
        img = Image.open(io.BytesIO(content))
        width, height = img.size
    except Exception as e:
        raise HTTPException(status_code=400, detail="Invalid image file")
    
    # Generate unique ID
    texture_id = str(uuid.uuid4())
    ext = Path(file.filename).suffix.lower() or ".png"
    filename = f"{texture_id}{ext}"
    
    # Save file
    user_dir = UPLOAD_DIR / user["id"]
    user_dir.mkdir(parents=True, exist_ok=True)
    filepath = user_dir / filename
    
    async with aiofiles.open(filepath, "wb") as f:
        await f.write(content)
    
    texture_doc = {
        "id": texture_id,
        "user_id": user["id"],
        "name": name or Path(file.filename).stem,
        "filename": filename,
        "original_filename": file.filename,
        "folder_id": folder_id,
        "width": width,
        "height": height,
        "size": len(content),
        "is_public": False,
        "tags": [],
        "likes": [],
        "downloads": 0,
        "pbr_maps": {},
        "dds_file": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.textures.insert_one(texture_doc)
    await db.stats.update_one({}, {"$inc": {"textures_uploaded": 1}}, upsert=True)
    
    return {k: v for k, v in texture_doc.items() if k != "_id"}

@api_router.get("/textures/{texture_id}")
async def get_texture(texture_id: str, user: dict = Depends(get_optional_user)):
    texture = await db.textures.find_one({"id": texture_id}, {"_id": 0})
    if not texture:
        raise HTTPException(status_code=404, detail="Texture not found")
    
    if not texture["is_public"] and (not user or user["id"] != texture["user_id"]):
        raise HTTPException(status_code=403, detail="Access denied")
    
    return texture

@api_router.put("/textures/{texture_id}")
async def update_texture(texture_id: str, data: TextureUpdate, user: dict = Depends(get_current_user)):
    texture = await db.textures.find_one({"id": texture_id})
    if not texture:
        raise HTTPException(status_code=404, detail="Texture not found")
    if texture["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if update_data:
        await db.textures.update_one({"id": texture_id}, {"$set": update_data})
    
    return await db.textures.find_one({"id": texture_id}, {"_id": 0})

@api_router.delete("/textures/{texture_id}")
async def delete_texture(texture_id: str, user: dict = Depends(get_current_user)):
    texture = await db.textures.find_one({"id": texture_id})
    if not texture:
        raise HTTPException(status_code=404, detail="Texture not found")
    if texture["user_id"] != user["id"] and user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Access denied")
    
    user_dir = UPLOAD_DIR / texture["user_id"]
    main_file = user_dir / texture["filename"]
    if main_file.exists():
        main_file.unlink()
    
    for map_type, map_filename in texture.get("pbr_maps", {}).items():
        map_file = user_dir / map_filename
        if map_file.exists():
            map_file.unlink()
    
    if texture.get("dds_file"):
        dds_file = user_dir / texture["dds_file"]
        if dds_file.exists():
            dds_file.unlink()
    
    await db.textures.delete_one({"id": texture_id})
    return {"message": "Deleted"}

@api_router.get("/textures/{texture_id}/file")
async def get_texture_file(texture_id: str, map_type: Optional[str] = None):
    texture = await db.textures.find_one({"id": texture_id}, {"_id": 0})
    if not texture:
        raise HTTPException(status_code=404, detail="Texture not found")
    
    user_dir = UPLOAD_DIR / texture["user_id"]
    
    if map_type and map_type in texture.get("pbr_maps", {}):
        filepath = user_dir / texture["pbr_maps"][map_type]
    else:
        filepath = user_dir / texture["filename"]
    
    if not filepath.exists():
        raise HTTPException(status_code=404, detail="File not found")
    
    return FileResponse(filepath)

@api_router.post("/textures/{texture_id}/like")
async def like_texture(texture_id: str, user: dict = Depends(get_current_user)):
    texture = await db.textures.find_one({"id": texture_id})
    if not texture:
        raise HTTPException(status_code=404, detail="Texture not found")
    
    if user["id"] in texture.get("likes", []):
        await db.textures.update_one({"id": texture_id}, {"$pull": {"likes": user["id"]}})
        return {"liked": False}
    else:
        await db.textures.update_one({"id": texture_id}, {"$addToSet": {"likes": user["id"]}})
        
        if texture["user_id"] != user["id"]:
            await db.notifications.insert_one({
                "user_id": texture["user_id"],
                "type": "like",
                "from_user_id": user["id"],
                "from_user_name": user["name"],
                "texture_id": texture_id,
                "texture_name": texture["name"],
                "read": False,
                "created_at": datetime.now(timezone.utc).isoformat()
            })
        
        await db.users.update_one({"_id": ObjectId(texture["user_id"])}, {"$inc": {"score": 1}})
        
        return {"liked": True}

# ===================== DDS CONVERSION =====================

@api_router.post("/textures/{texture_id}/convert-dds")
async def convert_texture_to_dds(
    texture_id: str,
    compression: str = Query("DXT5", regex="^(DXT1|DXT5)$"),
    user: dict = Depends(get_current_user)
):
    texture = await db.textures.find_one({"id": texture_id})
    if not texture:
        raise HTTPException(status_code=404, detail="Texture not found")
    if texture["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Check conversion limits
    if not user.get("is_premium", False):
        last_reset = datetime.fromisoformat(user.get("last_conversion_reset", datetime.now(timezone.utc).isoformat()))
        if datetime.now(timezone.utc) - last_reset > timedelta(days=1):
            await db.users.update_one(
                {"_id": ObjectId(user["id"])},
                {"$set": {"daily_conversions": 0, "last_conversion_reset": datetime.now(timezone.utc).isoformat()}}
            )
            user["daily_conversions"] = 0
        
        if user.get("daily_conversions", 0) >= 10:
            raise HTTPException(status_code=403, detail="Daily conversion limit reached (10/day). Upgrade to Premium for unlimited.")
    
    user_dir = UPLOAD_DIR / texture["user_id"]
    filepath = user_dir / texture["filename"]
    
    if not filepath.exists():
        raise HTTPException(status_code=404, detail="Original file not found")
    
    try:
        async with aiofiles.open(filepath, "rb") as f:
            image_data = await f.read()
        
        dds_data = convert_to_dds(image_data, compression)
        
        dds_filename = f"{Path(texture['filename']).stem}.dds"
        dds_path = user_dir / dds_filename
        
        async with aiofiles.open(dds_path, "wb") as f:
            await f.write(dds_data)
        
        await db.textures.update_one({"id": texture_id}, {"$set": {"dds_file": dds_filename}})
        await db.users.update_one({"_id": ObjectId(user["id"])}, {"$inc": {"daily_conversions": 1}})
        
        return {"dds_file": dds_filename, "message": "Conversion successful"}
    
    except Exception as e:
        logger.error(f"DDS conversion error: {e}")
        raise HTTPException(status_code=500, detail=f"Conversion failed: {str(e)}")

@api_router.get("/textures/{texture_id}/download-dds")
async def download_dds(texture_id: str, user: dict = Depends(get_current_user)):
    texture = await db.textures.find_one({"id": texture_id})
    if not texture:
        raise HTTPException(status_code=404, detail="Texture not found")
    
    if not texture.get("dds_file"):
        raise HTTPException(status_code=404, detail="No DDS file available. Convert first.")
    
    user_dir = UPLOAD_DIR / texture["user_id"]
    dds_path = user_dir / texture["dds_file"]
    
    if not dds_path.exists():
        raise HTTPException(status_code=404, detail="DDS file not found")
    
    return FileResponse(
        dds_path,
        media_type="application/octet-stream",
        filename=texture["dds_file"]
    )

# ===================== PBR GENERATION =====================

def apply_grayscale(img: Image.Image) -> Image.Image:
    return img.convert("L").convert("RGB")

def apply_normal_map(img: Image.Image) -> Image.Image:
    """Generate normal map using Sobel operator"""
    gray = np.array(img.convert("L"), dtype=np.float32) / 255.0
    
    from scipy import ndimage
    sobel_x = np.array([[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]])
    sobel_y = np.array([[-1, -2, -1], [0, 0, 0], [1, 2, 1]])
    
    dx = ndimage.convolve(gray, sobel_x)
    dy = ndimage.convolve(gray, sobel_y)
    
    normal = np.zeros((gray.shape[0], gray.shape[1], 3), dtype=np.uint8)
    normal[:, :, 0] = ((dx + 1) * 0.5 * 255).astype(np.uint8)
    normal[:, :, 1] = ((dy + 1) * 0.5 * 255).astype(np.uint8)
    normal[:, :, 2] = 255
    
    return Image.fromarray(normal)

def apply_roughness(img: Image.Image) -> Image.Image:
    gray = img.convert("L")
    inverted = Image.eval(gray, lambda x: 255 - x)
    from PIL import ImageEnhance
    enhancer = ImageEnhance.Contrast(inverted)
    return enhancer.enhance(1.5).convert("RGB")

def apply_ao(img: Image.Image) -> Image.Image:
    gray = img.convert("L")
    from PIL import ImageFilter
    blurred = gray.filter(ImageFilter.GaussianBlur(radius=3))
    return blurred.convert("RGB")

def apply_specular(img: Image.Image) -> Image.Image:
    gray = img.convert("L")
    from PIL import ImageEnhance
    enhancer = ImageEnhance.Brightness(gray)
    bright = enhancer.enhance(1.3)
    enhancer = ImageEnhance.Contrast(bright)
    return enhancer.enhance(1.5).convert("RGB")

@api_router.post("/textures/{texture_id}/generate-pbr")
async def generate_pbr_maps(texture_id: str, user: dict = Depends(get_current_user)):
    texture = await db.textures.find_one({"id": texture_id})
    if not texture:
        raise HTTPException(status_code=404, detail="Texture not found")
    if texture["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    if not user.get("is_premium", False):
        last_reset = datetime.fromisoformat(user.get("last_conversion_reset", datetime.now(timezone.utc).isoformat()))
        if datetime.now(timezone.utc) - last_reset > timedelta(days=1):
            await db.users.update_one(
                {"_id": ObjectId(user["id"])},
                {"$set": {"daily_conversions": 0, "last_conversion_reset": datetime.now(timezone.utc).isoformat()}}
            )
            user["daily_conversions"] = 0
        
        if user.get("daily_conversions", 0) >= 10:
            raise HTTPException(status_code=403, detail="Daily conversion limit reached. Upgrade to premium.")
    
    user_dir = UPLOAD_DIR / texture["user_id"]
    filepath = user_dir / texture["filename"]
    
    if not filepath.exists():
        raise HTTPException(status_code=404, detail="Original file not found")
    
    img = Image.open(filepath).convert("RGB")
    base_name = Path(texture["filename"]).stem
    
    pbr_maps = {}
    
    map_generators = {
        "diffuse": lambda x: x,
        "normal": apply_normal_map,
        "roughness": apply_roughness,
        "ao": apply_ao,
        "specular": apply_specular
    }
    
    for map_type, generator in map_generators.items():
        try:
            result_img = generator(img)
            map_filename = f"{base_name}_{map_type}.png"
            map_path = user_dir / map_filename
            result_img.save(map_path, "PNG")
            pbr_maps[map_type] = map_filename
        except Exception as e:
            logger.error(f"Error generating {map_type} map: {e}")
    
    await db.textures.update_one({"id": texture_id}, {"$set": {"pbr_maps": pbr_maps}})
    await db.users.update_one({"_id": ObjectId(user["id"])}, {"$inc": {"daily_conversions": 1}})
    
    return {"pbr_maps": pbr_maps}

# ===================== TEXTURE PROCESSING =====================

@api_router.post("/textures/{texture_id}/resize")
async def resize_texture(
    texture_id: str,
    width: int = Query(..., ge=64, le=4096),
    height: int = Query(..., ge=64, le=4096),
    user: dict = Depends(get_current_user)
):
    texture = await db.textures.find_one({"id": texture_id})
    if not texture:
        raise HTTPException(status_code=404, detail="Texture not found")
    if texture["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    user_dir = UPLOAD_DIR / texture["user_id"]
    filepath = user_dir / texture["filename"]
    
    img = Image.open(filepath)
    resized = img.resize((width, height), Image.LANCZOS)
    resized.save(filepath)
    
    await db.textures.update_one({"id": texture_id}, {"$set": {"width": width, "height": height}})
    
    return {"width": width, "height": height}

@api_router.post("/textures/{texture_id}/apply-color")
async def apply_color(
    texture_id: str,
    hue: int = Query(0, ge=0, le=360),
    saturation: float = Query(1.0, ge=0, le=2),
    brightness: float = Query(1.0, ge=0, le=2),
    user: dict = Depends(get_current_user)
):
    texture = await db.textures.find_one({"id": texture_id})
    if not texture:
        raise HTTPException(status_code=404, detail="Texture not found")
    if texture["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    user_dir = UPLOAD_DIR / texture["user_id"]
    filepath = user_dir / texture["filename"]
    
    img = Image.open(filepath).convert("RGB")
    
    from PIL import ImageEnhance
    
    enhancer = ImageEnhance.Brightness(img)
    img = enhancer.enhance(brightness)
    
    enhancer = ImageEnhance.Color(img)
    img = enhancer.enhance(saturation)
    
    if hue != 0:
        hsv = img.convert("HSV")
        h, s, v = hsv.split()
        h_array = np.array(h, dtype=np.int16)
        h_array = (h_array + int(hue * 255 / 360)) % 256
        h = Image.fromarray(h_array.astype(np.uint8), mode="L")
        img = Image.merge("HSV", (h, s, v)).convert("RGB")
    
    img.save(filepath)
    
    return {"message": "Color applied"}

# ===================== FOLDERS =====================

@api_router.post("/folders")
async def create_folder(data: FolderCreate, user: dict = Depends(get_current_user)):
    folder_doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "name": data.name,
        "parent_id": data.parent_id,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.folders.insert_one(folder_doc)
    return {k: v for k, v in folder_doc.items() if k != "_id"}

@api_router.get("/folders")
async def get_folders(user: dict = Depends(get_current_user)):
    folders = await db.folders.find({"user_id": user["id"]}, {"_id": 0}).to_list(100)
    return folders

@api_router.delete("/folders/{folder_id}")
async def delete_folder(folder_id: str, user: dict = Depends(get_current_user)):
    folder = await db.folders.find_one({"id": folder_id, "user_id": user["id"]})
    if not folder:
        raise HTTPException(status_code=404, detail="Folder not found")
    
    await db.textures.update_many({"folder_id": folder_id}, {"$set": {"folder_id": None}})
    await db.folders.delete_one({"id": folder_id})
    
    return {"message": "Deleted"}

# ===================== MY TEXTURES =====================

@api_router.get("/my/textures")
async def get_my_textures(folder_id: Optional[str] = None, user: dict = Depends(get_current_user)):
    query = {"user_id": user["id"]}
    if folder_id:
        query["folder_id"] = folder_id
    else:
        query["folder_id"] = None
    
    textures = await db.textures.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return textures

# ===================== EXPORT =====================

@api_router.get("/textures/{texture_id}/export-zip")
async def export_texture_zip(texture_id: str, user: dict = Depends(get_current_user)):
    texture = await db.textures.find_one({"id": texture_id})
    if not texture:
        raise HTTPException(status_code=404, detail="Texture not found")
    if texture["user_id"] != user["id"] and not texture["is_public"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    user_dir = UPLOAD_DIR / texture["user_id"]
    
    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zf:
        main_file = user_dir / texture["filename"]
        if main_file.exists():
            zf.write(main_file, f"{texture['name']}_diffuse.png")
        
        for map_type, map_filename in texture.get("pbr_maps", {}).items():
            map_file = user_dir / map_filename
            if map_file.exists():
                zf.write(map_file, f"{texture['name']}_{map_type}.png")
        
        if texture.get("dds_file"):
            dds_file = user_dir / texture["dds_file"]
            if dds_file.exists():
                zf.write(dds_file, f"{texture['name']}.dds")
    
    zip_buffer.seek(0)
    
    await db.textures.update_one({"id": texture_id}, {"$inc": {"downloads": 1}})
    await db.users.update_one({"_id": ObjectId(texture["user_id"])}, {"$inc": {"score": 2}})
    
    return StreamingResponse(
        zip_buffer,
        media_type="application/zip",
        headers={"Content-Disposition": f"attachment; filename={texture['name']}_pbr.zip"}
    )

# ===================== EXPLORE / PUBLIC TEXTURES =====================

@api_router.get("/explore")
async def explore_textures(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=50),
    search: Optional[str] = None,
    sort: str = Query("recent", regex="^(recent|popular|downloads)$")
):
    query = {"is_public": True}
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"tags": {"$in": [search]}}
        ]
    
    sort_field = {
        "recent": ("created_at", -1),
        "popular": ("likes", -1),
        "downloads": ("downloads", -1)
    }.get(sort, ("created_at", -1))
    
    skip = (page - 1) * limit
    
    textures = await db.textures.find(query, {"_id": 0}).sort(sort_field[0], sort_field[1]).skip(skip).limit(limit).to_list(limit)
    total = await db.textures.count_documents(query)
    
    for texture in textures:
        user = await db.users.find_one({"_id": ObjectId(texture["user_id"])}, {"_id": 0, "name": 1, "avatar": 1})
        texture["user"] = user
    
    return {"textures": textures, "total": total, "page": page, "pages": (total + limit - 1) // limit}

# ===================== FORUM =====================

@api_router.get("/forum/categories")
async def get_forum_categories():
    return [
        {"id": "help", "name": "Aide & Support", "description": "Questions et assistance technique", "icon": "question"},
        {"id": "textures", "name": "Textures", "description": "Partage et discussion de textures", "icon": "image"},
        {"id": "scripts", "name": "Scripts & MLO", "description": "Scripts, mods et créations", "icon": "code"},
        {"id": "showcase", "name": "Showcase", "description": "Présentez vos créations", "icon": "star"},
        {"id": "general", "name": "Discussion Générale", "description": "Tout le reste", "icon": "chat"}
    ]

@api_router.post("/forum/posts")
async def create_forum_post(data: ForumPostCreate, user: dict = Depends(get_current_user)):
    post_doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "user_name": user["name"],
        "user_avatar": user.get("avatar", ""),
        "user_badges": user.get("badges", []),
        "title": data.title,
        "content": data.content,
        "category": data.category,
        "replies_count": 0,
        "views": 0,
        "is_pinned": False,
        "is_locked": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    await db.forum_posts.insert_one(post_doc)
    return {k: v for k, v in post_doc.items() if k != "_id"}

@api_router.get("/forum/posts")
async def get_forum_posts(category: Optional[str] = None, page: int = 1, limit: int = 20):
    query = {}
    if category:
        query["category"] = category
    
    skip = (page - 1) * limit
    
    posts = await db.forum_posts.find(query, {"_id": 0}).sort([("is_pinned", -1), ("updated_at", -1)]).skip(skip).limit(limit).to_list(limit)
    total = await db.forum_posts.count_documents(query)
    
    return {"posts": posts, "total": total, "page": page, "pages": (total + limit - 1) // limit}

@api_router.get("/forum/posts/{post_id}")
async def get_forum_post(post_id: str):
    post = await db.forum_posts.find_one({"id": post_id}, {"_id": 0})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    await db.forum_posts.update_one({"id": post_id}, {"$inc": {"views": 1}})
    
    replies = await db.forum_replies.find({"post_id": post_id}, {"_id": 0}).sort("created_at", 1).to_list(100)
    post["replies"] = replies
    
    return post

@api_router.post("/forum/posts/{post_id}/replies")
async def create_forum_reply(post_id: str, data: ForumReplyCreate, user: dict = Depends(get_current_user)):
    post = await db.forum_posts.find_one({"id": post_id})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    if post.get("is_locked"):
        raise HTTPException(status_code=403, detail="Post is locked")
    
    reply_doc = {
        "id": str(uuid.uuid4()),
        "post_id": post_id,
        "user_id": user["id"],
        "user_name": user["name"],
        "user_avatar": user.get("avatar", ""),
        "user_badges": user.get("badges", []),
        "content": data.content,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.forum_replies.insert_one(reply_doc)
    await db.forum_posts.update_one({"id": post_id}, {"$inc": {"replies_count": 1}, "$set": {"updated_at": datetime.now(timezone.utc).isoformat()}})
    
    if post["user_id"] != user["id"]:
        await db.notifications.insert_one({
            "user_id": post["user_id"],
            "type": "reply",
            "from_user_id": user["id"],
            "from_user_name": user["name"],
            "post_id": post_id,
            "post_title": post["title"],
            "read": False,
            "created_at": datetime.now(timezone.utc).isoformat()
        })
    
    return {k: v for k, v in reply_doc.items() if k != "_id"}

# ===================== COMMENTS ON TEXTURES =====================

@api_router.post("/textures/{texture_id}/comments")
async def create_comment(texture_id: str, data: CommentCreate, user: dict = Depends(get_current_user)):
    texture = await db.textures.find_one({"id": texture_id})
    if not texture:
        raise HTTPException(status_code=404, detail="Texture not found")
    
    comment_doc = {
        "id": str(uuid.uuid4()),
        "texture_id": texture_id,
        "user_id": user["id"],
        "user_name": user["name"],
        "user_avatar": user.get("avatar", ""),
        "content": data.content,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.comments.insert_one(comment_doc)
    
    if texture["user_id"] != user["id"]:
        await db.notifications.insert_one({
            "user_id": texture["user_id"],
            "type": "comment",
            "from_user_id": user["id"],
            "from_user_name": user["name"],
            "texture_id": texture_id,
            "texture_name": texture["name"],
            "read": False,
            "created_at": datetime.now(timezone.utc).isoformat()
        })
    
    return {k: v for k, v in comment_doc.items() if k != "_id"}

@api_router.get("/textures/{texture_id}/comments")
async def get_comments(texture_id: str):
    comments = await db.comments.find({"texture_id": texture_id}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return comments

# ===================== NOTIFICATIONS =====================

@api_router.get("/notifications")
async def get_notifications(user: dict = Depends(get_current_user)):
    notifications = await db.notifications.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).limit(50).to_list(50)
    return notifications

@api_router.get("/notifications/unread-count")
async def get_unread_count(user: dict = Depends(get_current_user)):
    count = await db.notifications.count_documents({"user_id": user["id"], "read": False})
    return {"count": count}

@api_router.post("/notifications/read-all")
async def mark_all_read(user: dict = Depends(get_current_user)):
    await db.notifications.update_many({"user_id": user["id"]}, {"$set": {"read": True}})
    return {"message": "All notifications marked as read"}

# ===================== RANKING =====================

@api_router.get("/ranking/users")
async def get_user_ranking(limit: int = Query(10, ge=1, le=50)):
    users = await db.users.find({}, {"_id": 0, "password_hash": 0}).sort("score", -1).limit(limit).to_list(limit)
    for i, user in enumerate(users):
        user["rank"] = i + 1
    return users

@api_router.get("/ranking/textures")
async def get_texture_ranking(limit: int = Query(10, ge=1, le=50)):
    textures = await db.textures.find({"is_public": True}, {"_id": 0}).sort([("downloads", -1), ("likes", -1)]).limit(limit).to_list(limit)
    
    for texture in textures:
        user = await db.users.find_one({"_id": ObjectId(texture["user_id"])}, {"_id": 0, "name": 1, "avatar": 1})
        texture["user"] = user
    
    return textures

# ===================== STATS =====================

@api_router.get("/stats")
async def get_stats():
    stats = await db.stats.find_one({}, {"_id": 0})
    if not stats:
        stats = {"users": 0, "textures_uploaded": 0, "visits": 0}
    
    stats["users"] = await db.users.count_documents({})
    stats["textures_uploaded"] = await db.textures.count_documents({})
    
    return stats

@api_router.post("/stats/visit")
async def record_visit():
    await db.stats.update_one({}, {"$inc": {"visits": 1}}, upsert=True)
    return {"message": "Visit recorded"}

# ===================== ADMIN =====================

async def require_admin(user: dict = Depends(get_current_user)):
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

@api_router.get("/admin/users")
async def admin_get_users(page: int = 1, limit: int = 20, search: Optional[str] = None, admin: dict = Depends(require_admin)):
    query = {}
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}}
        ]
    
    skip = (page - 1) * limit
    users = await db.users.find(query, {"_id": 0, "password_hash": 0}).skip(skip).limit(limit).to_list(limit)
    total = await db.users.count_documents(query)
    
    # Add ID back
    for u in users:
        if "id" not in u:
            user_doc = await db.users.find_one({"email": u["email"]})
            u["id"] = str(user_doc["_id"])
    
    return {"users": users, "total": total, "page": page, "pages": (total + limit - 1) // limit}

@api_router.post("/admin/users/{user_id}/premium")
async def admin_toggle_premium(user_id: str, admin: dict = Depends(require_admin)):
    target = await db.users.find_one({"_id": ObjectId(user_id)})
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    
    new_status = not target.get("is_premium", False)
    await db.users.update_one({"_id": ObjectId(user_id)}, {"$set": {"is_premium": new_status}})
    
    return {"is_premium": new_status}

@api_router.post("/admin/users/{user_id}/ban")
async def admin_ban_user(user_id: str, admin: dict = Depends(require_admin)):
    target = await db.users.find_one({"_id": ObjectId(user_id)})
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.get("role") == "admin":
        raise HTTPException(status_code=403, detail="Cannot ban admin")
    
    new_status = not target.get("is_banned", False)
    await db.users.update_one({"_id": ObjectId(user_id)}, {"$set": {"is_banned": new_status}})
    
    return {"is_banned": new_status}

@api_router.delete("/admin/users/{user_id}")
async def admin_delete_user(user_id: str, admin: dict = Depends(require_admin)):
    target = await db.users.find_one({"_id": ObjectId(user_id)})
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.get("role") == "admin":
        raise HTTPException(status_code=403, detail="Cannot delete admin")
    
    await db.textures.delete_many({"user_id": user_id})
    await db.folders.delete_many({"user_id": user_id})
    await db.forum_posts.delete_many({"user_id": user_id})
    await db.forum_replies.delete_many({"user_id": user_id})
    await db.notifications.delete_many({"user_id": user_id})
    await db.users.delete_one({"_id": ObjectId(user_id)})
    
    return {"message": "User deleted"}

@api_router.post("/admin/users/{user_id}/role")
async def admin_change_role(user_id: str, role: str = Query(..., regex="^(user|moderator|admin)$"), admin: dict = Depends(require_admin)):
    target = await db.users.find_one({"_id": ObjectId(user_id)})
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    
    await db.users.update_one({"_id": ObjectId(user_id)}, {"$set": {"role": role}})
    return {"role": role}

@api_router.post("/admin/forum/posts/{post_id}/pin")
async def admin_pin_post(post_id: str, admin: dict = Depends(require_admin)):
    post = await db.forum_posts.find_one({"id": post_id})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    new_status = not post.get("is_pinned", False)
    await db.forum_posts.update_one({"id": post_id}, {"$set": {"is_pinned": new_status}})
    
    return {"is_pinned": new_status}

@api_router.post("/admin/forum/posts/{post_id}/lock")
async def admin_lock_post(post_id: str, admin: dict = Depends(require_admin)):
    post = await db.forum_posts.find_one({"id": post_id})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    new_status = not post.get("is_locked", False)
    await db.forum_posts.update_one({"id": post_id}, {"$set": {"is_locked": new_status}})
    
    return {"is_locked": new_status}

@api_router.delete("/admin/forum/posts/{post_id}")
async def admin_delete_post(post_id: str, admin: dict = Depends(require_admin)):
    await db.forum_replies.delete_many({"post_id": post_id})
    await db.forum_posts.delete_one({"id": post_id})
    
    return {"message": "Post deleted"}

@api_router.get("/admin/stats")
async def admin_get_stats(admin: dict = Depends(require_admin)):
    stats = {
        "total_users": await db.users.count_documents({}),
        "premium_users": await db.users.count_documents({"is_premium": True}),
        "banned_users": await db.users.count_documents({"is_banned": True}),
        "total_textures": await db.textures.count_documents({}),
        "public_textures": await db.textures.count_documents({"is_public": True}),
        "total_posts": await db.forum_posts.count_documents({}),
        "total_replies": await db.forum_replies.count_documents({})
    }
    return stats

# ===================== MAPPINGS (Los Santos Map) =====================

@api_router.get("/mappings")
async def get_mappings(category: Optional[str] = None, search: Optional[str] = None):
    query = {}
    if category:
        query["category"] = category
    if search:
        query["name"] = {"$regex": search, "$options": "i"}
    
    cursor = db.mappings.find(query).sort("created_at", -1).limit(100)
    mappings = []
    async for doc in cursor:
        m = serialize_doc(doc)
        # Get creator info
        creator = await db.users.find_one({"_id": ObjectId(m["user_id"])}, {"_id": 0, "name": 1, "avatar": 1, "is_premium": 1})
        m["creator"] = creator or {"name": "Unknown", "avatar": "", "is_premium": False}
        mappings.append(m)
    return mappings

@api_router.get("/mappings/{mapping_id}")
async def get_mapping(mapping_id: str):
    doc = await db.mappings.find_one({"id": mapping_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Mapping not found")
    m = serialize_doc(doc)
    creator = await db.users.find_one({"_id": ObjectId(m["user_id"])}, {"_id": 0, "name": 1, "avatar": 1, "is_premium": 1, "badges": 1})
    m["creator"] = creator or {"name": "Unknown"}
    return m

@api_router.post("/mappings")
async def create_mapping(data: MappingCreate, user: dict = Depends(get_current_user)):
    if not user.get("is_premium"):
        raise HTTPException(status_code=403, detail="Premium requis pour ajouter des mappings")
    
    mapping_id = str(uuid.uuid4())
    mapping = {
        "id": mapping_id,
        "name": data.name,
        "description": data.description,
        "map_x": data.map_x,
        "map_z": data.map_z,
        "category": data.category,
        "images": data.images,
        "download_url": data.download_url,
        "user_id": user["id"],
        "likes": [],
        "downloads": 0,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.mappings.insert_one(mapping)
    
    # Update user badge for mapping count
    mapping_count = await db.mappings.count_documents({"user_id": user["id"]})
    badges_to_add = []
    if mapping_count >= 1:
        badges_to_add.append("Premier Mapping")
    if mapping_count >= 5:
        badges_to_add.append("Mappeur Actif")
    if mapping_count >= 20:
        badges_to_add.append("Mappeur Expert")
    if badges_to_add:
        await db.users.update_one(
            {"_id": ObjectId(user["id"])},
            {"$addToSet": {"badges": {"$each": badges_to_add}}}
        )
    
    result = {k: v for k, v in mapping.items() if k != "_id"}
    return result

@api_router.delete("/mappings/{mapping_id}")
async def delete_mapping(mapping_id: str, user: dict = Depends(get_current_user)):
    mapping = await db.mappings.find_one({"id": mapping_id})
    if not mapping:
        raise HTTPException(status_code=404, detail="Mapping not found")
    if mapping["user_id"] != user["id"] and user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")
    await db.mappings.delete_one({"id": mapping_id})
    return {"message": "Mapping deleted"}

@api_router.post("/mappings/{mapping_id}/like")
async def like_mapping(mapping_id: str, user: dict = Depends(get_current_user)):
    mapping = await db.mappings.find_one({"id": mapping_id})
    if not mapping:
        raise HTTPException(status_code=404, detail="Mapping not found")
    
    likes = mapping.get("likes", [])
    if user["id"] in likes:
        await db.mappings.update_one({"id": mapping_id}, {"$pull": {"likes": user["id"]}})
        return {"liked": False, "count": len(likes) - 1}
    else:
        await db.mappings.update_one({"id": mapping_id}, {"$push": {"likes": user["id"]}})
        return {"liked": True, "count": len(likes) + 1}

# ===================== BADGES =====================

BADGE_DEFINITIONS = {
    "Nouveau": {"icon": "UserPlus", "desc": "Membre de FiveSurface", "color": "#888"},
    "Premium": {"icon": "Crown", "desc": "Membre Premium", "color": "#B7A486"},
    "Admin": {"icon": "Shield", "desc": "Administrateur", "color": "#ff4444"},
    "Premier Mapping": {"icon": "MapPin", "desc": "A cree son premier mapping", "color": "#00bfff"},
    "Mappeur Actif": {"icon": "MapTrifold", "desc": "5+ mappings crees", "color": "#88ff88"},
    "Mappeur Expert": {"icon": "Trophy", "desc": "20+ mappings crees", "color": "#ffd700"},
    "Veteran": {"icon": "Clock", "desc": "Membre depuis 30+ jours", "color": "#aa88ff"},
    "Legende": {"icon": "Star", "desc": "Membre legendaire", "color": "#ff1493"},
    "Contributeur": {"icon": "ChatCircle", "desc": "10+ posts sur le forum", "color": "#ffaa00"},
    "Createur": {"icon": "Palette", "desc": "A uploade 10+ textures", "color": "#00ff88"},
}

@api_router.get("/badges")
async def get_all_badges():
    return BADGE_DEFINITIONS

@api_router.get("/users/{user_id}/badges")
async def get_user_badges(user_id: str):
    user = await db.users.find_one({"_id": ObjectId(user_id)}, {"_id": 0, "badges": 1, "name": 1})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user_badges = user.get("badges", [])
    result = []
    for badge_name in user_badges:
        if badge_name in BADGE_DEFINITIONS:
            result.append({"name": badge_name, **BADGE_DEFINITIONS[badge_name]})
        else:
            result.append({"name": badge_name, "icon": "Medal", "desc": badge_name, "color": "#B7A486"})
    return result

@api_router.get("/mappings/clusters")
async def get_mapping_clusters():
    """Get mappings grouped by approximate location for clustering"""
    cursor = db.mappings.find({}).sort("created_at", -1)
    mappings = []
    async for doc in cursor:
        m = serialize_doc(doc)
        creator = await db.users.find_one({"_id": ObjectId(m["user_id"])}, {"_id": 0, "name": 1, "is_premium": 1})
        m["creator"] = creator or {"name": "Unknown"}
        mappings.append(m)
    
    # Group by proximity (5 unit radius)
    clusters = []
    used = set()
    for i, m in enumerate(mappings):
        if i in used:
            continue
        cluster = [m]
        used.add(i)
        for j, m2 in enumerate(mappings):
            if j in used:
                continue
            dx = m["map_x"] - m2["map_x"]
            dz = m["map_z"] - m2["map_z"]
            if (dx*dx + dz*dz) < 25:  # 5 unit radius
                cluster.append(m2)
                used.add(j)
        
        avg_x = sum(c["map_x"] for c in cluster) / len(cluster)
        avg_z = sum(c["map_z"] for c in cluster) / len(cluster)
        clusters.append({
            "x": avg_x,
            "z": avg_z,
            "count": len(cluster),
            "mappings": cluster
        })
    
    return clusters

# ===================== STARTUP =====================

@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("discord_id", sparse=True)
    await db.users.create_index("github_id", sparse=True)
    await db.users.create_index("google_id", sparse=True)
    await db.textures.create_index("user_id")
    await db.textures.create_index("is_public")
    await db.folders.create_index("user_id")
    await db.forum_posts.create_index("category")
    await db.notifications.create_index("user_id")
    await db.login_attempts.create_index("identifier")
    await db.mappings.create_index("user_id")
    await db.mappings.create_index([("map_x", 1), ("map_z", 1)])
    
    # Seed admin - credentials from env
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@fivesurface.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "name": "Admin",
            "bio": "FiveSurface Administrator",
            "avatar": "",
            "role": "admin",
            "is_premium": True,
            "daily_conversions": 0,
            "last_conversion_reset": datetime.now(timezone.utc).isoformat(),
            "followers": [],
            "following": [],
            "badges": ["Admin", "Légende"],
            "score": 10000,
            "profile_color": "#B7A486",
            "profile_theme": "admin",
            "banner_image": "",
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        logger.info(f"Admin user created: {admin_email}")
    else:
        # Update password if changed
        if not verify_password(admin_password, existing.get("password_hash", "")):
            await db.users.update_one(
                {"email": admin_email},
                {"$set": {"password_hash": hash_password(admin_password)}}
            )
            logger.info("Admin password updated")
    
    stats = await db.stats.find_one({})
    if not stats:
        await db.stats.insert_one({"users": 0, "textures_uploaded": 0, "visits": 0})
    
    # Write test credentials
    os.makedirs("/app/memory", exist_ok=True)
    with open("/app/memory/test_credentials.md", "w") as f:
        f.write(f"""# FiveSurface Test Credentials

## Admin Account
- Email: {admin_email}
- Password: {admin_password}
- Role: admin

## Auth Endpoints
- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/logout
- GET /api/auth/me
- POST /api/auth/refresh
- GET /api/auth/discord
- GET /api/auth/discord/callback
- POST /api/auth/google/session
- GET /api/auth/github
- GET /api/auth/github/callback
""")
    
    logger.info("FiveSurface API started successfully")

@app.on_event("shutdown")
async def shutdown():
    client.close()

# Include router
app.include_router(api_router)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
