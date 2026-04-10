import React, { useState, useRef, useCallback, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import {
  Upload, FileImage, Download, Loader2, Check, AlertCircle, X,
  Zap, Eye, Package, Crown, Info, RefreshCw, Settings2, Image as ImageIcon
} from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const PBR_MAPS = [
  { id: 'diffuse', name: 'Diffuse', suffix: '_d', desc: 'Base color' },
  { id: 'normal', name: 'Normal', suffix: '_n', desc: 'Surface relief' },
  { id: 'specular', name: 'Specular', suffix: '_s', desc: 'Reflections' },
  { id: 'roughness', name: 'Roughness', suffix: '_r', desc: 'Surface rough' },
  { id: 'ao', name: 'AO', suffix: '_ao', desc: 'Ambient occ.' },
  { id: 'metallic', name: 'Metallic', suffix: '_m', desc: 'Metal areas' },
  { id: 'emissive', name: 'Emissive', suffix: '_e', desc: 'Light areas' },
  { id: 'height', name: 'Height', suffix: '_h', desc: 'Height map' }
];

const RESOLUTIONS = ['256', '512', '1024', '2048'];

function Slider({ label, value, onChange, min = 1, max = 10 }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-sm text-[#A1A1AA] w-28 flex-shrink-0">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value))}
        className="flex-1 h-1.5 bg-white/10 rounded-full appearance-none cursor-pointer accent-[#10b981]"
        style={{
          background: `linear-gradient(to right, #10b981 0%, #10b981 ${((value - min) / (max - min)) * 100}%, rgba(255,255,255,0.1) ${((value - min) / (max - min)) * 100}%, rgba(255,255,255,0.1) 100%)`
        }}
        data-testid={`slider-${label.toLowerCase().replace(/\s/g, '-')}`}
      />
      <span className="text-sm font-mono text-white w-6 text-right">{value}</span>
    </div>
  );
}

export default function ConverterPage() {
  const { isPremium } = useAuth();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [fileInfo, setFileInfo] = useState(null);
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
  const [outputFormat, setOutputFormat] = useState('PNG');
  const [viewingMap, setViewingMap] = useState(null);

  // Parameters
  const [bumpStrength, setBumpStrength] = useState(6);
  const [specIntensity, setSpecIntensity] = useState(8);
  const [aoRadius, setAoRadius] = useState(3);
  const [metallicBias, setMetallicBias] = useState(3);

  const inputRef = useRef(null);

  useEffect(() => {
    fetchRemaining();
  }, []);

  const fetchRemaining = async () => {
    try {
      const res = await axios.get(`${API_URL}/api/converter/remaining`);
      setRemaining(res.data);
    } catch (err) { /* ignore */ }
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

    // Get image dimensions
    const img = new window.Image();
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      setPreview(dataUrl);
      img.onload = () => {
        setFileInfo({
          name: selectedFile.name,
          width: img.width,
          height: img.height,
          size: Math.round(selectedFile.size / 1024)
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(selectedFile);
  };

  const toggleMap = (mapId) => {
    setSelectedMaps(prev =>
      prev.includes(mapId) ? prev.filter(m => m !== mapId) : [...prev, mapId]
    );
  };

  const handleForge = async () => {
    if (!file || selectedMaps.length === 0) return;
    if (remaining && !remaining.is_premium && remaining.remaining <= 0) {
      setError('Limite quotidienne atteinte. Passez Premium pour illimité.');
      return;
    }

    setConverting(true);
    setError('');
    setGeneratedMaps([]);
    setProgress(15);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('maps', selectedMaps.join(','));
      formData.append('resolution', resolution);
      formData.append('output_format', outputFormat);
      formData.append('bump_strength', bumpStrength.toString());
      formData.append('spec_intensity', specIntensity.toString());
      formData.append('ao_radius', aoRadius.toString());
      formData.append('metallic_bias', metallicBias.toString());

      setProgress(40);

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
      setError(err.response?.data?.detail || 'Erreur lors de la génération');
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
    setFileInfo(null);
    setDone(false);
    setError('');
    setGeneratedMaps([]);
    setBatchId(null);
    setProgress(0);
  };

  const suffixString = PBR_MAPS.filter(m => selectedMaps.includes(m.id))
    .map(m => m.suffix)
    .join(' · ');

  return (
    <div className="min-h-screen py-6 px-4" data-testid="converter-page">
      <div className="max-w-5xl mx-auto">

        {/* File Info Header */}
        <div className="card p-4 mb-5">
          {!file ? (
            <div
              className={`flex flex-col items-center justify-center py-12 border-2 border-dashed rounded-xl cursor-pointer transition-all ${
                dragActive ? 'border-[#10b981] bg-[#10b981]/5' : 'border-white/10 hover:border-white/20'
              }`}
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
              <Upload size={36} className="text-[#A1A1AA] mb-3" />
              <p className="font-semibold text-lg mb-1">Glissez votre texture ici</p>
              <p className="text-[#A1A1AA] text-sm">PNG, JPG, WEBP — Max 10MB</p>
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl overflow-hidden bg-white/5 flex-shrink-0">
                <img src={preview} alt="Preview" className="w-full h-full object-cover" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold truncate">{fileInfo?.name}</p>
                <p className="text-sm text-[#A1A1AA]">
                  {fileInfo?.width} x {fileInfo?.height} px — {fileInfo?.size} KB
                </p>
              </div>
              <button
                onClick={resetConverter}
                className="btn-secondary text-sm"
                data-testid="change-file-btn"
              >
                <RefreshCw size={14} />
                Changer
              </button>
            </div>
          )}
          {error && (
            <div className="flex items-center gap-2 mt-3 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm" data-testid="converter-error">
              <AlertCircle size={16} className="flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {file && (
          <>
            {/* Settings Grid */}
            <div className="grid lg:grid-cols-2 gap-5 mb-5">
              {/* Left Column */}
              <div className="space-y-5">
                {/* Resolution */}
                <div className="card p-5">
                  <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#A1A1AA] mb-3">
                    Resolution de sortie
                  </h3>
                  <div className="flex gap-2">
                    {RESOLUTIONS.map(res => (
                      <button
                        key={res}
                        onClick={() => setResolution(res)}
                        className={`flex-1 py-2.5 rounded-lg font-mono text-sm transition-all ${
                          resolution === res
                            ? 'bg-[#10b981] text-black font-semibold'
                            : 'bg-white/5 hover:bg-white/10 text-[#A1A1AA]'
                        }`}
                        data-testid={`res-${res}`}
                      >
                        {res}&sup2;
                      </button>
                    ))}
                  </div>
                </div>

                {/* Output Format */}
                <div className="card p-5">
                  <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#A1A1AA] mb-3">
                    Format de sortie
                  </h3>
                  <div className="flex gap-2">
                    {['PNG', 'DDS'].map(fmt => (
                      <button
                        key={fmt}
                        onClick={() => setOutputFormat(fmt)}
                        className={`flex-1 py-2.5 rounded-lg font-mono text-sm font-semibold transition-all ${
                          outputFormat === fmt
                            ? 'bg-[#10b981] text-black'
                            : 'bg-white/5 hover:bg-white/10 text-[#A1A1AA]'
                        }`}
                        data-testid={`format-${fmt.toLowerCase()}`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Maps to Generate */}
                <div className="card p-5">
                  <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#A1A1AA] mb-3">
                    Maps a generer
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {PBR_MAPS.map(map => (
                      <button
                        key={map.id}
                        onClick={() => toggleMap(map.id)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                          selectedMaps.includes(map.id)
                            ? 'bg-[#10b981] text-black'
                            : 'bg-white/5 hover:bg-white/10 text-[#A1A1AA] border border-white/10'
                        }`}
                        data-testid={`map-${map.id}`}
                      >
                        {map.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column */}
              <div className="space-y-5">
                {/* Map Parameters */}
                <div className="card p-5">
                  <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#A1A1AA] mb-4">
                    Parametres des maps
                  </h3>
                  <div className="space-y-4">
                    <Slider label="Bump strength" value={bumpStrength} onChange={setBumpStrength} />
                    <Slider label="Spec intensity" value={specIntensity} onChange={setSpecIntensity} />
                    <Slider label="AO radius" value={aoRadius} onChange={setAoRadius} />
                    <Slider label="Metallic bias" value={metallicBias} onChange={setMetallicBias} />
                  </div>
                </div>

                {/* Naming Convention */}
                <div className="card p-5">
                  <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#A1A1AA] mb-3">
                    Nommage SollumZ
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {PBR_MAPS.filter(m => selectedMaps.includes(m.id)).map((m, i) => (
                      <React.Fragment key={m.id}>
                        {i > 0 && <span className="text-[#A1A1AA]/40 self-center">·</span>}
                        <span className="font-mono text-sm px-2 py-1 bg-white/5 rounded text-[#10b981]">
                          {m.suffix}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                {/* Daily limit */}
                {remaining && !remaining.is_premium && (
                  <div className="card p-4 flex items-center gap-3" data-testid="daily-limit">
                    <Info size={16} className="text-[#A1A1AA] flex-shrink-0" />
                    <span className="text-sm text-[#A1A1AA]">
                      {remaining.remaining}/{remaining.limit} conversions restantes
                    </span>
                    {remaining.remaining <= 2 && (
                      <span className="text-[#D4AF37] font-medium text-sm flex items-center gap-1 ml-auto">
                        <Crown size={14} /> Premium
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Forge Button */}
            <button
              onClick={handleForge}
              disabled={selectedMaps.length === 0 || converting}
              className="w-full py-4 rounded-xl font-semibold text-lg transition-all flex items-center justify-center gap-3 disabled:opacity-40 disabled:cursor-not-allowed bg-[#10b981] text-black hover:bg-[#0ea472] active:scale-[0.99]"
              style={{ boxShadow: '0 0 30px rgba(16,185,129,0.2)' }}
              data-testid="forge-btn"
            >
              {converting ? (
                <>
                  <Loader2 size={22} className="animate-spin" />
                  Generation en cours...
                </>
              ) : (
                <>
                  <Zap size={22} />
                  Forger les maps ({selectedMaps.length})
                </>
              )}
            </button>

            {converting && (
              <div className="w-full bg-white/5 rounded-full h-1.5 mt-3 overflow-hidden">
                <div
                  className="h-full bg-[#10b981] rounded-full transition-all duration-700"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}
          </>
        )}

        {/* Results */}
        {generatedMaps.length > 0 && (
          <div className="mt-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <Check size={20} className="text-[#10b981]" />
                <h2 className="font-semibold">{generatedMaps.length} maps generees</h2>
                <span className="text-xs font-mono text-[#A1A1AA] px-2 py-0.5 bg-white/5 rounded">
                  {outputFormat} · {resolution}&sup2;
                </span>
              </div>
              <button
                onClick={handleExportZip}
                className="btn-secondary text-sm"
                data-testid="export-btn"
              >
                <Package size={16} />
                Telecharger ZIP
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {generatedMaps.map(map => (
                <div
                  key={map.id}
                  className="group relative aspect-square rounded-xl overflow-hidden bg-white/[0.03] border border-white/[0.08] cursor-pointer hover:border-[#10b981]/40 transition-all"
                  onClick={() => setViewingMap(map)}
                  data-testid={`result-${map.id}`}
                >
                  <img
                    src={map.preview}
                    alt={map.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/90 via-black/40 to-transparent">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">{map.name}</span>
                      <span className="text-[10px] font-mono text-[#10b981] px-1.5 py-0.5 bg-[#10b981]/10 rounded">
                        {map.suffix}
                      </span>
                    </div>
                  </div>
                  <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDownloadSingle(map); }}
                      className="p-1.5 bg-black/70 rounded-lg hover:bg-[#10b981] hover:text-black transition-colors"
                      title="Telecharger"
                    >
                      <Download size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Preview Modal */}
      {viewingMap && (
        <div className="modal-overlay" onClick={() => setViewingMap(null)} data-testid="map-preview-modal">
          <div className="modal-content max-w-2xl w-full m-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-white/[0.08]">
              <div className="flex items-center gap-3">
                <h3 className="font-semibold">{viewingMap.name} Map</h3>
                <span className="text-xs font-mono text-[#10b981] px-2 py-0.5 bg-[#10b981]/10 rounded">{viewingMap.suffix}</span>
              </div>
              <button onClick={() => setViewingMap(null)} className="p-2 hover:bg-white/5 rounded-lg">
                <X size={20} />
              </button>
            </div>
            <div className="p-4">
              <img src={viewingMap.preview} alt={viewingMap.name} className="w-full rounded-xl" />
            </div>
            <div className="p-4 border-t border-white/[0.08] flex gap-3">
              <button onClick={() => handleDownloadSingle(viewingMap)} className="flex-1 py-2.5 rounded-lg font-medium bg-[#10b981] text-black flex items-center justify-center gap-2 hover:bg-[#0ea472] transition-colors">
                <Download size={16} /> Telecharger {outputFormat}
              </button>
              <button onClick={handleExportZip} className="btn-secondary flex-1 justify-center">
                <Package size={16} /> Tout (ZIP)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
