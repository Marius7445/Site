# FiveSurface - PRD

## Problem Statement
Modern platform for GTA V / FiveM creators: PBR texture converter, interactive Los Santos map, Twitter-like forum, auth, premium features, admin panel.

## Tech Stack
React.js + Tailwind CSS + Outfit/Manrope fonts | FastAPI + MongoDB | NumPy/SciPy/Pillow for PBR

## What's Implemented

### Phase 1 - Core (DONE)
- **PBR Texture Converter**: 8 real maps (Diffuse, Normal, Specular, Roughness, AO, Metallic, Emissive, Height)
  - Parameter sliders: Bump strength, Spec intensity, AO radius, Metallic bias
  - Output formats: PNG + DDS (A8R8G8B8 uncompressed, FiveM compatible)
  - SollumZ naming convention (_d, _n, _s, _r, _ao, _m, _e, _h)
  - 10/day limit for non-premium, unlimited for premium
  - File info display (dimensions, size, name)
  - Single download + ZIP export
- **Forum** (cfx.re style): Create/delete posts, likes/reposts (persisted), replies, search, tabs (Pour toi/Suivis/Top), bookmarks
- **Explorer**: Los Santos map, click-to-place pin placement, category dropdown, YouTube video embed, mapping likes
- **Auth**: JWT (httpOnly cookies) + Google OAuth, brute force protection
- **Profile**: Edit name/bio/theme, avatar upload, banner upload (premium)
- **Notifications**: Real (DB-backed) — likes, reposts. Unread count. Mark all read.
- **Admin**: User/post management, stats
- **UI**: Cinematic dark theme, Outfit headings, Manrope body, glassmorphic cards, green accent (#10b981) for converter

### Key API Endpoints
- PBR: `POST /api/converter/generate-pbr` (with params), download single/zip, remaining
- Forum: CRUD + like, repost, search, replies
- Explorer: CRUD + like
- Notifications: list, unread-count, read-all
- Profile: avatar upload, banner upload

## Backlog
- **P1**: 3D Los Santos Map (Three.js)
- **P1**: GitHub/Discord OAuth
- **P2**: MySQL/MariaDB migration
- **P2**: Advanced premium features
