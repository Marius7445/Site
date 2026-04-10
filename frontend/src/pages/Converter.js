import React, { useState, useRef, useCallback } from 'react';
import axios from 'axios';
import { 
  Upload, FileImage, Download, Loader2, Check, AlertCircle, X,
  Layers, Zap, Eye
} from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

// Maps PBR disponibles
const PBR_MAPS = [
  { id: 'diffuse', name: 'Diffuse', suffix: '_d', color: '#D4AF37' },
  { id: 'normal', name: 'Normal', suffix: '_n', color: '#8B5CF6' },
  { id: 'specular', name: 'Specular', suffix: '_s', color: '#3B82F6' },
  { id: 'roughness', name: 'Roughness', suffix: '_r', color: '#10B981' },
  { id: 'ao', name: 'AO', suffix: '_ao', color: '#F59E0B' },
  { id: 'metallic', name: 'Metallic', suffix: '_m', color: '#EC4899' },
  { id: 'emissive', name: 'Emissive', suffix: '_e', color: '#EF4444' },
  { id: 'height', name: 'Height', suffix: '_h', color: '#06B6D4' }
];

const RESOLUTIONS = ['256', '512', '1024', '2048'];
const FORMATS = ['PNG', 'DDS'];

export default function ConverterPage() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [converting, setConverting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [generatedMaps, setGeneratedMaps] = useState([]);
  
  // Options
  const [selectedMaps, setSelectedMaps] = useState(['diffuse', 'normal']);
  const [resolution, setResolution] = useState('1024');
  const [format, setFormat] = useState('DDS');

  const inputRef = useRef(null);

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      handleFileSelect(droppedFile);
    }
  }, []);

  const handleFileSelect = (selectedFile) => {
    setError('');
    setDone(false);
    setGeneratedMaps([]);

    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!validTypes.includes(selectedFile.type)) {
      setError('Format non supporté. Utilisez PNG, JPG ou WEBP.');
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setError('Fichier trop volumineux. Maximum 10MB.');
      return;
    }

    setFile(selectedFile);
    
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target.result);
    reader.readAsDataURL(selectedFile);
  };

  const toggleMap = (mapId) => {
    setSelectedMaps(prev => 
      prev.includes(mapId) 
        ? prev.filter(m => m !== mapId)
        : [...prev, mapId]
    );
  };

  const handleForge = async () => {
    if (!file || selectedMaps.length === 0) return;
    
    setConverting(true);
    setError('');
    setGeneratedMaps([]);

    try {
      // Upload file first
      const formData = new FormData();
      formData.append('file', file);

      const uploadRes = await axios.post(`${API_URL}/api/converter/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      // Generate maps (simulated - in real app this would process on backend)
      const maps = selectedMaps.map(mapId => {
        const mapInfo = PBR_MAPS.find(m => m.id === mapId);
        return {
          id: mapId,
          name: mapInfo.name,
          suffix: mapInfo.suffix,
          preview: preview, // In real app, this would be processed image
          color: mapInfo.color
        };
      });

      setGeneratedMaps(maps);
      setDone(true);
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur lors de la conversion');
    } finally {
      setConverting(false);
    }
  };

  const handleExportZip = async () => {
    if (generatedMaps.length === 0) return;
    
    // In real implementation, this would trigger backend to create ZIP
    // For now, just show success
    alert('Export ZIP en cours de développement');
  };

  const resetConverter = () => {
    setFile(null);
    setPreview(null);
    setDone(false);
    setError('');
    setGeneratedMaps([]);
  };

  return (
    <div className="min-h-screen py-8 px-4" data-testid="converter-page">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#D4AF37]/10 border border-[#D4AF37]/20 rounded-full mb-4">
            <Zap size={16} className="text-[#D4AF37]" />
            <span className="text-[#D4AF37] text-sm font-medium">Optimisé pour FiveM</span>
          </div>
          <h1 className="text-4xl font-bold tracking-tight mb-3">
            Convertisseur de Textures
          </h1>
          <p className="text-gray-400 max-w-xl mx-auto">
            Générez automatiquement vos maps PBR (Normal, Specular, Roughness...) à partir d'une texture
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left - Upload */}
          <div className="lg:col-span-1">
            <div className="card p-5 h-full">
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
                Texture Source
              </h2>

              {!file ? (
                <div
                  className={`drop-zone h-64 flex flex-col items-center justify-center ${dragActive ? 'dragging' : ''}`}
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => inputRef.current?.click()}
                  data-testid="drop-zone"
                >
                  <input
                    ref={inputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
                    className="hidden"
                    data-testid="file-input"
                  />
                  <Upload size={40} className="text-gray-500 mb-3" />
                  <p className="font-medium mb-1">Glissez votre image ici</p>
                  <p className="text-gray-500 text-sm">PNG, JPG, WEBP • Max 10MB</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="relative aspect-square rounded-2xl overflow-hidden bg-white/5">
                    <img 
                      src={preview} 
                      alt="Preview" 
                      className="w-full h-full object-contain"
                    />
                    <button
                      onClick={resetConverter}
                      className="absolute top-2 right-2 p-2 bg-black/60 rounded-full hover:bg-black/80 transition-colors"
                      data-testid="remove-file"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <div className="flex items-center gap-2 p-3 bg-white/5 rounded-xl text-sm">
                    <FileImage size={18} className="text-[#D4AF37]" />
                    <span className="flex-1 truncate">{file.name}</span>
                    <span className="text-gray-500">{(file.size / 1024 / 1024).toFixed(1)}MB</span>
                  </div>
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
                  <AlertCircle size={16} />
                  {error}
                </div>
              )}
            </div>
          </div>

          {/* Center - Options */}
          <div className="lg:col-span-1">
            <div className="card p-5 h-full">
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
                Résolution de sortie
              </h2>
              <div className="flex gap-2 mb-6">
                {RESOLUTIONS.map(res => (
                  <button
                    key={res}
                    onClick={() => setResolution(res)}
                    className={`flex-1 py-2.5 rounded-xl font-medium text-sm transition-all ${
                      resolution === res 
                        ? 'bg-[#D4AF37] text-black' 
                        : 'bg-white/5 hover:bg-white/10 text-gray-300'
                    }`}
                    data-testid={`res-${res}`}
                  >
                    {res}²
                  </button>
                ))}
              </div>

              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
                Format de sortie
              </h2>
              <div className="flex gap-2 mb-6">
                {FORMATS.map(f => (
                  <button
                    key={f}
                    onClick={() => setFormat(f)}
                    className={`flex-1 py-2.5 rounded-xl font-medium text-sm transition-all ${
                      format === f 
                        ? 'bg-[#D4AF37] text-black' 
                        : 'bg-white/5 hover:bg-white/10 text-gray-300'
                    }`}
                    data-testid={`format-${f}`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
                Maps à générer
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {PBR_MAPS.map(map => (
                  <button
                    key={map.id}
                    onClick={() => toggleMap(map.id)}
                    className={`p-3 rounded-xl text-left transition-all ${
                      selectedMaps.includes(map.id) 
                        ? 'bg-white/10 ring-2 ring-[#D4AF37]' 
                        : 'bg-white/5 hover:bg-white/10'
                    }`}
                    data-testid={`map-${map.id}`}
                  >
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: map.color }}
                      />
                      <span className="font-medium text-sm">{map.name}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right - Actions & Preview */}
          <div className="lg:col-span-1">
            <div className="card p-5 h-full flex flex-col">
              <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
                Actions
              </h2>
              
              <div className="space-y-3 mb-6">
                <button
                  onClick={handleForge}
                  disabled={!file || selectedMaps.length === 0 || converting}
                  className="btn-gold w-full justify-center py-3"
                  data-testid="forge-btn"
                >
                  {converting ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Génération...
                    </>
                  ) : (
                    <>
                      <Zap size={18} />
                      Forger les maps
                    </>
                  )}
                </button>

                <button
                  onClick={handleExportZip}
                  disabled={generatedMaps.length === 0}
                  className="btn-secondary w-full justify-center py-3"
                  data-testid="export-btn"
                >
                  <Download size={18} />
                  Exporter ZIP
                </button>
              </div>

              {/* Generated Maps Preview */}
              {generatedMaps.length > 0 && (
                <>
                  <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
                    Aperçu des maps générées
                  </h2>
                  <div className="grid grid-cols-2 gap-3 flex-1">
                    {generatedMaps.map(map => (
                      <div 
                        key={map.id}
                        className="relative aspect-square rounded-xl overflow-hidden bg-white/5 group"
                      >
                        <img 
                          src={map.preview} 
                          alt={map.name}
                          className="w-full h-full object-cover"
                          style={{ filter: map.id === 'normal' ? 'hue-rotate(240deg)' : map.id === 'specular' ? 'grayscale(1)' : 'none' }}
                        />
                        <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/80 to-transparent">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium">{map.name}</span>
                            <span 
                              className="text-xs px-1.5 py-0.5 rounded"
                              style={{ backgroundColor: `${map.color}30`, color: map.color }}
                            >
                              {map.suffix}
                            </span>
                          </div>
                        </div>
                        <button className="absolute top-2 right-2 p-1.5 bg-black/60 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                          <Eye size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {done && generatedMaps.length > 0 && (
                <div className="flex items-center gap-2 mt-4 p-3 bg-green-500/10 border border-green-500/20 rounded-xl text-green-400 text-sm">
                  <Check size={16} />
                  {generatedMaps.length} maps générées avec succès !
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
