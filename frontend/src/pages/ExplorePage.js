import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import axios from 'axios';
import { 
  MagnifyingGlass, 
  Heart, 
  Download, 
  User,
  SortAscending,
  Sparkle
} from '@phosphor-icons/react';
import { useAuth } from '../context/AuthContext';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const ExplorePage = () => {
  const [textures, setTextures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('recent');
  const { user, isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const fetchTextures = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '20',
        sort
      });
      if (search) params.append('search', search);

      const response = await axios.get(`${API_URL}/api/explore?${params}`);
      setTextures(response.data.textures);
      setTotalPages(response.data.pages);
    } catch (error) {
      console.error('Error fetching textures:', error);
    }
    setLoading(false);
  }, [page, search, sort]);

  useEffect(() => {
    fetchTextures();
  }, [fetchTextures]);

  const handleLike = async (textureId) => {
    if (!isAuthenticated) return;
    try {
      const response = await axios.post(
        `${API_URL}/api/textures/${textureId}/like`,
        {},
        { withCredentials: true }
      );
      setTextures(textures.map(t => 
        t.id === textureId 
          ? { ...t, likes: response.data.liked 
              ? [...(t.likes || []), user.id] 
              : (t.likes || []).filter(id => id !== user.id) 
            }
          : t
      ));
    } catch (error) {
      console.error('Like error:', error);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    fetchTextures();
  };

  const sortOptions = [
    { value: 'recent', label: 'Récent' },
    { value: 'popular', label: 'Populaire' },
    { value: 'downloads', label: 'Téléchargements' }
  ];

  return (
    <div className="min-h-screen pt-20 pb-12 px-4" data-testid="explore-page">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="font-heading text-3xl font-bold text-[#FFE9C5] mb-2">
            Explorer
          </h1>
          <p className="text-[#FFE9C5]/60">
            Découvrez les textures partagées par la communauté
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4 mb-8">
          <form onSubmit={handleSearch} className="flex-1">
            <div className="relative">
              <MagnifyingGlass 
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#FFE9C5]/40" 
                size={20} 
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher des textures..."
                className="input-field pl-10 w-full"
                data-testid="search-input"
              />
            </div>
          </form>
          <div className="flex items-center gap-2">
            <SortAscending size={18} className="text-[#FFE9C5]/40" />
            <select
              value={sort}
              onChange={(e) => { setSort(e.target.value); setPage(1); }}
              className="input-field py-2 min-w-[140px]"
              data-testid="sort-select"
            >
              {sortOptions.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="glass-card overflow-hidden">
                <div className="aspect-square skeleton" />
                <div className="p-4 space-y-2">
                  <div className="skeleton h-4 w-3/4" />
                  <div className="skeleton h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : textures.length === 0 ? (
          <div className="text-center py-20">
            <Sparkle size={48} className="mx-auto mb-4 text-[#FFE9C5]/20" />
            <p className="text-[#FFE9C5]/60">Aucune texture trouvée</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {textures.map((texture, index) => (
                <motion.div
                  key={texture.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="glass-card overflow-hidden group"
                  data-testid={`texture-${texture.id}`}
                >
                  <Link to={`/texture/${texture.id}`}>
                    <div className="aspect-square relative overflow-hidden">
                      <img 
                        src={`${API_URL}/api/textures/${texture.id}/file`}
                        alt={texture.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                      />
                      {texture.pbr_maps && Object.keys(texture.pbr_maps).length > 0 && (
                        <div className="absolute top-2 right-2 px-2 py-1 rounded-full bg-[#B7A486]/90 text-[#050A11] text-xs font-medium flex items-center gap-1">
                          <Sparkle size={12} weight="fill" />
                          PBR
                        </div>
                      )}
                    </div>
                  </Link>
                  <div className="p-4">
                    <Link to={`/texture/${texture.id}`}>
                      <h3 className="font-medium text-[#FFE9C5] truncate hover:text-[#B7A486] transition-colors">
                        {texture.name}
                      </h3>
                    </Link>
                    <div className="flex items-center gap-2 mt-2">
                      {texture.user?.avatar ? (
                        <img 
                          src={texture.user.avatar} 
                          alt={texture.user.name}
                          className="w-5 h-5 rounded-full"
                        />
                      ) : (
                        <div className="w-5 h-5 rounded-full bg-[#B7A486]/20 flex items-center justify-center">
                          <User size={12} className="text-[#B7A486]" />
                        </div>
                      )}
                      <span className="text-sm text-[#FFE9C5]/60 truncate">
                        {texture.user?.name || 'Unknown'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-[#B7A486]/10">
                      <button
                        onClick={(e) => { e.preventDefault(); handleLike(texture.id); }}
                        className={`flex items-center gap-1.5 text-sm transition-colors ${
                          texture.likes?.includes(user?.id)
                            ? 'text-red-400'
                            : 'text-[#FFE9C5]/60 hover:text-red-400'
                        }`}
                        data-testid={`like-${texture.id}`}
                      >
                        <Heart 
                          size={16} 
                          weight={texture.likes?.includes(user?.id) ? 'fill' : 'regular'} 
                        />
                        {texture.likes?.length || 0}
                      </button>
                      <div className="flex items-center gap-1.5 text-sm text-[#FFE9C5]/60">
                        <Download size={16} />
                        {texture.downloads || 0}
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-8">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="btn-secondary px-4 py-2 disabled:opacity-50"
                  data-testid="prev-page"
                >
                  Précédent
                </button>
                <span className="px-4 text-[#FFE9C5]/60">
                  {page} / {totalPages}
                </span>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="btn-secondary px-4 py-2 disabled:opacity-50"
                  data-testid="next-page"
                >
                  Suivant
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default ExplorePage;
