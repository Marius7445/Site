import React from 'react';
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import Header from '@/components/layout/Header';
import HomePage from '@/pages/Home';
import { LoginPage, RegisterPage, AuthCallback } from '@/pages/Auth';
import ExplorerPage from '@/pages/Explorer';
import ForumPage from '@/pages/Forum';
import ConverterPage from '@/pages/Converter';
import ProfilePage from '@/pages/Profile';
import AdminPage from '@/pages/Admin';
import StudioPage from '@/pages/Studio';
import { Loader2 } from 'lucide-react';
import '@/index.css';

// Protected Route Component
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <Loader2 size={48} className="animate-spin text-[#D4AF37]" />
      </div>
    );
  }

  if (!user || user === false) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

// Layout with Header
function Layout({ children }) {
  const location = useLocation();
  const hideHeader = ['/login', '/register', '/auth/callback'].includes(location.pathname);

  return (
    <div className="min-h-screen bg-black">
      {!hideHeader && <Header />}
      <main>{children}</main>
    </div>
  );
}

// App Router Component
function AppRouter() {
  const location = useLocation();

  // Check URL fragment for session_id (OAuth callback) - MUST be synchronous
  if (location.hash?.includes('session_id=')) {
    return <AuthCallback />;
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/explorer" element={<ExplorerPage />} />
        <Route path="/forum" element={<ForumPage />} />
        <Route path="/converter" element={<ConverterPage />} />
        <Route path="/studio" element={<StudioPage />} />
        <Route 
          path="/profile" 
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          } 
        />
        <Route path="/profile/:userId" element={<ProfilePage />} />
        <Route 
          path="/admin" 
          element={
            <ProtectedRoute>
              <AdminPage />
            </ProtectedRoute>
          } 
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
