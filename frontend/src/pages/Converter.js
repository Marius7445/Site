import React, { useState, useRef, useCallback, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import { 
  Upload, FileImage, Download, Loader2, Check, AlertCircle, X,
  Layers, Zap, Eye, Package, Crown, Info
} from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const PBR_MAPS = [
  { id: 'diffuse', name: 'Diffuse', suffix: '_d', color: '#D4AF37', desc: 'Couleur de base' },
  { id: 'normal', name: 'Normal', suffix: '_n', color: '#8B5CF6', desc: 'Relief et profondeur' },
  { id: 'specular', name: 'Specular', suffix: '_s', color: '#3B82F6', desc: 'Reflets et brillance' },
  { id: 'roughness', name: 'Roughness', suffix: '_r', color: '#10B981', desc: 'Rugosité de surface' },
  { id: 'ao', name: 'AO', suffix: '_ao', color: '#F59E0B', desc: 'Occlusion ambiante' },
  { id: 'metallic', name: 'Metallic', suffix: '_m', color: '#EC4899', desc: 'Zones métalliques' },
  { id: 'emissive', name: 'Emissive', suffix: '_e', color: '#EF4444', desc: 'Zones lumineuses' },
  { id: 'height', name: 'Height', suffix: '_h', color: '#06B6D4', desc: 'Carte de hauteur' }
];

const RESOLUTIONS = ['256', '512', '1024', '2048'];

export default function ConverterPage() {
  const { isAuthenticated, isPremium } = useAuth();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [converting, setConverting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [generatedMaps, setGeneratedMaps] = useState([]);
  const [batchId, setBatchId] = useState(null);
  const [remaining, setRemaining] = useState(null);
  const [selectedMaps, setSelectedMaps] = useState(['diffuse', 'normal', 'specular']);
  const [resolution, setResolution] = useState('1024');
  const [viewingMap, setViewingMap] = useState(null);

  const inputRef = useRef(null);

  useEffect(() => {
    fetchRemaining();
  }, []);

  const fetchRemaining = async () => {
    try {
      const res = await axios.get(`${API_URL}/api/converter/remaining`);
      setRemaining(res.data);
    } catch (err) {
      // ignore
    }
  };

  const handleDrag = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) handleFileSelect(droppedFile);
  }, []);

  const handleFileSelect = (selectedFile) => {
    setError('');
    setDone(false);
    setGeneratedMaps([]);
    setBatchId(null);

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
      prev.includes(mapId) ? prev.filter(m => m !== mapId) : [...prev, mapId]
    );
  };

  const handleForge = async () => {
    if (!file || selectedMaps.length === 0) return;

    // Check limit
    if (remaining && !remaining.is_premium && remaining.remaining <= 0) {
      setError(`Limite quotidienne atteinte (${remaining.limit}/jour). Passez Premium pour illimité.`);
      return;
    }

    setConverting(true);
    setError('');
    setGeneratedMaps([]);
    setProgress(10);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('maps', selectedMaps.join(','));
      formData.append('resolution', resolution);
      formData.append('output_format', 'PNG');

      setProgress(30);

      const response = await axios.post(`${API_URL}/api/converter/generate-pbr`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120000
      });

      setProgress(90);

      const data = response.data;
      setBatchId(data.batch_id);

      const maps = data.maps.map(m => {
        const mapInfo = PBR_MAPS.find(p => p.id === m.map_type);
        return {
          id: m.map_type,
          name: mapInfo?.name || m.map_type,
          suffix: mapInfo?.suffix || '',
          color: mapInfo?.color || '#D4AF37',
          preview: m.preview,
          filename: m.filename
        };
      });

      setGeneratedMaps(maps);
      setDone(true);
      setProgress(100);

      if (data.remaining_today !== null && data.remaining_today !== undefined) {
        setRemaining(prev => ({ ...prev, remaining: data.remaining_today }));
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur lors de la génération des maps PBR');
    } finally {
      setConverting(false);
    }
  };

  const handleDownloadSingle = (map) => {
    if (!batchId) return;
    window.open(`${API_URL}/api/converter/download/${batchId}/${map.filename}`, '_blank');
  };

  const handleExportZip = () => {
    if (!batchId) return;
    window.open(`${API_URL}/api/converter/download-zip/${batchId}`, '_blank');
  };

  const resetConverter = () => {
    setFile(null);
    setPreview(null);
    setDone(false);
    setError('');
    setGeneratedMaps([]);
    setBatchId(null);
    setProgress(0);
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
            Convertisseur de Textures PBR
          </h1>
          <p className="text-gray-400 max-w-xl mx-auto">
            Générez automatiquement vos maps PBR (Normal, Specular, Roughness...) à partir d'une texture source
          </p>

          {/* Daily limit indicator */}
          {remaining && !remaining.is_premium && (
            <div className="inline-flex items-center gap-2 mt-4 px-4 py-2 bg-white/5 border border-white/10 rounded-full text-sm" data-testid="daily-limit">
              <Info size={14} className="text-gray-400" />
              <span className="text-gray-300">
                {remaining.remaining}/{remaining.limit} conversions restantes aujourd'hui
              </span>
              {remaining.remaining <= 2 && (
                <span className="text-[#D4AF37] font-medium flex items-center gap-1">
                  <Crown size={14} /> Passer Premium
                </span>
              )}
            </div>
          )}
          {remaining?.is_premium && (
            <div className="inline-flex items-center gap-2 mt-4 px-4 py-2 bg-[#D4AF37]/10 border border-[#D4AF37]/20 rounded-full text-sm">
              <Crown size={14} className="text-[#D4AF37]" />
              <span className="text-[#D4AF37]">Premium — Conversions illimitées</span>
            </div>
          )}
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
                  <p className="text-gray-500 text-sm">PNG, JPG, WEBP — Max 10MB</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="relative aspect-square rounded-2xl overflow-hidden bg-white/5">
                    <img src={preview} alt="Preview" className="w-full h-full object-contain" />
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
                <div className="flex items-center gap-2 mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm" data-testid="converter-error">
                  <AlertCircle size={16} className="flex-shrink-0" />
                  <span>{error}</span>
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
                    {res}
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
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: map.color }} />
                      <span className="font-medium text-sm">{map.name}</span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1 ml-5">{map.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right - Actions & Results */}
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
                      Génération en cours...
                    </>
                  ) : (
                    <>
                      <Zap size={18} />
                      Forger les maps ({selectedMaps.length})
                    </>
                  )}
                </button>

                {converting && (
                  <div className="w-full bg-white/5 rounded-full h-2 overflow-hidden">
                    <div
                      className="h-full bg-[#D4AF37] rounded-full transition-all duration-500"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                )}

                <button
                  onClick={handleExportZip}
                  disabled={generatedMaps.length === 0}
                  className="btn-secondary w-full justify-center py-3"
                  data-testid="export-btn"
                >
                  <Package size={18} />
                  Télécharger ZIP
                </button>
              </div>

              {/* Generated Maps Preview */}
              {generatedMaps.length > 0 && (
                <>
                  <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
                    Maps générées
                  </h2>
                  <div className="grid grid-cols-2 gap-3 flex-1">
                    {generatedMaps.map(map => (
                      <div
                        key={map.id}
                        className="relative aspect-square rounded-xl overflow-hidden bg-white/5 group cursor-pointer"
                        onClick={() => setViewingMap(map)}
                        data-testid={`result-${map.id}`}
                      >
                        <img
                          src={map.preview}
                          alt={map.name}
                          className="w-full h-full object-cover"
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
                        <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={(e) => { e.stopPropagation(); handleDownloadSingle(map); }}
                            className="p-1.5 bg-black/60 rounded-lg hover:bg-black/80 transition-colors"
                            title="Télécharger"
                          >
                            <Download size={14} />
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); setViewingMap(map); }}
                            className="p-1.5 bg-black/60 rounded-lg hover:bg-black/80 transition-colors"
                            title="Agrandir"
                          >
                            <Eye size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {done && generatedMaps.length > 0 && (
                <div className="flex items-center gap-2 mt-4 p-3 bg-green-500/10 border border-green-500/20 rounded-xl text-green-400 text-sm" data-testid="forge-success">
                  <Check size={16} />
                  {generatedMaps.length} maps PBR générées avec succès !
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Full-size preview modal */}
      {viewingMap && (
        <div
          className="modal-overlay"
          onClick={() => setViewingMap(null)}
          data-testid="map-preview-modal"
        >
          <div
            className="modal-content max-w-2xl w-full m-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-white/5">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: viewingMap.color }} />
                <h3 className="font-semibold">{viewingMap.name} Map</h3>
                <span className="text-xs px-2 py-0.5 rounded bg-white/5 text-gray-400">{viewingMap.suffix}</span>
              </div>
              <button onClick={() => setViewingMap(null)} className="p-2 hover:bg-white/5 rounded-full">
                <X size={20} />
              </button>
            </div>
            <div className="p-4">
              <img
                src={viewingMap.preview}
                alt={viewingMap.name}
                className="w-full rounded-xl"
              />
            </div>
            <div className="p-4 border-t border-white/5 flex gap-3">
              <button
                onClick={() => handleDownloadSingle(viewingMap)}
                className="btn-gold flex-1 justify-center"
              >
                <Download size={16} />
                Télécharger PNG
              </button>
              <button
                onClick={handleExportZip}
                className="btn-secondary flex-1 justify-center"
              >
                <Package size={16} />
                Télécharger tout (ZIP)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
