import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import { 
  Search, Filter, Grid, List, MapPin, ZoomIn, ZoomOut, Maximize2,
  Plus, ChevronDown, X, Heart, User, Loader2, AlertCircle, Crown,
  Building, Car, Trees, Landmark, Store, Home as HomeIcon
} from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

// Los Santos Map Image
const LOS_SANTOS_MAP = 'https://customer-assets.emergentagent.com/job_bc60e1d0-9d97-43b2-841b-9ca62ba1f6c7/artifacts/m0qhtjwq_los_santos_map.png';

// Categories with icons
const CATEGORIES = [
  { id: 'all', label: 'Tous', icon: Grid },
  { id: 'landmark', label: 'Points d\'intérêt', icon: Landmark },
  { id: 'interior', label: 'Intérieurs', icon: Building },
  { id: 'vehicle', label: 'Véhicules', icon: Car },
  { id: 'nature', label: 'Nature', icon: Trees },
  { id: 'shop', label: 'Commerces', icon: Store },
  { id: 'residential', label: 'Résidentiel', icon: HomeIcon }
];

// Pin colors by category
const PIN_COLORS = {
  landmark: '#D4AF37',
  interior: '#3B82F6',
  vehicle: '#EF4444',
  nature: '#10B981',
  shop: '#F59E0B',
  residential: '#8B5CF6',
  infrastructure: '#06B6D4'
};

export default function ExplorerPage() {
  const { isAuthenticated, isPremium } = useAuth();
  const [mappings, setMappings] = useState([]);
  const [filteredMappings, setFilteredMappings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view, setView] = useState('map'); // 'map' or 'grid'
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedMapping, setSelectedMapping] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  // Fetch mappings
  useEffect(() => {
    const fetchMappings = async () => {
      try {
        const response = await axios.get(`${API_URL}/api/mappings`);
        setMappings(response.data);
        setFilteredMappings(response.data);
      } catch (err) {
        setError('Erreur lors du chargement des mappings');
      } finally {
        setLoading(false);
      }
    };
    fetchMappings();
  }, []);

  // Filter mappings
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

  // Group pins by location (for clustering)
  const groupedMappings = useCallback(() => {
    const groups = {};
    const threshold = 20; // pixels
    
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
      {/* Left Sidebar - Filters */}
      <div className={`
        lg:w-72 bg-[#0A0A0A] border-r border-white/5 p-4 
        ${showFilters ? 'block' : 'hidden lg:block'}
        lg:relative fixed inset-0 z-40 lg:z-auto
      `}>
        <div className="flex items-center justify-between mb-6 lg:hidden">
          <h3 className="font-semibold">Filtres</h3>
          <button onClick={() => setShowFilters(false)} className="p-2">
            <X size={20} />
          </button>
        </div>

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
          <h4 className="text-sm text-gray-400 mb-3">Catégories</h4>
          <div className="space-y-1">
            {CATEGORIES.map(cat => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl transition-colors ${
                  selectedCategory === cat.id 
                    ? 'bg-[#D4AF37] text-black' 
                    : 'hover:bg-white/5 text-gray-400 hover:text-white'
                }`}
                data-testid={`category-${cat.id}`}
              >
                <cat.icon size={18} />
                <span>{cat.label}</span>
                {cat.id !== 'all' && (
                  <span className="ml-auto text-xs opacity-60">
                    {mappings.filter(m => m.category === cat.id).length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-6">
          <h4 className="text-sm text-gray-400 mb-3">Vue</h4>
          <div className="flex gap-2">
            <button
              onClick={() => setView('map')}
              className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl transition-colors ${
                view === 'map' ? 'bg-[#D4AF37] text-black' : 'bg-white/5 hover:bg-white/10'
              }`}
              data-testid="view-map"
            >
              <MapPin size={18} />
              Carte
            </button>
            <button
              onClick={() => setView('grid')}
              className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl transition-colors ${
                view === 'grid' ? 'bg-[#D4AF37] text-black' : 'bg-white/5 hover:bg-white/10'
              }`}
              data-testid="view-grid"
            >
              <Grid size={18} />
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
            <Plus size={18} />
            Ajouter un pin
          </button>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Map / Grid View */}
        <div className="flex-1 relative">
          {/* Mobile Filter Toggle */}
          <button
            onClick={() => setShowFilters(true)}
            className="lg:hidden fixed bottom-4 left-4 z-30 btn-gold"
          >
            <Filter size={18} />
            Filtres
          </button>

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
              onSelectMapping={setSelectedMapping}
            />
          )}
        </div>

        {/* Right Sidebar - Mappings List */}
        <div className="w-full lg:w-80 bg-[#0A0A0A] border-l border-white/5 p-4 max-h-[40vh] lg:max-h-screen overflow-y-auto">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <MapPin size={18} className="text-[#D4AF37]" />
            Mappings ({filteredMappings.length})
          </h3>
          
          <div className="space-y-2">
            {filteredMappings.map(mapping => (
              <button
                key={mapping.id}
                onClick={() => setSelectedMapping(mapping)}
                className={`w-full text-left p-3 rounded-xl transition-colors ${
                  selectedMapping?.id === mapping.id 
                    ? 'bg-[#D4AF37]/10 border border-[#D4AF37]/30' 
                    : 'bg-white/5 hover:bg-white/10 border border-transparent'
                }`}
                data-testid={`mapping-item-${mapping.id}`}
              >
                <div className="flex items-start gap-3">
                  <div 
                    className="w-3 h-3 rounded-full mt-1 flex-shrink-0"
                    style={{ backgroundColor: PIN_COLORS[mapping.category] || '#D4AF37' }}
                  />
                  <div className="min-w-0">
                    <h4 className="font-medium truncate">{mapping.name}</h4>
                    <p className="text-sm text-gray-400 truncate">{mapping.description}</p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                      <span className="flex items-center gap-1">
                        <Heart size={12} />
                        {mapping.likes}
                      </span>
                      <span className="flex items-center gap-1">
                        <User size={12} />
                        {mapping.author_name}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
            
            {filteredMappings.length === 0 && (
              <div className="text-center py-8 text-gray-400">
                <MapPin size={32} className="mx-auto mb-2 opacity-50" />
                <p>Aucun mapping trouvé</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mapping Detail Modal */}
      {selectedMapping && (
        <MappingDetailModal 
          mapping={selectedMapping}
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
  const containerRef = useRef(null);

  return (
    <div 
      ref={containerRef}
      className="h-[60vh] lg:h-screen w-full relative overflow-hidden"
      style={{ backgroundColor: '#4FA3D1' }} // Ocean color matching the map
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
            {/* Map Controls */}
            <div className="absolute top-4 right-4 z-20 flex flex-col gap-2">
              <button
                onClick={() => zoomIn()}
                className="w-10 h-10 rounded-xl bg-black/60 backdrop-blur-xl border border-white/10 flex items-center justify-center hover:bg-black/80 transition-colors"
                data-testid="zoom-in"
              >
                <ZoomIn size={20} />
              </button>
              <button
                onClick={() => zoomOut()}
                className="w-10 h-10 rounded-xl bg-black/60 backdrop-blur-xl border border-white/10 flex items-center justify-center hover:bg-black/80 transition-colors"
                data-testid="zoom-out"
              >
                <ZoomOut size={20} />
              </button>
              <button
                onClick={() => resetTransform()}
                className="w-10 h-10 rounded-xl bg-black/60 backdrop-blur-xl border border-white/10 flex items-center justify-center hover:bg-black/80 transition-colors"
                data-testid="reset-zoom"
              >
                <Maximize2 size={20} />
              </button>
            </div>

            <TransformComponent
              wrapperStyle={{
                width: '100%',
                height: '100%'
              }}
            >
              <div className="relative" style={{ width: 'auto', height: 'auto' }}>
                <img
                  src={LOS_SANTOS_MAP}
                  alt="Los Santos Map"
                  className="max-w-none"
                  style={{ 
                    width: 'auto',
                    height: '100vh',
                    minHeight: '600px'
                  }}
                  draggable={false}
                />
                
                {/* Pins */}
                {Object.entries(groupedMappings).map(([key, group]) => {
                  const [x, y] = key.split(',').map(Number);
                  const isCluster = group.length > 1;
                  
                  // Convert map coordinates to percentage
                  const leftPercent = (x / 400) * 100;
                  const topPercent = (y / 800) * 100;
                  
                  return (
                    <div
                      key={key}
                      className="map-pin"
                      style={{ 
                        left: `${leftPercent}%`,
                        top: `${topPercent}%`
                      }}
                      onClick={() => onSelectMapping(group[0])}
                    >
                      {isCluster ? (
                        <div className="map-pin-cluster">
                          {group.length}
                        </div>
                      ) : (
                        <div 
                          className="w-6 h-6 rounded-full flex items-center justify-center shadow-lg"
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

function GridView({ mappings, onSelectMapping }) {
  return (
    <div className="p-4 lg:p-8 overflow-y-auto h-[60vh] lg:h-screen" data-testid="grid-view">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {mappings.map(mapping => (
          <button
            key={mapping.id}
            onClick={() => onSelectMapping(mapping)}
            className="card p-4 text-left"
            data-testid={`grid-mapping-${mapping.id}`}
          >
            <div 
              className="w-full aspect-video rounded-xl mb-4 flex items-center justify-center"
              style={{ backgroundColor: `${PIN_COLORS[mapping.category] || '#D4AF37'}20` }}
            >
              <MapPin size={32} style={{ color: PIN_COLORS[mapping.category] || '#D4AF37' }} />
            </div>
            <h4 className="font-semibold mb-1">{mapping.name}</h4>
            <p className="text-sm text-gray-400 mb-3 line-clamp-2">{mapping.description}</p>
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span className="flex items-center gap-1">
                <Heart size={12} />
                {mapping.likes}
              </span>
              <span>{mapping.author_name}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function MappingDetailModal({ mapping, onClose }) {
  return (
    <div className="modal-overlay" onClick={onClose} data-testid="mapping-modal">
      <div 
        className="modal-content max-w-lg w-full m-4"
        onClick={e => e.stopPropagation()}
      >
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
            <button 
              onClick={onClose}
              className="p-2 hover:bg-white/5 rounded-full transition-colors"
            >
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
              <Heart size={16} />
              {mapping.likes} likes
            </div>
            <div className="flex items-center gap-2">
              <MapPin size={16} />
              {mapping.x.toFixed(0)}, {mapping.y.toFixed(0)}
            </div>
          </div>

          <div className="flex gap-3">
            <button className="btn-gold flex-1 justify-center">
              <Heart size={18} />
              J'aime
            </button>
            <button className="btn-secondary flex-1 justify-center">
              <MapPin size={18} />
              Voir sur la carte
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
    x: 200,
    y: 500
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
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
      <div 
        className="modal-content max-w-lg w-full m-4"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-white/5">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Crown size={20} className="text-[#D4AF37]" />
            Ajouter un mapping
          </h3>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
              <AlertCircle size={18} />
              {error}
            </div>
          )}

          <div>
            <label className="text-sm text-gray-400 mb-1 block">Nom</label>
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
            <label className="text-sm text-gray-400 mb-1 block">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Description du mapping"
              rows={3}
              className="resize-none"
              data-testid="mapping-desc-input"
            />
          </div>

          <div>
            <label className="text-sm text-gray-400 mb-1 block">Catégorie</label>
            <select
              value={formData.category}
              onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
              data-testid="mapping-category-select"
            >
              {CATEGORIES.filter(c => c.id !== 'all').map(cat => (
                <option key={cat.id} value={cat.id}>{cat.label}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm text-gray-400 mb-1 block">Position X</label>
              <input
                type="number"
                value={formData.x}
                onChange={(e) => setFormData(prev => ({ ...prev, x: parseFloat(e.target.value) }))}
                min={0}
                max={400}
                required
                data-testid="mapping-x-input"
              />
            </div>
            <div>
              <label className="text-sm text-gray-400 mb-1 block">Position Y</label>
              <input
                type="number"
                value={formData.y}
                onChange={(e) => setFormData(prev => ({ ...prev, y: parseFloat(e.target.value) }))}
                min={0}
                max={800}
                required
                data-testid="mapping-y-input"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-gold w-full justify-center py-3"
            data-testid="submit-mapping"
          >
            {loading ? <Loader2 size={20} className="animate-spin" /> : 'Créer le mapping'}
          </button>
        </form>
      </div>
    </div>
  );
}
