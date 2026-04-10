import React, { useState, useRef, useCallback, useEffect, Suspense } from 'react';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import { Link } from 'react-router-dom';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import {
  Upload, FileImage, Download, Loader2, Check, AlertCircle, X,
  Zap, Eye, Package, Crown, Info, RefreshCw, Lock, Box, Circle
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
const SHAPES = ['sphere', 'cube', 'cylinder', 'cone', 'torus'];

function Slider({ label, value, onChange, min = 1, max = 10 }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="flex items-center gap-3">
      <span className="text-sm w-28 flex-shrink-0" style={{ color: 'rgba(183,164,134,0.6)' }}>{label}</span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(parseInt(e.target.value))}
        className="flex-1 h-1 rounded-full appearance-none cursor-pointer"
        style={{ background: `linear-gradient(to right, #B7A486 0%, #B7A486 ${pct}%, rgba(183,164,134,0.1) ${pct}%, rgba(183,164,134,0.1) 100%)` }}
        data-testid={`slider-${label.toLowerCase().replace(/\s/g, '-')}`} />
      <span className="text-sm font-mono w-6 text-right" style={{ color: '#FFE9C5' }}>{value}</span>
    </div>
  );
}

function Preview3D({ maps, shape }) {
  const diffuseUrl = maps.find(m => m.id === 'diffuse')?.preview;
  const normalUrl = maps.find(m => m.id === 'normal')?.preview;
  const roughnessUrl = maps.find(m => m.id === 'roughness')?.preview;
  const metallicUrl = maps.find(m => m.id === 'metallic')?.preview;
  const aoUrl = maps.find(m => m.id === 'ao')?.preview;

  const textures = {};
  if (diffuseUrl) textures.map = new THREE.TextureLoader().load(diffuseUrl);
  if (normalUrl) textures.normalMap = new THREE.TextureLoader().load(normalUrl);
  if (roughnessUrl) textures.roughnessMap = new THREE.TextureLoader().load(roughnessUrl);
  if (metallicUrl) textures.metalnessMap = new THREE.TextureLoader().load(metallicUrl);
  if (aoUrl) textures.aoMap = new THREE.TextureLoader().load(aoUrl);

  const getGeometry = () => {
    switch (shape) {
      case 'cube': return <boxGeometry args={[1.8, 1.8, 1.8]} />;
      case 'cylinder': return <cylinderGeometry args={[0.8, 0.8, 2, 64]} />;
      case 'cone': return <coneGeometry args={[1, 2, 64]} />;
      case 'torus': return <torusGeometry args={[0.8, 0.35, 32, 64]} />;
      default: return <sphereGeometry args={[1.2, 64, 64]} />;
    }
  };

  return (
    <Canvas camera={{ position: [0, 0, 3.5], fov: 45 }} style={{ background: '#0A0A0A' }}>
      <ambientLight intensity={0.3} />
      <directionalLight position={[5, 5, 5]} intensity={1} />
      <directionalLight position={[-3, -1, -3]} intensity={0.3} />
      <mesh>
        {getGeometry()}
        <meshStandardMaterial {...textures} metalness={0.5} roughness={0.5} />
      </mesh>
      <OrbitControls enableZoom={false} autoRotate autoRotateSpeed={1} />
    </Canvas>
  );
}

export default function ConverterPage() {
  const { isAuthenticated, isPremium } = useAuth();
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
  const [bumpStrength, setBumpStrength] = useState(6);
  const [specIntensity, setSpecIntensity] = useState(8);
  const [aoRadius, setAoRadius] = useState(3);
  const [metallicBias, setMetallicBias] = useState(3);
  const [previewShape, setPreviewShape] = useState('sphere');
  const [show3D, setShow3D] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => { if (isAuthenticated) fetchRemaining(); }, [isAuthenticated]);

  const fetchRemaining = async () => {
    try { const r = await axios.get(`${API_URL}/api/converter/remaining`); setRemaining(r.data); } catch (e) {}
  };

  const handleDrag = useCallback((e) => {
    e.preventDefault(); e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault(); e.stopPropagation(); setDragActive(false);
    if (e.dataTransfer.files?.[0]) handleFileSelect(e.dataTransfer.files[0]);
  }, []);

  const handleFileSelect = (f) => {
    setError(''); setDone(false); setGeneratedMaps([]); setBatchId(null); setShow3D(false);
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(f.type)) { setError('Format non supporte. PNG, JPG ou WEBP.'); return; }
    if (f.size > 10 * 1024 * 1024) { setError('Max 10MB.'); return; }
    setFile(f);
    const img = new window.Image();
    const reader = new FileReader();
    reader.onload = (e) => { const u = e.target.result; setPreview(u); img.onload = () => setFileInfo({ name: f.name, width: img.width, height: img.height, size: Math.round(f.size / 1024) }); img.src = u; };
    reader.readAsDataURL(f);
  };

  const toggleMap = (id) => setSelectedMaps(p => p.includes(id) ? p.filter(m => m !== id) : [...p, id]);

  const handleForge = async () => {
    if (!file || !selectedMaps.length) return;
    if (remaining && !remaining.is_premium && remaining.remaining <= 0) { setError('Limite atteinte. Passez Premium.'); return; }
    setConverting(true); setError(''); setGeneratedMaps([]); setProgress(15);
    try {
      const fd = new FormData();
      fd.append('file', file); fd.append('maps', selectedMaps.join(','));
      fd.append('resolution', resolution); fd.append('output_format', outputFormat);
      fd.append('bump_strength', bumpStrength.toString()); fd.append('spec_intensity', specIntensity.toString());
      fd.append('ao_radius', aoRadius.toString()); fd.append('metallic_bias', metallicBias.toString());
      setProgress(40);
      const res = await axios.post(`${API_URL}/api/converter/generate-pbr`, fd, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000 });
      setProgress(90);
      setBatchId(res.data.batch_id);
      setGeneratedMaps(res.data.maps.map(m => { const info = PBR_MAPS.find(p => p.id === m.map_type); return { id: m.map_type, name: info?.name || m.map_type, suffix: info?.suffix || '', preview: m.preview, filename: m.filename }; }));
      setDone(true); setProgress(100);
      if (res.data.remaining_today != null) setRemaining(p => ({ ...p, remaining: res.data.remaining_today }));
    } catch (e) { setError(e.response?.data?.detail || 'Erreur de generation'); } finally { setConverting(false); }
  };

  const dl = (m) => { if (batchId) window.open(`${API_URL}/api/converter/download/${batchId}/${m.filename}`, '_blank'); };
  const dlZip = () => { if (batchId) window.open(`${API_URL}/api/converter/download-zip/${batchId}`, '_blank'); };
  const reset = () => { setFile(null); setPreview(null); setFileInfo(null); setDone(false); setError(''); setGeneratedMaps([]); setBatchId(null); setProgress(0); setShow3D(false); };

  // Not authenticated
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4" data-testid="converter-page">
        <div className="card p-10 text-center max-w-md">
          <Lock size={48} className="mx-auto mb-4" style={{ color: '#B7A486' }} />
          <h2 className="text-xl font-bold mb-2" style={{ color: '#FFE9C5' }}>Connexion requise</h2>
          <p className="text-sm mb-6" style={{ color: 'rgba(183,164,134,0.5)' }}>Connectez-vous pour utiliser le convertisseur de textures PBR.</p>
          <Link to="/login" className="btn-gold w-full justify-center" data-testid="converter-login-btn">Se connecter</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-6 px-4" data-testid="converter-page">
      <div className="max-w-5xl mx-auto">
        {/* File Header */}
        <div className="card p-4 mb-5">
          {!file ? (
            <div className={`drop-zone flex flex-col items-center justify-center py-10 ${dragActive ? 'dragging' : ''}`}
              onDragEnter={handleDrag} onDragLeave={handleDrag} onDragOver={handleDrag} onDrop={handleDrop}
              onClick={() => inputRef.current?.click()} data-testid="drop-zone">
              <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/jpg,image/webp"
                onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])} className="hidden" data-testid="file-input" />
              <Upload size={32} style={{ color: 'rgba(183,164,134,0.4)' }} className="mb-3" />
              <p className="font-semibold mb-1" style={{ color: '#FFE9C5' }}>Glissez votre texture ici</p>
              <p className="text-sm" style={{ color: 'rgba(183,164,134,0.3)' }}>PNG, JPG, WEBP — Max 10MB</p>
            </div>
          ) : (
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl overflow-hidden flex-shrink-0" style={{ background: 'rgba(183,164,134,0.06)' }}>
                <img src={preview} alt="" className="w-full h-full object-cover" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm truncate" style={{ color: '#FFE9C5' }}>{fileInfo?.name}</p>
                <p className="text-xs" style={{ color: 'rgba(183,164,134,0.4)' }}>{fileInfo?.width} x {fileInfo?.height} — {fileInfo?.size} KB</p>
              </div>
              <button onClick={reset} className="btn-secondary text-xs py-2 px-3" data-testid="change-file-btn"><RefreshCw size={13} /> Changer</button>
            </div>
          )}
          {error && (
            <div className="flex items-center gap-2 mt-3 p-3 rounded-xl text-sm" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)', color: '#f87171' }} data-testid="converter-error">
              <AlertCircle size={15} className="flex-shrink-0" /><span>{error}</span>
            </div>
          )}
        </div>

        {file && (
          <>
            <div className="grid lg:grid-cols-2 gap-5 mb-5">
              <div className="space-y-5">
                <div className="card p-5">
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] mb-3" style={{ color: 'rgba(183,164,134,0.4)' }}>Resolution</h3>
                  <div className="flex gap-2">
                    {RESOLUTIONS.map(r => (
                      <button key={r} onClick={() => setResolution(r)} data-testid={`res-${r}`}
                        className={`flex-1 py-2 rounded-xl font-mono text-sm transition-all ${resolution === r ? 'font-semibold' : ''}`}
                        style={resolution === r ? { background: '#B7A486', color: '#0A0A0A' } : { background: 'rgba(183,164,134,0.06)', color: 'rgba(183,164,134,0.5)' }}>
                        {r}<sup>2</sup>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="card p-5">
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] mb-3" style={{ color: 'rgba(183,164,134,0.4)' }}>Format</h3>
                  <div className="flex gap-2">
                    {['PNG', 'DDS'].map(f => (
                      <button key={f} onClick={() => setOutputFormat(f)} data-testid={`format-${f.toLowerCase()}`}
                        className={`flex-1 py-2 rounded-xl font-mono text-sm font-semibold transition-all`}
                        style={outputFormat === f ? { background: '#B7A486', color: '#0A0A0A' } : { background: 'rgba(183,164,134,0.06)', color: 'rgba(183,164,134,0.5)' }}>
                        {f}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="card p-5">
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] mb-3" style={{ color: 'rgba(183,164,134,0.4)' }}>Maps</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {PBR_MAPS.map(m => (
                      <button key={m.id} onClick={() => toggleMap(m.id)} data-testid={`map-${m.id}`}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
                        style={selectedMaps.includes(m.id) ? { background: '#B7A486', color: '#0A0A0A' } : { background: 'rgba(183,164,134,0.06)', color: 'rgba(183,164,134,0.5)', border: '1px solid rgba(183,164,134,0.08)' }}>
                        {m.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="space-y-5">
                <div className="card p-5">
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] mb-4" style={{ color: 'rgba(183,164,134,0.4)' }}>Parametres</h3>
                  <div className="space-y-3.5">
                    <Slider label="Bump strength" value={bumpStrength} onChange={setBumpStrength} />
                    <Slider label="Spec intensity" value={specIntensity} onChange={setSpecIntensity} />
                    <Slider label="AO radius" value={aoRadius} onChange={setAoRadius} />
                    <Slider label="Metallic bias" value={metallicBias} onChange={setMetallicBias} />
                  </div>
                </div>
                <div className="card p-5">
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] mb-3" style={{ color: 'rgba(183,164,134,0.4)' }}>Nommage SollumZ</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {PBR_MAPS.filter(m => selectedMaps.includes(m.id)).map((m, i) => (
                      <React.Fragment key={m.id}>
                        {i > 0 && <span style={{ color: 'rgba(183,164,134,0.2)' }} className="self-center">.</span>}
                        <span className="font-mono text-xs px-2 py-1 rounded-lg" style={{ background: 'rgba(183,164,134,0.08)', color: '#B7A486' }}>{m.suffix}</span>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
                {remaining && !remaining.is_premium && (
                  <div className="card p-4 flex items-center gap-3" data-testid="daily-limit">
                    <Info size={14} style={{ color: 'rgba(183,164,134,0.4)' }} />
                    <span className="text-sm" style={{ color: 'rgba(183,164,134,0.5)' }}>{remaining.remaining}/{remaining.limit} exports restants</span>
                    {remaining.remaining <= 3 && <span className="text-xs font-medium flex items-center gap-1 ml-auto" style={{ color: '#B7A486' }}><Crown size={13} /> Premium</span>}
                  </div>
                )}
              </div>
            </div>

            <button onClick={handleForge} disabled={!selectedMaps.length || converting} data-testid="forge-btn"
              className="w-full py-3.5 rounded-xl font-semibold transition-all flex items-center justify-center gap-3 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.99]"
              style={{ background: 'linear-gradient(135deg, #B7A486, #D4C4A0)', color: '#0A0A0A', boxShadow: '0 8px 32px rgba(183,164,134,0.2)' }}>
              {converting ? <><Loader2 size={20} className="animate-spin" /> Generation...</> : <><Zap size={20} /> Forger les maps ({selectedMaps.length})</>}
            </button>
            {converting && <div className="w-full rounded-full h-1 mt-3 overflow-hidden" style={{ background: 'rgba(183,164,134,0.1)' }}><div className="h-full rounded-full transition-all duration-700" style={{ width: `${progress}%`, background: '#B7A486' }} /></div>}
          </>
        )}

        {/* Results */}
        {generatedMaps.length > 0 && (
          <div className="mt-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <Check size={18} style={{ color: '#B7A486' }} />
                <h2 className="font-semibold" style={{ color: '#FFE9C5' }}>{generatedMaps.length} maps generees</h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-lg" style={{ background: 'rgba(183,164,134,0.08)', color: 'rgba(183,164,134,0.5)' }}>{outputFormat} . {resolution}<sup>2</sup></span>
              </div>
              <div className="flex gap-2">
                {isPremium && (
                  <button onClick={() => setShow3D(!show3D)} className="btn-secondary text-xs py-2 px-3" data-testid="preview-3d-btn">
                    <Box size={14} /> {show3D ? 'Grille' : '3D'}
                  </button>
                )}
                <button onClick={dlZip} className="btn-secondary text-xs py-2 px-3" data-testid="export-btn"><Package size={14} /> ZIP</button>
              </div>
            </div>

            {/* 3D Preview (Premium) */}
            {show3D && isPremium && (
              <div className="card mb-5 overflow-hidden" data-testid="preview-3d">
                <div className="flex gap-1.5 p-3 border-b" style={{ borderColor: 'rgba(183,164,134,0.08)' }}>
                  {SHAPES.map(s => (
                    <button key={s} onClick={() => setPreviewShape(s)} className="px-3 py-1 rounded-lg text-xs font-medium capitalize transition-all"
                      style={previewShape === s ? { background: '#B7A486', color: '#0A0A0A' } : { background: 'rgba(183,164,134,0.06)', color: 'rgba(183,164,134,0.5)' }}
                      data-testid={`shape-${s}`}>{s}</button>
                  ))}
                </div>
                <div style={{ height: '350px' }}>
                  <Suspense fallback={<div className="w-full h-full flex items-center justify-center"><Loader2 className="animate-spin" style={{ color: '#B7A486' }} /></div>}>
                    <Preview3D maps={generatedMaps} shape={previewShape} />
                  </Suspense>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {generatedMaps.map(m => (
                <div key={m.id} className="group relative aspect-square rounded-xl overflow-hidden cursor-pointer transition-all" onClick={() => setViewingMap(m)}
                  style={{ background: 'rgba(183,164,134,0.03)', border: '1px solid rgba(183,164,134,0.08)' }} data-testid={`result-${m.id}`}>
                  <img src={m.preview} alt={m.name} className="w-full h-full object-cover" />
                  <div className="absolute inset-x-0 bottom-0 p-2.5" style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.9), transparent)' }}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold" style={{ color: '#FFE9C5' }}>{m.name}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded" style={{ background: 'rgba(183,164,134,0.15)', color: '#B7A486' }}>{m.suffix}</span>
                    </div>
                  </div>
                  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={(e) => { e.stopPropagation(); dl(m); }} className="p-1.5 rounded-lg transition-colors" style={{ background: 'rgba(0,0,0,0.7)' }}>
                      <Download size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {viewingMap && (
        <div className="modal-overlay" onClick={() => setViewingMap(null)} data-testid="map-preview-modal">
          <div className="modal-content max-w-2xl w-full m-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b" style={{ borderColor: 'rgba(183,164,134,0.08)' }}>
              <div className="flex items-center gap-3">
                <h3 className="font-semibold" style={{ color: '#FFE9C5' }}>{viewingMap.name}</h3>
                <span className="text-xs font-mono px-2 py-0.5 rounded-lg" style={{ background: 'rgba(183,164,134,0.08)', color: '#B7A486' }}>{viewingMap.suffix}</span>
              </div>
              <button onClick={() => setViewingMap(null)} className="p-2 rounded-lg hover:bg-white/5"><X size={18} /></button>
            </div>
            <div className="p-4"><img src={viewingMap.preview} alt={viewingMap.name} className="w-full rounded-xl" /></div>
            <div className="p-4 border-t flex gap-3" style={{ borderColor: 'rgba(183,164,134,0.08)' }}>
              <button onClick={() => dl(viewingMap)} className="btn-gold flex-1 justify-center text-sm"><Download size={15} /> {outputFormat}</button>
              <button onClick={dlZip} className="btn-secondary flex-1 justify-center text-sm"><Package size={15} /> ZIP</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
