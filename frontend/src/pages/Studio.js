import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Palette, Layers, Sparkles, Wand2, Upload, Crown, ArrowRight,
  FileImage, Settings, Zap
} from 'lucide-react';

export default function StudioPage() {
  const features = [
    {
      icon: FileImage,
      title: 'Générateur PBR',
      description: 'Générez automatiquement vos maps Normal, Specular, Roughness et AO',
      coming: false
    },
    {
      icon: Layers,
      title: 'Éditeur de textures',
      description: 'Modifiez vos textures avec des outils professionnels',
      coming: true
    },
    {
      icon: Palette,
      title: 'Color Grading',
      description: 'Ajustez les couleurs et le contraste de vos textures',
      coming: true
    },
    {
      icon: Wand2,
      title: 'IA Enhancement',
      description: 'Améliorez la qualité de vos textures avec l\'IA',
      coming: true
    }
  ];

  return (
    <div className="min-h-screen py-12 px-4" data-testid="studio-page">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-purple-500/10 border border-purple-500/20 rounded-full mb-6">
            <Sparkles size={16} className="text-purple-400" />
            <span className="text-purple-400 text-sm font-medium">Studio Créatif</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-4">
            Créez des textures <span className="text-[#D4AF37]">incroyables</span>
          </h1>
          <p className="text-xl text-gray-400 max-w-2xl mx-auto">
            Des outils professionnels pour créer et optimiser vos textures FiveM
          </p>
        </div>

        {/* Main Upload Area */}
        <div className="card p-8 mb-8">
          <div className="text-center">
            <div className="w-20 h-20 rounded-3xl bg-[#D4AF37]/10 flex items-center justify-center mx-auto mb-6">
              <Upload size={32} className="text-[#D4AF37]" />
            </div>
            <h2 className="text-2xl font-bold mb-2">Commencez par uploader une texture</h2>
            <p className="text-gray-400 mb-6">
              Glissez-déposez votre image ou cliquez pour sélectionner
            </p>
            <Link to="/converter" className="btn-gold text-lg px-8 py-3">
              <Upload size={20} />
              Uploader une texture
            </Link>
          </div>
        </div>

        {/* Features Grid */}
        <div className="grid sm:grid-cols-2 gap-4 mb-12">
          {features.map((feature, i) => (
            <div 
              key={i}
              className={`card p-6 ${feature.coming ? 'opacity-60' : ''}`}
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/10 flex items-center justify-center flex-shrink-0">
                  <feature.icon size={24} className="text-[#D4AF37]" />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold">{feature.title}</h3>
                    {feature.coming && (
                      <span className="px-2 py-0.5 bg-white/10 rounded-full text-xs">
                        Bientôt
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-400">{feature.description}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* PBR Preview */}
        <div className="card p-6">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Layers size={20} className="text-[#D4AF37]" />
            Aperçu des maps PBR générées
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {['Diffuse', 'Normal', 'Specular', 'Roughness'].map((name, i) => (
              <div key={name} className="aspect-square rounded-xl bg-white/5 flex items-center justify-center">
                <div className="text-center">
                  <div className="w-12 h-12 rounded-xl bg-white/10 mx-auto mb-2" />
                  <span className="text-sm text-gray-500">{name}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Premium CTA */}
        <div className="mt-12 card p-8 bg-gradient-to-r from-[#D4AF37]/10 to-purple-500/10 border-[#D4AF37]/20">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="w-16 h-16 rounded-2xl bg-[#D4AF37] flex items-center justify-center flex-shrink-0">
              <Crown size={32} className="text-black" />
            </div>
            <div className="text-center sm:text-left flex-1">
              <h3 className="text-xl font-bold mb-1">Passez Premium</h3>
              <p className="text-gray-400">
                Débloquez toutes les fonctionnalités du Studio et ajoutez vos mappings sur la carte
              </p>
            </div>
            <Link to="/profile" className="btn-gold whitespace-nowrap">
              Devenir Premium
              <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
