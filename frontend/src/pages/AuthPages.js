import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { 
  Envelope, 
  Lock, 
  User, 
  DiscordLogo, 
  Eye, 
  EyeSlash,
  GoogleLogo,
  GithubLogo,
  ArrowRight
} from '@phosphor-icons/react';

const formatApiErrorDetail = (detail) => {
  if (detail == null) return "Une erreur est survenue. Veuillez réessayer.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail.map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e))).filter(Boolean).join(" ");
  if (detail && typeof detail.msg === "string") return detail.msg;
  return String(detail);
};

const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, loginWithDiscord, loginWithGoogle, loginWithGitHub } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Check for error in URL
  React.useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('error')) {
      setError('Authentication failed. Please try again.');
    }
  }, [location]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
      navigate('/studio');
    } catch (err) {
      setError(formatApiErrorDetail(err.response?.data?.detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pt-20 flex items-center justify-center px-4 py-12" data-testid="login-page">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md"
      >
        <div className="glass-card p-8 lg:p-10">
          <div className="text-center mb-8">
            <motion.div 
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: 'spring' }}
              className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#B7A486] to-[#8a7a5f] flex items-center justify-center mx-auto mb-4 shadow-lg shadow-[#B7A486]/20"
            >
              <span className="text-[#050A11] font-bold text-2xl">5S</span>
            </motion.div>
            <h1 className="font-heading text-2xl lg:text-3xl font-bold text-[#FFE9C5]">
              Connexion
            </h1>
            <p className="text-[#FFE9C5]/50 text-sm mt-2">
              Accédez à votre espace créateur
            </p>
          </div>

          {error && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm" 
              data-testid="login-error"
            >
              {error}
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-[#FFE9C5]/80 mb-2">
                Email
              </label>
              <div className="relative">
                <Envelope className="absolute left-4 top-1/2 -translate-y-1/2 text-[#FFE9C5]/40" size={18} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field pl-11"
                  placeholder="votre@email.com"
                  required
                  data-testid="login-email"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#FFE9C5]/80 mb-2">
                Mot de passe
              </label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-[#FFE9C5]/40" size={18} />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field pl-11 pr-11"
                  placeholder="••••••••"
                  required
                  data-testid="login-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#FFE9C5]/40 hover:text-[#FFE9C5] transition-colors"
                >
                  {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <motion.button
              type="submit"
              disabled={loading}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="btn-primary w-full py-3.5 disabled:opacity-50 text-base"
              data-testid="login-submit"
            >
              {loading ? 'Connexion...' : (
                <>
                  Se connecter
                  <ArrowRight size={18} className="ml-2" />
                </>
              )}
            </motion.button>
          </form>

          <div className="my-8 flex items-center">
            <div className="flex-1 border-t border-[#B7A486]/15" />
            <span className="px-4 text-sm text-[#FFE9C5]/30">ou continuer avec</span>
            <div className="flex-1 border-t border-[#B7A486]/15" />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <motion.button
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.95 }}
              onClick={loginWithGoogle}
              className="flex items-center justify-center py-3 rounded-xl bg-white/5 border border-[#B7A486]/15 hover:bg-white/10 hover:border-[#B7A486]/30 transition-all"
              data-testid="login-google"
            >
              <GoogleLogo size={22} className="text-[#FFE9C5]" weight="bold" />
            </motion.button>
            
            <motion.button
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.95 }}
              onClick={loginWithDiscord}
              className="flex items-center justify-center py-3 rounded-xl bg-[#5865F2]/10 border border-[#5865F2]/20 hover:bg-[#5865F2]/20 hover:border-[#5865F2]/40 transition-all"
              data-testid="login-discord"
            >
              <DiscordLogo size={22} className="text-[#5865F2]" weight="fill" />
            </motion.button>
            
            <motion.button
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.95 }}
              onClick={loginWithGitHub}
              className="flex items-center justify-center py-3 rounded-xl bg-white/5 border border-[#B7A486]/15 hover:bg-white/10 hover:border-[#B7A486]/30 transition-all"
              data-testid="login-github"
            >
              <GithubLogo size={22} className="text-[#FFE9C5]" weight="fill" />
            </motion.button>
          </div>

          <p className="text-center text-sm text-[#FFE9C5]/50 mt-8">
            Pas encore de compte ?{' '}
            <Link to="/register" className="text-[#B7A486] hover:underline font-medium" data-testid="register-link">
              S'inscrire gratuitement
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
};

const RegisterPage = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register, loginWithDiscord, loginWithGoogle, loginWithGitHub } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères');
      setLoading(false);
      return;
    }

    try {
      await register(email, password, name);
      navigate('/studio');
    } catch (err) {
      setError(formatApiErrorDetail(err.response?.data?.detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pt-20 flex items-center justify-center px-4 py-12" data-testid="register-page">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md"
      >
        <div className="glass-card p-8 lg:p-10">
          <div className="text-center mb-8">
            <motion.div 
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: 'spring' }}
              className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#B7A486] to-[#8a7a5f] flex items-center justify-center mx-auto mb-4 shadow-lg shadow-[#B7A486]/20"
            >
              <span className="text-[#050A11] font-bold text-2xl">5S</span>
            </motion.div>
            <h1 className="font-heading text-2xl lg:text-3xl font-bold text-[#FFE9C5]">
              Créer un compte
            </h1>
            <p className="text-[#FFE9C5]/50 text-sm mt-2">
              Rejoignez la communauté FiveSurface
            </p>
          </div>

          {error && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm" 
              data-testid="register-error"
            >
              {error}
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-[#FFE9C5]/80 mb-2">
                Nom d'utilisateur
              </label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 text-[#FFE9C5]/40" size={18} />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input-field pl-11"
                  placeholder="Votre pseudo"
                  required
                  data-testid="register-name"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#FFE9C5]/80 mb-2">
                Email
              </label>
              <div className="relative">
                <Envelope className="absolute left-4 top-1/2 -translate-y-1/2 text-[#FFE9C5]/40" size={18} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field pl-11"
                  placeholder="votre@email.com"
                  required
                  data-testid="register-email"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#FFE9C5]/80 mb-2">
                Mot de passe
              </label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-[#FFE9C5]/40" size={18} />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field pl-11 pr-11"
                  placeholder="••••••••"
                  required
                  minLength={6}
                  data-testid="register-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#FFE9C5]/40 hover:text-[#FFE9C5] transition-colors"
                >
                  {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <motion.button
              type="submit"
              disabled={loading}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="btn-primary w-full py-3.5 disabled:opacity-50 text-base"
              data-testid="register-submit"
            >
              {loading ? 'Création...' : (
                <>
                  Créer mon compte
                  <ArrowRight size={18} className="ml-2" />
                </>
              )}
            </motion.button>
          </form>

          <div className="my-8 flex items-center">
            <div className="flex-1 border-t border-[#B7A486]/15" />
            <span className="px-4 text-sm text-[#FFE9C5]/30">ou continuer avec</span>
            <div className="flex-1 border-t border-[#B7A486]/15" />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <motion.button
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.95 }}
              onClick={loginWithGoogle}
              className="flex items-center justify-center py-3 rounded-xl bg-white/5 border border-[#B7A486]/15 hover:bg-white/10 hover:border-[#B7A486]/30 transition-all"
              data-testid="register-google"
            >
              <GoogleLogo size={22} className="text-[#FFE9C5]" weight="bold" />
            </motion.button>
            
            <motion.button
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.95 }}
              onClick={loginWithDiscord}
              className="flex items-center justify-center py-3 rounded-xl bg-[#5865F2]/10 border border-[#5865F2]/20 hover:bg-[#5865F2]/20 hover:border-[#5865F2]/40 transition-all"
              data-testid="register-discord"
            >
              <DiscordLogo size={22} className="text-[#5865F2]" weight="fill" />
            </motion.button>
            
            <motion.button
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.95 }}
              onClick={loginWithGitHub}
              className="flex items-center justify-center py-3 rounded-xl bg-white/5 border border-[#B7A486]/15 hover:bg-white/10 hover:border-[#B7A486]/30 transition-all"
              data-testid="register-github"
            >
              <GithubLogo size={22} className="text-[#FFE9C5]" weight="fill" />
            </motion.button>
          </div>

          <p className="text-center text-sm text-[#FFE9C5]/50 mt-8">
            Déjà un compte ?{' '}
            <Link to="/login" className="text-[#B7A486] hover:underline font-medium" data-testid="login-link">
              Se connecter
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
};

export { LoginPage, RegisterPage };
