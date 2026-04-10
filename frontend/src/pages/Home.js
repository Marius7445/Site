import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { 
  Sparkles, Map, MessageSquare, FileImage, Users, Zap, Shield,
  ArrowRight, Star, TrendingUp, Crown
} from 'lucide-react';

const FEATURES = [
  {
    icon: Map,
    title: 'Explorer Los Santos',
    description: 'Carte interactive avec tous les mappings de la communauté. Zoom, pins et filtres.'
  },
  {
    icon: MessageSquare,
    title: 'Forum Communautaire',
    description: 'Partagez vos créations, posez des questions et échangez avec la communauté.'
  },
  {
    icon: FileImage,
    title: 'Convertisseur DDS',
    description: 'Convertissez vos textures en format DDS optimisé pour FiveM.'
  },
  {
    icon: Users,
    title: 'Profils Personnalisés',
    description: 'Créez votre profil unique avec badges, bannière et thème personnalisé.'
  },
  {
    icon: Zap,
    title: 'Studio Créatif',
    description: 'Outils de création avancés pour vos textures et mappings.'
  },
  {
    icon: Shield,
    title: 'Sécurité Premium',
    description: 'Authentification sécurisée avec Google, GitHub et Discord.'
  }
];

const STATS = [
  { value: '10K+', label: 'Utilisateurs' },
  { value: '5K+', label: 'Mappings' },
  { value: '1M+', label: 'Téléchargements' },
  { value: '99.9%', label: 'Uptime' }
];

export default function HomePage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative min-h-[90vh] flex items-center justify-center overflow-hidden">
        {/* Background */}
        <div 
          className="absolute inset-0 bg-cover bg-center"
          style={{ 
            backgroundImage: 'url(https://images.unsplash.com/photo-1760902419069-466f6f82c8b2?w=1920)',
            opacity: 0.3
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/80 to-black" />
        
        {/* Content */}
        <div className="relative z-10 text-center px-4 max-w-5xl mx-auto">
          <div className="animate-fade-up">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#D4AF37]/10 border border-[#D4AF37]/20 rounded-full mb-8">
              <Crown size={16} className="text-[#D4AF37]" />
              <span className="text-[#D4AF37] text-sm font-medium">Plateforme Premium pour FiveM</span>
            </div>
            
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tighter mb-6">
              Créez. Partagez.
              <br />
              <span className="text-[#D4AF37]">Explorez.</span>
            </h1>
            
            <p className="text-xl text-gray-400 max-w-2xl mx-auto mb-10">
              La plateforme ultime pour les créateurs FiveM. Convertisseur de textures, 
              mappings interactifs et communauté passionnée.
            </p>
            
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              {isAuthenticated ? (
                <>
                  <Link to="/explorer" className="btn-gold text-lg px-8 py-4" data-testid="hero-explore-btn">
                    <Map size={20} />
                    Explorer la carte
                    <ArrowRight size={20} />
                  </Link>
                  <Link to="/converter" className="btn-secondary text-lg px-8 py-4" data-testid="hero-converter-btn">
                    <FileImage size={20} />
                    Convertisseur DDS
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/register" className="btn-gold text-lg px-8 py-4" data-testid="hero-register-btn">
                    Commencer gratuitement
                    <ArrowRight size={20} />
                  </Link>
                  <Link to="/login" className="btn-secondary text-lg px-8 py-4" data-testid="hero-login-btn">
                    Se connecter
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
        
        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce">
          <div className="w-6 h-10 border-2 border-white/20 rounded-full flex justify-center">
            <div className="w-1.5 h-3 bg-[#D4AF37] rounded-full mt-2 animate-pulse" />
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-20 border-y border-white/5">
        <div className="max-w-6xl mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {STATS.map((stat, i) => (
              <div 
                key={i} 
                className="text-center animate-fade-up"
                style={{ animationDelay: `${i * 0.1}s` }}
              >
                <div className="text-4xl sm:text-5xl font-bold text-[#D4AF37] mb-2">
                  {stat.value}
                </div>
                <div className="text-gray-400">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-4xl sm:text-5xl font-bold tracking-tight mb-4">
              Tout ce dont vous avez besoin
            </h2>
            <p className="text-xl text-gray-400 max-w-2xl mx-auto">
              Des outils professionnels pour créer et partager vos meilleurs travaux
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((feature, i) => (
              <div 
                key={i}
                className="card p-8 animate-fade-up group cursor-pointer"
                style={{ animationDelay: `${i * 0.1}s` }}
              >
                <div className="w-14 h-14 rounded-2xl bg-[#D4AF37]/10 flex items-center justify-center mb-6 group-hover:bg-[#D4AF37]/20 transition-colors">
                  <feature.icon size={28} className="text-[#D4AF37]" />
                </div>
                <h3 className="text-xl font-semibold mb-3">{feature.title}</h3>
                <p className="text-gray-400">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-[#D4AF37]/10 via-transparent to-[#D4AF37]/10" />
        <div className="max-w-4xl mx-auto px-4 text-center relative z-10">
          <div className="inline-flex items-center gap-2 mb-6">
            <Star size={20} className="text-[#D4AF37]" />
            <Star size={20} className="text-[#D4AF37]" />
            <Star size={20} className="text-[#D4AF37]" />
            <Star size={20} className="text-[#D4AF37]" />
            <Star size={20} className="text-[#D4AF37]" />
          </div>
          
          <h2 className="text-4xl sm:text-5xl font-bold tracking-tight mb-6">
            Rejoignez la communauté
          </h2>
          <p className="text-xl text-gray-400 mb-10 max-w-2xl mx-auto">
            Plus de 10 000 créateurs font déjà confiance à FiveSurface pour leurs projets FiveM
          </p>
          
          {!isAuthenticated && (
            <Link to="/register" className="btn-gold text-lg px-10 py-4" data-testid="cta-register-btn">
              Créer mon compte gratuit
              <ArrowRight size={20} />
            </Link>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-white/5">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-2 text-[#D4AF37] font-bold text-xl">
              <Sparkles size={24} />
              FiveSurface
            </div>
            
            <div className="flex items-center gap-8 text-gray-400 text-sm">
              <Link to="/explorer" className="hover:text-white transition-colors">Explorer</Link>
              <Link to="/forum" className="hover:text-white transition-colors">Forum</Link>
              <Link to="/converter" className="hover:text-white transition-colors">Convertisseur</Link>
              <Link to="/studio" className="hover:text-white transition-colors">Studio</Link>
            </div>
            
            <div className="text-gray-500 text-sm">
              © 2025 FiveSurface. Tous droits réservés.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
