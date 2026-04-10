import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import {
  Sparkles, Map, MessageSquare, FileImage, Users, Zap, Shield,
  ArrowRight, Star, Crown, BadgeCheck, ExternalLink, Handshake
} from 'lucide-react';
import { Avatar } from '@/components/ui/Icons';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const FEATURES = [
  { icon: Map, title: 'Explorer Los Santos', description: 'Carte interactive avec tous les mappings de la communaute.' },
  { icon: FileImage, title: 'Convertisseur PBR', description: 'Generez vos maps Normal, Specular, Roughness en DDS.' },
  { icon: MessageSquare, title: 'Forum Premium', description: 'Partagez vos creations avec la communaute FiveM.' },
  { icon: Users, title: 'Partenaires', description: 'Decouvrez nos partenaires et leurs creations.' }
];

const STATS = [
  { value: '10K+', label: 'Utilisateurs' },
  { value: '5K+', label: 'Mappings' },
  { value: '1M+', label: 'Exports' },
  { value: '99.9%', label: 'Uptime' }
];

const TESTIMONIALS = [
  { name: 'Yuro', handle: '@yuro_dev', verified: true, premium: true, text: 'FiveSurface a revolutionne ma facon de creer des mappings. Le convertisseur PBR me fait gagner des heures !', role: 'Createur FiveM' },
  { name: 'MapMaster', handle: '@mapmaster', verified: true, premium: false, text: 'La carte interactive est incroyable. Je peux enfin voir tous mes mappings d\'un coup d\'oeil.', role: 'Mappeur Senior' },
  { name: 'ScriptKing', handle: '@scriptking', verified: false, premium: true, text: 'Le forum est super actif et la communaute est vraiment bienveillante. Je recommande a 100% !', role: 'Developpeur FiveM' },
  { name: 'TexturePro', handle: '@texturepro', verified: true, premium: true, text: 'Enfin une plateforme qui comprend les besoins des createurs FiveM.', role: 'Designer 3D' }
];

export default function HomePage() {
  const { isAuthenticated } = useAuth();
  const [partners, setPartners] = useState([]);

  useEffect(() => {
    axios.get(`${API_URL}/api/partners`).then(r => setPartners(r.data)).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="relative min-h-[85vh] flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 30%, rgba(183,164,134,0.06) 0%, transparent 70%)' }} />
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 80% 80%, rgba(183,164,134,0.03) 0%, transparent 50%)' }} />

        <div className="relative z-10 text-center px-4 max-w-4xl mx-auto">
          <div className="animate-fade-up">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full mb-8" style={{ background: 'rgba(183,164,134,0.08)', border: '1px solid rgba(183,164,134,0.12)' }}>
              <Crown size={14} style={{ color: '#B7A486' }} />
              <span className="text-sm font-medium" style={{ color: '#B7A486' }}>Plateforme Premium pour FiveM</span>
            </div>

            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight mb-6" style={{ color: '#FFE9C5' }}>
              Creez. Partagez.
              <br />
              <span style={{ color: '#B7A486' }}>Explorez.</span>
            </h1>

            <p className="text-lg max-w-xl mx-auto mb-10" style={{ color: 'rgba(183,164,134,0.5)' }}>
              La plateforme ultime pour les createurs FiveM. Convertisseur PBR,
              mappings interactifs et communaute passionnee.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              {isAuthenticated ? (
                <>
                  <Link to="/explorer" className="btn-gold text-base px-8 py-3.5" data-testid="hero-explore-btn"><Map size={18} /> Explorer la carte <ArrowRight size={18} /></Link>
                  <Link to="/converter" className="btn-secondary text-base px-8 py-3.5" data-testid="hero-converter-btn"><FileImage size={18} /> Convertisseur</Link>
                </>
              ) : (
                <>
                  <Link to="/register" className="btn-gold text-base px-8 py-3.5" data-testid="hero-register-btn">Commencer gratuitement <ArrowRight size={18} /></Link>
                  <Link to="/login" className="btn-secondary text-base px-8 py-3.5" data-testid="hero-login-btn">Se connecter</Link>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2">
          <div className="w-5 h-8 rounded-full flex justify-center pt-1.5" style={{ border: '1px solid rgba(183,164,134,0.2)' }}>
            <div className="w-1 h-2 rounded-full animate-float" style={{ background: '#B7A486' }} />
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="py-16 px-4">
        <div className="max-w-4xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-4">
          {STATS.map((s, i) => (
            <div key={i} className="card p-6 text-center">
              <div className="text-3xl font-bold mb-1" style={{ color: '#B7A486' }}>{s.value}</div>
              <div className="text-xs" style={{ color: 'rgba(183,164,134,0.4)' }}>{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="py-16 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-3" style={{ color: '#FFE9C5' }}>Tout ce dont vous avez besoin</h2>
            <p className="text-sm" style={{ color: 'rgba(183,164,134,0.4)' }}>Des outils puissants pour les createurs FiveM</p>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            {FEATURES.map((f, i) => (
              <div key={i} className="card p-6 group" style={{ animationDelay: `${i * 0.1}s` }}>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-4" style={{ background: 'rgba(183,164,134,0.08)' }}>
                  <f.icon size={20} style={{ color: '#B7A486' }} />
                </div>
                <h3 className="font-semibold mb-2" style={{ color: '#FFE9C5' }}>{f.title}</h3>
                <p className="text-sm" style={{ color: 'rgba(183,164,134,0.4)' }}>{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Partners */}
      {partners.length > 0 && (
        <section className="py-16 px-4" data-testid="partners-section">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-12">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full mb-4" style={{ background: 'rgba(183,164,134,0.08)', border: '1px solid rgba(183,164,134,0.12)' }}>
                <Handshake size={14} style={{ color: '#B7A486' }} />
                <span className="text-xs font-medium" style={{ color: '#B7A486' }}>Partenaires</span>
              </div>
              <h2 className="text-3xl font-bold mb-3" style={{ color: '#FFE9C5' }}>Nos partenaires</h2>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {partners.map((p, i) => (
                <div key={p.id} className="card overflow-hidden group animate-fade-up" style={{ animationDelay: `${i * 0.1}s` }} data-testid={`partner-card-${p.id}`}>
                  {p.image_url && (
                    <div className="h-36 overflow-hidden">
                      <img src={p.image_url} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    </div>
                  )}
                  <div className="p-5">
                    <h3 className="font-semibold mb-1" style={{ color: '#FFE9C5' }}>{p.name}</h3>
                    <p className="text-xs mb-3 line-clamp-2" style={{ color: 'rgba(183,164,134,0.4)' }}>{p.description}</p>
                    {p.link && (
                      <a href={p.link} target="_blank" rel="noopener noreferrer" className="btn-secondary text-xs py-1.5 px-3 w-full justify-center">
                        <ExternalLink size={12} /> Decouvrir
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Testimonials */}
      <section className="py-16 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-3" style={{ color: '#FFE9C5' }}>La communaute en parle</h2>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            {TESTIMONIALS.map((t, i) => (
              <div key={i} className="card p-5">
                <div className="flex items-center gap-3 mb-3">
                  <Avatar name={t.name} size={36} />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-sm" style={{ color: '#FFE9C5' }}>{t.name}</span>
                      {t.verified && <BadgeCheck size={13} className="text-blue-400" />}
                      {t.premium && <Crown size={13} style={{ color: '#B7A486' }} />}
                    </div>
                    <span className="text-xs" style={{ color: 'rgba(183,164,134,0.3)' }}>{t.role}</span>
                  </div>
                </div>
                <p className="text-sm" style={{ color: 'rgba(183,164,134,0.5)' }}>"{t.text}"</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4">
        <div className="max-w-xl mx-auto text-center">
          <div className="card p-10 animate-glow">
            <Sparkles size={32} className="mx-auto mb-4" style={{ color: '#B7A486' }} />
            <h2 className="text-2xl font-bold mb-3" style={{ color: '#FFE9C5' }}>Pret a creer ?</h2>
            <p className="text-sm mb-6" style={{ color: 'rgba(183,164,134,0.4)' }}>Rejoignez la communaute FiveM la plus avancee.</p>
            <Link to={isAuthenticated ? '/converter' : '/register'} className="btn-gold text-base px-8 py-3">
              {isAuthenticated ? 'Convertir une texture' : 'Rejoindre FiveSurface'} <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 border-t" style={{ borderColor: 'rgba(183,164,134,0.06)' }}>
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2" style={{ color: '#B7A486' }}>
            <Sparkles size={16} />
            <span className="text-sm font-medium">FiveSurface</span>
          </div>
          <span className="text-xs" style={{ color: 'rgba(183,164,134,0.3)' }}>2026 FiveSurface. Tous droits reserves.</span>
        </div>
      </footer>
    </div>
  );
}
