import React from 'react';
import { Link } from 'react-router-dom';
import { DiscordLogo, TwitterLogo, GithubLogo } from '@phosphor-icons/react';

const Footer = () => {
  return (
    <footer className="border-t border-[#B7A486]/10 mt-auto" data-testid="footer">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#B7A486] to-[#8a7a5f] flex items-center justify-center">
                <span className="text-[#050A11] font-bold text-lg">5S</span>
              </div>
              <span className="font-heading font-bold text-xl text-[#FFE9C5]">
                FiveSurface
              </span>
            </div>
            <p className="text-[#FFE9C5]/60 text-sm max-w-md mb-6">
              La plateforme ultime pour créer, optimiser et partager des textures PBR 
              pour FiveM et GTA V. Rejoignez notre communauté de créateurs.
            </p>
            <div className="flex items-center gap-4">
              <a 
                href="https://discord.gg" 
                target="_blank" 
                rel="noopener noreferrer"
                className="p-2 rounded-lg bg-[#B7A486]/10 hover:bg-[#B7A486]/20 transition-colors"
                data-testid="discord-link"
              >
                <DiscordLogo size={20} className="text-[#B7A486]" />
              </a>
              <a 
                href="https://twitter.com" 
                target="_blank" 
                rel="noopener noreferrer"
                className="p-2 rounded-lg bg-[#B7A486]/10 hover:bg-[#B7A486]/20 transition-colors"
                data-testid="twitter-link"
              >
                <TwitterLogo size={20} className="text-[#B7A486]" />
              </a>
              <a 
                href="https://github.com" 
                target="_blank" 
                rel="noopener noreferrer"
                className="p-2 rounded-lg bg-[#B7A486]/10 hover:bg-[#B7A486]/20 transition-colors"
                data-testid="github-link"
              >
                <GithubLogo size={20} className="text-[#B7A486]" />
              </a>
            </div>
          </div>

          {/* Links */}
          <div>
            <h4 className="font-heading font-semibold text-[#FFE9C5] mb-4">Produit</h4>
            <ul className="space-y-2">
              <li>
                <Link to="/explore" className="text-sm text-[#FFE9C5]/60 hover:text-[#B7A486] transition-colors">
                  Explorer
                </Link>
              </li>
              <li>
                <Link to="/studio" className="text-sm text-[#FFE9C5]/60 hover:text-[#B7A486] transition-colors">
                  Studio
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="text-sm text-[#FFE9C5]/60 hover:text-[#B7A486] transition-colors">
                  Tarifs
                </Link>
              </li>
              <li>
                <Link to="/forum" className="text-sm text-[#FFE9C5]/60 hover:text-[#B7A486] transition-colors">
                  Forum
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-heading font-semibold text-[#FFE9C5] mb-4">Communauté</h4>
            <ul className="space-y-2">
              <li>
                <Link to="/ranking" className="text-sm text-[#FFE9C5]/60 hover:text-[#B7A486] transition-colors">
                  Classement
                </Link>
              </li>
              <li>
                <a href="https://discord.gg" className="text-sm text-[#FFE9C5]/60 hover:text-[#B7A486] transition-colors">
                  Discord
                </a>
              </li>
              <li>
                <Link to="/forum" className="text-sm text-[#FFE9C5]/60 hover:text-[#B7A486] transition-colors">
                  Aide
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[#B7A486]/10 mt-8 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-sm text-[#FFE9C5]/40">
            © 2024 FiveSurface. Tous droits réservés.
          </p>
          <div className="flex items-center gap-6">
            <Link to="/privacy" className="text-sm text-[#FFE9C5]/40 hover:text-[#B7A486] transition-colors">
              Confidentialité
            </Link>
            <Link to="/terms" className="text-sm text-[#FFE9C5]/40 hover:text-[#B7A486] transition-colors">
              CGU
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
