# FiveSurface - PRD

## Problem Statement
Redesign and build a modern, Apple-style platform for GTA V / FiveM creators called "FiveSurface". Key features include:
- A functional DDS/PBR texture converter (Diffuse, Specular, Normal, Roughness, AO, Metallic, Emissive, Height)
- An interactive Los Santos map (Explorer) with placeable mapping pins
- A modern Forum (Twitter-like)
- Authentication (JWT + Google OAuth)
- Premium features (custom profiles, badges) and Admin panel
- 10/day conversion limit for non-premium users

## User Persona
French-speaking GTA V / FiveM creators who need tools for texture conversion, map exploration, and community interaction.

## Tech Stack
- Frontend: React.js, Tailwind CSS, Shadcn/UI
- Backend: FastAPI (Python), MongoDB (Motor)
- Image Processing: NumPy, SciPy, Pillow
- Auth: JWT (httpOnly cookies) + Emergent Google OAuth

## Core Architecture
```
/app/
├── backend/
│   ├── server.py          # All API endpoints
│   ├── requirements.txt
│   └── .env
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── layout/Header.js
│   │   │   └── ui/Icons.js
│   │   ├── context/AuthContext.js
│   │   ├── pages/
│   │   │   ├── Home.js, Auth.js, Explorer.js, Forum.js
│   │   │   ├── Converter.js, Profile.js, Admin.js
│   │   └── App.js
│   └── tailwind.config.js
```

## What's Implemented (as of Feb 2026)

### Completed Features
1. **Full Apple-style UI** - Home, Forum, Explorer, Converter, Auth, Profile, Admin pages
2. **Real PBR Texture Converter** (WORKING)
   - Backend generates actual maps using NumPy/SciPy/Pillow algorithms
   - Diffuse, Normal, Specular, Roughness, AO, Metallic, Emissive, Height
   - Base64 preview thumbnails + file download (single + ZIP)
   - Daily limit: 10/day for non-premium, unlimited for premium
3. **Forum with persistent interactions** (WORKING)
   - Create/delete posts, Like (toggle, persisted), Repost (toggle, persisted)
   - Replies, Search, Pinned posts
4. **Explorer Map** (WORKING)
   - Los Santos interactive map with zoom/pan
   - Pin placement, category filtering, grid/map views
   - Mapping likes persisted in DB
   - YouTube video embed support in mapping modal
5. **Auth System** (WORKING)
   - JWT login/register with httpOnly cookies
   - Google OAuth via Emergent Auth
   - Brute force protection, token refresh
6. **Admin Panel** - User management, post management, stats
7. **Premium System** - Upgrade, badges, unlimited conversions

## API Endpoints
- `POST /api/converter/generate-pbr` - Generate PBR maps
- `GET /api/converter/download/{batch_id}/{filename}` - Download single map
- `GET /api/converter/download-zip/{batch_id}` - Download all as ZIP
- `GET /api/converter/remaining` - Check daily limit
- `POST /api/posts/{id}/like` - Toggle like (persisted)
- `POST /api/posts/{id}/repost` - Toggle repost (persisted)
- `POST /api/mappings/{id}/like` - Toggle mapping like (persisted)

## P0 Issues (Resolved)
- [x] Mocked PBR conversion → Real algorithms implemented
- [x] Forum likes/reposts not persisting → API wired up
- [x] Explorer likes not persisting → API wired up
- [x] YouTube videos not working → Embed support added

## Backlog / Future Tasks
- **P1**: 3D Los Santos Map (Three.js / React Three Fiber)
- **P1**: Verify full OAuth flow (GitHub, Discord)
- **P1**: Map pin placement UX improvement (easier click-to-place)
- **P2**: MySQL/MariaDB migration
- **P2**: Full premium features (custom profiles, advanced badges)
- **P2**: Static HTML/CSS/JS export update
