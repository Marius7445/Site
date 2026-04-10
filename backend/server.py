from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, UploadFile, File, Form, Body
from fastapi.responses import JSONResponse, StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone, timedelta
from bson import ObjectId
import os
import logging
import uuid
import bcrypt
import jwt
import secrets
import httpx
import io
from PIL import Image, ImageFilter, ImageOps
import aiofiles
import json
import numpy as np
from scipy import ndimage
import base64
import zipfile
import shutil
import struct
import random

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# MongoDB connection
mongo_url = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'fivesurface')]

# JWT Settings
JWT_SECRET = os.environ.get('JWT_SECRET', secrets.token_hex(32))
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 15
REFRESH_TOKEN_EXPIRE_DAYS = 7

# Admin credentials from env
ADMIN_EMAIL = os.environ.get('ADMIN_EMAIL', 'adminbyyurofrfr@thyro.eu')
ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD', 'moijesuisbeaumaistyroaussi1432567..//yuieo')

# Create the main app
app = FastAPI(title="FiveSurface API", version="1.0.0")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# ============== MODELS ==============

class UserBase(BaseModel):
    email: EmailStr
    name: str
    
class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    email: str
    name: str
    role: str = "user"
    is_premium: bool = False
    is_verified: bool = False
    avatar: Optional[str] = None
    banner: Optional[str] = None
    bio: Optional[str] = None
    theme_color: Optional[str] = "#D4AF37"
    badges: List[str] = []
    created_at: Optional[str] = None
    stats: Optional[Dict[str, int]] = None

class PostCreate(BaseModel):
    content: str
    category: Optional[str] = "general"
    image: Optional[str] = None

class PostResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    author_id: str
    author_name: str
    author_handle: str
    author_avatar: Optional[str] = None
    author_verified: bool = False
    author_premium: bool = False
    author_badges: List[str] = []
    content: str
    image: Optional[str] = None
    category: str = "general"
    likes: int = 0
    liked_by: List[str] = []
    replies_count: int = 0
    reposts: int = 0
    pinned: bool = False
    created_at: str

class ReplyCreate(BaseModel):
    content: str

class ReplyResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    post_id: str
    author_id: str
    author_name: str
    author_handle: str
    author_avatar: Optional[str] = None
    content: str
    created_at: str

class MappingCreate(BaseModel):
    name: str
    description: Optional[str] = ""
    category: str = "interior"
    x: float
    y: float
    image: Optional[str] = None
    video_url: Optional[str] = None

class MappingResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    description: str
    category: str
    x: float
    y: float
    author_id: str
    author_name: str
    author_avatar: Optional[str] = None
    image: Optional[str] = None
    video_url: Optional[str] = None
    likes: int = 0
    liked_by: List[str] = []
    created_at: str

class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    bio: Optional[str] = None
    theme_color: Optional[str] = None
    banner: Optional[str] = None
    avatar: Optional[str] = None

# ============== HELPERS ==============

async def create_notification(user_id: str, notif_type: str, from_user_name: str, text: str, link: str = ""):
    """Create a notification for a user."""
    notif = {
        "id": f"notif_{uuid.uuid4().hex[:12]}",
        "user_id": user_id,
        "type": notif_type,
        "from_user": from_user_name,
        "text": text,
        "link": link,
        "read": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.notifications.insert_one(notif)

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode("utf-8"), salt)
    return hashed.decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))

def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
        "type": "access"
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS),
        "type": "refresh"
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_optional_user(request: Request) -> Optional[dict]:
    try:
        return await get_current_user(request)
    except:
        return None

async def require_admin(request: Request) -> dict:
    user = await get_current_user(request)
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

async def require_premium(request: Request) -> dict:
    user = await get_current_user(request)
    if not user.get("is_premium") and user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Premium access required")
    return user

def generate_handle(name: str) -> str:
    base = name.lower().replace(" ", "_")[:15]
    return f"@{base}_{secrets.token_hex(3)}"

# ============== AUTH ENDPOINTS ==============

@api_router.post("/auth/register")
async def register(data: UserCreate):
    email = data.email.lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    user_doc = {
        "id": user_id,
        "email": email,
        "password_hash": hash_password(data.password),
        "name": data.name,
        "handle": generate_handle(data.name),
        "role": "user",
        "is_premium": False,
        "is_verified": False,
        "avatar": None,
        "banner": None,
        "bio": "",
        "theme_color": "#D4AF37",
        "badges": ["member"],
        "stats": {"posts": 0, "mappings": 0, "followers": 0, "likes_received": 0},
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user_doc)
    
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    
    user_doc.pop("password_hash", None)
    user_doc.pop("_id", None)
    
    response = JSONResponse(content=user_doc)
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    return response

@api_router.post("/auth/login")
async def login(data: UserLogin, request: Request):
    email = data.email.lower()
    
    # Check brute force
    ip = request.client.host if request.client else "unknown"
    identifier = f"{ip}:{email}"
    attempts = await db.login_attempts.find_one({"identifier": identifier})
    if attempts and attempts.get("count", 0) >= 5:
        lockout_until = attempts.get("lockout_until")
        if lockout_until:
            if isinstance(lockout_until, str):
                lockout_until = datetime.fromisoformat(lockout_until)
            if lockout_until.tzinfo is None:
                lockout_until = lockout_until.replace(tzinfo=timezone.utc)
            if lockout_until > datetime.now(timezone.utc):
                raise HTTPException(status_code=429, detail="Too many attempts. Try again later.")
    
    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user or not verify_password(data.password, user.get("password_hash", "")):
        # Increment failed attempts
        await db.login_attempts.update_one(
            {"identifier": identifier},
            {
                "$inc": {"count": 1},
                "$set": {"lockout_until": (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()}
            },
            upsert=True
        )
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Clear failed attempts on success
    await db.login_attempts.delete_one({"identifier": identifier})
    
    access_token = create_access_token(user["id"], email)
    refresh_token = create_refresh_token(user["id"])
    
    user.pop("password_hash", None)
    
    response = JSONResponse(content=user)
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    return response

@api_router.post("/auth/logout")
async def logout():
    response = JSONResponse(content={"message": "Logged out"})
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return response

@api_router.get("/auth/me")
async def get_me(user: dict = Depends(get_current_user)):
    return user

@api_router.post("/auth/refresh")
async def refresh_token(request: Request):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        access_token = create_access_token(user["id"], user["email"])
        response = JSONResponse(content={"message": "Token refreshed"})
        response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
        return response
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Refresh token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ============== OAUTH ENDPOINTS ==============

@api_router.post("/auth/oauth/session")
async def oauth_session(request: Request):
    """Exchange Emergent Auth session_id for user session"""
    body = await request.json()
    session_id = body.get("session_id")
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")
    
    # Call Emergent Auth API
    async with httpx.AsyncClient() as client:
        try:
            resp = await client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": session_id}
            )
            if resp.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session")
            data = resp.json()
        except Exception as e:
            logger.error(f"OAuth error: {e}")
            raise HTTPException(status_code=500, detail="OAuth service error")
    
    email = data.get("email", "").lower()
    name = data.get("name", "Google User")
    picture = data.get("picture")
    
    # Find or create user
    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        user = {
            "id": user_id,
            "email": email,
            "password_hash": "",
            "name": name,
            "handle": generate_handle(name),
            "role": "user",
            "is_premium": False,
            "is_verified": True,
            "avatar": picture,
            "banner": None,
            "bio": "",
            "theme_color": "#D4AF37",
            "badges": ["member", "google"],
            "oauth_provider": "google",
            "stats": {"posts": 0, "mappings": 0, "followers": 0, "likes_received": 0},
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(user)
        user.pop("_id", None)
    else:
        # Update avatar if changed
        if picture and picture != user.get("avatar"):
            await db.users.update_one({"email": email}, {"$set": {"avatar": picture}})
            user["avatar"] = picture
    
    user.pop("password_hash", None)
    
    access_token = create_access_token(user["id"], email)
    refresh_token = create_refresh_token(user["id"])
    
    response = JSONResponse(content=user)
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    return response

@api_router.get("/auth/github/url")
async def github_auth_url():
    """Get GitHub OAuth URL - requires GITHUB_CLIENT_ID env var"""
    client_id = os.environ.get("GITHUB_CLIENT_ID")
    if not client_id:
        raise HTTPException(status_code=501, detail="GitHub OAuth not configured")
    state = secrets.token_urlsafe(32)
    await db.oauth_states.insert_one({"state": state, "created_at": datetime.now(timezone.utc).isoformat()})
    redirect_uri = os.environ.get("GITHUB_REDIRECT_URI", "http://localhost:3000/auth/github/callback")
    url = f"https://github.com/login/oauth/authorize?client_id={client_id}&redirect_uri={redirect_uri}&scope=user:email&state={state}"
    return {"url": url}

@api_router.post("/auth/github/callback")
async def github_callback(request: Request):
    """Handle GitHub OAuth callback"""
    body = await request.json()
    code = body.get("code")
    state = body.get("state")
    
    # Verify state
    state_doc = await db.oauth_states.find_one({"state": state})
    if not state_doc:
        raise HTTPException(status_code=400, detail="Invalid state")
    await db.oauth_states.delete_one({"state": state})
    
    client_id = os.environ.get("GITHUB_CLIENT_ID")
    client_secret = os.environ.get("GITHUB_CLIENT_SECRET")
    if not client_id or not client_secret:
        raise HTTPException(status_code=501, detail="GitHub OAuth not configured")
    
    async with httpx.AsyncClient() as http_client:
        # Exchange code for token
        token_resp = await http_client.post(
            "https://github.com/login/oauth/access_token",
            data={"client_id": client_id, "client_secret": client_secret, "code": code},
            headers={"Accept": "application/json"}
        )
        token_data = token_resp.json()
        access_token = token_data.get("access_token")
        
        if not access_token:
            raise HTTPException(status_code=401, detail="Failed to get GitHub token")
        
        # Get user info
        user_resp = await http_client.get(
            "https://api.github.com/user",
            headers={"Authorization": f"Bearer {access_token}"}
        )
        github_user = user_resp.json()
        
        # Get email
        email_resp = await http_client.get(
            "https://api.github.com/user/emails",
            headers={"Authorization": f"Bearer {access_token}"}
        )
        emails = email_resp.json()
        email = next((e["email"] for e in emails if e.get("primary")), github_user.get("email"))
    
    if not email:
        raise HTTPException(status_code=400, detail="Could not get email from GitHub")
    
    email = email.lower()
    name = github_user.get("name") or github_user.get("login")
    avatar = github_user.get("avatar_url")
    
    # Find or create user
    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        user = {
            "id": user_id,
            "email": email,
            "password_hash": "",
            "name": name,
            "handle": generate_handle(name),
            "role": "user",
            "is_premium": False,
            "is_verified": True,
            "avatar": avatar,
            "banner": None,
            "bio": "",
            "theme_color": "#D4AF37",
            "badges": ["member", "github"],
            "oauth_provider": "github",
            "github_username": github_user.get("login"),
            "stats": {"posts": 0, "mappings": 0, "followers": 0, "likes_received": 0},
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(user)
        user.pop("_id", None)
    
    user.pop("password_hash", None)
    
    access_token = create_access_token(user["id"], email)
    refresh_token = create_refresh_token(user["id"])
    
    response = JSONResponse(content=user)
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    return response

@api_router.get("/auth/discord/url")
async def discord_auth_url():
    """Get Discord OAuth URL"""
    client_id = os.environ.get("DISCORD_CLIENT_ID")
    if not client_id:
        raise HTTPException(status_code=501, detail="Discord OAuth not configured")
    state = secrets.token_urlsafe(32)
    await db.oauth_states.insert_one({"state": state, "created_at": datetime.now(timezone.utc).isoformat()})
    redirect_uri = os.environ.get("DISCORD_REDIRECT_URI", "http://localhost:3000/auth/discord/callback")
    url = f"https://discord.com/api/oauth2/authorize?client_id={client_id}&redirect_uri={redirect_uri}&response_type=code&scope=identify%20email&state={state}"
    return {"url": url}

@api_router.post("/auth/discord/callback")
async def discord_callback(request: Request):
    """Handle Discord OAuth callback"""
    body = await request.json()
    code = body.get("code")
    state = body.get("state")
    
    state_doc = await db.oauth_states.find_one({"state": state})
    if not state_doc:
        raise HTTPException(status_code=400, detail="Invalid state")
    await db.oauth_states.delete_one({"state": state})
    
    client_id = os.environ.get("DISCORD_CLIENT_ID")
    client_secret = os.environ.get("DISCORD_CLIENT_SECRET")
    redirect_uri = os.environ.get("DISCORD_REDIRECT_URI")
    if not all([client_id, client_secret, redirect_uri]):
        raise HTTPException(status_code=501, detail="Discord OAuth not configured")
    
    async with httpx.AsyncClient() as http_client:
        token_resp = await http_client.post(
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
        token_data = token_resp.json()
        access_token = token_data.get("access_token")
        
        if not access_token:
            raise HTTPException(status_code=401, detail="Failed to get Discord token")
        
        user_resp = await http_client.get(
            "https://discord.com/api/users/@me",
            headers={"Authorization": f"Bearer {access_token}"}
        )
        discord_user = user_resp.json()
    
    email = discord_user.get("email")
    if not email:
        raise HTTPException(status_code=400, detail="Email not available from Discord")
    
    email = email.lower()
    name = discord_user.get("global_name") or discord_user.get("username")
    avatar = f"https://cdn.discordapp.com/avatars/{discord_user['id']}/{discord_user['avatar']}.png" if discord_user.get("avatar") else None
    
    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        user = {
            "id": user_id,
            "email": email,
            "password_hash": "",
            "name": name,
            "handle": generate_handle(name),
            "role": "user",
            "is_premium": False,
            "is_verified": True,
            "avatar": avatar,
            "banner": None,
            "bio": "",
            "theme_color": "#D4AF37",
            "badges": ["member", "discord"],
            "oauth_provider": "discord",
            "discord_id": discord_user.get("id"),
            "stats": {"posts": 0, "mappings": 0, "followers": 0, "likes_received": 0},
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(user)
        user.pop("_id", None)
    
    user.pop("password_hash", None)
    
    access_token = create_access_token(user["id"], email)
    refresh_token = create_refresh_token(user["id"])
    
    response = JSONResponse(content=user)
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    return response

# ============== USER/PROFILE ENDPOINTS ==============

@api_router.get("/users/{user_id}")
async def get_user(user_id: str):
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

@api_router.put("/users/me")
async def update_profile(data: ProfileUpdate, user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    if update_data:
        await db.users.update_one({"id": user["id"]}, {"$set": update_data})
    updated = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password_hash": 0})
    return updated

@api_router.post("/users/me/avatar")
async def upload_avatar(file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    """Upload user avatar image."""
    contents = await file.read()
    if len(contents) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image trop grande. Max 5MB.")
    
    file_id = f"avatar_{user['id']}_{uuid.uuid4().hex[:8]}"
    path = f"/tmp/{file_id}.png"
    img = Image.open(io.BytesIO(contents))
    img = img.convert('RGB').resize((256, 256), Image.Resampling.LANCZOS)
    img.save(path, 'PNG')
    
    # Store as base64 data URL for simplicity
    buf = io.BytesIO()
    img.save(buf, format='JPEG', quality=80)
    data_url = f"data:image/jpeg;base64,{base64.b64encode(buf.getvalue()).decode()}"
    
    await db.users.update_one({"id": user["id"]}, {"$set": {"avatar": data_url}})
    updated = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password_hash": 0})
    return updated

@api_router.post("/users/me/banner")
async def upload_banner(file: UploadFile = File(...), user: dict = Depends(get_current_user)):
    """Upload user banner image."""
    contents = await file.read()
    if len(contents) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image trop grande. Max 10MB.")
    
    img = Image.open(io.BytesIO(contents))
    img = img.convert('RGB')
    # Resize to banner dimensions
    w, h = img.size
    target_ratio = 3.0
    current_ratio = w / h
    if current_ratio > target_ratio:
        new_w = int(h * target_ratio)
        left = (w - new_w) // 2
        img = img.crop((left, 0, left + new_w, h))
    elif current_ratio < target_ratio:
        new_h = int(w / target_ratio)
        top = (h - new_h) // 2
        img = img.crop((0, top, w, top + new_h))
    img = img.resize((1200, 400), Image.Resampling.LANCZOS)
    
    buf = io.BytesIO()
    img.save(buf, format='JPEG', quality=80)
    data_url = f"data:image/jpeg;base64,{base64.b64encode(buf.getvalue()).decode()}"
    
    await db.users.update_one({"id": user["id"]}, {"$set": {"banner": data_url}})
    updated = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password_hash": 0})
    return updated

# ============== NOTIFICATIONS ==============

@api_router.get("/notifications")
async def get_notifications(user: dict = Depends(get_current_user)):
    notifs = await db.notifications.find(
        {"user_id": user["id"]}, {"_id": 0}
    ).sort("created_at", -1).limit(50).to_list(50)
    return notifs

@api_router.post("/notifications/read-all")
async def mark_all_notifications_read(user: dict = Depends(get_current_user)):
    await db.notifications.update_many(
        {"user_id": user["id"], "read": False},
        {"$set": {"read": True}}
    )
    return {"message": "All notifications marked as read"}

@api_router.get("/notifications/unread-count")
async def get_unread_count(user: dict = Depends(get_current_user)):
    count = await db.notifications.count_documents({"user_id": user["id"], "read": False})
    return {"count": count}

@api_router.post("/users/me/premium")
async def upgrade_to_premium(user: dict = Depends(get_current_user)):
    """Simulate premium upgrade"""
    badges = user.get("badges", [])
    if "premium" not in badges:
        badges.append("premium")
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"is_premium": True, "badges": badges}}
    )
    return {"message": "Upgraded to premium", "is_premium": True}

# ============== FORUM/POSTS ENDPOINTS ==============

@api_router.get("/posts")
async def get_posts(category: Optional[str] = None, limit: int = 50, skip: int = 0):
    query = {}
    if category and category != "all":
        query["category"] = category
    
    posts = await db.posts.find(query, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    return posts

@api_router.get("/posts/search")
async def search_posts(q: str = "", limit: int = 50):
    """Search posts by content or author name"""
    if not q:
        return []
    query = {"$or": [
        {"content": {"$regex": q, "$options": "i"}},
        {"author_name": {"$regex": q, "$options": "i"}}
    ]}
    posts = await db.posts.find(query, {"_id": 0}).sort("created_at", -1).limit(limit).to_list(limit)
    return posts

@api_router.get("/posts/{post_id}")
async def get_post(post_id: str):
    post = await db.posts.find_one({"id": post_id}, {"_id": 0})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    return post

@api_router.post("/posts")
async def create_post(data: PostCreate, user: dict = Depends(get_current_user)):
    if not user.get("is_premium") and user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Seuls les membres Premium peuvent publier.")
    post_id = f"post_{uuid.uuid4().hex[:12]}"
    post = {
        "id": post_id,
        "author_id": user["id"],
        "author_name": user["name"],
        "author_handle": user.get("handle", f"@{user['name'].lower()}"),
        "author_avatar": user.get("avatar"),
        "author_verified": user.get("is_verified", False),
        "author_premium": user.get("is_premium", False),
        "author_badges": user.get("badges", []),
        "content": data.content,
        "image": data.image,
        "category": data.category,
        "likes": 0,
        "liked_by": [],
        "replies_count": 0,
        "reposts": 0,
        "pinned": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.posts.insert_one(post)
    await db.users.update_one({"id": user["id"]}, {"$inc": {"stats.posts": 1}})
    post.pop("_id", None)
    return post

@api_router.post("/posts/{post_id}/like")
async def like_post(post_id: str, user: dict = Depends(get_current_user)):
    post = await db.posts.find_one({"id": post_id})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    liked_by = post.get("liked_by", [])
    if user["id"] in liked_by:
        # Unlike
        liked_by.remove(user["id"])
        await db.posts.update_one({"id": post_id}, {"$set": {"liked_by": liked_by}, "$inc": {"likes": -1}})
        return {"liked": False, "likes": post["likes"] - 1}
    else:
        # Like
        liked_by.append(user["id"])
        await db.posts.update_one({"id": post_id}, {"$set": {"liked_by": liked_by}, "$inc": {"likes": 1}})
        await db.users.update_one({"id": post["author_id"]}, {"$inc": {"stats.likes_received": 1}})
        # Notify author
        if post["author_id"] != user["id"]:
            await create_notification(
                post["author_id"], "like", user["name"],
                "a aimé votre post", f"/forum"
            )
        return {"liked": True, "likes": post["likes"] + 1}

@api_router.delete("/posts/{post_id}")
async def delete_post(post_id: str, user: dict = Depends(get_current_user)):
    post = await db.posts.find_one({"id": post_id})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    if post["author_id"] != user["id"] and user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")
    await db.posts.delete_one({"id": post_id})
    await db.replies.delete_many({"post_id": post_id})
    return {"message": "Post deleted"}

@api_router.post("/posts/{post_id}/repost")
async def repost_post(post_id: str, user: dict = Depends(get_current_user)):
    post = await db.posts.find_one({"id": post_id})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    reposted_by = post.get("reposted_by", [])
    if user["id"] in reposted_by:
        reposted_by.remove(user["id"])
        await db.posts.update_one({"id": post_id}, {"$set": {"reposted_by": reposted_by}, "$inc": {"reposts": -1}})
        return {"reposted": False, "reposts": max(0, post["reposts"] - 1)}
    else:
        reposted_by.append(user["id"])
        await db.posts.update_one({"id": post_id}, {"$set": {"reposted_by": reposted_by}, "$inc": {"reposts": 1}})
        if post["author_id"] != user["id"]:
            await create_notification(
                post["author_id"], "repost", user["name"],
                "a reposté votre post", f"/forum"
            )
        return {"reposted": True, "reposts": post["reposts"] + 1}

# ============== REPLIES ==============

@api_router.get("/posts/{post_id}/replies")
async def get_replies(post_id: str):
    replies = await db.replies.find({"post_id": post_id}, {"_id": 0}).sort("created_at", 1).to_list(100)
    return replies

@api_router.post("/posts/{post_id}/replies")
async def create_reply(post_id: str, data: ReplyCreate, user: dict = Depends(get_current_user)):
    post = await db.posts.find_one({"id": post_id})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    reply_id = f"reply_{uuid.uuid4().hex[:12]}"
    reply = {
        "id": reply_id,
        "post_id": post_id,
        "author_id": user["id"],
        "author_name": user["name"],
        "author_handle": user.get("handle", f"@{user['name'].lower()}"),
        "author_avatar": user.get("avatar"),
        "content": data.content,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.replies.insert_one(reply)
    await db.posts.update_one({"id": post_id}, {"$inc": {"replies_count": 1}})
    reply.pop("_id", None)
    return reply

# ============== MAPPINGS ==============

@api_router.get("/mappings")
async def get_mappings(category: Optional[str] = None, search: Optional[str] = None):
    query = {}
    if category and category != "all":
        query["category"] = category
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}}
        ]
    
    mappings = await db.mappings.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    return mappings

@api_router.get("/mappings/{mapping_id}")
async def get_mapping(mapping_id: str):
    mapping = await db.mappings.find_one({"id": mapping_id}, {"_id": 0})
    if not mapping:
        raise HTTPException(status_code=404, detail="Mapping not found")
    return mapping

@api_router.post("/mappings")
async def create_mapping(data: MappingCreate, user: dict = Depends(require_premium)):
    mapping_id = f"map_{uuid.uuid4().hex[:12]}"
    mapping = {
        "id": mapping_id,
        "name": data.name,
        "description": data.description,
        "category": data.category,
        "x": data.x,
        "y": data.y,
        "author_id": user["id"],
        "author_name": user["name"],
        "author_avatar": user.get("avatar"),
        "image": data.image,
        "video_url": data.video_url,
        "likes": 0,
        "liked_by": [],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.mappings.insert_one(mapping)
    await db.users.update_one({"id": user["id"]}, {"$inc": {"stats.mappings": 1}})
    mapping.pop("_id", None)
    return mapping

@api_router.post("/mappings/{mapping_id}/like")
async def like_mapping(mapping_id: str, user: dict = Depends(get_current_user)):
    mapping = await db.mappings.find_one({"id": mapping_id})
    if not mapping:
        raise HTTPException(status_code=404, detail="Mapping not found")
    
    liked_by = mapping.get("liked_by", [])
    if user["id"] in liked_by:
        liked_by.remove(user["id"])
        await db.mappings.update_one({"id": mapping_id}, {"$set": {"liked_by": liked_by}, "$inc": {"likes": -1}})
        return {"liked": False, "likes": max(0, mapping["likes"] - 1)}
    else:
        liked_by.append(user["id"])
        await db.mappings.update_one({"id": mapping_id}, {"$set": {"liked_by": liked_by}, "$inc": {"likes": 1}})
        return {"liked": True, "likes": mapping["likes"] + 1}

@api_router.delete("/mappings/{mapping_id}")
async def delete_mapping(mapping_id: str, user: dict = Depends(get_current_user)):
    mapping = await db.mappings.find_one({"id": mapping_id})
    if not mapping:
        raise HTTPException(status_code=404, detail="Mapping not found")
    if mapping["author_id"] != user["id"] and user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")
    await db.mappings.delete_one({"id": mapping_id})
    return {"message": "Mapping deleted"}

# ============== PBR TEXTURE CONVERTER ==============

DAILY_CONVERSION_LIMIT = 15

def _img_to_array(img: Image.Image) -> np.ndarray:
    return np.array(img, dtype=np.float64) / 255.0

def _array_to_img(arr: np.ndarray) -> Image.Image:
    arr_clipped = np.clip(arr * 255, 0, 255).astype(np.uint8)
    if arr_clipped.ndim == 2:
        return Image.fromarray(arr_clipped, mode='L')
    return Image.fromarray(arr_clipped, mode='RGB')

def generate_diffuse_map(img: Image.Image) -> Image.Image:
    """Diffuse map: color-corrected base color optimized for FiveM PBR."""
    arr = _img_to_array(img.convert('RGB'))
    # Remove extreme highlights (prevents specular bleed into diffuse)
    luminance = 0.299 * arr[:,:,0] + 0.587 * arr[:,:,1] + 0.114 * arr[:,:,2]
    hot_mask = luminance > 0.85
    for c in range(3):
        arr[:,:,c] = np.where(hot_mask, arr[:,:,c] * 0.75, arr[:,:,c])
    # Gentle contrast enhancement
    mean = arr.mean(axis=(0,1), keepdims=True)
    arr = (arr - mean) * 1.05 + mean
    arr = np.clip(arr, 0, 1)
    # Linear-to-sRGB gamma for FiveM
    arr = np.power(arr, 1.0 / 2.2) 
    arr = np.power(arr, 2.2 * 0.95)  # slight darkening
    return _array_to_img(arr)

def generate_height_map(img: Image.Image) -> Image.Image:
    """Height map: perceptual luminance with enhanced detail."""
    rgb = _img_to_array(img.convert('RGB'))
    # Perceptual luminance
    gray = 0.2126 * rgb[:,:,0] + 0.7152 * rgb[:,:,1] + 0.0722 * rgb[:,:,2]
    # Enhance local contrast for better depth
    blur = ndimage.gaussian_filter(gray, sigma=4)
    detail = gray - blur
    gray = gray + detail * 0.5
    # Full range normalization
    gray = (gray - gray.min()) / (gray.max() - gray.min() + 1e-8)
    # Smooth to remove noise while preserving edges
    gray = ndimage.gaussian_filter(gray, sigma=0.6)
    return Image.fromarray((gray * 255).astype(np.uint8), mode='L')

def generate_normal_map(img: Image.Image, strength: float = 3.0) -> Image.Image:
    """Normal map from height using Sobel operators — strong blue tint."""
    height = np.array(generate_height_map(img), dtype=np.float64) / 255.0
    # Multi-scale approach for better detail
    h_fine = ndimage.gaussian_filter(height, sigma=0.5)
    h_coarse = ndimage.gaussian_filter(height, sigma=2.0)
    h_blend = h_fine * 0.7 + h_coarse * 0.3
    # Sobel gradients with strength
    dx = ndimage.sobel(h_blend, axis=1) * strength
    dy = ndimage.sobel(h_blend, axis=0) * strength
    # Reconstruct normal
    dz = np.ones_like(height)
    length = np.sqrt(dx**2 + dy**2 + dz**2)
    nx = (-dx / length) * 0.5 + 0.5
    ny = (-dy / length) * 0.5 + 0.5
    nz = (dz / length) * 0.5 + 0.5
    # Pack into RGB — R=X, G=Y, B=Z (flat surface = (0.5, 0.5, 1.0) = blue)
    normal = np.stack([nx, ny, nz], axis=-1)
    return _array_to_img(normal)

def generate_specular_map(img: Image.Image, intensity: float = 8.0) -> Image.Image:
    """Specular map: bright = reflective, dark = matte."""
    rgb = _img_to_array(img.convert('RGB'))
    luminance = 0.299 * rgb[:,:,0] + 0.587 * rgb[:,:,1] + 0.114 * rgb[:,:,2]
    local_mean = ndimage.uniform_filter(luminance, size=5)
    local_var = ndimage.uniform_filter((luminance - local_mean)**2, size=5)
    local_var = np.maximum(local_var, 0)
    smoothness = 1.0 - np.clip(np.sqrt(local_var) * 8, 0, 1)
    spec = luminance * 0.6 + smoothness * 0.4
    spec = np.nan_to_num(spec, nan=0.5)
    gamma = max(0.2, 1.0 - (intensity - 1.0) * 0.08)
    spec = np.power(np.clip(spec, 0, 1), gamma)
    spec_range = spec.max() - spec.min()
    if spec_range > 1e-8:
        spec = (spec - spec.min()) / spec_range
    spec_img = Image.fromarray(np.clip(spec * 255, 0, 255).astype(np.uint8), mode='L')
    spec_img = spec_img.filter(ImageFilter.SHARPEN)
    return spec_img

def generate_roughness_map(img: Image.Image) -> Image.Image:
    """Roughness map: high-frequency detail = rough, smooth areas = low roughness."""
    rgb = _img_to_array(img.convert('RGB'))
    gray = 0.299 * rgb[:,:,0] + 0.587 * rgb[:,:,1] + 0.114 * rgb[:,:,2]
    # Edge/texture detection for roughness using Laplacian
    laplacian = ndimage.laplace(gray)
    edge_strength = np.abs(laplacian)
    edge_strength = ndimage.gaussian_filter(edge_strength, sigma=1.5)
    es_range = edge_strength.max() - edge_strength.min()
    if es_range > 1e-8:
        edge_strength = (edge_strength - edge_strength.min()) / es_range
    else:
        edge_strength = np.zeros_like(edge_strength)
    # Base roughness from inverted luminance
    base_rough = 1.0 - gray
    # Combine: textured areas are rougher
    roughness = base_rough * 0.4 + edge_strength * 0.6
    roughness = np.clip(roughness, 0.05, 0.95)
    r_range = roughness.max() - roughness.min()
    if r_range > 1e-8:
        roughness = (roughness - roughness.min()) / r_range
    # Bias towards mid-range roughness (most real surfaces)
    roughness = 0.3 + roughness * 0.5
    return Image.fromarray(np.clip(roughness * 255, 0, 255).astype(np.uint8), mode='L')

def generate_ao_map(img: Image.Image, radius: float = 3.0) -> Image.Image:
    """Ambient Occlusion: multi-scale crevice darkening."""
    gray = np.array(img.convert('L'), dtype=np.float64) / 255.0
    scale_factor = radius / 3.0
    scales = [max(1, int(s * scale_factor)) for s in [2, 4, 8, 16]]
    ao = np.ones_like(gray)
    for sigma in scales:
        blurred = ndimage.gaussian_filter(gray, sigma=sigma)
        diff = gray - blurred
        crevice = np.clip(-diff * 2, 0, 1)
        ao *= (1.0 - crevice * 0.3)
    ao = np.clip(ao, 0, 1)
    ao = np.power(ao, 0.6)
    ao = 0.3 + ao * 0.7
    return Image.fromarray((ao * 255).astype(np.uint8), mode='L')

def generate_metallic_map(img: Image.Image, bias: float = 3.0) -> Image.Image:
    """Metallic map: mostly BLACK. Only truly metallic-looking areas are bright."""
    rgb = _img_to_array(img.convert('RGB'))
    r, g, b = rgb[:,:,0], rgb[:,:,1], rgb[:,:,2]
    max_c = np.maximum(np.maximum(r, g), b)
    min_c = np.minimum(np.minimum(r, g), b)
    saturation = (max_c - min_c) / (max_c + 1e-8)
    luminance = 0.299 * r + 0.587 * g + 0.114 * b
    metal_score = (1.0 - saturation) * luminance
    # Bias adjusts threshold: higher bias = more metal detected
    threshold = max(0.2, 0.8 - (bias - 1.0) * 0.06)
    metallic = np.where(metal_score > threshold,
                        (metal_score - threshold) / (1.0 - threshold),
                        0)
    metallic = np.power(metallic, max(0.5, 3.0 - bias * 0.25))
    metallic = np.clip(metallic, 0, 1)
    return Image.fromarray((metallic * 255).astype(np.uint8), mode='L')

def generate_emissive_map(img: Image.Image) -> Image.Image:
    """Emissive map: MOSTLY BLACK. Only extremely bright/saturated spots glow."""
    rgb = _img_to_array(img.convert('RGB'))
    luminance = 0.299 * rgb[:,:,0] + 0.587 * rgb[:,:,1] + 0.114 * rgb[:,:,2]
    max_c = np.maximum(np.maximum(rgb[:,:,0], rgb[:,:,1]), rgb[:,:,2])
    min_c = np.minimum(np.minimum(rgb[:,:,0], rgb[:,:,1]), rgb[:,:,2])
    saturation = (max_c - min_c) / (max_c + 1e-8)
    # Emissive = very bright OR highly saturated+bright (neon, lights, screens)
    bright_mask = luminance > 0.85
    saturated_bright = (saturation > 0.5) & (luminance > 0.6)
    emissive_mask = bright_mask | saturated_bright
    # Soft falloff from mask
    emissive = np.where(emissive_mask, luminance, 0)
    # Blur slightly for glow effect
    emissive = ndimage.gaussian_filter(emissive, sigma=1.5)
    # Re-threshold to keep it mostly black
    emissive = np.where(emissive > 0.15, emissive, 0)
    emissive = np.clip(emissive, 0, 1)
    return Image.fromarray((emissive * 255).astype(np.uint8), mode='L')

PBR_GENERATORS = {
    'diffuse': generate_diffuse_map,
    'normal': generate_normal_map,
    'specular': generate_specular_map,
    'roughness': generate_roughness_map,
    'ao': generate_ao_map,
    'metallic': generate_metallic_map,
    'emissive': generate_emissive_map,
    'height': generate_height_map,
}

PBR_SUFFIXES = {
    'diffuse': '_d', 'normal': '_n', 'specular': '_s', 'roughness': '_r',
    'ao': '_ao', 'metallic': '_m', 'emissive': '_e', 'height': '_h',
}

def save_as_dds(img: Image.Image, path: str):
    """Save image as uncompressed DDS (A8R8G8B8) for FiveM compatibility."""
    if img.mode == 'L':
        img = img.convert('RGBA')
    elif img.mode == 'RGB':
        img = img.convert('RGBA')
    w, h = img.size
    pixels = img.tobytes()
    # DDS Header
    header = bytearray(128)
    struct.pack_into('<I', header, 0, 0x20534444)  # 'DDS '
    struct.pack_into('<I', header, 4, 124)  # header size
    struct.pack_into('<I', header, 8, 0x1 | 0x2 | 0x4 | 0x1000)  # flags: CAPS|HEIGHT|WIDTH|PIXELFORMAT
    struct.pack_into('<I', header, 12, h)
    struct.pack_into('<I', header, 16, w)
    struct.pack_into('<I', header, 20, w * 4)  # pitch
    struct.pack_into('<I', header, 76, 32)  # pixel format size
    struct.pack_into('<I', header, 80, 0x41)  # DDPF_ALPHAPIXELS | DDPF_RGB
    struct.pack_into('<I', header, 88, 32)  # bits per pixel
    struct.pack_into('<I', header, 92, 0x00FF0000)  # R mask
    struct.pack_into('<I', header, 96, 0x0000FF00)  # G mask
    struct.pack_into('<I', header, 100, 0x000000FF)  # B mask
    struct.pack_into('<I', header, 104, 0xFF000000)  # A mask
    struct.pack_into('<I', header, 108, 0x1000)  # caps: TEXTURE
    # Convert RGBA to BGRA for DDS
    rgba = np.frombuffer(pixels, dtype=np.uint8).reshape(-1, 4)
    bgra = rgba[:, [2, 1, 0, 3]].tobytes()
    with open(path, 'wb') as f:
        f.write(bytes(header))
        f.write(bgra)

@api_router.post("/converter/generate-pbr")
async def generate_pbr_maps(
    file: UploadFile = File(...),
    maps: str = Form("diffuse,normal"),
    resolution: str = Form("1024"),
    output_format: str = Form("PNG"),
    bump_strength: str = Form("6"),
    spec_intensity: str = Form("8"),
    ao_radius: str = Form("3"),
    metallic_bias: str = Form("3"),
    request: Request = None
):
    """Generate real PBR maps from uploaded texture. Requires authentication."""
    # Require authentication
    user = await get_optional_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Connectez-vous pour utiliser le convertisseur.")
    user_id = user["id"]
    is_premium = user.get("is_premium", False)
    is_admin = user.get("role") == "admin"

    if not is_premium and not is_admin:
        today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
        today_count = await db.conversions.count_documents({
            "user_id": user_id,
            "created_at": {"$gte": today_start}
        })
        if today_count >= DAILY_CONVERSION_LIMIT:
            raise HTTPException(
                status_code=429,
                detail=f"Limite quotidienne atteinte ({DAILY_CONVERSION_LIMIT}/jour). Passez Premium pour des conversions illimitees."
            )

    # Validate file
    allowed_types = ["image/png", "image/jpeg", "image/jpg", "image/webp"]
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Format non supporté. Utilisez PNG, JPG ou WEBP.")

    contents = await file.read()
    if len(contents) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Fichier trop volumineux. Maximum 10MB.")

    selected_maps = [m.strip() for m in maps.split(",") if m.strip() in PBR_GENERATORS]
    if not selected_maps:
        raise HTTPException(status_code=400, detail="Aucune map valide sélectionnée.")

    res = int(resolution)
    if res not in [256, 512, 1024, 2048]:
        raise HTTPException(status_code=400, detail="Résolution invalide.")

    # Process image
    try:
        src_img = Image.open(io.BytesIO(contents))
        if src_img.mode == 'RGBA':
            bg = Image.new('RGB', src_img.size, (128, 128, 128))
            bg.paste(src_img, mask=src_img.split()[3])
            src_img = bg
        elif src_img.mode != 'RGB':
            src_img = src_img.convert('RGB')

        # Resize
        src_img = src_img.resize((res, res), Image.Resampling.LANCZOS)

        # Generate each map
        batch_id = f"pbr_{uuid.uuid4().hex[:12]}"
        output_dir = f"/tmp/{batch_id}"
        os.makedirs(output_dir, exist_ok=True)

        # Parse parameters
        p_bump = max(1, min(10, int(bump_strength)))
        p_spec = max(1, min(10, int(spec_intensity)))
        p_ao = max(1, min(10, int(ao_radius)))
        p_metal = max(1, min(10, int(metallic_bias)))

        results = []
        base_name = file.filename.rsplit('.', 1)[0] if '.' in file.filename else file.filename
        is_dds = output_format.upper() == "DDS"
        file_ext = "dds" if is_dds else "png"

        for map_type in selected_maps:
            # Apply parameters per map type
            if map_type == 'normal':
                generated = generate_normal_map(src_img, strength=p_bump * 0.6)
            elif map_type == 'specular':
                generated = generate_specular_map(src_img, intensity=float(p_spec))
            elif map_type == 'ao':
                generated = generate_ao_map(src_img, radius=float(p_ao))
            elif map_type == 'metallic':
                generated = generate_metallic_map(src_img, bias=float(p_metal))
            else:
                generator = PBR_GENERATORS[map_type]
                generated = generator(src_img)

            if generated.size != (res, res):
                generated = generated.resize((res, res), Image.Resampling.LANCZOS)

            suffix = PBR_SUFFIXES[map_type]
            out_filename = f"{base_name}{suffix}.{file_ext}"
            out_path = os.path.join(output_dir, out_filename)

            if is_dds:
                save_as_dds(generated, out_path)
            else:
                generated.save(out_path, format='PNG')

            # Generate base64 preview (small thumbnail)
            preview_img = generated.resize((256, 256), Image.Resampling.LANCZOS)
            if preview_img.mode == 'L':
                preview_img = preview_img.convert('RGB')
            buf = io.BytesIO()
            preview_img.save(buf, format='JPEG', quality=75)
            preview_b64 = base64.b64encode(buf.getvalue()).decode('utf-8')

            results.append({
                "map_type": map_type,
                "filename": out_filename,
                "preview": f"data:image/jpeg;base64,{preview_b64}",
            })

        # Log conversion
        await db.conversions.insert_one({
            "user_id": user_id,
            "batch_id": batch_id,
            "maps": selected_maps,
            "resolution": res,
            "created_at": datetime.now(timezone.utc).isoformat()
        })

        # Get remaining conversions
        remaining = None
        if not is_premium and not is_admin:
            today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
            today_count = await db.conversions.count_documents({
                "user_id": user_id,
                "created_at": {"$gte": today_start}
            })
            remaining = max(0, DAILY_CONVERSION_LIMIT - today_count)

        return {
            "batch_id": batch_id,
            "maps": results,
            "resolution": res,
            "remaining_today": remaining
        }

    except Exception as e:
        logger.error(f"PBR generation error: {e}")
        raise HTTPException(status_code=500, detail=f"Erreur de génération: {str(e)}")

@api_router.get("/converter/download/{batch_id}/{filename}")
async def download_single_map(batch_id: str, filename: str):
    """Download a single generated PBR map."""
    file_path = f"/tmp/{batch_id}/{filename}"
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Fichier non trouvé")

    async with aiofiles.open(file_path, 'rb') as f:
        content = await f.read()

    return StreamingResponse(
        io.BytesIO(content),
        media_type="image/png",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@api_router.get("/converter/download-zip/{batch_id}")
async def download_zip(batch_id: str):
    """Download all generated maps as a ZIP."""
    output_dir = f"/tmp/{batch_id}"
    if not os.path.exists(output_dir):
        raise HTTPException(status_code=404, detail="Batch non trouvé")

    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zf:
        for fname in os.listdir(output_dir):
            fpath = os.path.join(output_dir, fname)
            if os.path.isfile(fpath):
                zf.write(fpath, fname)

    zip_buffer.seek(0)
    return StreamingResponse(
        zip_buffer,
        media_type="application/zip",
        headers={"Content-Disposition": f"attachment; filename=FiveSurface_PBR_{batch_id}.zip"}
    )

@api_router.get("/converter/remaining")
async def get_remaining_conversions(request: Request):
    """Get remaining daily conversions for current user."""
    user = await get_optional_user(request)
    user_id = user["id"] if user else (request.client.host if request.client else "anonymous")
    is_premium = user.get("is_premium", False) if user else False
    is_admin = user.get("role") == "admin" if user else False

    if is_premium or is_admin:
        return {"remaining": None, "limit": None, "is_premium": True}

    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
    today_count = await db.conversions.count_documents({
        "user_id": user_id,
        "created_at": {"$gte": today_start}
    })
    return {
        "remaining": max(0, DAILY_CONVERSION_LIMIT - today_count),
        "limit": DAILY_CONVERSION_LIMIT,
        "is_premium": False
    }

# ============== ADMIN ENDPOINTS ==============

@api_router.get("/admin/users")
async def admin_get_users(user: dict = Depends(require_admin), limit: int = 100, skip: int = 0):
    users = await db.users.find({}, {"_id": 0, "password_hash": 0}).skip(skip).limit(limit).to_list(limit)
    total = await db.users.count_documents({})
    return {"users": users, "total": total}

@api_router.put("/admin/users/{user_id}")
async def admin_update_user(user_id: str, request: Request, admin: dict = Depends(require_admin)):
    body = await request.json()
    allowed_fields = ["role", "is_premium", "is_verified", "badges"]
    update_data = {k: v for k, v in body.items() if k in allowed_fields}
    if update_data:
        await db.users.update_one({"id": user_id}, {"$set": update_data})
    updated = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    return updated

@api_router.delete("/admin/users/{user_id}")
async def admin_delete_user(user_id: str, admin: dict = Depends(require_admin)):
    if user_id == admin["id"]:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
    result = await db.users.delete_one({"id": user_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    # Also delete user's content
    await db.posts.delete_many({"author_id": user_id})
    await db.mappings.delete_many({"author_id": user_id})
    return {"message": "User deleted"}

@api_router.get("/admin/posts")
async def admin_get_posts(user: dict = Depends(require_admin), limit: int = 100, skip: int = 0):
    posts = await db.posts.find({}, {"_id": 0}).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    total = await db.posts.count_documents({})
    return {"posts": posts, "total": total}

@api_router.put("/admin/posts/{post_id}/pin")
async def admin_pin_post(post_id: str, admin: dict = Depends(require_admin)):
    post = await db.posts.find_one({"id": post_id})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    new_pinned = not post.get("pinned", False)
    await db.posts.update_one({"id": post_id}, {"$set": {"pinned": new_pinned}})
    return {"pinned": new_pinned}

@api_router.get("/admin/stats")
async def admin_get_stats(admin: dict = Depends(require_admin)):
    users_count = await db.users.count_documents({})
    posts_count = await db.posts.count_documents({})
    mappings_count = await db.mappings.count_documents({})
    premium_count = await db.users.count_documents({"is_premium": True})
    return {
        "users": users_count,
        "posts": posts_count,
        "mappings": mappings_count,
        "premium_users": premium_count
    }

# ============== BADGES ==============

BADGES_CONFIG = {
    "member": {"label": "Membre", "icon": "User", "color": "gray"},
    "premium": {"label": "Premium", "icon": "Crown", "color": "gold"},
    "verified": {"label": "Vérifié", "icon": "BadgeCheck", "color": "blue"},
    "admin": {"label": "Admin", "icon": "Shield", "color": "red"},
    "creator": {"label": "Créateur", "icon": "Palette", "color": "purple"},
    "mapper": {"label": "Mappeur", "icon": "Map", "color": "green"},
    "google": {"label": "Google", "icon": "Chrome", "color": "red"},
    "github": {"label": "GitHub", "icon": "Github", "color": "gray"},
    "discord": {"label": "Discord", "icon": "MessageCircle", "color": "indigo"},
    "veteran": {"label": "Vétéran", "icon": "Award", "color": "amber"},
    "contributor": {"label": "Contributeur", "icon": "Heart", "color": "pink"}
}

@api_router.get("/badges")
async def get_badges():
    return BADGES_CONFIG

# ============== ROOT ==============

@api_router.get("/")
async def root():
    return {"message": "FiveSurface API v1.0", "status": "running"}

@api_router.get("/health")
async def health():
    return {"status": "healthy"}

# Include the router
app.include_router(api_router)

# CORS
frontend_url = os.environ.get('FRONTEND_URL', os.environ.get('CORS_ORIGINS', '*'))
if frontend_url == '*':
    origins = ["*"]
else:
    origins = frontend_url.split(',')

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Startup event
@app.on_event("startup")
async def startup():
    # Create indexes
    await db.users.create_index("email", unique=True)
    await db.users.create_index("id", unique=True)
    await db.posts.create_index("id", unique=True)
    await db.posts.create_index("author_id")
    await db.mappings.create_index("id", unique=True)
    await db.login_attempts.create_index("identifier")
    await db.conversions.create_index("user_id")
    await db.conversions.create_index("created_at")
    
    # Seed admin
    existing = await db.users.find_one({"email": ADMIN_EMAIL.lower()})
    if not existing:
        admin_id = f"user_{uuid.uuid4().hex[:12]}"
        admin_doc = {
            "id": admin_id,
            "email": ADMIN_EMAIL.lower(),
            "password_hash": hash_password(ADMIN_PASSWORD),
            "name": "Admin",
            "handle": "@admin",
            "role": "admin",
            "is_premium": True,
            "is_verified": True,
            "avatar": None,
            "banner": None,
            "bio": "Platform Administrator",
            "theme_color": "#D4AF37",
            "badges": ["admin", "premium", "verified", "veteran"],
            "stats": {"posts": 0, "mappings": 0, "followers": 0, "likes_received": 0},
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(admin_doc)
        logger.info(f"Admin user created: {ADMIN_EMAIL}")
    elif not verify_password(ADMIN_PASSWORD, existing.get("password_hash", "")):
        await db.users.update_one(
            {"email": ADMIN_EMAIL.lower()},
            {"$set": {"password_hash": hash_password(ADMIN_PASSWORD)}}
        )
        logger.info("Admin password updated")
    
    # Seed some demo data if empty
    posts_count = await db.posts.count_documents({})
    if posts_count == 0:
        demo_posts = [
            {
                "id": f"post_{uuid.uuid4().hex[:12]}",
                "author_id": "demo",
                "author_name": "FiveSurface",
                "author_handle": "@fivesurface",
                "author_avatar": None,
                "author_verified": True,
                "author_premium": True,
                "author_badges": ["verified", "premium"],
                "content": "Bienvenue sur FiveSurface! La plateforme de création et partage d'assets pour FiveM.",
                "image": None,
                "category": "news",
                "likes": 42,
                "liked_by": [],
                "replies_count": 5,
                "reposts": 12,
                "pinned": True,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
        ]
        await db.posts.insert_many(demo_posts)
    
    mappings_count = await db.mappings.count_documents({})
    if mappings_count == 0:
        demo_mappings = [
            {
                "id": f"map_{uuid.uuid4().hex[:12]}",
                "name": "Legion Square",
                "description": "Centre de Los Santos",
                "category": "landmark",
                "x": 195,
                "y": 574,
                "author_id": "demo",
                "author_name": "FiveSurface",
                "author_avatar": None,
                "image": None,
                "likes": 24,
                "created_at": datetime.now(timezone.utc).isoformat()
            },
            {
                "id": f"map_{uuid.uuid4().hex[:12]}",
                "name": "Del Perro Pier",
                "description": "Jetée avec grande roue",
                "category": "landmark",
                "x": 62,
                "y": 564,
                "author_id": "demo",
                "author_name": "FiveSurface",
                "author_avatar": None,
                "image": None,
                "likes": 18,
                "created_at": datetime.now(timezone.utc).isoformat()
            },
            {
                "id": f"map_{uuid.uuid4().hex[:12]}",
                "name": "LSIA Airport",
                "description": "Aéroport international",
                "category": "infrastructure",
                "x": 116,
                "y": 670,
                "author_id": "demo",
                "author_name": "FiveSurface",
                "author_avatar": None,
                "image": None,
                "likes": 31,
                "created_at": datetime.now(timezone.utc).isoformat()
            },
            {
                "id": f"map_{uuid.uuid4().hex[:12]}",
                "name": "Vinewood Sign",
                "description": "Panneau iconique de Vinewood",
                "category": "landmark",
                "x": 230,
                "y": 430,
                "author_id": "demo",
                "author_name": "FiveSurface",
                "author_avatar": None,
                "image": None,
                "likes": 45,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
        ]
        await db.mappings.insert_many(demo_mappings)
    
    logger.info("FiveSurface API started successfully")

@app.on_event("shutdown")
async def shutdown():
    client.close()

# ============== PARTNERS ==============

class PartnerCreate(BaseModel):
    name: str
    description: str
    image_url: Optional[str] = None
    link: Optional[str] = None
    active: bool = True

@api_router.get("/partners")
async def get_partners():
    partners = await db.partners.find({"active": True}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return partners

@api_router.get("/partners/featured")
async def get_featured_partner():
    """Get a random active partner for popup notification."""
    partners = await db.partners.find({"active": True}, {"_id": 0}).to_list(100)
    if not partners:
        return None
    import random
    return random.choice(partners)

@api_router.post("/admin/partners")
async def create_partner(data: PartnerCreate, user: dict = Depends(require_admin)):
    partner = {
        "id": f"partner_{uuid.uuid4().hex[:12]}",
        "name": data.name,
        "description": data.description,
        "image_url": data.image_url,
        "link": data.link,
        "active": data.active,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.partners.insert_one(partner)
    partner.pop("_id", None)
    return partner

@api_router.get("/admin/partners")
async def admin_get_partners(user: dict = Depends(require_admin)):
    partners = await db.partners.find({}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return partners

@api_router.put("/admin/partners/{partner_id}")
async def update_partner(partner_id: str, data: PartnerCreate, user: dict = Depends(require_admin)):
    update = {k: v for k, v in data.model_dump().items() if v is not None}
    await db.partners.update_one({"id": partner_id}, {"$set": update})
    updated = await db.partners.find_one({"id": partner_id}, {"_id": 0})
    return updated

@api_router.delete("/admin/partners/{partner_id}")
async def delete_partner(partner_id: str, user: dict = Depends(require_admin)):
    await db.partners.delete_one({"id": partner_id})
    return {"message": "Partner deleted"}

# ============== ADMIN MAPPINGS ==============

@api_router.get("/admin/mappings")
async def admin_get_mappings(user: dict = Depends(require_admin)):
    mappings = await db.mappings.find({}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return {"mappings": mappings}

@api_router.delete("/admin/mappings/{mapping_id}")
async def admin_delete_mapping(mapping_id: str, user: dict = Depends(require_admin)):
    await db.mappings.delete_one({"id": mapping_id})
    return {"message": "Mapping deleted"}

@api_router.put("/admin/mappings/{mapping_id}")
async def admin_update_mapping(mapping_id: str, data: dict = Body(...), user: dict = Depends(require_admin)):
    allowed = {"name", "description", "category", "x", "y", "video_url"}
    update = {k: v for k, v in data.items() if k in allowed}
    if update:
        await db.mappings.update_one({"id": mapping_id}, {"$set": update})
    updated = await db.mappings.find_one({"id": mapping_id}, {"_id": 0})
    return updated
