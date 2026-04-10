import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import { 
  Search, Filter, Grid, MapPin, ZoomIn, ZoomOut, Maximize2,
  Plus, X, Heart, User, Loader2, Crown, Play, ExternalLink,
  Building, Car, Trees, Landmark, Store, Home as HomeIcon, ChevronDown
} from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const LOS_SANTOS_MAP = 'https://customer-assets.emergentagent.com/job_bc60e1d0-9d97-43b2-841b-9ca62ba1f6c7/artifacts/m0qhtjwq_los_santos_map.png';

const CATEGORIES = [
  { id: 'all', label: 'Tous', icon: Grid },
  { id: 'landmark', label: 'Points d\'intérêt', icon: Landmark },
  { id: 'interior', label: 'Intérieurs', icon: Building },
  { id: 'vehicle', label: 'Véhicules', icon: Car },
  { id: 'nature', label: 'Nature', icon: Trees },
  { id: 'shop', label: 'Commerces', icon: Store },
  { id: 'residential', label: 'Résidentiel', icon: HomeIcon }
];

const PIN_COLORS = {
  landmark: '#D4AF37',
  interior: '#3B82F6',
  vehicle: '#EF4444',
  nature: '#10B981',
  shop: '#F59E0B',
  residential: '#8B5CF6',
  infrastructure: '#06B6D4'
};

// Custom Dropdown
function Dropdown({ value, options, onChange, placeholder }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const selected = options.find(o => o.id === value);

  return (
    <div className="relative" ref={ref} data-testid="category-dropdown">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between gap-2 px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-left"
      >
        <div className="flex items-center gap-2">
          {selected?.icon && <selected.icon size={16} style={{ color: PIN_COLORS[selected.id] || '#D4AF37' }} />}
          <span className={selected ? 'text-white' : 'text-white/30'}>
            {selected?.label || placeholder}
          </span>
        </div>
        <ChevronDown size={16} className={`text-[#A1A1AA] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute z-50 w-full mt-1 py-1 bg-[#111] border border-white/10 rounded-lg shadow-2xl animate-fade-up max-h-60 overflow-y-auto">
          {options.map(option => (
            <button
              type="button"
              key={option.id}
              onClick={() => { onChange(option.id); setOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors text-sm ${
                value === option.id ? 'bg-[#D4AF37]/20 text-[#D4AF37]' : 'hover:bg-white/5 text-white'
              }`}
            >
              {option.icon && <option.icon size={16} style={{ color: PIN_COLORS[option.id] || '#A1A1AA' }} />}
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ExplorerPage() {
  const { isAuthenticated, isPremium } = useAuth();
  const [mappings, setMappings] = useState([]);
  const [filteredMappings, setFilteredMappings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('map');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedMapping, setSelectedMapping] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [likedMappings, setLikedMappings] = useState(new Set());

  useEffect(() => {
    const fetchMappings = async () => {
      try {
        const response = await axios.get(`${API_URL}/api/mappings`);
        setMappings(response.data);
        setFilteredMappings(response.data);
      } catch (err) {
        console.error('Error:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchMappings();
  }, []);

  useEffect(() => {
    let filtered = mappings;
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(m => m.category === selectedCategory);
    }
    if (search) {
      const searchLower = search.toLowerCase();
      filtered = filtered.filter(m => 
        m.name.toLowerCase().includes(searchLower) ||
        m.description?.toLowerCase().includes(searchLower)
      );
    }
    setFilteredMappings(filtered);
  }, [mappings, selectedCategory, search]);

  const handleLikeMapping = async (mappingId) => {
    if (!isAuthenticated) return;

    try {
      const response = await axios.post(`${API_URL}/api/mappings/${mappingId}/like`);
      if (response.data.liked) {
        setLikedMappings(prev => new Set([...prev, mappingId]));
      } else {
        setLikedMappings(prev => {
          const next = new Set(prev);
          next.delete(mappingId);
          return next;
        });
      }
      setMappings(prev => prev.map(m =>
        m.id === mappingId ? { ...m, likes: response.data.likes } : m
      ));
    } catch (err) {
      console.error('Error liking mapping:', err);
    }
  };

  const groupedMappings = useCallback(() => {
    const groups = {};
    const threshold = 20;
    
    filteredMappings.forEach(mapping => {
      let foundGroup = false;
      for (const key in groups) {
        const [gx, gy] = key.split(',').map(Number);
        if (Math.abs(mapping.x - gx) < threshold && Math.abs(mapping.y - gy) < threshold) {
          groups[key].push(mapping);
          foundGroup = true;
          break;
        }
      }
      if (!foundGroup) {
        groups[`${mapping.x},${mapping.y}`] = [mapping];
      }
    });
    
    return groups;
  }, [filteredMappings]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 size={48} className="animate-spin text-[#D4AF37]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row" data-testid="explorer-page">
      {/* Left Sidebar */}
      <div className="lg:w-72 bg-[#0A0A0A] border-r border-white/5 p-4">
        <div className="mb-6">
          <div className="relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher..."
              className="pl-10 w-full"
              data-testid="explorer-search"
            />
          </div>
        </div>

        <div className="mb-6">
          <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Catégorie</h4>
          <Dropdown
            value={selectedCategory}
            options={CATEGORIES}
            onChange={setSelectedCategory}
            placeholder="Sélectionner..."
          />
        </div>

        <div className="mb-6">
          <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Vue</h4>
          <div className="flex gap-2">
            <button
              onClick={() => setView('map')}
              className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl transition-colors ${
                view === 'map' ? 'bg-[#D4AF37] text-black' : 'bg-white/5 hover:bg-white/10'
              }`}
              data-testid="view-map"
            >
              <MapPin size={16} />
              Carte
            </button>
            <button
              onClick={() => setView('grid')}
              className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl transition-colors ${
                view === 'grid' ? 'bg-[#D4AF37] text-black' : 'bg-white/5 hover:bg-white/10'
              }`}
              data-testid="view-grid"
            >
              <Grid size={16} />
              Grille
            </button>
          </div>
        </div>

        {isPremium && (
          <button
            onClick={() => setShowAddModal(true)}
            className="btn-gold w-full justify-center"
            data-testid="add-mapping-btn"
          >
            <Plus size={16} />
            Ajouter un pin
          </button>
        )}

        {/* Mappings List */}
        <div className="mt-6">
          <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
            Mappings ({filteredMappings.length})
          </h4>
          <div className="space-y-2 max-h-[40vh] overflow-y-auto">
            {filteredMappings.map(mapping => (
              <button
                key={mapping.id}
                onClick={() => setSelectedMapping(mapping)}
                className={`w-full text-left p-3 rounded-xl transition-colors ${
                  selectedMapping?.id === mapping.id 
                    ? 'bg-[#D4AF37]/10 border border-[#D4AF37]/30' 
                    : 'bg-white/5 hover:bg-white/10 border border-transparent'
                }`}
              >
                <div className="flex items-start gap-2">
                  <div 
                    className="w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0"
                    style={{ backgroundColor: PIN_COLORS[mapping.category] || '#D4AF37' }}
                  />
                  <div className="min-w-0">
                    <h4 className="font-medium text-sm truncate">{mapping.name}</h4>
                    <p className="text-xs text-gray-500 truncate">{mapping.description}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 relative">
        {view === 'map' ? (
          <MapView 
            mappings={filteredMappings}
            groupedMappings={groupedMappings()}
            selectedMapping={selectedMapping}
            onSelectMapping={setSelectedMapping}
          />
        ) : (
          <GridView 
            mappings={filteredMappings}
            likedMappings={likedMappings}
            onSelectMapping={setSelectedMapping}
            onLikeMapping={handleLikeMapping}
          />
        )}
      </div>

      {/* Mapping Detail Modal */}
      {selectedMapping && (
        <MappingDetailModal 
          mapping={selectedMapping}
          isLiked={likedMappings.has(selectedMapping.id)}
          onLike={() => handleLikeMapping(selectedMapping.id)}
          onClose={() => setSelectedMapping(null)}
        />
      )}

      {/* Add Mapping Modal */}
      {showAddModal && (
        <AddMappingModal 
          onClose={() => setShowAddModal(false)}
          onSuccess={(newMapping) => {
            setMappings(prev => [newMapping, ...prev]);
            setShowAddModal(false);
          }}
        />
      )}
    </div>
  );
}

function MapView({ mappings, groupedMappings, selectedMapping, onSelectMapping }) {
  return (
    <div 
      className="h-[60vh] lg:h-screen w-full relative overflow-hidden"
      style={{ backgroundColor: '#4FA3D1' }}
      data-testid="map-view"
    >
      <TransformWrapper
        initialScale={1}
        minScale={0.5}
        maxScale={4}
        centerOnInit
        limitToBounds={false}
      >
        {({ zoomIn, zoomOut, resetTransform }) => (
          <>
            <div className="absolute top-4 right-4 z-20 flex flex-col gap-2">
              <button
                onClick={() => zoomIn()}
                className="w-10 h-10 rounded-2xl bg-black/60 backdrop-blur-xl border border-white/10 flex items-center justify-center hover:bg-black/80 transition-colors"
              >
                <ZoomIn size={18} />
              </button>
              <button
                onClick={() => zoomOut()}
                className="w-10 h-10 rounded-2xl bg-black/60 backdrop-blur-xl border border-white/10 flex items-center justify-center hover:bg-black/80 transition-colors"
              >
                <ZoomOut size={18} />
              </button>
              <button
                onClick={() => resetTransform()}
                className="w-10 h-10 rounded-2xl bg-black/60 backdrop-blur-xl border border-white/10 flex items-center justify-center hover:bg-black/80 transition-colors"
              >
                <Maximize2 size={18} />
              </button>
            </div>

            <TransformComponent wrapperStyle={{ width: '100%', height: '100%' }}>
              <div className="relative" style={{ width: 'auto', height: 'auto' }}>
                <img
                  src={LOS_SANTOS_MAP}
                  alt="Los Santos Map"
                  className="max-w-none"
                  style={{ width: 'auto', height: '100vh', minHeight: '600px' }}
                  draggable={false}
                />
                
                {Object.entries(groupedMappings).map(([key, group]) => {
                  const [x, y] = key.split(',').map(Number);
                  const isCluster = group.length > 1;
                  const leftPercent = (x / 400) * 100;
                  const topPercent = (y / 800) * 100;
                  
                  return (
                    <div
                      key={key}
                      className="map-pin"
                      style={{ left: `${leftPercent}%`, top: `${topPercent}%` }}
                      onClick={() => onSelectMapping(group[0])}
                    >
                      {isCluster ? (
                        <div className="map-pin-cluster">{group.length}</div>
                      ) : (
                        <div 
                          className="w-6 h-6 rounded-full flex items-center justify-center"
                          style={{ 
                            backgroundColor: PIN_COLORS[group[0].category] || '#D4AF37',
                            boxShadow: `0 4px 12px ${PIN_COLORS[group[0].category] || '#D4AF37'}40`
                          }}
                        >
                          <MapPin size={14} className="text-black" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </TransformComponent>
          </>
        )}
      </TransformWrapper>
    </div>
  );
}

function GridView({ mappings, likedMappings, onSelectMapping, onLikeMapping }) {
  return (
    <div className="p-6 overflow-y-auto h-[60vh] lg:h-screen" data-testid="grid-view">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {mappings.map(mapping => {
          const isLiked = likedMappings.has(mapping.id);
          return (
            <div key={mapping.id} className="card overflow-hidden group">
              <div 
                className="aspect-video flex items-center justify-center cursor-pointer relative"
                style={{ backgroundColor: `${PIN_COLORS[mapping.category] || '#D4AF37'}15` }}
                onClick={() => onSelectMapping(mapping)}
              >
                <MapPin size={40} style={{ color: PIN_COLORS[mapping.category] || '#D4AF37' }} />
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Play size={40} className="text-white" />
                </div>
              </div>
              <div className="p-4">
                <h4 className="font-semibold mb-1">{mapping.name}</h4>
                <p className="text-sm text-gray-400 mb-3 line-clamp-2">{mapping.description}</p>
                <div className="flex items-center justify-between text-sm">
                  <button 
                    onClick={() => onLikeMapping(mapping.id)}
                    className={`flex items-center gap-1.5 transition-colors ${
                      isLiked ? 'text-red-400' : 'text-gray-500 hover:text-red-400'
                    }`}
                  >
                    <Heart size={16} fill={isLiked ? 'currentColor' : 'none'} />
                    {mapping.likes}
                  </button>
                  <span className="text-gray-500">{mapping.author_name}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MappingDetailModal({ mapping, isLiked, onLike, onClose }) {
  const getYouTubeId = (url) => {
    if (!url) return null;
    const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^&?\s]+)/);
    return match ? match[1] : null;
  };

  const ytId = getYouTubeId(mapping.video_url);

  return (
    <div className="modal-overlay" onClick={onClose} data-testid="mapping-modal">
      <div className="modal-content max-w-2xl w-full m-4" onClick={e => e.stopPropagation()}>
        {/* Video Preview or Placeholder */}
        <div className="aspect-video bg-black/50 relative overflow-hidden">
          {ytId ? (
            <iframe
              src={`https://www.youtube.com/embed/${ytId}`}
              title={mapping.name}
              className="w-full h-full"
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : mapping.image ? (
            <img src={mapping.image} alt={mapping.name} className="w-full h-full object-cover" />
          ) : (
            <>
              <div 
                className="absolute inset-0"
                style={{ backgroundColor: `${PIN_COLORS[mapping.category] || '#D4AF37'}20` }}
              />
              <div className="relative z-10 text-center flex flex-col items-center justify-center h-full">
                <div 
                  className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center"
                  style={{ backgroundColor: PIN_COLORS[mapping.category] || '#D4AF37' }}
                >
                  <MapPin size={32} className="text-black" />
                </div>
                <p className="text-gray-400 text-sm">Aucune vidéo disponible</p>
              </div>
            </>
          )}
        </div>

        <div className="p-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <div 
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm mb-2"
                style={{ 
                  backgroundColor: `${PIN_COLORS[mapping.category] || '#D4AF37'}20`,
                  color: PIN_COLORS[mapping.category] || '#D4AF37'
                }}
              >
                <MapPin size={14} />
                {CATEGORIES.find(c => c.id === mapping.category)?.label || mapping.category}
              </div>
              <h2 className="text-2xl font-bold">{mapping.name}</h2>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full">
              <X size={20} />
            </button>
          </div>

          <p className="text-gray-400 mb-6">{mapping.description}</p>

          <div className="flex items-center gap-4 text-sm text-gray-400 mb-6">
            <div className="flex items-center gap-2">
              <User size={16} />
              {mapping.author_name}
            </div>
            <div className="flex items-center gap-2">
              <MapPin size={16} />
              {mapping.x.toFixed(0)}, {mapping.y.toFixed(0)}
            </div>
          </div>

          <div className="flex gap-3">
            <button 
              onClick={onLike}
              className={`btn-gold flex-1 justify-center ${isLiked ? 'bg-red-500 hover:bg-red-600' : ''}`}
            >
              <Heart size={18} fill={isLiked ? 'currentColor' : 'none'} />
              {isLiked ? 'Aimé' : 'J\'aime'} ({mapping.likes})
            </button>
            <button className="btn-secondary flex-1 justify-center">
              <ExternalLink size={18} />
              Voir sur FiveM
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function AddMappingModal({ onClose, onSuccess }) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: 'interior',
    x: null,
    y: null,
    video_url: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleMapClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 400;
    const y = ((e.clientY - rect.top) / rect.height) * 800;
    setFormData(prev => ({ ...prev, x: Math.round(x), y: Math.round(y) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.x === null || formData.y === null) {
      setError('Cliquez sur la carte pour placer votre pin');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const response = await axios.post(`${API_URL}/api/mappings`, formData);
      onSuccess(response.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur lors de la création');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} data-testid="add-mapping-modal">
      <div className="modal-content max-w-4xl w-full m-4" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-5 border-b border-white/[0.08]">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Crown size={20} className="text-[#D4AF37]" />
            Ajouter un mapping
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-lg">
            <X size={20} />
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-0">
          {/* Map - Click to Place */}
          <div className="relative border-r border-white/[0.08]">
            <div className="p-4 border-b border-white/[0.08]">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                {formData.x !== null ? `Pin placé: ${formData.x}, ${formData.y}` : 'Cliquez sur la carte pour placer le pin'}
              </p>
            </div>
            <div 
              className="relative cursor-crosshair"
              onClick={handleMapClick}
              data-testid="map-click-area"
            >
              <img
                src={LOS_SANTOS_MAP}
                alt="Los Santos Map"
                className="w-full"
                draggable={false}
              />
              {formData.x !== null && formData.y !== null && (
                <div
                  className="absolute z-10 animate-fade-up"
                  style={{
                    left: `${(formData.x / 400) * 100}%`,
                    top: `${(formData.y / 800) * 100}%`,
                    transform: 'translate(-50%, -100%)'
                  }}
                >
                  <div className="flex flex-col items-center">
                    <MapPin 
                      size={28} 
                      fill={PIN_COLORS[formData.category] || '#D4AF37'} 
                      className="drop-shadow-lg"
                      style={{ color: PIN_COLORS[formData.category] || '#D4AF37' }}
                    />
                    <div 
                      className="w-2 h-2 rounded-full -mt-1"
                      style={{ backgroundColor: PIN_COLORS[formData.category] || '#D4AF37', boxShadow: `0 0 8px ${PIN_COLORS[formData.category] || '#D4AF37'}` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm" data-testid="mapping-error">
                {error}
              </div>
            )}

            <div>
              <label className="text-xs font-bold uppercase tracking-[0.15em] text-[#A1A1AA] mb-1.5 block">Nom</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Nom du mapping"
                required
                data-testid="mapping-name-input"
              />
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-[0.15em] text-[#A1A1AA] mb-1.5 block">Description</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Description du mapping..."
                rows={3}
                className="resize-none"
                data-testid="mapping-desc-input"
              />
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-[0.15em] text-[#A1A1AA] mb-1.5 block">Catégorie</label>
              <Dropdown
                value={formData.category}
                options={CATEGORIES.filter(c => c.id !== 'all')}
                onChange={(val) => setFormData(prev => ({ ...prev, category: val }))}
                placeholder="Sélectionner..."
              />
            </div>

            <div>
              <label className="text-xs font-bold uppercase tracking-[0.15em] text-[#A1A1AA] mb-1.5 block">URL Vidéo (optionnel)</label>
              <input
                type="url"
                value={formData.video_url}
                onChange={(e) => setFormData(prev => ({ ...prev, video_url: e.target.value }))}
                placeholder="https://youtube.com/..."
                data-testid="mapping-video-input"
              />
            </div>

            <button
              type="submit"
              disabled={loading || formData.x === null}
              className="btn-gold w-full justify-center py-3"
              data-testid="create-mapping-btn"
            >
              {loading ? <Loader2 size={18} className="animate-spin" /> : 'Créer le mapping'}
            </button>
            
            {formData.x === null && (
              <p className="text-center text-[#A1A1AA] text-xs">
                Cliquez sur la carte à gauche pour choisir l'emplacement
              </p>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
