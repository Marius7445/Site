# FiveSurface - PRD (Product Requirements Document)

## Problem Statement
Créer "FiveSurface", une plateforme web complète dédiée à la création, optimisation, conversion, gestion et partage de textures pour FiveM / GTA V (Sollumz).

## Core Tech Stack
- **Frontend**: React 19 + TailwindCSS + Framer Motion + React Three Fiber (Three.js)
- **Backend**: FastAPI + MongoDB (pymongo)
- **Auth**: JWT (Bearer token in localStorage)
- **3D**: React Three Fiber v9 + Three.js 0.183

## What's Been Implemented

### Authentication System
- JWT login/register with Bearer tokens
- Admin account: adminbyyurofrfr@thyro.eu
- OAuth endpoints (Discord, GitHub, Google) - playbook fetched, needs full e2e verification

### Pages
1. **HomePage** - Landing page with glassmorphism UI, stats, features
2. **3D Los Santos Satellite Map** (`/map`) - Interactive GTA V satellite map with:
   - Real GTA V satellite image as texture
   - 15 clickable location pins with zone colors
   - Smooth camera zoom animations on location select
   - Canvas-based minimap
   - Zoom in/out/reset controls
   - Destinations panel
   - Mouse drag to pan, scroll to zoom
3. **PBR & DDS Converter** (`/converter`) - Generates Normal, Specular, Diffuse, Roughness, AO maps:
   - Drag & drop upload zone
   - Step-by-step progress (Upload > PBR Maps > DDS > Done)
   - PBR map preview thumbnails
   - DDS conversion (DXT1/DXT5)
   - Export individual maps or ZIP bundle
4. **Forum** (`/forum`) - 5 categories, posts, comments
5. **Studio** (`/studio`) - Texture editor
6. **Explore** (`/explore`) - Browse textures
7. **Admin Panel** (`/admin`) - User management, stats
8. **Profile** - User profiles
9. **Auth Pages** - Login, Register, OAuth callback

### Backend API Endpoints
- Auth: `/api/auth/login`, `/api/auth/register`
- Users: `/api/users/me`, `/api/users` (admin)
- Textures: upload, generate-pbr, convert-dds, download-dds, export-zip, file serving
- Forum: categories, posts, comments
- Stats, Rankings, Notifications, Folders

### Design System
- Dark mode with glassmorphism
- Color scheme: Gold (#B7A486), Cream (#FFE9C5), Dark backgrounds
- Premium Apple-like + gaming aesthetic
- Phosphor icons

## Technical Notes
- `DISABLE_NEW_JSX_TRANSFORM=true` in frontend/.env to fix R3F v9 + React 19 compatibility
- Three.js elements in LosSantosMapPage use `React.createElement()` to avoid JSX debug props leaking into R3F reconciler
- GTA V satellite map image at `/public/los_santos_map.png`

## Remaining / Backlog

### P1
- Full OAuth verification (Discord, Google, GitHub end-to-end)
- User Profiles customization for Premium users (colors, bio, banner)
- Drag & Drop upload verification (actual file processing)

### P2
- DDS conversion validation (WASM or server-side, DXT1/DXT5 output)
- ZIP export of full project for download
- Premium tier payment integration

### P3
- Real-time notifications
- Texture search and filtering improvements
- Performance optimization for large texture libraries
