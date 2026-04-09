import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { 
  Upload, 
  Folder, 
  FolderPlus, 
  Image as ImageIcon,
  Cube,
  Download,
  Trash,
  Eye,
  Sliders,
  Sparkle,
  CaretRight,
  X,
  Check,
  Warning,
  ArrowsOutSimple,
  Palette,
  FileZip
} from '@phosphor-icons/react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment } from '@react-three/drei';
import * as THREE from 'three';

const API_URL = process.env.REACT_APP_BACKEND_URL;

// 3D Preview Components
const TexturedMesh = ({ textureUrl, shape }) => {
  const [texture, setTexture] = useState(null);

  useEffect(() => {
    if (textureUrl) {
      const loader = new THREE.TextureLoader();
      loader.load(textureUrl, (loadedTexture) => {
        loadedTexture.wrapS = THREE.RepeatWrapping;
        loadedTexture.wrapT = THREE.RepeatWrapping;
        setTexture(loadedTexture);
      });
    }
  }, [textureUrl]);

  const getGeometry = () => {
    switch (shape) {
      case 'sphere':
        return <sphereGeometry args={[1.2, 64, 64]} />;
      case 'cylinder':
        return <cylinderGeometry args={[1, 1, 2, 64]} />;
      case 'plane':
        return <planeGeometry args={[2.5, 2.5]} />;
      default:
        return <boxGeometry args={[1.8, 1.8, 1.8]} />;
    }
  };

  return (
    <mesh rotation={shape === 'plane' ? [-Math.PI / 6, 0, 0] : [0, 0, 0]}>
      {getGeometry()}
      <meshStandardMaterial map={texture} roughness={0.5} metalness={0.1} />
    </mesh>
  );
};

const Preview3D = ({ textureUrl, shape }) => {
  return (
    <div className="canvas-container w-full h-64 md:h-80">
      <Canvas camera={{ position: [3, 3, 3], fov: 45 }}>
        <ambientLight intensity={0.5} />
        <directionalLight position={[5, 5, 5]} intensity={1} />
        <TexturedMesh textureUrl={textureUrl} shape={shape} />
        <OrbitControls enableZoom={true} enablePan={false} />
        <Environment preset="city" />
      </Canvas>
    </div>
  );
};

// Upload Component
const UploadZone = ({ onUpload, loading }) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files).filter(
      f => f.type.startsWith('image/')
    );
    if (files.length > 0) {
      onUpload(files);
    }
  };

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
      onUpload(files);
    }
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => fileInputRef.current?.click()}
      className={`drop-zone p-8 md:p-12 text-center cursor-pointer transition-all ${
        isDragging ? 'active' : ''
      }`}
      data-testid="upload-zone"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg"
        multiple
        onChange={handleFileSelect}
        className="hidden"
        data-testid="file-input"
      />
      <Upload size={48} className={`mx-auto mb-4 ${isDragging ? 'text-[#B7A486]' : 'text-[#FFE9C5]/40'}`} />
      <p className="text-[#FFE9C5] font-medium mb-2">
        {loading ? 'Upload en cours...' : 'Glissez vos textures ici'}
      </p>
      <p className="text-sm text-[#FFE9C5]/40">
        ou cliquez pour sélectionner (PNG, JPG - max 10MB)
      </p>
    </div>
  );
};

// Texture Card
const TextureCard = ({ texture, onSelect, onDelete, selected }) => {
  const imageUrl = `${API_URL}/api/textures/${texture.id}/file`;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`glass-card overflow-hidden cursor-pointer group ${
        selected ? 'ring-2 ring-[#B7A486]' : ''
      }`}
      onClick={() => onSelect(texture)}
      data-testid={`texture-card-${texture.id}`}
    >
      <div className="aspect-square relative overflow-hidden">
        <img 
          src={imageUrl} 
          alt={texture.name}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050A11] to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity">
          <span className="text-xs text-[#FFE9C5]/80 truncate">{texture.width}x{texture.height}</span>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(texture.id); }}
            className="p-1.5 rounded-full bg-red-500/20 hover:bg-red-500/40 transition-colors"
            data-testid={`delete-texture-${texture.id}`}
          >
            <Trash size={14} className="text-red-400" />
          </button>
        </div>
      </div>
      <div className="p-3">
        <p className="text-sm font-medium text-[#FFE9C5] truncate">{texture.name}</p>
        {Object.keys(texture.pbr_maps || {}).length > 0 && (
          <div className="flex items-center gap-1 mt-1">
            <Sparkle size={12} className="text-[#B7A486]" />
            <span className="text-xs text-[#B7A486]">PBR</span>
          </div>
        )}
      </div>
    </motion.div>
  );
};

// Editor Panel
const EditorPanel = ({ texture, onUpdate, onClose }) => {
  const { user, isPremium } = useAuth();
  const [activeTab, setActiveTab] = useState('resize');
  const [loading, setLoading] = useState(false);
  const [previewShape, setPreviewShape] = useState('cube');
  const [resizeWidth, setResizeWidth] = useState(texture?.width || 1024);
  const [resizeHeight, setResizeHeight] = useState(texture?.height || 1024);
  const [colorSettings, setColorSettings] = useState({ hue: 0, saturation: 1, brightness: 1 });

  const shapes = [
    { id: 'cube', label: 'Cube' },
    { id: 'sphere', label: 'Sphère' },
    { id: 'cylinder', label: 'Cylindre' },
    { id: 'plane', label: 'Plan' }
  ];

  const presetSizes = [
    { label: '512', value: 512 },
    { label: '1024', value: 1024 },
    { label: '2048', value: 2048 },
    { label: '4096', value: 4096 }
  ];

  const handleResize = async () => {
    setLoading(true);
    try {
      await axios.post(
        `${API_URL}/api/textures/${texture.id}/resize?width=${resizeWidth}&height=${resizeHeight}`,
        {},
        { withCredentials: true }
      );
      onUpdate();
    } catch (error) {
      console.error('Resize error:', error);
    }
    setLoading(false);
  };

  const handleApplyColor = async () => {
    setLoading(true);
    try {
      await axios.post(
        `${API_URL}/api/textures/${texture.id}/apply-color`,
        null,
        { 
          params: colorSettings,
          withCredentials: true 
        }
      );
      onUpdate();
    } catch (error) {
      console.error('Color error:', error);
    }
    setLoading(false);
  };

  const handleGeneratePBR = async () => {
    setLoading(true);
    try {
      await axios.post(
        `${API_URL}/api/textures/${texture.id}/generate-pbr`,
        {},
        { withCredentials: true }
      );
      onUpdate();
    } catch (error) {
      if (error.response?.status === 403) {
        alert(error.response.data.detail);
      }
      console.error('PBR error:', error);
    }
    setLoading(false);
  };

  const handleDownloadZip = async () => {
    try {
      const response = await axios.get(
        `${API_URL}/api/textures/${texture.id}/export-zip`,
        { 
          withCredentials: true,
          responseType: 'blob'
        }
      );
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${texture.name}_pbr.zip`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error('Download error:', error);
    }
  };

  if (!texture) return null;

  const textureUrl = `${API_URL}/api/textures/${texture.id}/file`;

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="glass-card p-6 h-fit sticky top-24"
      data-testid="editor-panel"
    >
      <div className="flex items-center justify-between mb-6">
        <h3 className="font-heading font-semibold text-lg text-[#FFE9C5]">
          {texture.name}
        </h3>
        <button onClick={onClose} className="p-1 hover:bg-[#B7A486]/10 rounded">
          <X size={18} className="text-[#FFE9C5]/60" />
        </button>
      </div>

      {/* 3D Preview */}
      <div className="mb-6">
        <Preview3D textureUrl={textureUrl} shape={previewShape} />
        <div className="flex items-center gap-2 mt-3">
          {shapes.map((shape) => (
            <button
              key={shape.id}
              onClick={() => setPreviewShape(shape.id)}
              className={`flex-1 py-2 text-xs rounded-lg transition-colors ${
                previewShape === shape.id
                  ? 'bg-[#B7A486]/20 text-[#B7A486]'
                  : 'bg-[#050A11]/50 text-[#FFE9C5]/60 hover:bg-[#B7A486]/10'
              }`}
              data-testid={`shape-${shape.id}`}
            >
              {shape.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#B7A486]/20 mb-4">
        {[
          { id: 'resize', label: 'Taille', icon: ArrowsOutSimple },
          { id: 'color', label: 'Couleur', icon: Palette },
          { id: 'pbr', label: 'PBR', icon: Sparkle }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm transition-colors ${
              activeTab === tab.id
                ? 'text-[#B7A486] border-b-2 border-[#B7A486]'
                : 'text-[#FFE9C5]/60 hover:text-[#FFE9C5]'
            }`}
            data-testid={`tab-${tab.id}`}
          >
            <tab.icon size={16} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="space-y-4">
        {activeTab === 'resize' && (
          <>
            <div className="grid grid-cols-4 gap-2">
              {presetSizes.map((size) => (
                <button
                  key={size.value}
                  onClick={() => { setResizeWidth(size.value); setResizeHeight(size.value); }}
                  className={`py-2 text-xs rounded-lg transition-colors ${
                    resizeWidth === size.value
                      ? 'bg-[#B7A486]/20 text-[#B7A486]'
                      : 'bg-[#050A11]/50 text-[#FFE9C5]/60 hover:bg-[#B7A486]/10'
                  }`}
                >
                  {size.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-[#FFE9C5]/60 mb-1 block">Largeur</label>
                <input
                  type="number"
                  value={resizeWidth}
                  onChange={(e) => setResizeWidth(Number(e.target.value))}
                  className="input-field text-sm"
                  min={64}
                  max={4096}
                  data-testid="resize-width"
                />
              </div>
              <div>
                <label className="text-xs text-[#FFE9C5]/60 mb-1 block">Hauteur</label>
                <input
                  type="number"
                  value={resizeHeight}
                  onChange={(e) => setResizeHeight(Number(e.target.value))}
                  className="input-field text-sm"
                  min={64}
                  max={4096}
                  data-testid="resize-height"
                />
              </div>
            </div>
            <button
              onClick={handleResize}
              disabled={loading}
              className="btn-primary w-full disabled:opacity-50"
              data-testid="apply-resize"
            >
              {loading ? 'Application...' : 'Appliquer'}
            </button>
          </>
        )}

        {activeTab === 'color' && (
          <>
            <div>
              <label className="text-xs text-[#FFE9C5]/60 mb-2 block">Teinte: {colorSettings.hue}°</label>
              <input
                type="range"
                min={0}
                max={360}
                value={colorSettings.hue}
                onChange={(e) => setColorSettings({ ...colorSettings, hue: Number(e.target.value) })}
                className="w-full accent-[#B7A486]"
                data-testid="color-hue"
              />
            </div>
            <div>
              <label className="text-xs text-[#FFE9C5]/60 mb-2 block">Saturation: {colorSettings.saturation.toFixed(1)}</label>
              <input
                type="range"
                min={0}
                max={200}
                value={colorSettings.saturation * 100}
                onChange={(e) => setColorSettings({ ...colorSettings, saturation: Number(e.target.value) / 100 })}
                className="w-full accent-[#B7A486]"
                data-testid="color-saturation"
              />
            </div>
            <div>
              <label className="text-xs text-[#FFE9C5]/60 mb-2 block">Luminosité: {colorSettings.brightness.toFixed(1)}</label>
              <input
                type="range"
                min={0}
                max={200}
                value={colorSettings.brightness * 100}
                onChange={(e) => setColorSettings({ ...colorSettings, brightness: Number(e.target.value) / 100 })}
                className="w-full accent-[#B7A486]"
                data-testid="color-brightness"
              />
            </div>
            <button
              onClick={handleApplyColor}
              disabled={loading}
              className="btn-primary w-full disabled:opacity-50"
              data-testid="apply-color"
            >
              {loading ? 'Application...' : 'Appliquer les couleurs'}
            </button>
          </>
        )}

        {activeTab === 'pbr' && (
          <>
            <div className="space-y-2">
              {['diffuse', 'normal', 'roughness', 'ao', 'specular'].map((map) => (
                <div 
                  key={map}
                  className={`flex items-center gap-3 p-3 rounded-lg ${
                    texture.pbr_maps?.[map] ? 'bg-green-500/10' : 'bg-[#050A11]/50'
                  }`}
                >
                  {texture.pbr_maps?.[map] ? (
                    <Check size={16} className="text-green-400" />
                  ) : (
                    <Warning size={16} className="text-[#FFE9C5]/40" />
                  )}
                  <span className="text-sm text-[#FFE9C5] capitalize">{map} Map</span>
                </div>
              ))}
            </div>
            <button
              onClick={handleGeneratePBR}
              disabled={loading}
              className="btn-primary w-full disabled:opacity-50"
              data-testid="generate-pbr"
            >
              <Sparkle size={16} className="mr-2" />
              {loading ? 'Génération...' : 'Générer les maps PBR'}
            </button>
            {!isPremium && (
              <p className="text-xs text-[#FFE9C5]/40 text-center">
                10 conversions/jour en gratuit
              </p>
            )}
          </>
        )}
      </div>

      {/* Actions */}
      <div className="mt-6 pt-4 border-t border-[#B7A486]/20 space-y-2">
        <button
          onClick={handleDownloadZip}
          className="btn-secondary w-full flex items-center justify-center gap-2"
          data-testid="download-zip"
        >
          <FileZip size={18} />
          Télécharger ZIP
        </button>
      </div>
    </motion.div>
  );
};

// Main Studio Page
const StudioPage = () => {
  const { user, isAuthenticated } = useAuth();
  const [textures, setTextures] = useState([]);
  const [folders, setFolders] = useState([]);
  const [selectedTexture, setSelectedTexture] = useState(null);
  const [currentFolder, setCurrentFolder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  const fetchTextures = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const params = currentFolder ? `?folder_id=${currentFolder}` : '';
      const response = await axios.get(`${API_URL}/api/my/textures${params}`, {
        withCredentials: true
      });
      setTextures(response.data);
    } catch (error) {
      console.error('Error fetching textures:', error);
    }
    setLoading(false);
  }, [isAuthenticated, currentFolder]);

  const fetchFolders = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const response = await axios.get(`${API_URL}/api/folders`, {
        withCredentials: true
      });
      setFolders(response.data);
    } catch (error) {
      console.error('Error fetching folders:', error);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchTextures();
    fetchFolders();
  }, [fetchTextures, fetchFolders]);

  const handleUpload = async (files) => {
    setUploading(true);
    for (const file of files) {
      const formData = new FormData();
      formData.append('file', file);
      if (currentFolder) {
        formData.append('folder_id', currentFolder);
      }

      try {
        await axios.post(`${API_URL}/api/textures/upload`, formData, {
          withCredentials: true,
          headers: { 'Content-Type': 'multipart/form-data' }
        });
      } catch (error) {
        console.error('Upload error:', error);
      }
    }
    setUploading(false);
    fetchTextures();
  };

  const handleDeleteTexture = async (textureId) => {
    if (!window.confirm('Supprimer cette texture ?')) return;
    try {
      await axios.delete(`${API_URL}/api/textures/${textureId}`, {
        withCredentials: true
      });
      if (selectedTexture?.id === textureId) {
        setSelectedTexture(null);
      }
      fetchTextures();
    } catch (error) {
      console.error('Delete error:', error);
    }
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    try {
      await axios.post(`${API_URL}/api/folders`, {
        name: newFolderName,
        parent_id: currentFolder
      }, { withCredentials: true });
      setNewFolderName('');
      setShowFolderModal(false);
      fetchFolders();
    } catch (error) {
      console.error('Create folder error:', error);
    }
  };

  const handleTextureUpdate = () => {
    fetchTextures();
    if (selectedTexture) {
      axios.get(`${API_URL}/api/textures/${selectedTexture.id}`, { withCredentials: true })
        .then(res => setSelectedTexture(res.data))
        .catch(console.error);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen pt-16 flex items-center justify-center" data-testid="studio-unauthorized">
        <div className="text-center">
          <h2 className="font-heading text-2xl font-bold text-[#FFE9C5] mb-4">
            Connexion requise
          </h2>
          <p className="text-[#FFE9C5]/60 mb-6">
            Connectez-vous pour accéder à votre studio
          </p>
          <a href="/login" className="btn-primary">Se connecter</a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-20 pb-12 px-4" data-testid="studio-page">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="font-heading text-3xl font-bold text-[#FFE9C5]">
              Mon Studio
            </h1>
            <p className="text-[#FFE9C5]/60 mt-1">
              Gérez et éditez vos textures
            </p>
          </div>
          <button
            onClick={() => setShowFolderModal(true)}
            className="btn-secondary flex items-center gap-2"
            data-testid="create-folder-btn"
          >
            <FolderPlus size={18} />
            Nouveau dossier
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className={`${selectedTexture ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 mb-4 text-sm">
              <button
                onClick={() => setCurrentFolder(null)}
                className={`hover:text-[#B7A486] transition-colors ${
                  !currentFolder ? 'text-[#B7A486]' : 'text-[#FFE9C5]/60'
                }`}
                data-testid="breadcrumb-root"
              >
                Mon Studio
              </button>
              {currentFolder && (
                <>
                  <CaretRight size={14} className="text-[#FFE9C5]/40" />
                  <span className="text-[#B7A486]">
                    {folders.find(f => f.id === currentFolder)?.name}
                  </span>
                </>
              )}
            </div>

            {/* Upload Zone */}
            <UploadZone onUpload={handleUpload} loading={uploading} />

            {/* Folders */}
            {!currentFolder && folders.length > 0 && (
              <div className="mt-6">
                <h3 className="text-sm font-medium text-[#FFE9C5]/60 mb-3">Dossiers</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {folders.filter(f => !f.parent_id).map((folder) => (
                    <button
                      key={folder.id}
                      onClick={() => setCurrentFolder(folder.id)}
                      className="glass-card p-4 flex items-center gap-3 hover:border-[#B7A486]/40 transition-colors text-left"
                      data-testid={`folder-${folder.id}`}
                    >
                      <Folder size={24} className="text-[#B7A486]" weight="fill" />
                      <span className="text-sm text-[#FFE9C5] truncate">{folder.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Textures Grid */}
            <div className="mt-6">
              <h3 className="text-sm font-medium text-[#FFE9C5]/60 mb-3">
                Textures ({textures.length})
              </h3>
              {loading ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="aspect-square skeleton rounded-xl" />
                  ))}
                </div>
              ) : textures.length === 0 ? (
                <div className="text-center py-12 text-[#FFE9C5]/40">
                  <ImageIcon size={48} className="mx-auto mb-4 opacity-40" />
                  <p>Aucune texture dans ce dossier</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {textures.map((texture) => (
                    <TextureCard
                      key={texture.id}
                      texture={texture}
                      onSelect={setSelectedTexture}
                      onDelete={handleDeleteTexture}
                      selected={selectedTexture?.id === texture.id}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Editor Panel */}
          <AnimatePresence>
            {selectedTexture && (
              <EditorPanel
                texture={selectedTexture}
                onUpdate={handleTextureUpdate}
                onClose={() => setSelectedTexture(null)}
              />
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Create Folder Modal */}
      <AnimatePresence>
        {showFolderModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
            onClick={() => setShowFolderModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="glass-card p-6 w-full max-w-md"
              onClick={(e) => e.stopPropagation()}
              data-testid="folder-modal"
            >
              <h3 className="font-heading text-xl font-semibold text-[#FFE9C5] mb-4">
                Nouveau dossier
              </h3>
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Nom du dossier"
                className="input-field mb-4"
                autoFocus
                data-testid="folder-name-input"
              />
              <div className="flex gap-3">
                <button
                  onClick={() => setShowFolderModal(false)}
                  className="btn-secondary flex-1"
                >
                  Annuler
                </button>
                <button
                  onClick={handleCreateFolder}
                  className="btn-primary flex-1"
                  data-testid="create-folder-submit"
                >
                  Créer
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default StudioPage;
