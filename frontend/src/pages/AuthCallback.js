import React, { useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Spinner } from '@phosphor-icons/react';

const AuthCallback = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { processGoogleSession, refreshUser } = useAuth();
  const hasProcessed = useRef(false);

  useEffect(() => {
    // Use ref to prevent double processing in StrictMode
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const processCallback = async () => {
      // Check for Google OAuth session_id in URL fragment
      const hash = window.location.hash;
      if (hash.includes('session_id=')) {
        const sessionId = hash.split('session_id=')[1]?.split('&')[0];
        if (sessionId) {
          try {
            await processGoogleSession(sessionId);
            // Clear the hash and redirect
            window.history.replaceState({}, '', '/studio');
            navigate('/studio', { replace: true });
            return;
          } catch (error) {
            console.error('Google auth error:', error);
            navigate('/login?error=google_auth_failed', { replace: true });
            return;
          }
        }
      }

      // Check for OAuth success from Discord/GitHub redirect
      const params = new URLSearchParams(location.search);
      if (params.get('auth') === 'success') {
        await refreshUser();
        window.history.replaceState({}, '', '/studio');
        navigate('/studio', { replace: true });
        return;
      }

      // No valid callback, redirect to login
      navigate('/login', { replace: true });
    };

    processCallback();
  }, [navigate, location, processGoogleSession, refreshUser]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#050A11]">
      <div className="text-center">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#B7A486] to-[#8a7a5f] flex items-center justify-center mx-auto mb-6 animate-pulse">
          <Spinner size={32} className="text-[#050A11] animate-spin" />
        </div>
        <p className="text-[#FFE9C5]/70">Connexion en cours...</p>
      </div>
    </div>
  );
};

export default AuthCallback;
