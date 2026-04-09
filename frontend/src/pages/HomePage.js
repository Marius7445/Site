import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValue, useTransform, animate } from 'framer-motion';
import axios from 'axios';
import { 
  ArrowRight, 
  Upload, 
  Cube, 
  Lightning, 
  Users,
  Star,
  Download,
  Image as ImageIcon,
  Sparkle
} from '@phosphor-icons/react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

// Animated Counter Component
const AnimatedCounter = ({ value, duration = 2 }) => {
  const count = useMotionValue(0);
  const rounded = useTransform(count, (latest) => Math.round(latest));
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const controls = animate(count, value, { duration });
    const unsubscribe = rounded.on('change', (v) => setDisplayValue(v));
    return () => {
      controls.stop();
      unsubscribe();
    };
  }, [value, count, rounded, duration]);

  return <span>{displayValue.toLocaleString()}</span>;
};

const HomePage = () => {
  const [stats, setStats] = useState({ users: 0, textures_uploaded: 0, visits: 0 });
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        await axios.post(`${API_URL}/api/stats/visit`);
        const response = await axios.get(`${API_URL}/api/stats`);
        setStats(response.data);
      } catch (error) {
        console.error('Error fetching stats:', error);
      }
      setIsLoaded(true);
    };
    fetchStats();
  }, []);

  const features = [
    {
      icon: Upload,
      title: 'Upload Rapide',
      description: 'Glissez-déposez vos textures PNG/JPG en quelques secondes'
    },
    {
      icon: Sparkle,
      title: 'PBR Automatique',
      description: 'Génération automatique de maps Normal, Roughness, AO et Specular'
    },
    {
      icon: Cube,
      title: 'Preview 3D',
      description: 'Visualisez vos textures en temps réel sur différents objets 3D'
    },
    {
      icon: Lightning,
      title: 'Conversion DDS',
      description: 'Convertissez vos textures au format DDS compatible FiveM'
    },
    {
      icon: Download,
      title: 'Export ZIP',
      description: 'Téléchargez toutes vos maps PBR en un seul clic'
    },
    {
      icon: Users,
      title: 'Communauté',
      description: 'Partagez et découvrez des textures de la communauté'
    }
  ];

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 }
  };

  return (
    <div className="min-h-screen pt-16" data-testid="home-page">
      {/* Hero Section */}
      <section className="relative overflow-hidden py-20 lg:py-32">
        {/* Background Image */}
        <div className="absolute inset-0 z-0">
          <img 
            src="https://static.prod-images.emergentagent.com/jobs/bd597381-d6f1-4243-bc70-8b727df166c6/images/d4b4e022665ab6435051321629830958ccbdb6bc3c8c065cd788205c1ba933a7.png"
            alt="Hero Background"
            className="w-full h-full object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#050A11] via-[#050A11]/80 to-[#050A11]" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center max-w-4xl mx-auto"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#B7A486]/10 border border-[#B7A486]/20 mb-6"
            >
              <Star size={16} className="text-[#B7A486]" weight="fill" />
              <span className="text-sm text-[#B7A486]">Plateforme #1 pour FiveM</span>
            </motion.div>

            <h1 className="font-heading text-4xl sm:text-5xl lg:text-6xl font-bold text-[#FFE9C5] mb-6 tracking-tight">
              Créez des textures{' '}
              <span className="text-[#B7A486]">PBR professionnelles</span>{' '}
              en quelques clics
            </h1>

            <p className="text-lg text-[#FFE9C5]/70 mb-8 max-w-2xl mx-auto">
              FiveSurface est la plateforme ultime pour créer, optimiser et partager 
              des textures haute qualité pour FiveM et GTA V.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to="/studio"
                className="btn-primary flex items-center gap-2 text-base px-8 py-3"
                data-testid="cta-start"
              >
                Commencer gratuitement
                <ArrowRight size={18} />
              </Link>
              <Link
                to="/explore"
                className="btn-secondary flex items-center gap-2 text-base px-8 py-3"
                data-testid="cta-explore"
              >
                Explorer les textures
              </Link>
            </div>
          </motion.div>

          {/* Stats */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: isLoaded ? 1 : 0, y: isLoaded ? 0 : 40 }}
            transition={{ delay: 0.4, duration: 0.6 }}
            className="mt-20 grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-3xl mx-auto"
          >
            {[
              { label: 'Utilisateurs', value: stats.users + 150, icon: Users },
              { label: 'Textures créées', value: stats.textures_uploaded + 1200, icon: ImageIcon },
              { label: 'Visites', value: stats.visits + 5000, icon: Star }
            ].map((stat, i) => (
              <div 
                key={stat.label}
                className="glass-card p-6 text-center"
                data-testid={`stat-${stat.label.toLowerCase()}`}
              >
                <stat.icon size={24} className="text-[#B7A486] mx-auto mb-2" />
                <div className="text-3xl font-heading font-bold text-[#FFE9C5] mb-1">
                  <AnimatedCounter value={stat.value} />
                </div>
                <div className="text-sm text-[#FFE9C5]/60">{stat.label}</div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 lg:py-32 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-[#FFE9C5] mb-4">
              Tout ce dont vous avez besoin
            </h2>
            <p className="text-[#FFE9C5]/60 max-w-2xl mx-auto">
              Des outils puissants pour créer des textures de qualité professionnelle
            </p>
          </motion.div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                variants={itemVariants}
                className="glass-card p-6 group cursor-pointer"
                data-testid={`feature-${index}`}
              >
                <div className="w-12 h-12 rounded-xl bg-[#B7A486]/10 flex items-center justify-center mb-4 group-hover:bg-[#B7A486]/20 transition-colors">
                  <feature.icon size={24} className="text-[#B7A486]" />
                </div>
                <h3 className="font-heading font-semibold text-lg text-[#FFE9C5] mb-2">
                  {feature.title}
                </h3>
                <p className="text-sm text-[#FFE9C5]/60">
                  {feature.description}
                </p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Texture Demo Section */}
      <section className="py-20 lg:py-32 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-[#FFE9C5] mb-6">
                Génération PBR{' '}
                <span className="text-[#B7A486]">automatique</span>
              </h2>
              <p className="text-[#FFE9C5]/70 mb-6">
                Uploadez une simple texture et laissez notre algorithme générer 
                automatiquement toutes les maps PBR nécessaires : Normal, Roughness, 
                Ambient Occlusion et Specular.
              </p>
              <ul className="space-y-3 mb-8">
                {['Diffuse Map', 'Normal Map', 'Roughness Map', 'AO Map', 'Specular Map'].map((item) => (
                  <li key={item} className="flex items-center gap-3 text-[#FFE9C5]/80">
                    <div className="w-2 h-2 rounded-full bg-[#B7A486]" />
                    {item}
                  </li>
                ))}
              </ul>
              <Link
                to="/studio"
                className="btn-primary inline-flex items-center gap-2"
                data-testid="cta-try-pbr"
              >
                Essayer maintenant
                <ArrowRight size={18} />
              </Link>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="relative"
            >
              <div className="glass-card p-4 overflow-hidden">
                <img 
                  src="https://static.prod-images.emergentagent.com/jobs/bd597381-d6f1-4243-bc70-8b727df166c6/images/8ad671baff9019b1e8c2bd974d0672c9b30def8ce4fc1b232fc470203a8a6ab5.png"
                  alt="Texture Demo"
                  className="w-full rounded-lg"
                />
              </div>
              <div className="absolute -bottom-4 -right-4 glass-card p-4 animate-pulse-glow">
                <div className="flex items-center gap-2">
                  <Sparkle size={20} className="text-[#B7A486]" weight="fill" />
                  <span className="text-sm font-medium text-[#FFE9C5]">5 maps générées</span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 lg:py-32">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="glass-card p-8 sm:p-12 text-center relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-[#B7A486]/10 to-transparent" />
            <div className="relative z-10">
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-[#FFE9C5] mb-4">
                Prêt à créer ?
              </h2>
              <p className="text-[#FFE9C5]/70 mb-8 max-w-xl mx-auto">
                Rejoignez des milliers de créateurs qui utilisent FiveSurface 
                pour leurs projets FiveM.
              </p>
              <Link
                to="/register"
                className="btn-primary inline-flex items-center gap-2 text-base px-8 py-3"
                data-testid="cta-register"
              >
                Créer un compte gratuit
                <ArrowRight size={18} />
              </Link>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
