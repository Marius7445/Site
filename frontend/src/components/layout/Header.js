import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { 
  Sparkles, Home, Compass, MessageSquare, FileImage, User,
  LogOut, Shield, Menu, X, Crown, ChevronDown, Bell, Heart, 
  AtSign, MessageCircle
} from 'lucide-react';
import { Avatar } from '@/components/ui/Icons';

const NAV_ITEMS = [
  { path: '/', label: 'Accueil', icon: Home },
  { path: '/explorer', label: 'Explorer', icon: Compass },
  { path: '/forum', label: 'Forum', icon: MessageSquare },
  { path: '/converter', label: 'Convertisseur', icon: FileImage }
];

// Fake notifications
const FAKE_NOTIFICATIONS = [
  { id: 1, type: 'like', user: 'MapMaster', text: 'a aimé votre mapping', time: '2m' },
  { id: 2, type: 'follow', user: 'ScriptPro', text: 'vous suit maintenant', time: '15m' },
  { id: 3, type: 'mention', user: 'TextureKing', text: 'vous a mentionné', time: '1h' },
  { id: 4, type: 'reply', user: 'DevMaster', text: 'a répondu à votre post', time: '3h' }
];

// Custom Dropdown
function Dropdown({ trigger, children, align = 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <div onClick={() => setOpen(!open)}>{trigger}</div>
      {open && (
        <>
          <div 
            className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} mt-2 py-2 bg-[#0A0A0A] border border-white/10 rounded-2xl shadow-xl z-50 animate-fade-up min-w-[280px]`}
            onClick={() => setOpen(false)}
          >
            {children}
          </div>
        </>
      )}
    </div>
  );
}

export default function Header() {
  const location = useLocation();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unreadCount] = useState(FAKE_NOTIFICATIONS.length);

  const handleLogout = async () => {
    await logout();
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'like': return <Heart size={14} className="text-red-400" />;
      case 'follow': return <User size={14} className="text-blue-400" />;
      case 'mention': return <AtSign size={14} className="text-[#D4AF37]" />;
      case 'reply': return <MessageCircle size={14} className="text-green-400" />;
      default: return <Bell size={14} />;
    }
  };

  return (
    <header className="sticky top-0 z-50 backdrop-blur-2xl bg-black/60 border-b border-white/5" data-testid="header">
      <div className="max-w-6xl mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 text-[#D4AF37] font-bold text-xl">
            <Sparkles size={22} />
            <span className="hidden sm:inline">FiveSurface</span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map(item => (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                  location.pathname === item.path
                    ? 'bg-[#D4AF37] text-black'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
                data-testid={`nav-${item.label.toLowerCase()}`}
              >
                <item.icon size={16} />
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Right Section */}
          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <>
                {/* Notifications */}
                <Dropdown
                  trigger={
                    <button 
                      className="relative p-2.5 hover:bg-white/5 rounded-full transition-colors"
                      data-testid="notifications-btn"
                    >
                      <Bell size={20} />
                      {unreadCount > 0 && (
                        <span className="absolute top-1 right-1 w-4 h-4 bg-[#D4AF37] text-black text-xs font-bold rounded-full flex items-center justify-center">
                          {unreadCount}
                        </span>
                      )}
                    </button>
                  }
                >
                  <div className="px-4 py-2 border-b border-white/5">
                    <h3 className="font-semibold">Notifications</h3>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {FAKE_NOTIFICATIONS.map(notif => (
                      <div 
                        key={notif.id}
                        className="px-4 py-3 hover:bg-white/5 cursor-pointer flex items-start gap-3"
                      >
                        <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center">
                          {getNotificationIcon(notif.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm">
                            <span className="font-medium">{notif.user}</span>{' '}
                            <span className="text-gray-400">{notif.text}</span>
                          </p>
                          <p className="text-xs text-gray-500 mt-0.5">{notif.time}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="px-4 py-2 border-t border-white/5">
                    <button className="text-[#D4AF37] text-sm font-medium hover:underline">
                      Tout marquer comme lu
                    </button>
                  </div>
                </Dropdown>

                {/* User Menu */}
                <Dropdown
                  trigger={
                    <button
                      className="flex items-center gap-2 p-1.5 rounded-full hover:bg-white/5 transition-colors"
                      data-testid="user-menu-btn"
                    >
                      <Avatar src={user?.avatar} name={user?.name} size={32} />
                      <div className="hidden sm:block text-left">
                        <div className="text-sm font-medium flex items-center gap-1">
                          {user?.name}
                          {user?.is_premium && <Crown size={12} className="text-[#D4AF37]" />}
                        </div>
                      </div>
                      <ChevronDown size={14} className="text-gray-500 hidden sm:block" />
                    </button>
                  }
                >
                  <div className="px-4 py-3 border-b border-white/5">
                    <div className="font-semibold">{user?.name}</div>
                    <div className="text-sm text-gray-500">{user?.handle || user?.email}</div>
                  </div>
                  <div className="py-1">
                    <Link
                      to="/profile"
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-white/5 transition-colors"
                      data-testid="menu-profile"
                    >
                      <User size={16} />
                      Mon profil
                    </Link>
                    {isAdmin && (
                      <Link
                        to="/admin"
                        className="flex items-center gap-3 px-4 py-2.5 hover:bg-white/5 transition-colors text-red-400"
                        data-testid="menu-admin"
                      >
                        <Shield size={16} />
                        Panel Admin
                      </Link>
                    )}
                  </div>
                  <div className="py-1 border-t border-white/5">
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-white/5 transition-colors w-full text-left text-gray-400"
                      data-testid="menu-logout"
                    >
                      <LogOut size={16} />
                      Déconnexion
                    </button>
                  </div>
                </Dropdown>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link 
                  to="/login" 
                  className="btn-secondary text-sm"
                  data-testid="header-login"
                >
                  Se connecter
                </Link>
                <Link 
                  to="/register" 
                  className="btn-gold text-sm hidden sm:inline-flex"
                  data-testid="header-register"
                >
                  S'inscrire
                </Link>
              </div>
            )}

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 hover:bg-white/5 rounded-xl transition-colors"
              data-testid="mobile-menu-btn"
            >
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <nav className="lg:hidden py-4 border-t border-white/5 animate-fade-up">
            {NAV_ITEMS.map(item => (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
                  location.pathname === item.path
                    ? 'bg-[#D4AF37] text-black'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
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
