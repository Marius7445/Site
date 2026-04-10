import React, { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import {
  Users, MessageSquare, MapPin, Shield, Crown, BadgeCheck, Trash2,
  BarChart3, TrendingUp, Loader2, Search, Pin, X, Edit2,
  Handshake, Plus, ExternalLink, Eye, EyeOff, Image as ImageIcon
} from 'lucide-react';
import { Avatar, Badge } from '@/components/ui/Icons';

const API_URL = process.env.REACT_APP_BACKEND_URL;

export default function AdminPage() {
  const { user, isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState('stats');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [mappings, setMappings] = useState([]);
  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (isAdmin) fetchData();
  }, [isAdmin]);

  const fetchData = async () => {
    try {
      const [sR, uR, pR, mR, prR] = await Promise.all([
        axios.get(`${API_URL}/api/admin/stats`),
        axios.get(`${API_URL}/api/admin/users`),
        axios.get(`${API_URL}/api/admin/posts`),
        axios.get(`${API_URL}/api/admin/mappings`),
        axios.get(`${API_URL}/api/admin/partners`).catch(() => ({ data: [] }))
      ]);
      setStats(sR.data); setUsers(uR.data.users); setPosts(pR.data.posts);
      setMappings(mR.data.mappings); setPartners(prR.data);
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  if (!isAdmin) return <Navigate to="/" replace />;
  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 size={40} className="animate-spin" style={{ color: '#B7A486' }} /></div>;

  const TABS = [
    { id: 'stats', label: 'Stats', icon: BarChart3 },
    { id: 'users', label: 'Utilisateurs', icon: Users },
    { id: 'posts', label: 'Posts', icon: MessageSquare },
    { id: 'mappings', label: 'Mappings', icon: MapPin },
    { id: 'partners', label: 'Partenaires', icon: Handshake }
  ];

  return (
    <div className="min-h-screen p-4 sm:p-6" data-testid="admin-page">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(239,68,68,0.1)' }}>
            <Shield size={20} className="text-red-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold" style={{ color: '#FFE9C5' }}>Panel Admin</h1>
            <p className="text-xs" style={{ color: 'rgba(183,164,134,0.4)' }}>Gestion du contenu et des partenaires</p>
          </div>
        </div>

        <div className="flex gap-1.5 mb-6 overflow-x-auto pb-2">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)} data-testid={`admin-tab-${t.id}`}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all"
              style={activeTab === t.id ? { background: '#B7A486', color: '#0A0A0A' } : { background: 'rgba(183,164,134,0.06)', color: 'rgba(183,164,134,0.5)' }}>
              <t.icon size={16} /> {t.label}
            </button>
          ))}
        </div>

        {activeTab === 'stats' && <StatsTab stats={stats} />}
        {activeTab === 'users' && <UsersTab users={users} setUsers={setUsers} search={search} setSearch={setSearch} />}
        {activeTab === 'posts' && <PostsTab posts={posts} setPosts={setPosts} />}
        {activeTab === 'mappings' && <MappingsTab mappings={mappings} setMappings={setMappings} />}
        {activeTab === 'partners' && <PartnersTab partners={partners} setPartners={setPartners} />}
      </div>
    </div>
  );
}

function StatsTab({ stats }) {
  const cards = [
    { label: 'Utilisateurs', value: stats?.users || 0, icon: Users, bg: 'rgba(59,130,246,0.1)', fg: '#60a5fa' },
    { label: 'Posts', value: stats?.posts || 0, icon: MessageSquare, bg: 'rgba(16,185,129,0.1)', fg: '#34d399' },
    { label: 'Mappings', value: stats?.mappings || 0, icon: MapPin, bg: 'rgba(168,85,247,0.1)', fg: '#c084fc' },
    { label: 'Premium', value: stats?.premium_users || 0, icon: Crown, bg: 'rgba(183,164,134,0.1)', fg: '#B7A486' }
  ];
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((s, i) => (
        <div key={i} className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: s.bg }}>
              <s.icon size={20} style={{ color: s.fg }} />
            </div>
            <TrendingUp size={16} className="text-emerald-400" />
          </div>
          <div className="text-2xl font-bold" style={{ color: '#FFE9C5' }}>{s.value}</div>
          <div className="text-xs" style={{ color: 'rgba(183,164,134,0.4)' }}>{s.label}</div>
        </div>
      ))}
    </div>
  );
}

function UsersTab({ users, setUsers, search, setSearch }) {
  const [up, setUp] = useState(null);
  const filtered = users.filter(u => u.name?.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase()));

  const toggle = async (id, field, current) => {
    setUp(id);
    try {
      const u = users.find(x => x.id === id);
      const badges = u?.badges || [];
      let update = {};
      if (field === 'role') update = { role: current === 'admin' ? 'user' : 'admin' };
      else if (field === 'premium') update = { is_premium: !current, badges: current ? badges.filter(b => b !== 'premium') : [...badges, 'premium'] };
      else if (field === 'verified') update = { is_verified: !current, badges: current ? badges.filter(b => b !== 'verified') : [...badges, 'verified'] };
      await axios.put(`${API_URL}/api/admin/users/${id}`, update);
      setUsers(p => p.map(x => x.id === id ? { ...x, ...update } : x));
    } catch (e) {} finally { setUp(null); }
  };

  const del = async (id) => {
    if (!window.confirm('Supprimer?')) return;
    setUp(id);
    try { await axios.delete(`${API_URL}/api/admin/users/${id}`); setUsers(p => p.filter(x => x.id !== id)); } catch (e) {} finally { setUp(null); }
  };

  return (
    <div>
      <div className="mb-4 relative max-w-sm">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'rgba(183,164,134,0.3)' }} />
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher..." className="pl-9" data-testid="admin-user-search" />
      </div>
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr style={{ borderBottom: '1px solid rgba(183,164,134,0.06)' }}>
              <th className="text-left p-3 font-medium" style={{ color: 'rgba(183,164,134,0.4)' }}>Utilisateur</th>
              <th className="text-left p-3 font-medium" style={{ color: 'rgba(183,164,134,0.4)' }}>Email</th>
              <th className="text-left p-3 font-medium" style={{ color: 'rgba(183,164,134,0.4)' }}>Actions</th>
            </tr></thead>
            <tbody>
              {filtered.map(u => (
                <tr key={u.id} className="hover:bg-[#B7A486]/3" style={{ borderBottom: '1px solid rgba(183,164,134,0.04)' }}>
                  <td className="p-3"><div className="flex items-center gap-2.5">
                    <Avatar src={u.avatar} name={u.name} size={32} />
                    <div><div className="font-medium flex items-center gap-1.5" style={{ color: '#FFE9C5' }}>
                      {u.name} {u.is_verified && <BadgeCheck size={13} className="text-blue-400" />} {u.is_premium && <Crown size={13} style={{ color: '#B7A486' }} />}
                    </div></div>
                  </div></td>
                  <td className="p-3" style={{ color: 'rgba(183,164,134,0.4)' }}>{u.email}</td>
                  <td className="p-3"><div className="flex items-center gap-1.5">
                    <button onClick={() => toggle(u.id, 'verified', u.is_verified)} disabled={up === u.id}
                      className="p-1.5 rounded-lg transition-colors" style={u.is_verified ? { background: 'rgba(59,130,246,0.1)', color: '#60a5fa' } : { background: 'rgba(183,164,134,0.06)' }} title="Verifier">
                      <BadgeCheck size={14} /></button>
                    <button onClick={() => toggle(u.id, 'premium', u.is_premium)} disabled={up === u.id}
                      className="p-1.5 rounded-lg transition-colors" style={u.is_premium ? { background: 'rgba(183,164,134,0.1)', color: '#B7A486' } : { background: 'rgba(183,164,134,0.06)' }} title="Premium">
                      <Crown size={14} /></button>
                    <button onClick={() => toggle(u.id, 'role', u.role)} disabled={up === u.id}
                      className="p-1.5 rounded-lg transition-colors" style={u.role === 'admin' ? { background: 'rgba(239,68,68,0.1)', color: '#f87171' } : { background: 'rgba(183,164,134,0.06)' }} title="Admin">
                      <Shield size={14} /></button>
                    <button onClick={() => del(u.id)} disabled={up === u.id}
                      className="p-1.5 rounded-lg transition-colors hover:bg-red-500/10 hover:text-red-400" style={{ background: 'rgba(183,164,134,0.06)' }} title="Supprimer">
                      <Trash2 size={14} /></button>
                    {up === u.id && <Loader2 size={14} className="animate-spin" />}
                  </div></td>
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
  const [up, setUp] = useState(null);
  const pin = async (id) => { setUp(id); try { const r = await axios.put(`${API_URL}/api/admin/posts/${id}/pin`); setPosts(p => p.map(x => x.id === id ? { ...x, pinned: r.data.pinned } : x)); } catch (e) {} finally { setUp(null); } };
  const del = async (id) => { if (!window.confirm('Supprimer?')) return; setUp(id); try { await axios.delete(`${API_URL}/api/posts/${id}`); setPosts(p => p.filter(x => x.id !== id)); } catch (e) {} finally { setUp(null); } };

  return (
    <div className="space-y-3">
      {posts.map(p => (
        <div key={p.id} className="card p-4 flex items-start gap-3">
          <Avatar src={p.author_avatar} name={p.author_name} size={36} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 text-sm"><span className="font-medium" style={{ color: '#FFE9C5' }}>{p.author_name}</span>
              {p.pinned && <span className="flex items-center gap-1 text-[10px]" style={{ color: '#B7A486' }}><Pin size={10} /> Pin</span>}
            </div>
            <p className="text-xs line-clamp-2 mt-1" style={{ color: 'rgba(183,164,134,0.4)' }}>{p.content}</p>
          </div>
          <div className="flex gap-1.5">
            <button onClick={() => pin(p.id)} disabled={up === p.id} className="p-1.5 rounded-lg transition-colors"
              style={p.pinned ? { background: 'rgba(183,164,134,0.1)', color: '#B7A486' } : { background: 'rgba(183,164,134,0.06)' }}><Pin size={14} /></button>
            <button onClick={() => del(p.id)} disabled={up === p.id} className="p-1.5 rounded-lg hover:bg-red-500/10 hover:text-red-400 transition-colors"
              style={{ background: 'rgba(183,164,134,0.06)' }}><Trash2 size={14} /></button>
          </div>
        </div>
      ))}
    </div>
  );
}

function MappingsTab({ mappings, setMappings }) {
  const [up, setUp] = useState(null);

  const del = async (id) => {
    if (!window.confirm('Supprimer ce mapping?')) return;
    setUp(id);
    try { await axios.delete(`${API_URL}/api/admin/mappings/${id}`); setMappings(p => p.filter(x => x.id !== id)); } catch (e) {} finally { setUp(null); }
  };

  return (
    <div>
      <p className="text-xs mb-4" style={{ color: 'rgba(183,164,134,0.4)' }}>{mappings.length} mappings au total</p>
      <div className="space-y-3">
        {mappings.map(m => (
          <div key={m.id} className="card p-4 flex items-center gap-4" data-testid={`admin-mapping-${m.id}`}>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'rgba(183,164,134,0.08)' }}>
              <MapPin size={18} style={{ color: '#B7A486' }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-medium text-sm" style={{ color: '#FFE9C5' }}>{m.name}</div>
              <div className="text-xs flex items-center gap-3" style={{ color: 'rgba(183,164,134,0.4)' }}>
                <span>{m.category}</span>
                <span>({m.x}, {m.y})</span>
                <span>{m.likes || 0} likes</span>
                <span>par {m.author_name}</span>
              </div>
            </div>
            <div className="flex gap-1.5">
              <button onClick={() => del(m.id)} disabled={up === m.id} className="p-1.5 rounded-lg hover:bg-red-500/10 hover:text-red-400 transition-colors"
                style={{ background: 'rgba(183,164,134,0.06)' }} title="Supprimer"><Trash2 size={14} /></button>
              {up === m.id && <Loader2 size={14} className="animate-spin" />}
            </div>
          </div>
        ))}
        {mappings.length === 0 && <p className="text-center py-10 text-sm" style={{ color: 'rgba(183,164,134,0.3)' }}>Aucun mapping</p>}
      </div>
    </div>
  );
}

function PartnersTab({ partners, setPartners }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', image_url: '', link: '', active: true });
  const [saving, setSaving] = useState(false);
  const [up, setUp] = useState(null);

  const save = async () => {
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const r = await axios.post(`${API_URL}/api/admin/partners`, form);
      setPartners(p => [r.data, ...p]);
      setForm({ name: '', description: '', image_url: '', link: '', active: true });
      setShowForm(false);
    } catch (e) {} finally { setSaving(false); }
  };

  const del = async (id) => {
    if (!window.confirm('Supprimer ce partenaire?')) return;
    setUp(id);
    try { await axios.delete(`${API_URL}/api/admin/partners/${id}`); setPartners(p => p.filter(x => x.id !== id)); } catch (e) {} finally { setUp(null); }
  };

  const toggleActive = async (p) => {
    setUp(p.id);
    try {
      await axios.put(`${API_URL}/api/admin/partners/${p.id}`, { ...p, active: !p.active });
      setPartners(prev => prev.map(x => x.id === p.id ? { ...x, active: !x.active } : x));
    } catch (e) {} finally { setUp(null); }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-xs" style={{ color: 'rgba(183,164,134,0.4)' }}>{partners.length} partenaires</p>
        <button onClick={() => setShowForm(!showForm)} className="btn-gold text-xs py-2 px-4" data-testid="add-partner-btn">
          <Plus size={14} /> Ajouter
        </button>
      </div>

      {showForm && (
        <div className="card p-5 mb-5 space-y-3" data-testid="partner-form">
          <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Nom du partenaire" data-testid="partner-name" />
          <textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} placeholder="Description..." rows={2} className="resize-none" data-testid="partner-desc" />
          <input value={form.image_url} onChange={e => setForm(p => ({ ...p, image_url: e.target.value }))} placeholder="URL de l'image (optionnel)" data-testid="partner-image" />
          <input value={form.link} onChange={e => setForm(p => ({ ...p, link: e.target.value }))} placeholder="Lien (optionnel)" data-testid="partner-link" />
          <div className="flex gap-2">
            <button onClick={save} disabled={saving || !form.name.trim()} className="btn-gold text-sm flex-1 justify-center" data-testid="save-partner-btn">
              {saving ? <Loader2 size={14} className="animate-spin" /> : 'Sauvegarder'}
            </button>
            <button onClick={() => setShowForm(false)} className="btn-secondary text-sm">Annuler</button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {partners.map(p => (
          <div key={p.id} className="card p-4 flex items-center gap-4" data-testid={`admin-partner-${p.id}`}>
            <div className="w-12 h-12 rounded-xl overflow-hidden flex-shrink-0" style={{ background: 'rgba(183,164,134,0.06)' }}>
              {p.image_url ? <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" /> : <Handshake size={20} className="w-full h-full p-3" style={{ color: '#B7A486' }} />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium text-sm" style={{ color: '#FFE9C5' }}>{p.name}</span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${p.active ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                  {p.active ? 'Actif' : 'Inactif'}
                </span>
              </div>
              <p className="text-xs line-clamp-2 mt-0.5" style={{ color: 'rgba(183,164,134,0.4)' }}>{p.description}</p>
            </div>
            <div className="flex gap-1.5">
              <button onClick={() => toggleActive(p)} disabled={up === p.id} className="p-1.5 rounded-lg transition-colors"
                style={{ background: 'rgba(183,164,134,0.06)' }} title={p.active ? 'Desactiver' : 'Activer'}>
                {p.active ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
              {p.link && <a href={p.link} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-lg transition-colors hover:bg-[#B7A486]/10"
                style={{ background: 'rgba(183,164,134,0.06)' }}><ExternalLink size={14} /></a>}
              <button onClick={() => del(p.id)} disabled={up === p.id} className="p-1.5 rounded-lg hover:bg-red-500/10 hover:text-red-400 transition-colors"
                style={{ background: 'rgba(183,164,134,0.06)' }}><Trash2 size={14} /></button>
              {up === p.id && <Loader2 size={14} className="animate-spin" />}
            </div>
          </div>
        ))}
        {partners.length === 0 && !showForm && <p className="text-center py-10 text-sm" style={{ color: 'rgba(183,164,134,0.3)' }}>Aucun partenaire</p>}
      </div>
    </div>
  );
}
