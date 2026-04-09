import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import {
  User,
  Crown,
  Medal,
  Image as ImageIcon,
  Heart,
  Download,
  UserPlus,
  UserMinus,
  PencilSimple,
  Sparkle
} from '@phosphor-icons/react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

// My Profile Page
const ProfilePage = () => {
  const { user, refreshUser } = useAuth();
  const [textures, setTextures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');

  useEffect(() => {
    if (user) {
      setName(user.name);
      setBio(user.bio || '');
      fetchTextures();
    }
  }, [user]);

  const fetchTextures = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/my/textures`, {
        withCredentials: true
      });
      setTextures(response.data);
    } catch (error) {
      console.error('Error:', error);
    }
    setLoading(false);
  };

  const handleSave = async () => {
    try {
      await axios.put(
        `${API_URL}/api/users/me`,
        { name, bio },
        { withCredentials: true }
      );
      await refreshUser();
      setEditing(false);
    } catch (error) {
      console.error('Update error:', error);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen pt-20 flex items-center justify-center">
        <div className="text-center">
          <p className="text-[#FFE9C5]/60 mb-4">Connectez-vous pour voir votre profil</p>
          <Link to="/login" className="btn-primary">Se connecter</Link>
        </div>
      </div>
    );
  }

  const badgeColors = {
    'Débutant': 'bg-gray-500/20 text-gray-400',
    'Confirmé': 'bg-blue-500/20 text-blue-400',
    'Elite': 'bg-purple-500/20 text-purple-400',
    'Légende': 'bg-[#B7A486]/20 text-[#B7A486]',
    'Admin': 'bg-red-500/20 text-red-400'
  };

  return (
    <div className="min-h-screen pt-20 pb-12 px-4" data-testid="profile-page">
      <div className="max-w-4xl mx-auto">
        {/* Profile Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-6 md:p-8 mb-6"
        >
          <div className="flex flex-col md:flex-row items-start gap-6">
            <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-[#B7A486] to-[#8a7a5f] flex items-center justify-center overflow-hidden">
              {user.avatar ? (
                <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                <User size={40} className="text-[#050A11]" />
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                {editing ? (
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="input-field text-xl font-heading font-bold"
                    data-testid="edit-name"
                  />
                ) : (
                  <h1 className="font-heading text-2xl font-bold text-[#FFE9C5]">
                    {user.name}
                  </h1>
                )}
                {user.is_premium && (
                  <div className="badge badge-premium">
                    <Crown size={12} className="mr-1" weight="fill" />
                    Premium
                  </div>
                )}
              </div>
              
              {editing ? (
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Décrivez-vous..."
                  className="input-field w-full resize-none"
                  rows={2}
                  data-testid="edit-bio"
                />
              ) : (
                <p className="text-[#FFE9C5]/60 mb-4">
                  {user.bio || 'Aucune bio'}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 mb-4">
                {user.badges?.map((badge) => (
                  <span 
                    key={badge} 
                    className={`badge ${badgeColors[badge] || 'bg-[#B7A486]/20 text-[#B7A486]'}`}
                  >
                    {badge}
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-6 text-sm">
                <div>
                  <span className="text-[#FFE9C5] font-semibold">{user.followers?.length || 0}</span>
                  <span className="text-[#FFE9C5]/60 ml-1">abonnés</span>
                </div>
                <div>
                  <span className="text-[#FFE9C5] font-semibold">{user.following?.length || 0}</span>
                  <span className="text-[#FFE9C5]/60 ml-1">abonnements</span>
                </div>
                <div>
                  <span className="text-[#FFE9C5] font-semibold">{user.score || 0}</span>
                  <span className="text-[#FFE9C5]/60 ml-1">points</span>
                </div>
              </div>
            </div>

            <div>
              {editing ? (
                <div className="flex gap-2">
                  <button onClick={() => setEditing(false)} className="btn-secondary">
                    Annuler
                  </button>
                  <button onClick={handleSave} className="btn-primary" data-testid="save-profile">
                    Enregistrer
                  </button>
                </div>
              ) : (
                <button 
                  onClick={() => setEditing(true)} 
                  className="btn-secondary flex items-center gap-2"
                  data-testid="edit-profile-btn"
                >
                  <PencilSimple size={16} />
                  Modifier
                </button>
              )}
            </div>
          </div>
        </motion.div>

        {/* Textures */}
        <h2 className="font-heading text-xl font-semibold text-[#FFE9C5] mb-4">
          Mes textures ({textures.length})
        </h2>
        
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="aspect-square skeleton rounded-xl" />
            ))}
          </div>
        ) : textures.length === 0 ? (
          <div className="glass-card p-8 text-center">
            <ImageIcon size={48} className="mx-auto mb-4 text-[#FFE9C5]/20" />
            <p className="text-[#FFE9C5]/60 mb-4">Vous n'avez pas encore de textures</p>
            <Link to="/studio" className="btn-primary">Créer ma première texture</Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {textures.map((texture) => (
              <Link
                key={texture.id}
                to={`/studio`}
                className="glass-card overflow-hidden group"
                data-testid={`texture-${texture.id}`}
              >
                <div className="aspect-square relative">
                  <img 
                    src={`${API_URL}/api/textures/${texture.id}/file`}
                    alt={texture.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                  />
                  {texture.pbr_maps && Object.keys(texture.pbr_maps).length > 0 && (
                    <div className="absolute top-2 right-2 p-1 rounded bg-[#B7A486]/90">
                      <Sparkle size={12} className="text-[#050A11]" weight="fill" />
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <p className="text-sm font-medium text-[#FFE9C5] truncate">{texture.name}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// Public User Profile
const UserProfilePage = () => {
  const { userId } = useParams();
  const { user: currentUser, isAuthenticated } = useAuth();
  const [profile, setProfile] = useState(null);
  const [textures, setTextures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const [userRes, texturesRes] = await Promise.all([
          axios.get(`${API_URL}/api/users/${userId}`),
          axios.get(`${API_URL}/api/users/${userId}/textures`, { withCredentials: true })
        ]);
        setProfile(userRes.data);
        setTextures(texturesRes.data);
        setIsFollowing(userRes.data.followers?.includes(currentUser?.id));
      } catch (error) {
        console.error('Error:', error);
      }
      setLoading(false);
    };
    fetchProfile();
  }, [userId, currentUser]);

  const handleFollow = async () => {
    if (!isAuthenticated) return;
    try {
      if (isFollowing) {
        await axios.post(`${API_URL}/api/users/${userId}/unfollow`, {}, { withCredentials: true });
      } else {
        await axios.post(`${API_URL}/api/users/${userId}/follow`, {}, { withCredentials: true });
      }
      setIsFollowing(!isFollowing);
      setProfile(p => ({
        ...p,
        followers: isFollowing 
          ? p.followers.filter(id => id !== currentUser.id)
          : [...(p.followers || []), currentUser.id]
      }));
    } catch (error) {
      console.error('Follow error:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen pt-20 pb-12 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="glass-card p-8 skeleton h-48" />
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen pt-20 flex items-center justify-center">
        <p className="text-[#FFE9C5]/60">Utilisateur non trouvé</p>
      </div>
    );
  }

  const badgeColors = {
    'Débutant': 'bg-gray-500/20 text-gray-400',
    'Confirmé': 'bg-blue-500/20 text-blue-400',
    'Elite': 'bg-purple-500/20 text-purple-400',
    'Légende': 'bg-[#B7A486]/20 text-[#B7A486]',
    'Admin': 'bg-red-500/20 text-red-400'
  };

  return (
    <div className="min-h-screen pt-20 pb-12 px-4" data-testid="user-profile-page">
      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-6 md:p-8 mb-6"
        >
          <div className="flex flex-col md:flex-row items-start gap-6">
            <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-[#B7A486] to-[#8a7a5f] flex items-center justify-center overflow-hidden">
              {profile.avatar ? (
                <img src={profile.avatar} alt={profile.name} className="w-full h-full object-cover" />
              ) : (
                <User size={40} className="text-[#050A11]" />
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h1 className="font-heading text-2xl font-bold text-[#FFE9C5]">
                  {profile.name}
                </h1>
                {profile.is_premium && (
                  <div className="badge badge-premium">
                    <Crown size={12} className="mr-1" weight="fill" />
                    Premium
                  </div>
                )}
              </div>
              
              <p className="text-[#FFE9C5]/60 mb-4">
                {profile.bio || 'Aucune bio'}
              </p>

              <div className="flex flex-wrap items-center gap-2 mb-4">
                {profile.badges?.map((badge) => (
                  <span 
                    key={badge} 
                    className={`badge ${badgeColors[badge] || 'bg-[#B7A486]/20 text-[#B7A486]'}`}
                  >
                    {badge}
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-6 text-sm">
                <div>
                  <span className="text-[#FFE9C5] font-semibold">{profile.followers?.length || 0}</span>
                  <span className="text-[#FFE9C5]/60 ml-1">abonnés</span>
                </div>
                <div>
                  <span className="text-[#FFE9C5] font-semibold">{profile.following?.length || 0}</span>
                  <span className="text-[#FFE9C5]/60 ml-1">abonnements</span>
                </div>
                <div>
                  <span className="text-[#FFE9C5] font-semibold">{profile.score || 0}</span>
                  <span className="text-[#FFE9C5]/60 ml-1">points</span>
                </div>
              </div>
            </div>

            {isAuthenticated && currentUser?.id !== userId && (
              <button 
                onClick={handleFollow}
                className={`flex items-center gap-2 ${isFollowing ? 'btn-secondary' : 'btn-primary'}`}
                data-testid="follow-btn"
              >
                {isFollowing ? (
                  <>
                    <UserMinus size={18} />
                    Ne plus suivre
                  </>
                ) : (
                  <>
                    <UserPlus size={18} />
                    Suivre
                  </>
                )}
              </button>
            )}
          </div>
        </motion.div>

        <h2 className="font-heading text-xl font-semibold text-[#FFE9C5] mb-4">
          Textures publiques ({textures.length})
        </h2>
        
        {textures.length === 0 ? (
          <div className="glass-card p-8 text-center">
            <ImageIcon size={48} className="mx-auto mb-4 text-[#FFE9C5]/20" />
            <p className="text-[#FFE9C5]/60">Aucune texture publique</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {textures.map((texture) => (
              <Link
                key={texture.id}
                to={`/texture/${texture.id}`}
                className="glass-card overflow-hidden group"
              >
                <div className="aspect-square relative">
                  <img 
                    src={`${API_URL}/api/textures/${texture.id}/file`}
                    alt={texture.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                  />
                </div>
                <div className="p-3">
                  <p className="text-sm font-medium text-[#FFE9C5] truncate">{texture.name}</p>
                  <div className="flex items-center gap-3 mt-1 text-xs text-[#FFE9C5]/40">
                    <span className="flex items-center gap-1">
                      <Heart size={12} />
                      {texture.likes?.length || 0}
                    </span>
                    <span className="flex items-center gap-1">
                      <Download size={12} />
                      {texture.downloads || 0}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// Ranking Page
const RankingPage = () => {
  const [users, setUsers] = useState([]);
  const [textures, setTextures] = useState([]);
  const [activeTab, setActiveTab] = useState('users');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRankings = async () => {
      try {
        const [usersRes, texturesRes] = await Promise.all([
          axios.get(`${API_URL}/api/ranking/users?limit=20`),
          axios.get(`${API_URL}/api/ranking/textures?limit=20`)
        ]);
        setUsers(usersRes.data);
        setTextures(texturesRes.data);
      } catch (error) {
        console.error('Error:', error);
      }
      setLoading(false);
    };
    fetchRankings();
  }, []);

  const getMedalColor = (rank) => {
    if (rank === 1) return 'text-yellow-400';
    if (rank === 2) return 'text-gray-400';
    if (rank === 3) return 'text-amber-600';
    return 'text-[#FFE9C5]/40';
  };

  return (
    <div className="min-h-screen pt-20 pb-12 px-4" data-testid="ranking-page">
      <div className="max-w-3xl mx-auto">
        <h1 className="font-heading text-3xl font-bold text-[#FFE9C5] mb-2">
          Classement
        </h1>
        <p className="text-[#FFE9C5]/60 mb-6">
          Les meilleurs créateurs et textures de la communauté
        </p>

        {/* Tabs */}
        <div className="flex border-b border-[#B7A486]/20 mb-6">
          <button
            onClick={() => setActiveTab('users')}
            className={`flex-1 py-3 text-center transition-colors ${
              activeTab === 'users'
                ? 'text-[#B7A486] border-b-2 border-[#B7A486]'
                : 'text-[#FFE9C5]/60 hover:text-[#FFE9C5]'
            }`}
            data-testid="tab-users"
          >
            Top Créateurs
          </button>
          <button
            onClick={() => setActiveTab('textures')}
            className={`flex-1 py-3 text-center transition-colors ${
              activeTab === 'textures'
                ? 'text-[#B7A486] border-b-2 border-[#B7A486]'
                : 'text-[#FFE9C5]/60 hover:text-[#FFE9C5]'
            }`}
            data-testid="tab-textures"
          >
            Top Textures
          </button>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="glass-card p-4 skeleton h-16" />
            ))}
          </div>
        ) : activeTab === 'users' ? (
          <div className="space-y-3">
            {users.map((user, index) => (
              <motion.div
                key={user.id || index}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Link
                  to={`/user/${user.id}`}
                  className="glass-card p-4 flex items-center gap-4 group"
                  data-testid={`user-rank-${index + 1}`}
                >
                  <div className={`text-2xl font-bold w-8 ${getMedalColor(index + 1)}`}>
                    {index < 3 ? <Medal size={28} weight="fill" /> : `#${index + 1}`}
                  </div>
                  <div className="w-10 h-10 rounded-full bg-[#B7A486]/20 flex items-center justify-center overflow-hidden">
                    {user.avatar ? (
                      <img src={user.avatar} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <User size={18} className="text-[#B7A486]" />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-[#FFE9C5] group-hover:text-[#B7A486] transition-colors">
                      {user.name}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-[#FFE9C5]/40">
                      {user.badges?.slice(0, 2).map(badge => (
                        <span key={badge}>{badge}</span>
                      ))}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-[#B7A486]">{user.score}</p>
                    <p className="text-xs text-[#FFE9C5]/40">points</p>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {textures.map((texture, index) => (
              <motion.div
                key={texture.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Link
                  to={`/texture/${texture.id}`}
                  className="glass-card overflow-hidden group"
                  data-testid={`texture-rank-${index + 1}`}
                >
                  <div className="aspect-video relative overflow-hidden">
                    <img 
                      src={`${API_URL}/api/textures/${texture.id}/file`}
                      alt={texture.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                    />
                    <div className={`absolute top-2 left-2 w-8 h-8 rounded-full flex items-center justify-center ${
                      index < 3 ? 'bg-[#B7A486]' : 'bg-[#050A11]/80'
                    }`}>
                      {index < 3 ? (
                        <Medal size={18} weight="fill" className="text-[#050A11]" />
                      ) : (
                        <span className="text-sm font-bold text-[#FFE9C5]">#{index + 1}</span>
                      )}
                    </div>
                  </div>
                  <div className="p-4">
                    <h3 className="font-medium text-[#FFE9C5] truncate group-hover:text-[#B7A486] transition-colors">
                      {texture.name}
                    </h3>
                    <p className="text-sm text-[#FFE9C5]/40 mt-1">
                      par {texture.user?.name || 'Unknown'}
                    </p>
                    <div className="flex items-center gap-4 mt-2 text-sm text-[#FFE9C5]/60">
                      <span className="flex items-center gap-1">
                        <Heart size={14} />
                        {texture.likes?.length || 0}
                      </span>
                      <span className="flex items-center gap-1">
                        <Download size={14} />
                        {texture.downloads || 0}
                      </span>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// Notifications Page
const NotificationsPage = () => {
  const { isAuthenticated } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isAuthenticated) {
      fetchNotifications();
    }
  }, [isAuthenticated]);

  const fetchNotifications = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/notifications`, {
        withCredentials: true
      });
      setNotifications(response.data);
    } catch (error) {
      console.error('Error:', error);
    }
    setLoading(false);
  };

  const markAllRead = async () => {
    try {
      await axios.post(`${API_URL}/api/notifications/read-all`, {}, { withCredentials: true });
      setNotifications(notifications.map(n => ({ ...n, read: true })));
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const getNotificationText = (notif) => {
    switch (notif.type) {
      case 'follow':
        return `${notif.from_user_name} vous suit maintenant`;
      case 'like':
        return `${notif.from_user_name} a aimé "${notif.texture_name}"`;
      case 'comment':
        return `${notif.from_user_name} a commenté "${notif.texture_name}"`;
      case 'reply':
        return `${notif.from_user_name} a répondu à "${notif.post_title}"`;
      default:
        return 'Nouvelle notification';
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen pt-20 flex items-center justify-center">
        <div className="text-center">
          <p className="text-[#FFE9C5]/60 mb-4">Connectez-vous pour voir vos notifications</p>
          <Link to="/login" className="btn-primary">Se connecter</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-20 pb-12 px-4" data-testid="notifications-page">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h1 className="font-heading text-2xl font-bold text-[#FFE9C5]">
            Notifications
          </h1>
          {notifications.some(n => !n.read) && (
            <button 
              onClick={markAllRead}
              className="text-sm text-[#B7A486] hover:underline"
              data-testid="mark-all-read"
            >
              Tout marquer comme lu
            </button>
          )}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="glass-card p-4 skeleton h-16" />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="glass-card p-8 text-center">
            <p className="text-[#FFE9C5]/60">Aucune notification</p>
          </div>
        ) : (
          <div className="space-y-2">
            {notifications.map((notif, index) => (
              <motion.div
                key={notif.id || index}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03 }}
                className={`glass-card p-4 ${!notif.read ? 'border-l-2 border-l-[#B7A486]' : ''}`}
                data-testid={`notification-${index}`}
              >
                <p className="text-sm text-[#FFE9C5]">{getNotificationText(notif)}</p>
                <p className="text-xs text-[#FFE9C5]/40 mt-1">
                  {new Date(notif.created_at).toLocaleString()}
                </p>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export { ProfilePage, UserProfilePage, RankingPage, NotificationsPage };
