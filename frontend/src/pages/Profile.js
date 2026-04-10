import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import { 
  Edit, Settings, MapPin, MessageSquare, Heart, Calendar, 
  Crown, BadgeCheck, Shield, Loader2, Camera, Save, X
} from 'lucide-react';
import { Avatar, BadgeList, Badge } from '@/components/ui/Icons';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const BADGE_INFO = {
  member: { label: 'Membre', description: 'Membre de la communauté' },
  premium: { label: 'Premium', description: 'Abonné Premium' },
  verified: { label: 'Vérifié', description: 'Compte vérifié' },
  admin: { label: 'Admin', description: 'Administrateur' },
  creator: { label: 'Créateur', description: 'Créateur de contenu' },
  mapper: { label: 'Mappeur', description: 'Créateur de mappings' },
  google: { label: 'Google', description: 'Connecté via Google' },
  github: { label: 'GitHub', description: 'Connecté via GitHub' },
  discord: { label: 'Discord', description: 'Connecté via Discord' },
  veteran: { label: 'Vétéran', description: 'Membre depuis longtemps' },
  contributor: { label: 'Contributeur', description: 'Contributeur actif' }
};

const THEME_COLORS = [
  '#D4AF37', '#3B82F6', '#10B981', '#8B5CF6', '#EF4444', 
  '#F59E0B', '#EC4899', '#06B6D4', '#84CC16', '#F97316'
];

export default function ProfilePage() {
  const { userId } = useParams();
  const { user: currentUser, updateUser, isPremium } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('posts');
  const [editMode, setEditMode] = useState(false);
  const [editData, setEditData] = useState({ name: '', bio: '', theme_color: '' });
  const [saving, setSaving] = useState(false);
  const [posts, setPosts] = useState([]);
  const [mappings, setMappings] = useState([]);

  const isOwnProfile = !userId || userId === currentUser?.id;
  const profileId = userId || currentUser?.id;

  useEffect(() => {
    const fetchProfile = async () => {
      if (!profileId) {
        setLoading(false);
        return;
      }

      try {
        if (isOwnProfile && currentUser) {
          setProfile(currentUser);
          setEditData({
            name: currentUser.name || '',
            bio: currentUser.bio || '',
            theme_color: currentUser.theme_color || '#D4AF37'
          });
        } else {
          const response = await axios.get(`${API_URL}/api/users/${profileId}`);
          setProfile(response.data);
        }

        // Fetch user's posts
        const postsResponse = await axios.get(`${API_URL}/api/posts`);
        setPosts(postsResponse.data.filter(p => p.author_id === profileId));

        // Fetch user's mappings
        const mappingsResponse = await axios.get(`${API_URL}/api/mappings`);
        setMappings(mappingsResponse.data.filter(m => m.author_id === profileId));
      } catch (err) {
        console.error('Error fetching profile:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [profileId, isOwnProfile, currentUser]);

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      const response = await axios.put(`${API_URL}/api/users/me`, editData);
      setProfile(response.data);
      updateUser(response.data);
      setEditMode(false);
    } catch (err) {
      console.error('Error updating profile:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleUpgradePremium = async () => {
    try {
      await axios.post(`${API_URL}/api/users/me/premium`);
      const response = await axios.get(`${API_URL}/api/auth/me`);
      setProfile(response.data);
      updateUser(response.data);
    } catch (err) {
      console.error('Error upgrading:', err);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 size={48} className="animate-spin text-[#D4AF37]" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-2">Profil non trouvé</h2>
          <p className="text-gray-400 mb-4">Connectez-vous pour voir votre profil</p>
          <Link to="/login" className="btn-gold">Se connecter</Link>
        </div>
      </div>
    );
  }

  const themeColor = profile.theme_color || '#D4AF37';

  return (
    <div className="min-h-screen" data-testid="profile-page">
      {/* Banner */}
      <div 
        className="h-48 sm:h-64 relative"
        style={{ 
          background: profile.banner 
            ? `url(${profile.banner}) center/cover`
            : `linear-gradient(135deg, ${themeColor}40 0%, ${themeColor}10 100%)`
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
        
        {isOwnProfile && isPremium && (
          <label className="absolute top-4 right-4 btn-secondary cursor-pointer">
            <Camera size={18} />
            Changer la bannière
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const formData = new FormData();
                formData.append('file', f);
                try {
                  const res = await axios.post(`${API_URL}/api/users/me/banner`, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                  });
                  setProfile(res.data);
                  updateUser(res.data);
                } catch (err) {
                  console.error('Error uploading banner:', err);
                }
              }}
              data-testid="banner-upload-input"
            />
          </label>
        )}
      </div>

      {/* Profile Header */}
      <div className="max-w-4xl mx-auto px-4 -mt-20 relative z-10">
        <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4">
          {/* Avatar */}
          <div className="relative">
            <Avatar 
              src={profile.avatar} 
              name={profile.name} 
              size={128}
              className="border-4 border-black"
            />
            {profile.is_premium && (
              <div 
                className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full flex items-center justify-center"
                style={{ backgroundColor: themeColor }}
              >
                <Crown size={18} className="text-black" />
              </div>
            )}
          </div>

          {/* Info */}
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-bold">{profile.name}</h1>
              {profile.is_verified && <BadgeCheck size={24} className="text-blue-400" />}
              {profile.is_premium && <Crown size={24} style={{ color: themeColor }} />}
              {profile.role === 'admin' && <Shield size={24} className="text-red-400" />}
            </div>
            <p className="text-gray-400">{profile.handle || `@${profile.name.toLowerCase()}`}</p>
          </div>

          {/* Actions */}
          <div className="flex gap-2 w-full sm:w-auto">
            {isOwnProfile ? (
              <>
                <button 
                  onClick={() => setEditMode(true)}
                  className="btn-secondary flex-1 sm:flex-none justify-center"
                  data-testid="edit-profile-btn"
                >
                  <Edit size={18} />
                  Modifier
                </button>
                {!profile.is_premium && (
                  <button 
                    onClick={handleUpgradePremium}
                    className="btn-gold flex-1 sm:flex-none justify-center"
                    data-testid="upgrade-premium-btn"
                  >
                    <Crown size={18} />
                    Premium
                  </button>
                )}
              </>
            ) : (
              <button className="btn-gold flex-1 sm:flex-none justify-center">
                Suivre
              </button>
            )}
          </div>
        </div>

        {/* Bio */}
        <div className="mt-6">
          <p className="text-gray-300">{profile.bio || 'Aucune bio'}</p>
          <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
            <span className="flex items-center gap-1">
              <Calendar size={16} />
              Membre depuis {new Date(profile.created_at).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
            </span>
          </div>
        </div>

        {/* Stats */}
        <div className="flex gap-6 mt-6">
          <div>
            <span className="font-bold text-lg">{profile.stats?.posts || posts.length}</span>
            <span className="text-gray-500 ml-1">Posts</span>
          </div>
          <div>
            <span className="font-bold text-lg">{profile.stats?.mappings || mappings.length}</span>
            <span className="text-gray-500 ml-1">Mappings</span>
          </div>
          <div>
            <span className="font-bold text-lg">{profile.stats?.followers || 0}</span>
            <span className="text-gray-500 ml-1">Followers</span>
          </div>
        </div>

        {/* Badges */}
        {profile.badges?.length > 0 && (
          <div className="mt-6">
            <h3 className="text-sm text-gray-400 mb-2">Badges</h3>
            <div className="flex flex-wrap gap-2">
              {profile.badges.map(badge => (
                <Badge key={badge} badge={badge} label={BADGE_INFO[badge]?.label || badge} />
              ))}
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b border-white/5 mt-8">
          {['posts', 'mappings', 'badges', 'likes'].map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-6 py-4 font-medium transition-colors relative ${
                activeTab === tab ? 'text-white' : 'text-gray-500 hover:text-gray-300'
              }`}
              data-testid={`profile-tab-${tab}`}
            >
              {tab === 'posts' && 'Posts'}
              {tab === 'mappings' && 'Mappings'}
              {tab === 'badges' && 'Badges'}
              {tab === 'likes' && 'J\'aime'}
              {activeTab === tab && (
                <div 
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-1 rounded-full"
                  style={{ backgroundColor: themeColor }}
                />
              )}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="py-6">
          {activeTab === 'posts' && (
            <div className="space-y-4">
              {posts.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <MessageSquare size={48} className="mx-auto mb-4 opacity-50" />
                  <p>Aucun post pour le moment</p>
                </div>
              ) : (
                posts.map(post => (
                  <div key={post.id} className="card p-4">
                    <p>{post.content}</p>
                    <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
                      <span className="flex items-center gap-1">
                        <Heart size={14} />
                        {post.likes}
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageSquare size={14} />
                        {post.replies_count}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'mappings' && (
            <div className="grid sm:grid-cols-2 gap-4">
              {mappings.length === 0 ? (
                <div className="col-span-2 text-center py-12 text-gray-500">
                  <MapPin size={48} className="mx-auto mb-4 opacity-50" />
                  <p>Aucun mapping pour le moment</p>
                  {isOwnProfile && isPremium && (
                    <Link to="/explorer" className="btn-gold mt-4 inline-flex">
                      Créer un mapping
                    </Link>
                  )}
                </div>
              ) : (
                mappings.map(mapping => (
                  <div key={mapping.id} className="card p-4">
                    <h4 className="font-semibold">{mapping.name}</h4>
                    <p className="text-sm text-gray-400 mt-1">{mapping.description}</p>
                    <div className="flex items-center gap-3 mt-3 text-sm text-gray-500">
                      <span className="flex items-center gap-1">
                        <Heart size={14} />
                        {mapping.likes}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin size={14} />
                        {mapping.category}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'badges' && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {profile.badges?.map(badge => (
                <div key={badge} className="card p-4">
                  <div className="flex items-center gap-3">
                    <Badge badge={badge} showLabel={false} />
                    <div>
                      <h4 className="font-medium">{BADGE_INFO[badge]?.label || badge}</h4>
                      <p className="text-sm text-gray-500">{BADGE_INFO[badge]?.description}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'likes' && (
            <div className="text-center py-12 text-gray-500">
              <Heart size={48} className="mx-auto mb-4 opacity-50" />
              <p>Les posts aimés seront affichés ici</p>
            </div>
          )}
        </div>
      </div>

      {/* Edit Modal */}
      {editMode && (
        <div className="modal-overlay" onClick={() => setEditMode(false)}>
          <div 
            className="modal-content max-w-lg w-full m-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-white/5">
              <h3 className="text-lg font-semibold">Modifier le profil</h3>
              <button onClick={() => setEditMode(false)} className="p-2 hover:bg-white/5 rounded-full">
                <X size={20} />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <div>
                <label className="text-sm text-gray-400 mb-1 block">Nom</label>
                <input
                  type="text"
                  value={editData.name}
                  onChange={(e) => setEditData(prev => ({ ...prev, name: e.target.value }))}
                  data-testid="edit-name-input"
                />
              </div>

              <div>
                <label className="text-sm text-gray-400 mb-1 block">Bio</label>
                <textarea
                  value={editData.bio}
                  onChange={(e) => setEditData(prev => ({ ...prev, bio: e.target.value }))}
                  rows={3}
                  className="resize-none"
                  data-testid="edit-bio-input"
                />
              </div>

              {isPremium && (
                <div>
                  <label className="text-sm text-gray-400 mb-2 block">Couleur du thème</label>
                  <div className="flex gap-2 flex-wrap">
                    {THEME_COLORS.map(color => (
                      <button
                        key={color}
                        onClick={() => setEditData(prev => ({ ...prev, theme_color: color }))}
                        className={`w-8 h-8 rounded-full transition-transform ${
                          editData.theme_color === color ? 'scale-125 ring-2 ring-white' : ''
                        }`}
                        style={{ backgroundColor: color }}
                        data-testid={`theme-color-${color}`}
                      />
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={handleSaveProfile}
                disabled={saving}
                className="btn-gold w-full justify-center py-3"
                data-testid="save-profile-btn"
              >
                {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
