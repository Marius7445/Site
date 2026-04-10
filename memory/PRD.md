# FiveSurface - PRD

## Problem Statement
Modern platform for GTA V / FiveM creators: PBR texture converter, interactive Los Santos map, Twitter-like forum, auth, premium features, admin panel.

## Tech Stack
React.js + Tailwind CSS + Outfit/Manrope fonts | FastAPI + MongoDB | NumPy/SciPy/Pillow for PBR

## What's Implemented

### Phase 1 - Core (DONE)
- **PBR Texture Converter**: 8 real maps (Diffuse, Normal, Specular, Roughness, AO, Metallic, Emissive, Height) with distinct algorithms. 10/day limit for non-premium. Single + ZIP download.
- **Forum**: Create/delete posts, likes (persisted), reposts (persisted), replies, search, pins
- **Explorer**: Los Santos map, click-to-place pin placement, category dropdown, YouTube video embed, mapping likes
- **Auth**: JWT login/register (httpOnly cookies), Google OAuth, brute force protection
- **Profile**: Edit name/bio/theme, avatar upload, banner upload (premium)
- **Notifications**: Real notifications from DB (likes, reposts, replies), unread count, mark all read
- **Admin**: User management, post management, stats
- **UI**: Cinematic dark theme (Outfit headings, Manrope body, #D4AF37 gold, glassmorphic cards)

### API Endpoints
- PBR: `POST /api/converter/generate-pbr`, `GET /download/{batch}/{file}`, `GET /download-zip/{batch}`, `GET /remaining`
- Forum: CRUD + `POST /posts/{id}/like`, `POST /posts/{id}/repost`, `GET /posts/search?q=`
- Explorer: CRUD + `POST /mappings/{id}/like`
- Notifications: `GET /notifications`, `POST /notifications/read-all`, `GET /notifications/unread-count`
- Profile: `POST /users/me/avatar`, `POST /users/me/banner`

## Backlog
- **P1**: 3D Los Santos Map (Three.js)
- **P1**: GitHub/Discord OAuth
- **P2**: MySQL/MariaDB migration
- **P2**: Advanced premium features
