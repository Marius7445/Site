import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';

const API_URL = process.env.REACT_APP_BACKEND_URL;

// Create axios instance with interceptors
const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('fivesurface_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Handle 401 errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      localStorage.removeItem('fivesurface_token');
    }
    return Promise.reject(error);
  }
);

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    // Try to get cached user from sessionStorage for instant hydration
    const cachedUser = sessionStorage.getItem('fivesurface_user');
    return cachedUser ? JSON.parse(cachedUser) : null;
  });
  const [loading, setLoading] = useState(true);
  const hasChecked = useRef(false);

  const checkAuth = useCallback(async () => {
    // Skip if already checked this session or on OAuth callback
    if (window.location.hash?.includes('session_id=') || 
        window.location.pathname === '/auth/callback' ||
        window.location.search?.includes('code=')) {
      setLoading(false);
      return;
    }

    const token = localStorage.getItem('fivesurface_token');
    if (!token) {
      setUser(null);
      sessionStorage.removeItem('fivesurface_user');
      setLoading(false);
      return;
    }

    try {
      const response = await api.get('/api/auth/me');
      setUser(response.data);
      sessionStorage.setItem('fivesurface_user', JSON.stringify(response.data));
    } catch (error) {
      console.error('Auth check failed:', error);
      localStorage.removeItem('fivesurface_token');
      sessionStorage.removeItem('fivesurface_user');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Only check once per mount
    if (!hasChecked.current) {
      hasChecked.current = true;
      checkAuth();
    }
  }, [checkAuth]);

  const login = async (email, password) => {
    const response = await api.post('/api/auth/login', { email, password });
    const userData = response.data;
    
    // Store token
    if (userData.access_token) {
      localStorage.setItem('fivesurface_token', userData.access_token);
    }
    
    // Store user data
    setUser(userData);
    sessionStorage.setItem('fivesurface_user', JSON.stringify(userData));
    
    return userData;
  };

  const register = async (email, password, name) => {
    const response = await api.post('/api/auth/register', { email, password, name });
    const userData = response.data;
    
    if (userData.access_token) {
      localStorage.setItem('fivesurface_token', userData.access_token);
    }
    
    setUser(userData);
    sessionStorage.setItem('fivesurface_user', JSON.stringify(userData));
    
    return userData;
  };

  const logout = async () => {
    try {
      await api.post('/api/auth/logout');
    } catch (e) {
      console.error('Logout error:', e);
    }
    
    localStorage.removeItem('fivesurface_token');
    sessionStorage.removeItem('fivesurface_user');
    setUser(null);
  };

  const loginWithDiscord = async () => {
    try {
      const response = await api.get('/api/auth/discord');
      window.location.href = response.data.url;
    } catch (error) {
      console.error('Discord login error:', error);
    }
  };

  const loginWithGoogle = () => {
    const redirectUrl = window.location.origin + '/auth/callback';
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  const loginWithGitHub = async () => {
    try {
      const response = await api.get('/api/auth/github');
      window.location.href = response.data.url;
    } catch (error) {
      console.error('GitHub login error:', error);
    }
  };

  const processGoogleSession = async (sessionId) => {
    const response = await api.post('/api/auth/google/session', { session_id: sessionId });
    const userData = response.data;
    
    if (userData.access_token) {
      localStorage.setItem('fivesurface_token', userData.access_token);
    }
    
    setUser(userData);
    sessionStorage.setItem('fivesurface_user', JSON.stringify(userData));
    
    return userData;
  };

  const refreshUser = async () => {
    try {
      const response = await api.get('/api/auth/me');
      setUser(response.data);
      sessionStorage.setItem('fivesurface_user', JSON.stringify(response.data));
    } catch (error) {
      localStorage.removeItem('fivesurface_token');
      sessionStorage.removeItem('fivesurface_user');
      setUser(null);
    }
  };

  // Derived state
  const isAuthenticated = !!user && user !== null;
  const isAdmin = user?.role === 'admin';
  const isPremium = user?.is_premium === true;

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    loginWithDiscord,
    loginWithGoogle,
    loginWithGitHub,
    processGoogleSession,
    refreshUser,
    isAuthenticated,
    isAdmin,
    isPremium
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export { api };
