import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { Canvas, useFrame, useThree, useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth, api } from '../context/AuthContext';
import {
  MapPin, MagnifyingGlass, Plus, Heart, Download, X,
  FunnelSimple, CaretDown, Globe, Eye, Buildings,
  Tree, Car, Mountains, Warehouse, AirplaneTakeoff,
  MagnifyingGlassPlus, MagnifyingGlassMinus, Crosshair,
  Crown, ArrowLeft
} from '@phosphor-icons/react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const CATEGORIES = [
  { id: 'all', label: 'Tous', icon: Globe },
  { id: 'building', label: 'Batiments', icon: Buildings },
  { id: 'nature', label: 'Nature', icon: Tree },
  { id: 'vehicle', label: 'Vehicules', icon: Car },
  { id: 'terrain', label: 'Terrain', icon: Mountains },
  { id: 'industrial', label: 'Industriel', icon: Warehouse },
  { id: 'airport', label: 'Aeroport', icon: AirplaneTakeoff },
];

// ============ 3D MAP COMPONENTS ============

function SceneSetup() {
  var ctx = useThree();
  useEffect(function() {
    ctx.scene.background = new THREE.Color('#1a3a5c');
    ctx.gl.toneMapping = THREE.ACESFilmicToneMapping;
    ctx.gl.toneMappingExposure = 1.2;
  }, [ctx.scene, ctx.gl]);
  return null;
}

function SatelliteMap() {
  var texture = useLoader(THREE.TextureLoader, '/los_santos_map.png');
  useMemo(function() {
    if (texture) {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.magFilter = THREE.LinearFilter;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
    }
  }, [texture]);

  return React.createElement('group', null,
    React.createElement('mesh', { rotation: [-Math.PI / 2, 0, 0], position: [0, -0.1, 0] },
      React.createElement('planeGeometry', { args: [300, 300] }),
      React.createElement('meshBasicMaterial', { color: '#1a3a5c' })
    ),
    React.createElement('mesh', { rotation: [-Math.PI / 2, 0, 0], position: [0, 0, 0] },
      React.createElement('planeGeometry', { args: [80, 100] }),
      React.createElement('meshBasicMaterial', { map: texture, side: THREE.DoubleSide })
    )
  );
}

function ClusterPin(props) {
  var cluster = props.cluster;
  var isSelected = props.selected;
  var groupRef = useRef();
  var count = cluster.count;
  var radius = count > 5 ? 2 : count > 1 ? 1.5 : 1;

  useFrame(function(state) {
    if (groupRef.current) {
      groupRef.current.position.y = 2 + Math.sin(state.clock.elapsedTime * 1.5 + cluster.x) * 0.2;
    }
  });

  var color = count > 5 ? '#ff1493' : count > 1 ? '#B7A486' : '#00bfff';

  return React.createElement('group', {
    ref: groupRef,
    position: [cluster.x, 2, cluster.z]
  },
    React.createElement('mesh', { position: [0, -1, 0] },
      React.createElement('cylinderGeometry', { args: [0.08, 0.08, 2, 6] }),
      React.createElement('meshBasicMaterial', { color: color, transparent: true, opacity: 0.6 })
    ),
    React.createElement('mesh', {
      onClick: function(e) { e.stopPropagation(); props.onClick(cluster); }
    },
      React.createElement('sphereGeometry', { args: [radius, 16, 16] }),
      React.createElement('meshBasicMaterial', { color: color, transparent: true, opacity: isSelected ? 1 : 0.7 })
    ),
    isSelected && React.createElement('mesh', {
      rotation: [-Math.PI / 2, 0, 0], position: [0, -2, 0]
    },
      React.createElement('ringGeometry', { args: [radius + 0.5, radius + 1.5, 32] }),
      React.createElement('meshBasicMaterial', { color: color, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
    )
  );
}

function CamCtrl(props) {
  var cam = useThree().camera;
  var anim = useRef(false);
  var sP = useRef(new THREE.Vector3());
  var eP = useRef(new THREE.Vector3());
  var sLk = useRef(new THREE.Vector3());
  var eLk = useRef(new THREE.Vector3());
  var prog = useRef(0);
  var curLk = useRef(new THREE.Vector3(0, 0, 0));

  useEffect(function() { cam.position.set(0, 70, 25); curLk.current.set(0, 0, 0); cam.lookAt(curLk.current); }, [cam]);

  useEffect(function() {
    if (props.tPos && props.tLk) {
      sP.current.copy(cam.position); eP.current.set(props.tPos[0], props.tPos[1], props.tPos[2]);
      sLk.current.copy(curLk.current); eLk.current.set(props.tLk[0], props.tLk[1], props.tLk[2]);
      prog.current = 0; anim.current = true;
    }
  }, [props.tPos, props.tLk, cam]);

  useEffect(function() {
    if (!anim.current && props.dd) {
      cam.position.x -= props.dd.x * 0.08; cam.position.z -= props.dd.y * 0.08;
      curLk.current.x -= props.dd.x * 0.08; curLk.current.z -= props.dd.y * 0.08;
      cam.lookAt(curLk.current);
    }
  }, [props.dd, cam]);

  useEffect(function() {
    if (props.zoom !== undefined && !anim.current) {
      cam.position.y = Math.max(15, Math.min(120, cam.position.y + props.zoom));
      cam.lookAt(curLk.current);
    }
  }, [props.zoom, cam]);

  useFrame(function(st, dt) {
    if (anim.current) {
      prog.current = Math.min(1, prog.current + dt * 2);
      var t = 1 - Math.pow(1 - prog.current, 3);
      cam.position.lerpVectors(sP.current, eP.current, t);
      curLk.current.lerpVectors(sLk.current, eLk.current, t);
      cam.lookAt(curLk.current);
      if (prog.current >= 1) { anim.current = false; if (props.done) props.done(); }
    }
  });
  return null;
}

function MapScene(props) {
  return React.createElement(React.Fragment, null,
    React.createElement(SceneSetup),
    React.createElement('ambientLight', { intensity: 1.2 }),
    React.createElement('directionalLight', { position: [30, 60, 20], intensity: 0.5 }),
    React.createElement(SatelliteMap),
    (props.clusters || []).map(function(cl, i) {
      return React.createElement(ClusterPin, {
        key: i, cluster: cl, selected: props.selCluster === i,
        onClick: function() { props.onCluster(i); }
      });
    }),
    React.createElement(CamCtrl, {
      tPos: props.camPos, tLk: props.camLk,
      done: props.done, dd: props.dd, zoom: props.zoom
    })
  );
}

// ============ ADD MAPPING MODAL ============

const AddMappingModal = ({ onClose, onSubmit, clickPos }) => {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState('building');
  const [downloadUrl, setDownloadUrl] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit({ name, description: desc, category, download_url: downloadUrl, map_x: clickPos?.x || 0, map_z: clickPos?.z || 0 });
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
        className="glass-card p-6 w-full max-w-md mx-4" onClick={(e) => e.stopPropagation()} data-testid="add-mapping-modal">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-heading font-bold text-lg text-[#FFE9C5]">Ajouter un Mapping</h3>
          <button onClick={onClose} className="text-[#FFE9C5]/40 hover:text-[#FFE9C5]"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-[#FFE9C5]/60 mb-1.5">Nom du mapping *</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Los Santos Custom Buildings"
              className="w-full px-4 py-2.5 rounded-xl bg-[#0a1520] border border-[#B7A486]/15 text-[#FFE9C5] text-sm focus:border-[#B7A486]/40 focus:outline-none transition-colors"
              data-testid="mapping-name-input" />
          </div>
          <div>
            <label className="block text-xs text-[#FFE9C5]/60 mb-1.5">Description</label>
            <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} placeholder="Description du mapping..."
              className="w-full px-4 py-2.5 rounded-xl bg-[#0a1520] border border-[#B7A486]/15 text-[#FFE9C5] text-sm focus:border-[#B7A486]/40 focus:outline-none transition-colors resize-none" />
          </div>
          <div>
            <label className="block text-xs text-[#FFE9C5]/60 mb-1.5">Categorie</label>
            <div className="grid grid-cols-3 gap-1.5">
              {CATEGORIES.filter(c => c.id !== 'all').map(cat => (
                <button key={cat.id} type="button" onClick={() => setCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${category === cat.id ? 'bg-[#B7A486]/20 text-[#B7A486] border border-[#B7A486]/30' : 'bg-[#0a1520] text-[#FFE9C5]/50 border border-transparent hover:border-[#B7A486]/15'}`}>
                  {cat.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs text-[#FFE9C5]/60 mb-1.5">Lien de telechargement</label>
            <input value={downloadUrl} onChange={(e) => setDownloadUrl(e.target.value)} placeholder="https://..."
              className="w-full px-4 py-2.5 rounded-xl bg-[#0a1520] border border-[#B7A486]/15 text-[#FFE9C5] text-sm focus:border-[#B7A486]/40 focus:outline-none transition-colors" />
          </div>
          <div className="text-xs text-[#FFE9C5]/30">Position: X={clickPos?.x?.toFixed(1)} Z={clickPos?.z?.toFixed(1)}</div>
          <button type="submit" className="btn-primary w-full py-3" data-testid="submit-mapping-btn">
            <MapPin size={16} className="mr-2" />Placer le mapping
          </button>
        </form>
      </motion.div>
    </motion.div>
  );
};

// ============ MAPPING CARD ============

const MappingCard = ({ mapping, onSelect, isSelected }) => {
  const { user, isAuthenticated } = useAuth();
  const [likes, setLikes] = useState(mapping.likes?.length || 0);
  const [liked, setLiked] = useState(mapping.likes?.includes(user?.id));

  const handleLike = async (e) => {
    e.stopPropagation();
    if (!isAuthenticated) return;
    try {
      const res = await api.post(`${API_URL}/api/mappings/${mapping.id}/like`);
      setLiked(res.data.liked);
      setLikes(res.data.count);
    } catch (err) { console.error(err); }
  };

  return (
    <motion.div
      whileHover={{ scale: 1.01 }}
      onClick={() => onSelect(mapping)}
      className={`p-3 rounded-xl cursor-pointer transition-all ${isSelected ? 'bg-[#B7A486]/10 border border-[#B7A486]/30' : 'bg-[#0a1520]/50 border border-[#B7A486]/5 hover:border-[#B7A486]/15'}`}
      data-testid={`mapping-card-${mapping.id}`}
    >
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-[#B7A486]/10 flex items-center justify-center flex-shrink-0">
          <MapPin size={16} className="text-[#B7A486]" weight="fill" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-sm text-[#FFE9C5] truncate">{mapping.name}</span>
            {mapping.creator?.is_premium && <Crown size={12} className="text-[#B7A486] flex-shrink-0" weight="fill" />}
          </div>
          <p className="text-xs text-[#FFE9C5]/40 truncate">{mapping.creator?.name}</p>
        </div>
      </div>
      <div className="flex items-center gap-3 mt-2 pl-11">
        <button onClick={handleLike} className={`flex items-center gap-1 text-xs ${liked ? 'text-red-400' : 'text-[#FFE9C5]/30 hover:text-red-400'} transition-colors`}>
          <Heart size={12} weight={liked ? 'fill' : 'regular'} />{likes}
        </button>
        {mapping.download_url && (
          <a href={mapping.download_url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1 text-xs text-[#FFE9C5]/30 hover:text-[#B7A486] transition-colors">
            <Download size={12} />DL
          </a>
        )}
        <span className="text-[10px] text-[#FFE9C5]/20 ml-auto">{mapping.category}</span>
      </div>
    </motion.div>
  );
};

// ============ MAIN PAGE ============

const LosSantosMapPage = () => {
  const { user, isAuthenticated, isPremium } = useAuth();
  const [clusters, setClusters] = useState([]);
  const [allMappings, setAllMappings] = useState([]);
  const [selCluster, setSelCluster] = useState(null);
  const [selMapping, setSelMapping] = useState(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [camTarget, setCamTarget] = useState(null);
  const [moving, setMoving] = useState(false);
  const [dd, setDd] = useState(null);
  const [zoomDelta, setZoomDelta] = useState(undefined);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addPos, setAddPos] = useState({ x: 0, z: 0 });
  const [showFilters, setShowFilters] = useState(false);
  const dragRef = useRef(false);
  const lastM = useRef({ x: 0, y: 0 });

  const fetchData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (category !== 'all') params.append('category', category);
      if (search) params.append('search', search);

      const [clustersRes, mappingsRes] = await Promise.all([
        api.get(`${API_URL}/api/mappings/clusters`),
        api.get(`${API_URL}/api/mappings?${params}`)
      ]);
      setClusters(clustersRes.data);
      setAllMappings(mappingsRes.data);
    } catch (err) { console.error(err); }
  }, [category, search]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const filteredMappings = useMemo(() => {
    let list = allMappings;
    if (search) list = list.filter(m => m.name.toLowerCase().includes(search.toLowerCase()));
    if (category !== 'all') list = list.filter(m => m.category === category);
    return list;
  }, [allMappings, search, category]);

  const handleClusterClick = useCallback((idx) => {
    if (moving) return;
    const cl = clusters[idx];
    setSelCluster(idx);
    setSelMapping(null);
    setMoving(true);
    setCamTarget({ pos: [cl.x, 30, cl.z + 12], lookAt: [cl.x, 0, cl.z] });
  }, [clusters, moving]);

  const handleMappingSelect = useCallback((mapping) => {
    if (moving) return;
    setSelMapping(mapping.id);
    setMoving(true);
    setCamTarget({ pos: [mapping.map_x, 25, mapping.map_z + 10], lookAt: [mapping.map_x, 0, mapping.map_z] });
  }, [moving]);

  const resetView = useCallback(() => {
    if (moving) return;
    setSelCluster(null); setSelMapping(null);
    setMoving(true);
    setCamTarget({ pos: [0, 70, 25], lookAt: [0, 0, 0] });
  }, [moving]);

  const handleAddMapping = async (data) => {
    try {
      await api.post(`${API_URL}/api/mappings`, data);
      setShowAddModal(false);
      fetchData();
    } catch (err) { alert(err.response?.data?.detail || 'Erreur'); }
  };

  const mDown = (e) => { if (e.target.closest('.no-drag')) return; dragRef.current = true; lastM.current = { x: e.clientX, y: e.clientY }; };
  const mMove = (e) => { if (!dragRef.current) return; setDd({ x: e.clientX - lastM.current.x, y: e.clientY - lastM.current.y }); lastM.current = { x: e.clientX, y: e.clientY }; };
  const mUp = () => { dragRef.current = false; setDd(null); };
  const handleWheel = useCallback((e) => { setZoomDelta(e.deltaY * 0.04); setTimeout(() => setZoomDelta(undefined), 50); }, []);

  // Click on map to add mapping (Premium only)
  const handleMapClick = useCallback((e) => {
    if (!isPremium || dragRef.current) return;
    // Simple approximation: click position on screen → map coordinates
    // This is a basic approach; for precision we'd need raycasting
  }, [isPremium]);

  return (
    <div className="fixed inset-0 z-30 bg-[#0a1520] flex" data-testid="los-santos-map-page">
      {/* LEFT PANEL: Filters */}
      <motion.div
        initial={{ x: -280 }}
        animate={{ x: showFilters ? 0 : -280 }}
        className="w-72 h-full bg-[#060d16]/95 border-r border-[#B7A486]/8 flex flex-col z-20 absolute left-0 top-0 no-drag"
        data-testid="filters-panel"
      >
        <div className="p-4 pt-20 border-b border-[#B7A486]/8">
          <h3 className="font-heading font-bold text-sm text-[#FFE9C5] mb-3">Filtres</h3>
          <div className="relative">
            <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#FFE9C5]/30" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0a1520] border border-[#B7A486]/10 text-[#FFE9C5] text-xs focus:border-[#B7A486]/30 focus:outline-none"
              data-testid="search-input" />
          </div>
        </div>
        <div className="p-4 flex-1 overflow-y-auto">
          <p className="text-[10px] text-[#FFE9C5]/30 uppercase tracking-wider mb-2">Categories</p>
          <div className="space-y-1">
            {CATEGORIES.map(cat => (
              <button key={cat.id} onClick={() => setCategory(cat.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all ${category === cat.id ? 'bg-[#B7A486]/10 text-[#B7A486]' : 'text-[#FFE9C5]/50 hover:text-[#FFE9C5] hover:bg-[#B7A486]/5'}`}
                data-testid={`filter-${cat.id}`}>
                <cat.icon size={16} />{cat.label}
              </button>
            ))}
          </div>
        </div>
      </motion.div>

      {/* CENTER: Map */}
      <div className="flex-1 relative"
        onMouseDown={mDown} onMouseMove={mMove} onMouseUp={mUp} onMouseLeave={mUp} onWheel={handleWheel}
        style={{ cursor: dragRef.current ? 'grabbing' : 'grab' }}>

        <Canvas camera={{ position: [0, 70, 25], fov: 55, near: 0.5, far: 500 }} gl={{ antialias: true, powerPreference: 'high-performance' }} dpr={[1, 1.5]}>
          <MapScene
            clusters={clusters} selCluster={selCluster} onCluster={handleClusterClick}
            camPos={camTarget?.pos} camLk={camTarget?.lookAt}
            done={() => { setMoving(false); setCamTarget(null); }}
            dd={dd} zoom={zoomDelta}
          />
        </Canvas>

        {/* Map Controls Overlay */}
        <div className="absolute inset-0 pointer-events-none">
          {/* Top bar */}
          <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-auto">
            <div className="flex items-center gap-2">
              <a href="/" className="glass-card p-2.5 hover:bg-[#B7A486]/10 transition-colors" data-testid="back-btn">
                <ArrowLeft size={16} className="text-[#B7A486]" />
              </a>
              <button onClick={() => setShowFilters(!showFilters)}
                className="glass-card px-3 py-2.5 flex items-center gap-2 hover:bg-[#B7A486]/10 transition-colors"
                data-testid="toggle-filters">
                <FunnelSimple size={16} className="text-[#B7A486]" />
                <span className="text-xs text-[#FFE9C5]">Filtres</span>
              </button>
            </div>

            <div className="glass-card px-5 py-2.5">
              <div className="flex items-center gap-2">
                <Globe size={16} className="text-[#B7A486]" />
                <span className="font-heading font-bold text-sm text-[#FFE9C5]">Los Santos Explorer</span>
                <span className="text-xs text-[#FFE9C5]/40 border-l border-[#B7A486]/20 pl-2">{allMappings.length} mappings</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isPremium && (
                <button onClick={() => { setAddPos({ x: 0, z: 0 }); setShowAddModal(true); }}
                  className="glass-card px-3 py-2.5 flex items-center gap-2 hover:bg-[#B7A486]/10 transition-colors"
                  data-testid="add-mapping-btn">
                  <Plus size={16} className="text-[#B7A486]" />
                  <span className="text-xs text-[#FFE9C5]">Ajouter</span>
                </button>
              )}
            </div>
          </div>

          {/* Zoom controls */}
          <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-auto flex flex-col gap-1.5">
            <button onClick={() => { setZoomDelta(-10); setTimeout(() => setZoomDelta(undefined), 50); }}
              className="w-9 h-9 rounded-lg glass flex items-center justify-center hover:bg-[#B7A486]/20 transition-colors" data-testid="zoom-in">
              <MagnifyingGlassPlus size={16} className="text-[#B7A486]" />
            </button>
            <button onClick={() => { setZoomDelta(10); setTimeout(() => setZoomDelta(undefined), 50); }}
              className="w-9 h-9 rounded-lg glass flex items-center justify-center hover:bg-[#B7A486]/20 transition-colors" data-testid="zoom-out">
              <MagnifyingGlassMinus size={16} className="text-[#B7A486]" />
            </button>
            <button onClick={resetView}
              className="w-9 h-9 rounded-lg glass flex items-center justify-center hover:bg-[#B7A486]/20 transition-colors" data-testid="reset-view">
              <Crosshair size={16} className="text-[#B7A486]" />
            </button>
          </div>

          {/* Selected cluster info */}
          <AnimatePresence>
            {selCluster !== null && clusters[selCluster] && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
                className="absolute bottom-4 left-1/2 -translate-x-1/2 pointer-events-auto">
                <div className="glass-card px-5 py-3">
                  <div className="flex items-center gap-2">
                    <MapPin size={16} className="text-[#B7A486]" weight="fill" />
                    <span className="font-heading font-bold text-sm text-[#FFE9C5]">{clusters[selCluster].count} mapping{clusters[selCluster].count > 1 ? 's' : ''}</span>
                    <button onClick={() => { setSelCluster(null); resetView(); }} className="ml-3 text-[#FFE9C5]/30 hover:text-[#FFE9C5]"><X size={14} /></button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Hint */}
          <div className="absolute bottom-3 left-3 text-[9px] text-[#FFE9C5]/20">
            Glissez pour deplacer | Molette pour zoomer
          </div>
        </div>
      </div>

      {/* RIGHT PANEL: Mappings List */}
      <div className="w-80 h-full bg-[#060d16]/95 border-l border-[#B7A486]/8 flex flex-col no-drag" data-testid="mappings-panel">
        <div className="p-4 pt-5 border-b border-[#B7A486]/8">
          <div className="flex items-center justify-between">
            <h3 className="font-heading font-bold text-sm text-[#FFE9C5]">Mappings</h3>
            <span className="text-[10px] text-[#FFE9C5]/30 bg-[#B7A486]/5 px-2 py-0.5 rounded-full">{filteredMappings.length}</span>
          </div>
          <div className="relative mt-3">
            <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#FFE9C5]/30" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher un mapping..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0a1520] border border-[#B7A486]/10 text-[#FFE9C5] text-xs focus:border-[#B7A486]/30 focus:outline-none"
              data-testid="mappings-search" />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2" data-testid="mappings-list">
          {filteredMappings.length === 0 ? (
            <div className="text-center py-10">
              <MapPin size={32} className="text-[#FFE9C5]/10 mx-auto mb-3" />
              <p className="text-sm text-[#FFE9C5]/30">Aucun mapping</p>
              {isPremium && <p className="text-xs text-[#FFE9C5]/20 mt-1">Soyez le premier a ajouter !</p>}
              {!isPremium && <p className="text-xs text-[#B7A486]/50 mt-1">Premium requis pour ajouter</p>}
            </div>
          ) : (
            filteredMappings.map(m => (
              <MappingCard key={m.id} mapping={m} onSelect={handleMappingSelect} isSelected={selMapping === m.id} />
            ))
          )}
        </div>

        {isPremium && (
          <div className="p-3 border-t border-[#B7A486]/8">
            <button onClick={() => { setAddPos({ x: 0, z: 0 }); setShowAddModal(true); }}
              className="btn-primary w-full py-2.5 text-sm" data-testid="add-mapping-btn-panel">
              <Plus size={14} className="mr-1.5" />Ajouter un mapping
            </button>
          </div>
        )}
      </div>

      {/* Add Mapping Modal */}
      <AnimatePresence>
        {showAddModal && <AddMappingModal onClose={() => setShowAddModal(false)} onSubmit={handleAddMapping} clickPos={addPos} />}
      </AnimatePresence>
    </div>
  );
};

export default LosSantosMapPage;
