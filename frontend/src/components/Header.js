import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth, api } from '../context/AuthContext';
import { 
  House, 
  Compass, 
  ChatCircle, 
  User, 
  SignOut, 
  Bell,
  Crown,
  Gear,
  List,
  X,
  FileArrowDown,
  Trophy,
  MapTrifold
} from '@phosphor-icons/react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const Header = () => {
  const { user, logout, isAuthenticated, isAdmin, isPremium } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      api.get(`${API_URL}/api/notifications/unread-count`, { withCredentials: true })
        .then(res => setUnreadCount(res.data.count))
        .catch(() => {});
    }
  }, [isAuthenticated, location]);

  const navItems = [
    { path: '/', label: 'Accueil', icon: House },
    { path: '/explore', label: 'Explorer', icon: Compass },
    { path: '/converter', label: 'Convertisseur', icon: FileArrowDown },
    { path: '/map', label: 'Los Santos', icon: MapTrifold },
    { path: '/forum', label: 'Forum', icon: ChatCircle },
    { path: '/ranking', label: 'Classement', icon: Trophy },
  ];

  const isActive = (path) => location.pathname === path;

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <>
      <motion.header 
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
          scrolled ? 'glass border-b border-[#B7A486]/10' : 'bg-transparent'
        }`}
        data-testid="header"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 lg:h-20">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-3 group" data-testid="logo-link">
              <motion.div 
                whileHover={{ rotate: 5, scale: 1.05 }}
                className="w-10 h-10 lg:w-12 lg:h-12 rounded-xl bg-gradient-to-br from-[#B7A486] to-[#8a7a5f] flex items-center justify-center shadow-lg shadow-[#B7A486]/20"
              >
                <span className="text-[#050A11] font-bold text-lg lg:text-xl">5S</span>
              </motion.div>
              <span className="font-heading font-bold text-xl lg:text-2xl text-[#FFE9C5] hidden sm:block group-hover:text-[#B7A486] transition-colors">
                FiveSurface
              </span>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center gap-1">
              {navItems.map((item, index) => (
                <motion.div
                  key={item.path}
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Link
                    to={item.path}
                    data-testid={`nav-${item.label.toLowerCase()}`}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-full transition-all duration-300 ${
                      isActive(item.path)
                        ? 'bg-[#B7A486]/15 text-[#B7A486] shadow-inner'
                        : 'text-[#FFE9C5]/70 hover:text-[#FFE9C5] hover:bg-[#B7A486]/5'
                    }`}
                  >
                    <item.icon size={18} weight={isActive(item.path) ? 'fill' : 'regular'} />
                    <span className="text-sm font-medium">{item.label}</span>
                  </Link>
                </motion.div>
              ))}
            </nav>

            {/* Right Section */}
            <div className="flex items-center gap-2 lg:gap-3">
              {isAuthenticated ? (
                <>
                  {/* Notifications */}
                  <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                    <Link
                      to="/notifications"
                      className="relative p-2.5 rounded-full hover:bg-[#B7A486]/10 transition-all duration-300"
                      data-testid="notifications-link"
                    >
                      <Bell size={22} className="text-[#FFE9C5]/70" />
                      {unreadCount > 0 && (
                        <motion.span 
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-[#B7A486] rounded-full flex items-center justify-center text-[10px] font-bold text-[#050A11]"
                        >
                          {unreadCount > 9 ? '9+' : unreadCount}
                        </motion.span>
                      )}
                    </Link>
                  </motion.div>

                  {/* User Menu */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <motion.button 
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        className="flex items-center gap-2 p-1.5 pr-4 rounded-full hover:bg-[#B7A486]/10 transition-all duration-300 border border-transparent hover:border-[#B7A486]/20"
                        data-testid="user-menu-trigger"
                      >
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#B7A486] to-[#8a7a5f] flex items-center justify-center overflow-hidden ring-2 ring-[#B7A486]/20">
                          {user.avatar ? (
                            <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                          ) : (
                            <User size={18} className="text-[#050A11]" />
                          )}
                        </div>
                        <span className="text-sm font-medium text-[#FFE9C5] hidden md:block max-w-[100px] truncate">
                          {user.name}
                        </span>
                        {isPremium && <Crown size={14} className="text-[#B7A486]" weight="fill" />}
                      </motion.button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent 
                      className="w-60 bg-[#050A11]/98 border-[#B7A486]/15 backdrop-blur-2xl rounded-xl shadow-2xl"
                      align="end"
                      sideOffset={8}
                    >
                      <div className="px-3 py-2 border-b border-[#B7A486]/10">
                        <p className="text-sm font-medium text-[#FFE9C5]">{user.name}</p>
                        <p className="text-xs text-[#FFE9C5]/50 truncate">{user.email}</p>
                      </div>
                      <div className="py-1">
                        <DropdownMenuItem 
                          onClick={() => navigate('/profile')}
                          className="text-[#FFE9C5] focus:bg-[#B7A486]/10 focus:text-[#FFE9C5] cursor-pointer mx-1 rounded-lg"
                          data-testid="menu-profile"
                        >
                          <User className="mr-3 h-4 w-4" />
                          Mon Profil
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          onClick={() => navigate('/studio')}
                          className="text-[#FFE9C5] focus:bg-[#B7A486]/10 focus:text-[#FFE9C5] cursor-pointer mx-1 rounded-lg"
                          data-testid="menu-studio"
                        >
                          <Compass className="mr-3 h-4 w-4" />
                          Mon Studio
                        </DropdownMenuItem>
                        {isAdmin && (
                          <DropdownMenuItem 
                            onClick={() => navigate('/admin')}
                            className="text-[#B7A486] focus:bg-[#B7A486]/10 focus:text-[#B7A486] cursor-pointer mx-1 rounded-lg"
                            data-testid="menu-admin"
                          >
                            <Gear className="mr-3 h-4 w-4" />
                            Administration
                          </DropdownMenuItem>
                        )}
                      </div>
                      <DropdownMenuSeparator className="bg-[#B7A486]/10" />
                      <div className="py-1">
                        <DropdownMenuItem 
                          onClick={handleLogout}
                          className="text-red-400 focus:bg-red-500/10 focus:text-red-400 cursor-pointer mx-1 rounded-lg"
                          data-testid="menu-logout"
                        >
                          <SignOut className="mr-3 h-4 w-4" />
                          Déconnexion
                        </DropdownMenuItem>
                      </div>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              ) : (
                <div className="flex items-center gap-2">
                  <Link
                    to="/login"
                    className="btn-secondary text-sm px-5 py-2"
                    data-testid="login-link"
                  >
                    Connexion
                  </Link>
                  <Link
                    to="/register"
                    className="btn-primary text-sm px-5 py-2 hidden sm:inline-flex"
                    data-testid="register-link"
                  >
                    S'inscrire
                  </Link>
                </div>
              )}

              {/* Mobile Menu Button */}
              <motion.button 
                whileTap={{ scale: 0.9 }}
                className="lg:hidden p-2 rounded-xl hover:bg-[#B7A486]/10 transition-colors"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                data-testid="mobile-menu-btn"
              >
                {mobileMenuOpen ? (
                  <X size={24} className="text-[#FFE9C5]" />
                ) : (
                  <List size={24} className="text-[#FFE9C5]" />
                )}
              </motion.button>
            </div>
          </div>
        </div>
      </motion.header>

      {/* Mobile Navigation Overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 lg:hidden"
          >
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
            <motion.nav 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="absolute right-0 top-0 bottom-0 w-72 bg-[#050A11]/98 border-l border-[#B7A486]/10 py-20 px-4"
            >
              {navItems.map((item, index) => (
                <motion.div
                  key={item.path}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Link
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-4 px-4 py-4 rounded-xl transition-all mb-1 ${
                      isActive(item.path)
                        ? 'bg-[#B7A486]/15 text-[#B7A486]'
                        : 'text-[#FFE9C5]/70 hover:text-[#FFE9C5] hover:bg-[#B7A486]/5'
                    }`}
                  >
                    <item.icon size={22} weight={isActive(item.path) ? 'fill' : 'regular'} />
                    <span className="font-medium">{item.label}</span>
                  </Link>
                </motion.div>
              ))}
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Header;
