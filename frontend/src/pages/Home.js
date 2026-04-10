import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { 
  Sparkles, Map, MessageSquare, FileImage, Users, Zap, Shield,
  ArrowRight, Star, Crown, Quote, BadgeCheck
} from 'lucide-react';
import { Avatar } from '@/components/ui/Icons';

const FEATURES = [
  {
    icon: Map,
    title: 'Explorer Los Santos',
    description: 'Carte interactive avec tous les mappings de la communauté.'
  },
  {
    icon: MessageSquare,
    title: 'Forum Communautaire',
    description: 'Partagez vos créations et échangez avec la communauté.'
  },
  {
    icon: FileImage,
    title: 'Convertisseur PBR',
    description: 'Générez vos maps Normal, Specular, Roughness automatiquement.'
  },
  {
    icon: Users,
    title: 'Profils Premium',
    description: 'Personnalisez votre profil avec badges et thèmes.'
  }
];

const STATS = [
  { value: '10K+', label: 'Utilisateurs' },
  { value: '5K+', label: 'Mappings' },
  { value: '1M+', label: 'Téléchargements' },
  { value: '99.9%', label: 'Uptime' }
];

const TESTIMONIALS = [
  {
    name: 'Yuro',
    handle: '@yuro_dev',
    avatar: null,
    verified: true,
    premium: true,
    text: 'FiveSurface a révolutionné ma façon de créer des mappings. Le convertisseur PBR me fait gagner des heures !',
    role: 'Créateur FiveM'
  },
  {
    name: 'MapMaster',
    handle: '@mapmaster',
    avatar: null,
    verified: true,
    premium: false,
    text: 'La carte interactive est incroyable. Je peux enfin voir tous mes mappings d\'un coup d\'œil.',
    role: 'Mappeur Senior'
  },
  {
    name: 'ScriptKing',
    handle: '@scriptking',
    avatar: null,
    verified: false,
    premium: true,
    text: 'Le forum est super actif et la communauté est vraiment bienveillante. Je recommande à 100% !',
    role: 'Développeur FiveM'
  },
  {
    name: 'TexturePro',
    handle: '@texturepro',
    avatar: null,
    verified: true,
    premium: true,
    text: 'Enfin une plateforme qui comprend les besoins des créateurs FiveM. Interface magnifique et fonctionnalités au top.',
    role: 'Designer 3D'
  }
];

export default function HomePage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative min-h-[85vh] flex items-center justify-center overflow-hidden">
        <div 
          className="absolute inset-0 bg-cover bg-center"
          style={{ 
            backgroundImage: 'url(https://images.unsplash.com/photo-1760902419069-466f6f82c8b2?w=1920)',
            opacity: 0.2
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/70 to-black" />
        
        <div className="relative z-10 text-center px-4 max-w-4xl mx-auto">
          <div className="animate-fade-up">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#D4AF37]/10 border border-[#D4AF37]/20 rounded-full mb-8">
              <Crown size={16} className="text-[#D4AF37]" />
              <span className="text-[#D4AF37] text-sm font-medium">Plateforme Premium pour FiveM</span>
            </div>
            
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight mb-6">
              Créez. Partagez.
              <br />
              <span className="text-[#D4AF37]">Explorez.</span>
            </h1>
            
            <p className="text-xl text-gray-400 max-w-xl mx-auto mb-10">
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
                    Convertisseur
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
        
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce">
          <div className="w-6 h-10 border-2 border-white/20 rounded-full flex justify-center">
            <div className="w-1.5 h-3 bg-[#D4AF37] rounded-full mt-2 animate-pulse" />
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="py-16 border-y border-white/5">
        <div className="max-w-5xl mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {STATS.map((stat, i) => (
              <div key={i} className="text-center">
                <div className="text-4xl font-bold text-[#D4AF37] mb-1">{stat.value}</div>
                <div className="text-gray-500 text-sm">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20">
        <div className="max-w-5xl mx-auto px-4">
          <div className="text-center mb-14">
            <h2 className="text-4xl font-bold tracking-tight mb-3">
              Tout ce dont vous avez besoin
            </h2>
            <p className="text-gray-400 text-lg">
              Des outils professionnels pour créer et partager
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-5">
            {FEATURES.map((feature, i) => (
              <div 
                key={i}
                className="card p-6 group cursor-pointer hover:border-[#D4AF37]/30"
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/10 flex items-center justify-center group-hover:bg-[#D4AF37]/20 transition-colors">
                    <feature.icon size={24} className="text-[#D4AF37]" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold mb-1">{feature.title}</h3>
                    <p className="text-gray-400 text-sm">{feature.description}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-20 bg-[#0A0A0A]">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center mb-14">
            <h2 className="text-4xl font-bold tracking-tight mb-3">
              Ce qu'ils en pensent
            </h2>
            <p className="text-gray-400 text-lg">
              Rejoignez des milliers de créateurs satisfaits
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-5">
            {TESTIMONIALS.map((testimonial, i) => (
              <div 
                key={i}
                className="card p-6 relative"
              >
                <Quote size={40} className="absolute top-4 right-4 text-[#D4AF37]/10" />
                
                <div className="flex items-center gap-3 mb-4">
                  <Avatar name={testimonial.name} size={44} />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold">{testimonial.name}</span>
                      {testimonial.verified && <BadgeCheck size={16} className="text-blue-400" />}
                      {testimonial.premium && <Crown size={16} className="text-[#D4AF37]" />}
                    </div>
                    <div className="text-sm text-gray-500">{testimonial.role}</div>
                  </div>
                </div>

                <p className="text-gray-300 mb-4">"{testimonial.text}"</p>

                <div className="flex gap-0.5">
                  {[...Array(5)].map((_, j) => (
                    <Star key={j} size={14} fill="#D4AF37" className="text-[#D4AF37]" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <div className="inline-flex items-center gap-1 mb-6">
            {[...Array(5)].map((_, i) => (
              <Star key={i} size={20} fill="#D4AF37" className="text-[#D4AF37]" />
            ))}
          </div>
          
          <h2 className="text-4xl font-bold tracking-tight mb-4">
            Prêt à commencer ?
          </h2>
          <p className="text-xl text-gray-400 mb-8">
            Rejoignez plus de 10 000 créateurs FiveM dès aujourd'hui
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
      <footer className="py-10 border-t border-white/5">
        <div className="max-w-5xl mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-[#D4AF37] font-bold text-lg">
              <Sparkles size={22} />
              FiveSurface
            </div>
            
            <div className="flex items-center gap-6 text-gray-500 text-sm">
              <Link to="/explorer" className="hover:text-white transition-colors">Explorer</Link>
              <Link to="/forum" className="hover:text-white transition-colors">Forum</Link>
              <Link to="/converter" className="hover:text-white transition-colors">Convertisseur</Link>
            </div>
            
            <div className="text-gray-600 text-sm">
              © 2025 FiveSurface
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
