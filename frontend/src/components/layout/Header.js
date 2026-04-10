import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import {
  Sparkles, Home, Compass, MessageSquare, FileImage, User,
  LogOut, Shield, Menu, X, Crown, ChevronDown, Bell, Heart,
  MessageCircle, Repeat2, ExternalLink
} from 'lucide-react';
import { Avatar } from '@/components/ui/Icons';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const NAV_ITEMS = [
  { path: '/', label: 'Accueil', icon: Home },
  { path: '/explorer', label: 'Explorer', icon: Compass },
  { path: '/forum', label: 'Forum', icon: MessageSquare },
  { path: '/converter', label: 'Convertisseur', icon: FileImage }
];

function Dropdown({ trigger, children, align = 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  return (
    <div className="relative" ref={ref}>
      <div onClick={() => setOpen(!open)}>{trigger}</div>
      {open && (
        <div className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} mt-2 py-2 glass-strong rounded-xl shadow-2xl z-50 animate-fade-up min-w-[300px]`} onClick={() => setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  );
}

export default function Header() {
  const location = useLocation();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [partnerPopup, setPartnerPopup] = useState(null);

  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const [nRes, cRes] = await Promise.all([
        axios.get(`${API_URL}/api/notifications`),
        axios.get(`${API_URL}/api/notifications/unread-count`)
      ]);
      setNotifications(nRes.data);
      setUnreadCount(cRes.data.count);
    } catch (err) { /* silent */ }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  // Partner popup - show occasionally
  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const res = await axios.get(`${API_URL}/api/partners/featured`);
        if (res.data && res.data.name) setPartnerPopup(res.data);
      } catch (err) { /* silent */ }
    }, 15000);
    return () => clearTimeout(timer);
  }, []);

  const handleMarkAllRead = async (e) => {
    e.stopPropagation();
    try {
      await axios.post(`${API_URL}/api/notifications/read-all`);
      setUnreadCount(0);
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch (err) {}
  };

  const getNotifIcon = (type) => {
    switch (type) {
      case 'like': return <Heart size={13} className="text-red-400" />;
      case 'reply': return <MessageCircle size={13} className="text-emerald-400" />;
      case 'repost': return <Repeat2 size={13} className="text-[#B7A486]" />;
      default: return <Bell size={13} />;
    }
  };

  const timeAgo = (d) => {
    const m = Math.floor((Date.now() - new Date(d).getTime()) / 60000);
    if (m < 1) return 'maintenant';
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h`;
    return `${Math.floor(h / 24)}j`;
  };

  return (
    <>
      <header className="sticky top-0 z-50 border-b" style={{ background: 'rgba(10,10,10,0.7)', backdropFilter: 'blur(40px) saturate(1.4)', borderColor: 'rgba(183,164,134,0.08)' }} data-testid="header">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex items-center justify-between h-14">
            <Link to="/" className="flex items-center gap-2 font-bold text-lg" style={{ color: '#B7A486' }}>
              <Sparkles size={20} />
              <span className="hidden sm:inline">FiveSurface</span>
            </Link>

            <nav className="hidden lg:flex items-center gap-1">
              {NAV_ITEMS.map(item => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-2 px-4 py-1.5 rounded-xl text-sm font-medium transition-all ${
                    location.pathname === item.path
                      ? 'text-[#0A0A0A]'
                      : 'hover:bg-[#B7A486]/8'
                  }`}
                  style={location.pathname === item.path ? { background: '#B7A486', color: '#0A0A0A' } : { color: 'rgba(183,164,134,0.6)' }}
                  data-testid={`nav-${item.label.toLowerCase()}`}
                >
                  <item.icon size={15} />
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="flex items-center gap-1.5">
              {isAuthenticated ? (
                <>
                  <Dropdown trigger={
                    <button className="relative p-2 rounded-xl transition-colors hover:bg-[#B7A486]/8" data-testid="notifications-btn">
                      <Bell size={18} style={{ color: 'rgba(183,164,134,0.6)' }} />
                      {unreadCount > 0 && (
                        <span className="absolute top-1 right-1 w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center" style={{ background: '#B7A486', color: '#0A0A0A' }}>
                          {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                      )}
                    </button>
                  }>
                    <div className="px-4 py-2.5 border-b flex items-center justify-between" style={{ borderColor: 'rgba(183,164,134,0.08)' }}>
                      <h3 className="font-semibold text-sm" style={{ color: '#FFE9C5' }}>Notifications</h3>
                      {unreadCount > 0 && (
                        <button onClick={handleMarkAllRead} className="text-xs font-medium hover:underline" style={{ color: '#B7A486' }} data-testid="mark-all-read-btn">
                          Tout lire
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="px-4 py-8 text-center text-sm" style={{ color: 'rgba(183,164,134,0.4)' }}>Aucune notification</div>
                      ) : notifications.slice(0, 15).map(n => (
                        <div key={n.id} className={`px-4 py-2.5 flex items-start gap-3 hover:bg-[#B7A486]/5 cursor-pointer ${!n.read ? 'bg-[#B7A486]/5' : ''}`}>
                          <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(183,164,134,0.08)' }}>
                            {getNotifIcon(n.type)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm"><span className="font-medium" style={{ color: '#FFE9C5' }}>{n.from_user}</span>{' '}<span style={{ color: 'rgba(183,164,134,0.5)' }}>{n.text}</span></p>
                            <p className="text-xs mt-0.5" style={{ color: 'rgba(183,164,134,0.3)' }}>{timeAgo(n.created_at)}</p>
                          </div>
                          {!n.read && <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-2" style={{ background: '#B7A486' }} />}
                        </div>
                      ))}
                    </div>
                  </Dropdown>

                  <Dropdown trigger={
                    <button className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-[#B7A486]/8 transition-colors" data-testid="user-menu-btn">
                      <Avatar src={user?.avatar} name={user?.name} size={28} />
                      <span className="hidden sm:block text-sm font-medium" style={{ color: '#FFE9C5' }}>{user?.name}</span>
                      <ChevronDown size={13} style={{ color: 'rgba(183,164,134,0.4)' }} className="hidden sm:block" />
                    </button>
                  }>
                    <div className="px-4 py-3 border-b" style={{ borderColor: 'rgba(183,164,134,0.08)' }}>
                      <div className="font-semibold" style={{ color: '#FFE9C5' }}>{user?.name}</div>
                      <div className="text-sm" style={{ color: 'rgba(183,164,134,0.4)' }}>{user?.email}</div>
                    </div>
                    <div className="py-1">
                      <Link to="/profile" className="flex items-center gap-3 px-4 py-2 hover:bg-[#B7A486]/5 transition-colors text-sm" style={{ color: '#FFE9C5' }} data-testid="menu-profile">
                        <User size={15} /> Mon profil
                      </Link>
                      {isAdmin && (
                        <Link to="/admin" className="flex items-center gap-3 px-4 py-2 hover:bg-[#B7A486]/5 transition-colors text-sm text-red-400" data-testid="menu-admin">
                          <Shield size={15} /> Panel Admin
                        </Link>
                      )}
                    </div>
                    <div className="py-1 border-t" style={{ borderColor: 'rgba(183,164,134,0.08)' }}>
                      <button onClick={logout} className="flex items-center gap-3 px-4 py-2 hover:bg-[#B7A486]/5 transition-colors w-full text-left text-sm" style={{ color: 'rgba(183,164,134,0.4)' }} data-testid="menu-logout">
                        <LogOut size={15} /> Deconnexion
                      </button>
                    </div>
                  </Dropdown>
                </>
              ) : (
                <div className="flex items-center gap-2">
                  <Link to="/login" className="btn-secondary text-sm py-2 px-4" data-testid="header-login">Se connecter</Link>
                  <Link to="/register" className="btn-gold text-sm py-2 px-4 hidden sm:inline-flex" data-testid="header-register">S'inscrire</Link>
                </div>
              )}
              <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="lg:hidden p-2 rounded-xl hover:bg-[#B7A486]/8" data-testid="mobile-menu-btn">
                {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>
          {mobileMenuOpen && (
            <nav className="lg:hidden py-3 border-t animate-fade-up" style={{ borderColor: 'rgba(183,164,134,0.08)' }}>
              {NAV_ITEMS.map(item => (
                <Link key={item.path} to={item.path} onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-colors text-sm ${location.pathname === item.path ? 'text-[#0A0A0A]' : ''}`}
                  style={location.pathname === item.path ? { background: '#B7A486', color: '#0A0A0A' } : { color: 'rgba(183,164,134,0.6)' }}>
                  <item.icon size={16} /> {item.label}
                </Link>
              ))}
            </nav>
          )}
        </div>
      </header>

      {/* Partner Popup */}
      {partnerPopup && (
        <div className="fixed top-20 right-4 z-40 animate-fade-up" style={{ maxWidth: '320px' }} data-testid="partner-popup">
          <div className="glass-strong rounded-xl p-4 shadow-2xl">
            <div className="flex items-start justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: '#B7A486' }}>Partenaire</span>
              <button onClick={() => setPartnerPopup(null)} className="p-1 rounded-lg hover:bg-white/5"><X size={14} /></button>
            </div>
            {partnerPopup.image_url && (
              <img src={partnerPopup.image_url} alt={partnerPopup.name} className="w-full h-32 object-cover rounded-lg mb-3" />
            )}
            <h4 className="font-semibold text-sm mb-1" style={{ color: '#FFE9C5' }}>{partnerPopup.name}</h4>
            <p className="text-xs mb-3" style={{ color: 'rgba(183,164,134,0.5)' }}>{partnerPopup.description}</p>
            {partnerPopup.link && (
              <a href={partnerPopup.link} target="_blank" rel="noopener noreferrer" className="btn-gold text-xs py-1.5 px-3 w-full justify-center">
                <ExternalLink size={12} /> Decouvrir
              </a>
            )}
          </div>
        </div>
      )}
    </>
  );
}
