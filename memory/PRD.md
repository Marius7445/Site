# FiveSurface - Platform Requirements Document

## Latest Update: January 2026

### Recent Changes:
- ✅ Convertisseur mis à jour avec toutes les maps PBR (Diffuse, Normal, Specular, Roughness, AO, Metallic, Emissive, Height)
- ✅ Page Studio supprimée
- ✅ Forum simplifié avec barre de recherche uniquement
- ✅ Reposts/Likes/Bookmarks fonctionnels
- ✅ Menus déroulants custom (notifications, profil utilisateur, catégories)
- ✅ Placement de pin par clic souris sur la carte
- ✅ Avis factices ajoutés en bas de l'accueil
- ✅ UI style Apple améliorée
- ✅ Export HTML/CSS/JS disponible en ZIP

### Download ZIP:
Le fichier HTML/CSS/JS est disponible à: `/FiveSurface_HTML_CSS_JS.zip`

## Original Problem Statement
Plateforme de création et partage d'assets pour FiveM (modding GTA V) avec:
- Carte interactive de Los Santos avec pins pour les mappings
- Forum communautaire style Twitter
- Convertisseur de textures DDS
- Système d'authentification OAuth
- Profils Premium personnalisables
- Panel Admin sécurisé
- Système de badges

## Architecture
- **Frontend**: React.js + Tailwind CSS + Framer Motion
- **Backend**: FastAPI (Python) 
- **Database**: MongoDB
- **Authentication**: JWT + Google OAuth via Emergent Auth
- **Map Library**: react-zoom-pan-pinch

## User Personas
1. **Créateur FiveM** - Partage ses mappings et textures
2. **Développeur** - Cherche des ressources pour ses serveurs
3. **Premium User** - Personnalise son profil et ajoute des pins sur la carte
4. **Admin** - Modère le contenu et gère les utilisateurs

## Core Requirements (Static)
- [x] Authentication (login/register/OAuth)
- [x] Interactive Los Santos Map with pins
- [x] Forum with posts, likes, replies
- [x] DDS Texture Converter
- [x] User Profiles with badges
- [x] Admin Panel
- [x] Premium features (profile customization, add pins)

## What's Been Implemented (January 2026)
### MVP Features
- ✅ Full authentication system (email/password + Google OAuth)
- ✅ Forum page style Twitter avec posts, likes, réponses
- ✅ Map Explorer de Los Santos interactive avec zoom/pan
- ✅ Système de pins sur la carte (regroupement automatique)
- ✅ Convertisseur DDS avec drag & drop
- ✅ Profils utilisateurs avec badges personnalisés
- ✅ Panel Admin avec stats et gestion utilisateurs
- ✅ Design premium style Apple (dark theme, gold accents)

### API Endpoints
- `/api/auth/register` - Inscription
- `/api/auth/login` - Connexion
- `/api/auth/logout` - Déconnexion
- `/api/auth/me` - Info utilisateur courant
- `/api/auth/oauth/session` - Google OAuth
- `/api/posts` - CRUD Forum posts
- `/api/posts/{id}/like` - Like/Unlike post
- `/api/posts/{id}/replies` - Réponses
- `/api/mappings` - CRUD Mappings
- `/api/users/{id}` - Profils utilisateurs
- `/api/admin/*` - Endpoints admin

## Prioritized Backlog
### P0 (Critical)
- All done for MVP

### P1 (High Priority)
- [ ] GitHub OAuth integration (requires client credentials)
- [ ] Discord OAuth integration (requires client credentials)
- [ ] Real DDS conversion with proper compression
- [ ] File upload for avatars/banners

### P2 (Medium Priority)
- [ ] 3D map view option
- [ ] Follow/Followers system
- [ ] Notifications
- [ ] Search users
- [ ] Post images

### P3 (Nice to Have)
- [ ] Dark/Light theme toggle
- [ ] Email verification
- [ ] Password reset
- [ ] Export mappings to FiveM format

## Next Tasks
1. Add real file upload for profile pictures
2. Implement GitHub/Discord OAuth when credentials provided
3. Add notifications system
4. Implement 3D map view with Three.js
