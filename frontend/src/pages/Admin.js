import React, { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import { 
  Users, MessageSquare, MapPin, Shield, Crown, BadgeCheck, Trash2,
  BarChart3, TrendingUp, Loader2, Search, ChevronDown, Pin, X,
  AlertCircle, Check
} from 'lucide-react';
import { Avatar, Badge } from '@/components/ui/Icons';

const API_URL = process.env.REACT_APP_BACKEND_URL;

export default function AdminPage() {
  const { user, isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState('stats');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsRes, usersRes, postsRes] = await Promise.all([
          axios.get(`${API_URL}/api/admin/stats`),
          axios.get(`${API_URL}/api/admin/users`),
          axios.get(`${API_URL}/api/admin/posts`)
        ]);
        setStats(statsRes.data);
        setUsers(usersRes.data.users);
        setPosts(postsRes.data.posts);
      } catch (err) {
        console.error('Error fetching admin data:', err);
      } finally {
        setLoading(false);
      }
    };

    if (isAdmin) {
      fetchData();
    }
  }, [isAdmin]);

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 size={48} className="animate-spin text-[#D4AF37]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 sm:p-8" data-testid="admin-page">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-8">
          <div className="w-12 h-12 rounded-2xl bg-red-500/10 flex items-center justify-center">
            <Shield size={24} className="text-red-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Panel Admin</h1>
            <p className="text-gray-400">Gérez les utilisateurs et le contenu</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-8 overflow-x-auto pb-2">
          {[
            { id: 'stats', label: 'Statistiques', icon: BarChart3 },
            { id: 'users', label: 'Utilisateurs', icon: Users },
            { id: 'posts', label: 'Posts', icon: MessageSquare },
            { id: 'mappings', label: 'Mappings', icon: MapPin }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-medium whitespace-nowrap transition-colors ${
                activeTab === tab.id 
                  ? 'bg-[#D4AF37] text-black' 
                  : 'bg-white/5 hover:bg-white/10'
              }`}
              data-testid={`admin-tab-${tab.id}`}
            >
              <tab.icon size={18} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        {activeTab === 'stats' && (
          <StatsTab stats={stats} />
        )}

        {activeTab === 'users' && (
          <UsersTab 
            users={users} 
            setUsers={setUsers}
            search={search}
            setSearch={setSearch}
          />
        )}

        {activeTab === 'posts' && (
          <PostsTab 
            posts={posts}
            setPosts={setPosts}
          />
        )}

        {activeTab === 'mappings' && (
          <div className="text-center py-12 text-gray-500">
            <MapPin size={48} className="mx-auto mb-4 opacity-50" />
            <p>Gestion des mappings à venir</p>
          </div>
        )}
      </div>
    </div>
  );
}

function StatsTab({ stats }) {
  const statCards = [
    { label: 'Utilisateurs', value: stats?.users || 0, icon: Users, color: 'blue' },
    { label: 'Posts', value: stats?.posts || 0, icon: MessageSquare, color: 'green' },
    { label: 'Mappings', value: stats?.mappings || 0, icon: MapPin, color: 'purple' },
    { label: 'Premium', value: stats?.premium_users || 0, icon: Crown, color: 'gold' }
  ];

  const colorClasses = {
    blue: 'bg-blue-500/10 text-blue-400',
    green: 'bg-green-500/10 text-green-400',
    purple: 'bg-purple-500/10 text-purple-400',
    gold: 'bg-[#D4AF37]/10 text-[#D4AF37]'
  };

  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {statCards.map((stat, i) => (
        <div key={i} className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${colorClasses[stat.color]}`}>
              <stat.icon size={24} />
            </div>
            <TrendingUp size={20} className="text-green-400" />
          </div>
          <div className="text-3xl font-bold mb-1">{stat.value}</div>
          <div className="text-gray-400">{stat.label}</div>
        </div>
      ))}
    </div>
  );
}

function UsersTab({ users, setUsers, search, setSearch }) {
  const [updating, setUpdating] = useState(null);

  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase())
  );

  const handleToggleRole = async (userId, currentRole) => {
    const newRole = currentRole === 'admin' ? 'user' : 'admin';
    setUpdating(userId);
    try {
      await axios.put(`${API_URL}/api/admin/users/${userId}`, { role: newRole });
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, role: newRole } : u));
    } catch (err) {
      console.error('Error updating role:', err);
    } finally {
      setUpdating(null);
    }
  };

  const handleTogglePremium = async (userId, isPremium) => {
    setUpdating(userId);
    try {
      const badges = users.find(u => u.id === userId)?.badges || [];
      const newBadges = isPremium 
        ? badges.filter(b => b !== 'premium')
        : [...badges, 'premium'];
      
      await axios.put(`${API_URL}/api/admin/users/${userId}`, { 
        is_premium: !isPremium,
        badges: newBadges
      });
      setUsers(prev => prev.map(u => 
        u.id === userId ? { ...u, is_premium: !isPremium, badges: newBadges } : u
      ));
    } catch (err) {
      console.error('Error updating premium:', err);
    } finally {
      setUpdating(null);
    }
  };

  const handleToggleVerified = async (userId, isVerified) => {
    setUpdating(userId);
    try {
      const badges = users.find(u => u.id === userId)?.badges || [];
      const newBadges = isVerified 
        ? badges.filter(b => b !== 'verified')
        : [...badges, 'verified'];
      
      await axios.put(`${API_URL}/api/admin/users/${userId}`, { 
        is_verified: !isVerified,
        badges: newBadges
      });
      setUsers(prev => prev.map(u => 
        u.id === userId ? { ...u, is_verified: !isVerified, badges: newBadges } : u
      ));
    } catch (err) {
      console.error('Error updating verified:', err);
    } finally {
      setUpdating(null);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Supprimer cet utilisateur ?')) return;
    setUpdating(userId);
    try {
      await axios.delete(`${API_URL}/api/admin/users/${userId}`);
      setUsers(prev => prev.filter(u => u.id !== userId));
    } catch (err) {
      console.error('Error deleting user:', err);
    } finally {
      setUpdating(null);
    }
  };

  return (
    <div>
      {/* Search */}
      <div className="mb-6">
        <div className="relative max-w-md">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un utilisateur..."
            className="pl-10 w-full"
            data-testid="admin-user-search"
          />
        </div>
      </div>

      {/* Users List */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/5">
                <th className="text-left p-4 text-gray-400 font-medium">Utilisateur</th>
                <th className="text-left p-4 text-gray-400 font-medium">Email</th>
                <th className="text-left p-4 text-gray-400 font-medium">Rôle</th>
                <th className="text-left p-4 text-gray-400 font-medium">Badges</th>
                <th className="text-left p-4 text-gray-400 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredUsers.map(u => (
                <tr key={u.id} className="hover:bg-white/[0.02]">
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <Avatar src={u.avatar} name={u.name} size={40} />
                      <div>
                        <div className="font-medium flex items-center gap-2">
                          {u.name}
                          {u.is_verified && <BadgeCheck size={14} className="text-blue-400" />}
                          {u.is_premium && <Crown size={14} className="text-[#D4AF37]" />}
                        </div>
                        <div className="text-sm text-gray-500">{u.handle}</div>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 text-gray-400">{u.email}</td>
                  <td className="p-4">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      u.role === 'admin' ? 'bg-red-500/10 text-red-400' : 'bg-white/5 text-gray-400'
                    }`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex gap-1">
                      {u.badges?.slice(0, 3).map(b => (
                        <Badge key={b} badge={b} showLabel={false} />
                      ))}
                      {u.badges?.length > 3 && (
                        <span className="text-xs text-gray-500">+{u.badges.length - 3}</span>
                      )}
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleToggleVerified(u.id, u.is_verified)}
                        disabled={updating === u.id}
                        className={`p-2 rounded-lg transition-colors ${
                          u.is_verified ? 'bg-blue-500/10 text-blue-400' : 'bg-white/5 hover:bg-white/10'
                        }`}
                        title={u.is_verified ? 'Retirer vérifié' : 'Vérifier'}
                      >
                        <BadgeCheck size={16} />
                      </button>
                      <button
                        onClick={() => handleTogglePremium(u.id, u.is_premium)}
                        disabled={updating === u.id}
                        className={`p-2 rounded-lg transition-colors ${
                          u.is_premium ? 'bg-[#D4AF37]/10 text-[#D4AF37]' : 'bg-white/5 hover:bg-white/10'
                        }`}
                        title={u.is_premium ? 'Retirer premium' : 'Donner premium'}
                      >
                        <Crown size={16} />
                      </button>
                      <button
                        onClick={() => handleToggleRole(u.id, u.role)}
                        disabled={updating === u.id}
                        className={`p-2 rounded-lg transition-colors ${
                          u.role === 'admin' ? 'bg-red-500/10 text-red-400' : 'bg-white/5 hover:bg-white/10'
                        }`}
                        title={u.role === 'admin' ? 'Retirer admin' : 'Promouvoir admin'}
                      >
                        <Shield size={16} />
                      </button>
                      <button
                        onClick={() => handleDeleteUser(u.id)}
                        disabled={updating === u.id}
                        className="p-2 rounded-lg bg-white/5 hover:bg-red-500/10 hover:text-red-400 transition-colors"
                        title="Supprimer"
                      >
                        <Trash2 size={16} />
                      </button>
                      {updating === u.id && (
                        <Loader2 size={16} className="animate-spin" />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function PostsTab({ posts, setPosts }) {
  const [updating, setUpdating] = useState(null);

  const handlePinPost = async (postId) => {
    setUpdating(postId);
    try {
      const response = await axios.put(`${API_URL}/api/admin/posts/${postId}/pin`);
      setPosts(prev => prev.map(p => p.id === postId ? { ...p, pinned: response.data.pinned } : p));
    } catch (err) {
      console.error('Error pinning post:', err);
    } finally {
      setUpdating(null);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm('Supprimer ce post ?')) return;
    setUpdating(postId);
    try {
      await axios.delete(`${API_URL}/api/posts/${postId}`);
      setPosts(prev => prev.filter(p => p.id !== postId));
    } catch (err) {
      console.error('Error deleting post:', err);
    } finally {
      setUpdating(null);
    }
  };

  return (
    <div className="space-y-4">
      {posts.map(post => (
        <div key={post.id} className="card p-4">
          <div className="flex items-start gap-3">
            <Avatar src={post.author_avatar} name={post.author_name} size={40} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium">{post.author_name}</span>
                {post.pinned && (
                  <span className="flex items-center gap-1 text-[#D4AF37] text-xs">
                    <Pin size={12} />
                    Épinglé
                  </span>
                )}
              </div>
              <p className="text-gray-400 mt-1 line-clamp-2">{post.content}</p>
              <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                <span>{post.likes} likes</span>
                <span>{post.replies_count} réponses</span>
                <span>{new Date(post.created_at).toLocaleDateString('fr-FR')}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handlePinPost(post.id)}
                disabled={updating === post.id}
                className={`p-2 rounded-lg transition-colors ${
                  post.pinned ? 'bg-[#D4AF37]/10 text-[#D4AF37]' : 'bg-white/5 hover:bg-white/10'
                }`}
                title={post.pinned ? 'Désépingler' : 'Épingler'}
              >
                <Pin size={16} />
              </button>
              <button
                onClick={() => handleDeletePost(post.id)}
                disabled={updating === post.id}
                className="p-2 rounded-lg bg-white/5 hover:bg-red-500/10 hover:text-red-400 transition-colors"
                title="Supprimer"
              >
                <Trash2 size={16} />
              </button>
              {updating === post.id && (
                <Loader2 size={16} className="animate-spin" />
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
