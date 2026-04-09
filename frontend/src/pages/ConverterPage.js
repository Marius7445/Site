import React, { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth, api } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { 
  Upload, 
  FileArrowDown, 
  CheckCircle, 
  XCircle,
  SpinnerGap,
  Image as ImageIcon,
  Info,
  ArrowRight,
  Download,
  Sparkle,
  Stack,
  Eye
} from '@phosphor-icons/react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const MAP_LABELS = {
  diffuse: { name: 'Diffuse Map', desc: 'Couleur de base de la texture' },
  normal: { name: 'Normal Map', desc: 'Relief et details de surface' },
  specular: { name: 'Specular Map', desc: 'Zones de brillance et reflets' },
  roughness: { name: 'Roughness Map', desc: 'Rugosite de la surface' },
  ao: { name: 'AO Map', desc: 'Ombres ambiantes' },
};

const ConverterPage = () => {
  const { user, isAuthenticated, isPremium } = useAuth();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploadedTexture, setUploadedTexture] = useState(null);
  const [compression, setCompression] = useState('DXT5');
  const [converting, setConverting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [generatingPBR, setGeneratingPBR] = useState(false);
  const [pbrMaps, setPbrMaps] = useState(null);
  const [ddsReady, setDdsReady] = useState(false);
  const [error, setError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewMap, setPreviewMap] = useState(null);
  const [step, setStep] = useState('upload'); // upload | pbr | dds | done
  const fileInputRef = useRef(null);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile && droppedFile.type.startsWith('image/')) {
      processFile(droppedFile);
    } else {
      setError('Deposez un fichier image valide (PNG, JPG, WEBP)');
    }
  }, []);

  const handleFileSelect = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      processFile(selectedFile);
    }
  };

  const processFile = (f) => {
    setFile(f);
    setError(null);
    setDdsReady(false);
    setUploadedTexture(null);
    setPbrMaps(null);
    setStep('upload');
    setPreviewMap(null);
    
    const reader = new FileReader();
    reader.onload = (e) => {
      setPreview(e.target.result);
    };
    reader.readAsDataURL(f);
  };

  const handleUploadAndGenerate = async () => {
    if (!file) return;
    if (!isAuthenticated) {
      setError('Connectez-vous pour utiliser le convertisseur');
      return;
    }

    setError(null);
    setUploading(true);

    try {
      // Step 1: Upload
      const formData = new FormData();
      formData.append('file', file);
      formData.append('name', file.name.replace(/\.[^/.]+$/, ''));

      const uploadResponse = await api.post(
        `${API_URL}/api/textures/upload`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );

      const texture = uploadResponse.data;
      setUploadedTexture(texture);
      setUploading(false);

      // Step 2: Generate PBR maps
      setGeneratingPBR(true);
      setStep('pbr');

      const pbrResponse = await api.post(
        `${API_URL}/api/textures/${texture.id}/generate-pbr`
      );

      setPbrMaps(pbrResponse.data.pbr_maps);
      setGeneratingPBR(false);
      setStep('dds');
    } catch (err) {
      setError(err.response?.data?.detail || 'La generation a echoue. Reessayez.');
      setUploading(false);
      setGeneratingPBR(false);
    }
  };

  const handleConvertDDS = async () => {
    if (!uploadedTexture) return;
    setError(null);
    setConverting(true);

    try {
      await api.post(
        `${API_URL}/api/textures/${uploadedTexture.id}/convert-dds?compression=${compression}`
      );
      setDdsReady(true);
      setConverting(false);
      setStep('done');
    } catch (err) {
      setError(err.response?.data?.detail || 'Conversion DDS echouee.');
      setConverting(false);
    }
  };

  const handleDownloadDDS = async () => {
    if (!uploadedTexture) return;
    try {
      const response = await api.get(
        `${API_URL}/api/textures/${uploadedTexture.id}/download-dds`,
        { responseType: 'blob' }
      );
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${uploadedTexture.name}.dds`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError('Telechargement echoue.');
    }
  };

  const handleDownloadZip = async () => {
    if (!uploadedTexture) return;
    try {
      const response = await api.get(
        `${API_URL}/api/textures/${uploadedTexture.id}/export-zip`,
        { responseType: 'blob' }
      );
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${uploadedTexture.name}_pbr.zip`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError('Telechargement ZIP echoue.');
    }
  };

  const getMapPreviewUrl = (mapType) => {
    if (!uploadedTexture) return null;
    return `${API_URL}/api/textures/${uploadedTexture.id}/file?map_type=${mapType}`;
  };

  const resetConverter = () => {
    setFile(null);
    setPreview(null);
    setUploadedTexture(null);
    setDdsReady(false);
    setPbrMaps(null);
    setError(null);
    setStep('upload');
    setPreviewMap(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const steps = [
    { id: 'upload', label: 'Upload', done: !!uploadedTexture },
    { id: 'pbr', label: 'Maps PBR', done: !!pbrMaps },
    { id: 'dds', label: 'DDS', done: ddsReady },
    { id: 'done', label: 'Termine', done: step === 'done' },
  ];

  return (
    <div className="min-h-screen pt-24 pb-12 px-4" data-testid="converter-page">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#B7A486]/10 border border-[#B7A486]/20 mb-6">
            <FileArrowDown size={18} className="text-[#B7A486]" />
            <span className="text-sm text-[#B7A486]">Texture Converter</span>
          </div>
          <h1 className="font-heading text-4xl sm:text-5xl font-bold text-[#FFE9C5] mb-4">
            Convertisseur <span className="gradient-text">PBR & DDS</span>
          </h1>
          <p className="text-[#FFE9C5]/60 max-w-xl mx-auto text-sm sm:text-base">
            Uploadez une texture et generez automatiquement les maps Normal, Specular, 
            Diffuse, Roughness et AO, puis convertissez en DDS.
          </p>
        </motion.div>

        {/* Progress Steps */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="flex items-center justify-center gap-2 mb-10"
          data-testid="progress-steps"
        >
          {steps.map((s, i) => (
            <React.Fragment key={s.id}>
              <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                s.done ? 'bg-[#B7A486]/15 text-[#B7A486] border border-[#B7A486]/30' :
                step === s.id ? 'bg-[#B7A486]/10 text-[#FFE9C5] border border-[#B7A486]/20' :
                'text-[#FFE9C5]/30 border border-[#FFE9C5]/10'
              }`}>
                {s.done && <CheckCircle size={14} weight="fill" />}
                {s.label}
              </div>
              {i < steps.length - 1 && (
                <div className={`w-6 h-px ${s.done ? 'bg-[#B7A486]/40' : 'bg-[#FFE9C5]/10'}`} />
              )}
            </React.Fragment>
          ))}
        </motion.div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left: Upload Zone */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
          >
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !uploadedTexture && fileInputRef.current?.click()}
              className={`drop-zone p-8 text-center h-80 flex flex-col items-center justify-center ${
                isDragging ? 'active' : ''
              } ${uploadedTexture ? 'cursor-default' : 'cursor-pointer'}`}
              data-testid="upload-zone"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                onChange={handleFileSelect}
                className="hidden"
                data-testid="file-input"
              />
              
              {preview ? (
                <div className="relative w-full h-full">
                  <img 
                    src={previewMap ? getMapPreviewUrl(previewMap) : preview} 
                    alt="Preview" 
                    className="w-full h-full object-contain rounded-lg"
                    data-testid="texture-preview"
                  />
                  {previewMap && (
                    <div className="absolute top-2 left-2 px-3 py-1 rounded-full bg-[#B7A486]/20 border border-[#B7A486]/30">
                      <span className="text-xs font-medium text-[#B7A486]">{MAP_LABELS[previewMap]?.name}</span>
                    </div>
                  )}
                  {!uploadedTexture && (
                    <button
                      onClick={(e) => { e.stopPropagation(); resetConverter(); }}
                      className="absolute top-2 right-2 p-2 rounded-full bg-red-500/20 hover:bg-red-500/40 transition-colors"
                    >
                      <XCircle size={20} className="text-red-400" />
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <motion.div animate={{ y: isDragging ? -10 : 0 }} className="mb-4">
                    <Upload size={56} className={isDragging ? 'text-[#B7A486]' : 'text-[#FFE9C5]/30'} />
                  </motion.div>
                  <p className="text-[#FFE9C5] font-medium mb-2">
                    Glissez votre texture ici
                  </p>
                  <p className="text-sm text-[#FFE9C5]/40">
                    ou cliquez pour selectionner (PNG, JPG, WEBP)
                  </p>
                </>
              )}
            </div>

            {file && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 glass-card p-4 flex items-center gap-3"
              >
                <ImageIcon size={24} className="text-[#B7A486]" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#FFE9C5] truncate">{file.name}</p>
                  <p className="text-xs text-[#FFE9C5]/40">
                    {(file.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>
                <CheckCircle size={20} className="text-green-400" weight="fill" />
              </motion.div>
            )}

            {/* PBR Maps Preview Grid */}
            <AnimatePresence>
              {pbrMaps && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-4"
                  data-testid="pbr-maps-grid"
                >
                  <h3 className="text-sm font-medium text-[#FFE9C5]/60 mb-3 flex items-center gap-2">
                    <Stack size={16} className="text-[#B7A486]" />
                    Maps PBR generees
                  </h3>
                  <div className="grid grid-cols-5 gap-2">
                    {Object.entries(pbrMaps).map(([mapType, filename]) => (
                      <button
                        key={mapType}
                        onClick={() => setPreviewMap(previewMap === mapType ? null : mapType)}
                        className={`rounded-lg overflow-hidden border transition-all ${
                          previewMap === mapType
                            ? 'border-[#B7A486] ring-2 ring-[#B7A486]/30'
                            : 'border-[#B7A486]/10 hover:border-[#B7A486]/30'
                        }`}
                        data-testid={`map-${mapType}`}
                      >
                        <div className="aspect-square relative">
                          <img
                            src={getMapPreviewUrl(mapType)}
                            alt={mapType}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 flex items-end">
                            <div className="w-full bg-[#050A11]/80 px-1 py-0.5">
                              <p className="text-[9px] text-[#FFE9C5]/80 text-center font-medium uppercase truncate">
                                {mapType}
                              </p>
                            </div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                  {previewMap && (
                    <button
                      onClick={() => setPreviewMap(null)}
                      className="mt-2 text-xs text-[#B7A486] hover:underline"
                    >
                      Voir l'original
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Right: Options & Actions */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="glass-card p-6 h-fit"
          >
            {/* Step 1: Upload & Generate PBR */}
            {!pbrMaps && (
              <>
                <h3 className="font-heading text-xl font-semibold text-[#FFE9C5] mb-4">
                  Etape 1 : Generer les Maps PBR
                </h3>
                <p className="text-sm text-[#FFE9C5]/50 mb-6">
                  Uploadez une texture et nous genererons automatiquement les maps
                  Normal, Specular, Diffuse, Roughness et AO.
                </p>

                <div className="mb-6 p-4 rounded-xl bg-[#B7A486]/5 border border-[#B7A486]/10">
                  <div className="flex items-start gap-3">
                    <Info size={18} className="text-[#B7A486] mt-0.5 flex-shrink-0" />
                    <div className="text-sm text-[#FFE9C5]/60 space-y-1">
                      <p><strong className="text-[#FFE9C5]">Normal Map</strong> - Relief et details de surface</p>
                      <p><strong className="text-[#FFE9C5]">Specular Map</strong> - Zones de brillance</p>
                      <p><strong className="text-[#FFE9C5]">Diffuse Map</strong> - Couleur de base</p>
                      <p><strong className="text-[#FFE9C5]">Roughness Map</strong> - Rugosite</p>
                      <p><strong className="text-[#FFE9C5]">AO Map</strong> - Ombres ambiantes</p>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Step 2: DDS Conversion */}
            {pbrMaps && !ddsReady && (
              <>
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-4 p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-center"
                >
                  <CheckCircle size={28} className="text-green-400 mx-auto mb-2" weight="fill" />
                  <p className="text-green-400 font-medium text-sm">5 Maps PBR generees avec succes !</p>
                </motion.div>

                <h3 className="font-heading text-xl font-semibold text-[#FFE9C5] mb-4">
                  Etape 2 : Conversion DDS
                </h3>
                <p className="text-sm text-[#FFE9C5]/50 mb-6">
                  Convertissez maintenant en format DDS compatible FiveM.
                </p>

                {/* Compression Type */}
                <div className="mb-6">
                  <label className="block text-sm font-medium text-[#FFE9C5]/80 mb-3">
                    Type de compression
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {['DXT1', 'DXT5'].map((type) => (
                      <button
                        key={type}
                        onClick={() => setCompression(type)}
                        className={`p-4 rounded-xl border transition-all duration-300 ${
                          compression === type
                            ? 'border-[#B7A486] bg-[#B7A486]/10 text-[#B7A486]'
                            : 'border-[#B7A486]/20 text-[#FFE9C5]/60 hover:border-[#B7A486]/40'
                        }`}
                        data-testid={`compression-${type}`}
                      >
                        <p className="font-semibold">{type}</p>
                        <p className="text-xs mt-1 opacity-60">
                          {type === 'DXT1' ? 'Sans alpha' : 'Avec alpha'}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Step 3: Done */}
            {ddsReady && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <div className="mb-4 p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-center">
                  <CheckCircle size={32} className="text-green-400 mx-auto mb-2" weight="fill" />
                  <p className="text-green-400 font-medium">Tout est pret !</p>
                  <p className="text-xs text-green-400/60 mt-1">Maps PBR + DDS generees</p>
                </div>
              </motion.div>
            )}

            {/* Error */}
            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="mb-4 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm"
                  data-testid="error-message"
                >
                  {error}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Conversion Limit */}
            {isAuthenticated && !isPremium && (
              <div className="mb-4 p-3 rounded-lg bg-[#B7A486]/5 border border-[#B7A486]/10">
                <p className="text-xs text-[#FFE9C5]/50">
                  <Sparkle size={12} className="inline mr-1" />
                  {user?.daily_conversions || 0}/10 conversions aujourd'hui
                  {' '}<Link to="/pricing" className="text-[#B7A486] hover:underline">Passer Premium</Link>
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-3">
              {/* Upload & Generate PBR */}
              {!pbrMaps && (
                <button
                  onClick={handleUploadAndGenerate}
                  disabled={!file || uploading || generatingPBR || !isAuthenticated}
                  className="btn-primary w-full py-4 text-base disabled:opacity-50 disabled:cursor-not-allowed"
                  data-testid="generate-pbr-btn"
                >
                  {uploading ? (
                    <><SpinnerGap size={20} className="mr-2 animate-spin" />Upload en cours...</>
                  ) : generatingPBR ? (
                    <><SpinnerGap size={20} className="mr-2 animate-spin" />Generation des maps PBR...</>
                  ) : !isAuthenticated ? (
                    'Connectez-vous pour convertir'
                  ) : (
                    <>
                      <Sparkle size={18} className="mr-2" />
                      Generer les Maps PBR
                      <ArrowRight size={18} className="ml-2" />
                    </>
                  )}
                </button>
              )}

              {/* Convert to DDS */}
              {pbrMaps && !ddsReady && (
                <>
                  <button
                    onClick={handleConvertDDS}
                    disabled={converting}
                    className="btn-primary w-full py-4 text-base disabled:opacity-50"
                    data-testid="convert-dds-btn"
                  >
                    {converting ? (
                      <><SpinnerGap size={20} className="mr-2 animate-spin" />Conversion DDS...</>
                    ) : (
                      <>
                        <FileArrowDown size={18} className="mr-2" />
                        Convertir en DDS ({compression})
                      </>
                    )}
                  </button>
                  <button
                    onClick={handleDownloadZip}
                    className="btn-secondary w-full py-3 flex items-center justify-center gap-2"
                    data-testid="download-pbr-zip-btn"
                  >
                    <Download size={18} />
                    Telecharger les Maps PBR (ZIP)
                  </button>
                </>
              )}

              {/* Download options when done */}
              {ddsReady && (
                <>
                  <button
                    onClick={handleDownloadDDS}
                    className="btn-primary w-full py-4 text-base"
                    data-testid="download-dds-btn"
                  >
                    <Download size={20} className="mr-2" />
                    Telecharger le DDS
                  </button>
                  <button
                    onClick={handleDownloadZip}
                    className="btn-secondary w-full py-3 flex items-center justify-center gap-2"
                    data-testid="download-all-zip-btn"
                  >
                    <Download size={18} />
                    Tout telecharger (ZIP)
                  </button>
                  <button
                    onClick={resetConverter}
                    className="w-full py-3 text-sm text-[#FFE9C5]/50 hover:text-[#FFE9C5] transition-colors"
                  >
                    Nouvelle conversion
                  </button>
                </>
              )}
            </div>

            {!isAuthenticated && (
              <p className="text-center text-sm text-[#FFE9C5]/40 mt-4">
                <Link to="/login" className="text-[#B7A486] hover:underline">Connectez-vous</Link>
                {' '}pour utiliser le convertisseur
              </p>
            )}
          </motion.div>
        </div>

        {/* Features */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {[
            { icon: Stack, title: 'Maps PBR Auto', desc: 'Normal, Specular, Diffuse, Roughness, AO' },
            { icon: FileArrowDown, title: 'Format DDS', desc: 'Compatible FiveM et GTA V (DXT1/DXT5)' },
            { icon: Download, title: 'Export ZIP', desc: 'Toutes les maps en un seul fichier' }
          ].map((feature, i) => (
            <div key={i} className="glass-card p-6 text-center">
              <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-[#B7A486]/10 flex items-center justify-center">
                <feature.icon size={24} className="text-[#B7A486]" />
              </div>
              <h3 className="font-heading font-semibold text-[#FFE9C5] mb-1">{feature.title}</h3>
              <p className="text-sm text-[#FFE9C5]/50">{feature.desc}</p>
            </div>
          ))}
        </motion.div>
      </div>
    </div>
  );
};

export default ConverterPage;
