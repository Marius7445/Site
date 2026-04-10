import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import { 
  Sparkles, Home, Compass, MessageSquare, FileImage, User,
  LogOut, Shield, Menu, X, Crown, ChevronDown, Bell, Heart, 
  AtSign, MessageCircle, Repeat2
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
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <div onClick={() => setOpen(!open)}>{trigger}</div>
      {open && (
        <div 
          className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} mt-2 py-2 bg-[#111] border border-white/10 rounded-xl shadow-2xl z-50 animate-fade-up min-w-[300px]`}
          onClick={() => setOpen(false)}
        >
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

  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const [notifsRes, countRes] = await Promise.all([
        axios.get(`${API_URL}/api/notifications`),
        axios.get(`${API_URL}/api/notifications/unread-count`)
      ]);
      setNotifications(notifsRes.data);
      setUnreadCount(countRes.data.count);
    } catch (err) {
      // Silently fail
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  const handleMarkAllRead = async (e) => {
    e.stopPropagation();
    try {
      await axios.post(`${API_URL}/api/notifications/read-all`);
      setUnreadCount(0);
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch (err) {
      console.error('Error marking notifications read:', err);
    }
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'like': return <Heart size={14} className="text-red-400" />;
      case 'follow': return <User size={14} className="text-blue-400" />;
      case 'mention': return <AtSign size={14} className="text-[#D4AF37]" />;
      case 'reply': return <MessageCircle size={14} className="text-green-400" />;
      case 'repost': return <Repeat2 size={14} className="text-[#D4AF37]" />;
      default: return <Bell size={14} />;
    }
  };

  const timeAgo = (dateStr) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'maintenant';
    if (mins < 60) return `${mins}m`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h`;
    return `${Math.floor(hours / 24)}j`;
  };

  return (
    <header className="sticky top-0 z-50 bg-[#050505]/80 backdrop-blur-xl border-b border-white/[0.08]" data-testid="header">
      <div className="max-w-6xl mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2 text-[#D4AF37] font-bold text-xl">
            <Sparkles size={22} />
            <span className="hidden sm:inline">FiveSurface</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map(item => (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  location.pathname === item.path
                    ? 'bg-[#D4AF37] text-black'
                    : 'text-[#A1A1AA] hover:text-white hover:bg-white/5'
                }`}
                data-testid={`nav-${item.label.toLowerCase()}`}
              >
                <item.icon size={16} />
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <>
                <Dropdown
                  trigger={
                    <button 
                      className="relative p-2.5 hover:bg-white/5 rounded-lg transition-colors"
                      data-testid="notifications-btn"
                    >
                      <Bell size={20} />
                      {unreadCount > 0 && (
                        <span className="absolute top-1 right-1 w-4 h-4 bg-[#D4AF37] text-black text-xs font-bold rounded-full flex items-center justify-center">
                          {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                      )}
                    </button>
                  }
                >
                  <div className="px-4 py-2 border-b border-white/[0.08] flex items-center justify-between">
                    <h3 className="font-semibold text-sm">Notifications</h3>
                    {unreadCount > 0 && (
                      <button 
                        onClick={handleMarkAllRead} 
                        className="text-[#D4AF37] text-xs font-medium hover:underline"
                        data-testid="mark-all-read-btn"
                      >
                        Tout lire
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-[#A1A1AA] text-sm">
                        Aucune notification
                      </div>
                    ) : (
                      notifications.slice(0, 20).map(notif => (
                        <div 
                          key={notif.id}
                          className={`px-4 py-3 hover:bg-white/5 cursor-pointer flex items-start gap-3 ${
                            !notif.read ? 'bg-[#D4AF37]/5' : ''
                          }`}
                        >
                          <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
                            {getNotificationIcon(notif.type)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm">
                              <span className="font-medium">{notif.from_user}</span>{' '}
                              <span className="text-[#A1A1AA]">{notif.text}</span>
                            </p>
                            <p className="text-xs text-[#A1A1AA]/60 mt-0.5">{timeAgo(notif.created_at)}</p>
                          </div>
                          {!notif.read && (
                            <div className="w-2 h-2 bg-[#D4AF37] rounded-full flex-shrink-0 mt-2" />
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </Dropdown>

                <Dropdown
                  trigger={
                    <button
                      className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-white/5 transition-colors"
                      data-testid="user-menu-btn"
                    >
                      <Avatar src={user?.avatar} name={user?.name} size={32} />
                      <div className="hidden sm:block text-left">
                        <div className="text-sm font-medium flex items-center gap-1">
                          {user?.name}
                          {user?.is_premium && <Crown size={12} className="text-[#D4AF37]" />}
                        </div>
                      </div>
                      <ChevronDown size={14} className="text-[#A1A1AA] hidden sm:block" />
                    </button>
                  }
                >
                  <div className="px-4 py-3 border-b border-white/[0.08]">
                    <div className="font-semibold">{user?.name}</div>
                    <div className="text-sm text-[#A1A1AA]">{user?.handle || user?.email}</div>
                  </div>
                  <div className="py-1">
                    <Link to="/profile" className="flex items-center gap-3 px-4 py-2.5 hover:bg-white/5 transition-colors" data-testid="menu-profile">
                      <User size={16} /> Mon profil
                    </Link>
                    {isAdmin && (
                      <Link to="/admin" className="flex items-center gap-3 px-4 py-2.5 hover:bg-white/5 transition-colors text-red-400" data-testid="menu-admin">
                        <Shield size={16} /> Panel Admin
                      </Link>
                    )}
                  </div>
                  <div className="py-1 border-t border-white/[0.08]">
                    <button onClick={logout} className="flex items-center gap-3 px-4 py-2.5 hover:bg-white/5 transition-colors w-full text-left text-[#A1A1AA]" data-testid="menu-logout">
                      <LogOut size={16} /> Déconnexion
                    </button>
                  </div>
                </Dropdown>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login" className="btn-secondary text-sm" data-testid="header-login">Se connecter</Link>
                <Link to="/register" className="btn-gold text-sm hidden sm:inline-flex" data-testid="header-register">S'inscrire</Link>
              </div>
            )}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 hover:bg-white/5 rounded-lg transition-colors"
              data-testid="mobile-menu-btn"
            >
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav className="lg:hidden py-4 border-t border-white/[0.08] animate-fade-up">
            {NAV_ITEMS.map(item => (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                  location.pathname === item.path
                    ? 'bg-[#D4AF37] text-black'
                    : 'text-[#A1A1AA] hover:text-white hover:bg-white/5'
                }`}
              >
                <item.icon size={18} />
                {item.label}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}
