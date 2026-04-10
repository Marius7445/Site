import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { 
  Sparkles, Home, Compass, MessageSquare, FileImage, Palette, User,
  LogOut, Shield, Menu, X, Crown, ChevronDown
} from 'lucide-react';
import { Avatar } from '@/components/ui/Icons';

const NAV_ITEMS = [
  { path: '/', label: 'Accueil', icon: Home },
  { path: '/explorer', label: 'Explorer', icon: Compass },
  { path: '/forum', label: 'Forum', icon: MessageSquare },
  { path: '/converter', label: 'Convertisseur', icon: FileImage },
  { path: '/studio', label: 'Studio', icon: Palette }
];

export default function Header() {
  const location = useLocation();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    setUserMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 backdrop-blur-2xl bg-black/60 border-b border-white/5" data-testid="header">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 text-[#D4AF37] font-bold text-xl">
            <Sparkles size={24} />
            <span className="hidden sm:inline">FiveSurface</span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1">
            {NAV_ITEMS.map(item => (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-2 px-4 py-2 rounded-full transition-colors ${
                  location.pathname === item.path
                    ? 'bg-[#D4AF37] text-black'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
                data-testid={`nav-${item.label.toLowerCase()}`}
              >
                <item.icon size={18} />
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Right Section */}
          <div className="flex items-center gap-4">
            {isAuthenticated ? (
              <div className="relative">
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 p-1 rounded-full hover:bg-white/5 transition-colors"
                  data-testid="user-menu-btn"
                >
                  <Avatar src={user?.avatar} name={user?.name} size={36} />
                  <div className="hidden sm:block text-left">
                    <div className="text-sm font-medium flex items-center gap-1">
                      {user?.name}
                      {user?.is_premium && <Crown size={14} className="text-[#D4AF37]" />}
                    </div>
                    <div className="text-xs text-gray-500">{user?.handle}</div>
                  </div>
                  <ChevronDown size={16} className="text-gray-500 hidden sm:block" />
                </button>

                {/* Dropdown Menu */}
                {userMenuOpen && (
                  <>
                    <div 
                      className="fixed inset-0 z-40" 
                      onClick={() => setUserMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-56 card p-2 z-50 animate-fade-up">
                      <Link
                        to="/profile"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-white/5 transition-colors"
                        data-testid="menu-profile"
                      >
                        <User size={18} />
                        Mon profil
                      </Link>
                      {isAdmin && (
                        <Link
                          to="/admin"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-white/5 transition-colors text-red-400"
                          data-testid="menu-admin"
                        >
                          <Shield size={18} />
                          Panel Admin
                        </Link>
                      )}
                      <hr className="my-2 border-white/5" />
                      <button
                        onClick={handleLogout}
                        className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-white/5 transition-colors w-full text-left text-gray-400"
                        data-testid="menu-logout"
                      >
                        <LogOut size={18} />
                        Déconnexion
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link 
                  to="/login" 
                  className="btn-secondary"
                  data-testid="header-login"
                >
                  Se connecter
                </Link>
                <Link 
                  to="/register" 
                  className="btn-gold hidden sm:inline-flex"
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
              {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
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
                <item.icon size={20} />
                {item.label}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}
