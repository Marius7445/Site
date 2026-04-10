from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, UploadFile, File, Form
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
from PIL import Image
import aiofiles
import json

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
    likes: int = 0
    created_at: str

class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    bio: Optional[str] = None
    theme_color: Optional[str] = None
    banner: Optional[str] = None
    avatar: Optional[str] = None

# ============== HELPERS ==============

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

@api_router.get("/posts/{post_id}")
async def get_post(post_id: str):
    post = await db.posts.find_one({"id": post_id}, {"_id": 0})
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    return post

@api_router.post("/posts")
async def create_post(data: PostCreate, user: dict = Depends(get_current_user)):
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
        "likes": 0,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.mappings.insert_one(mapping)
    await db.users.update_one({"id": user["id"]}, {"$inc": {"stats.mappings": 1}})
    mapping.pop("_id", None)
    return mapping

@api_router.delete("/mappings/{mapping_id}")
async def delete_mapping(mapping_id: str, user: dict = Depends(get_current_user)):
    mapping = await db.mappings.find_one({"id": mapping_id})
    if not mapping:
        raise HTTPException(status_code=404, detail="Mapping not found")
    if mapping["author_id"] != user["id"] and user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")
    await db.mappings.delete_one({"id": mapping_id})
    return {"message": "Mapping deleted"}

# ============== DDS CONVERTER ==============

@api_router.post("/converter/upload")
async def upload_for_conversion(file: UploadFile = File(...)):
    """Upload image for DDS conversion"""
    allowed_types = ["image/png", "image/jpeg", "image/jpg", "image/webp"]
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="Invalid file type. Allowed: PNG, JPG, WEBP")
    
    # Max 10MB
    max_size = 10 * 1024 * 1024
    contents = await file.read()
    if len(contents) > max_size:
        raise HTTPException(status_code=400, detail="File too large. Max 10MB")
    
    # Save temporarily
    file_id = f"upload_{uuid.uuid4().hex[:12]}"
    temp_path = f"/tmp/{file_id}_{file.filename}"
    
    async with aiofiles.open(temp_path, 'wb') as f:
        await f.write(contents)
    
    return {
        "file_id": file_id,
        "filename": file.filename,
        "size": len(contents),
        "temp_path": temp_path
    }

@api_router.post("/converter/convert")
async def convert_to_dds(
    file_id: str = Form(...),
    format: str = Form("DXT5"),
    resolution: str = Form("1024"),
    mipmaps: bool = Form(True)
):
    """Convert uploaded image to DDS format"""
    # Find temp file
    import glob
    matches = glob.glob(f"/tmp/{file_id}_*")
    if not matches:
        raise HTTPException(status_code=404, detail="Upload not found")
    
    temp_path = matches[0]
    output_filename = temp_path.rsplit('.', 1)[0] + ".dds"
    
    try:
        # Use Pillow for basic conversion
        img = Image.open(temp_path)
        
        # Resize if needed
        res = int(resolution)
        if img.width != res or img.height != res:
            img = img.resize((res, res), Image.Resampling.LANCZOS)
        
        # Convert to RGBA
        if img.mode != 'RGBA':
            img = img.convert('RGBA')
        
        # Save as DDS (Pillow supports basic DDS)
        img.save(output_filename, format='DDS')
        
        # Read the converted file
        async with aiofiles.open(output_filename, 'rb') as f:
            dds_content = await f.read()
        
        # Clean up
        os.remove(temp_path)
        os.remove(output_filename)
        
        return StreamingResponse(
            io.BytesIO(dds_content),
            media_type="application/octet-stream",
            headers={"Content-Disposition": f"attachment; filename={file_id}.dds"}
        )
    except Exception as e:
        logger.error(f"Conversion error: {e}")
        # Clean up on error
        if os.path.exists(temp_path):
            os.remove(temp_path)
        raise HTTPException(status_code=500, detail=f"Conversion failed: {str(e)}")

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
