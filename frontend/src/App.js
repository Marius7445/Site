import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Header from './components/Header';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import AuthCallback from './pages/AuthCallback';
import StudioPage from './pages/StudioPage';
import ExplorePage from './pages/ExplorePage';
import ConverterPage from './pages/ConverterPage';
import { ForumCategoriesPage, ForumCategoryPage, ForumPostPage, NewPostPage } from './pages/ForumPages';
import { ProfilePage, UserProfilePage, RankingPage, NotificationsPage } from './pages/ProfilePages';
import AdminPage from './pages/AdminPage';
import LosSantosMapPage from './pages/LosSantosMapPage';
import { Toaster } from 'sonner';
import { AnimatePresence, motion } from 'framer-motion';
import './App.css';

// Scroll to top on route change
const ScrollToTop = () => {
  const { pathname } = useLocation();
  
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname]);
  
  return null;
};

// Check for OAuth callbacks
const AuthRedirectHandler = () => {
  const location = useLocation();
  
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    // Clear auth success param after processing
    if (params.get('auth') === 'success') {
      window.history.replaceState({}, '', location.pathname);
    }
  }, [location]);
  
  return null;
};

// Page wrapper for animations
const PageWrapper = ({ children }) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -10 }}
    transition={{ duration: 0.3 }}
  >
    {children}
  </motion.div>
);

function AppRouter() {
  const location = useLocation();

  // CRITICAL: Check URL fragment for session_id DURING RENDER (not in useEffect)
  // This prevents race conditions with the auth check
  if (location.hash?.includes('session_id=') || location.pathname === '/auth/callback') {
    return <AuthCallback />;
  }

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        {/* Public Routes */}
        <Route path="/" element={<PageWrapper><HomePage /></PageWrapper>} />
        <Route path="/login" element={<PageWrapper><LoginPage /></PageWrapper>} />
        <Route path="/register" element={<PageWrapper><RegisterPage /></PageWrapper>} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/explore" element={<PageWrapper><ExplorePage /></PageWrapper>} />
        <Route path="/converter" element={<PageWrapper><ConverterPage /></PageWrapper>} />
        <Route path="/ranking" element={<PageWrapper><RankingPage /></PageWrapper>} />
        
        {/* Forum Routes */}
        <Route path="/forum" element={<PageWrapper><ForumCategoriesPage /></PageWrapper>} />
        <Route path="/forum/category/:categoryId" element={<PageWrapper><ForumCategoryPage /></PageWrapper>} />
        <Route path="/forum/post/:postId" element={<PageWrapper><ForumPostPage /></PageWrapper>} />
        <Route path="/forum/new" element={<PageWrapper><NewPostPage /></PageWrapper>} />
        
        {/* User Routes */}
        <Route path="/studio" element={<PageWrapper><StudioPage /></PageWrapper>} />
        <Route path="/profile" element={<PageWrapper><ProfilePage /></PageWrapper>} />
        <Route path="/user/:userId" element={<PageWrapper><UserProfilePage /></PageWrapper>} />
        <Route path="/notifications" element={<PageWrapper><NotificationsPage /></PageWrapper>} />
        
        {/* Map Route */}
        <Route path="/map" element={<LosSantosMapPage />} />

        {/* Admin Routes */}
        <Route path="/admin" element={<PageWrapper><AdminPage /></PageWrapper>} />
        
        {/* 404 */}
        <Route path="*" element={
          <PageWrapper>
            <div className="min-h-screen pt-20 flex items-center justify-center">
              <div className="text-center">
                <motion.h1 
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="font-heading text-8xl font-bold gradient-text mb-4"
                >
                  404
                </motion.h1>
                <p className="text-[#FFE9C5]/60 mb-8 text-lg">Cette page n'existe pas</p>
                <a href="/" className="btn-primary">
                  Retour à l'accueil
                </a>
              </div>
            </div>
          </PageWrapper>
        } />
      </Routes>
    </AnimatePresence>
  );
}

function AppContent() {
  return (
    <div className="flex flex-col min-h-screen bg-[#050A11] relative">
      {/* Noise overlay for premium feel */}
      <div className="noise-overlay" />
      
      <ScrollToTop />
      <AuthRedirectHandler />
      <Header />
      <main className="flex-1">
        <AppRouter />
      </main>
      <Footer />
      <Toaster 
        position="bottom-right"
        toastOptions={{
          style: {
            background: 'rgba(5, 10, 17, 0.95)',
            border: '1px solid rgba(183, 164, 134, 0.15)',
            color: '#FFE9C5',
            backdropFilter: 'blur(20px)',
            borderRadius: '12px',
          },
        }}
      />
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
