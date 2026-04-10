import React, { useState, useRef, useCallback } from 'react';
import axios from 'axios';
import { 
  Upload, FileImage, Download, Loader2, Check, AlertCircle, X,
  Settings, Layers, Image, Zap, Info
} from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const DDS_FORMATS = [
  { id: 'DXT1', name: 'DXT1 (BC1)', desc: 'Compression 4:1, sans alpha' },
  { id: 'DXT3', name: 'DXT3 (BC2)', desc: 'Compression 4:1, alpha brutal' },
  { id: 'DXT5', name: 'DXT5 (BC3)', desc: 'Compression 4:1, alpha interpolé' },
  { id: 'BC7', name: 'BC7', desc: 'Haute qualité, compatible DX11+' }
];

const RESOLUTIONS = ['256', '512', '1024', '2048'];

export default function ConverterPage() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [converting, setConverting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  
  // Options
  const [format, setFormat] = useState('DXT5');
  const [resolution, setResolution] = useState('1024');
  const [mipmaps, setMipmaps] = useState(true);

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
    setUploadResult(null);

    // Validate file type
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!validTypes.includes(selectedFile.type)) {
      setError('Format non supporté. Utilisez PNG, JPG ou WEBP.');
      return;
    }

    // Validate file size (max 10MB)
    if (selectedFile.size > 10 * 1024 * 1024) {
      setError('Fichier trop volumineux. Maximum 10MB.');
      return;
    }

    setFile(selectedFile);
    
    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target.result);
    reader.readAsDataURL(selectedFile);
  };

  const handleUpload = async () => {
    if (!file) return;
    
    setUploading(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await axios.post(`${API_URL}/api/converter/upload`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setUploadResult(response.data);
      setUploading(false);
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur lors de l\'upload');
      setUploading(false);
    }
  };

  const handleConvert = async () => {
    if (!uploadResult?.file_id) {
      // First upload, then convert
      await handleUpload();
      return;
    }

    setConverting(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('file_id', uploadResult.file_id);
      formData.append('format', format);
      formData.append('resolution', resolution);
      formData.append('mipmaps', mipmaps.toString());

      const response = await axios.post(`${API_URL}/api/converter/convert`, formData, {
        responseType: 'blob'
      });

      // Create download link
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${file.name.replace(/\.[^/.]+$/, '')}.dds`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      setDone(true);
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur lors de la conversion');
    } finally {
      setConverting(false);
    }
  };

  const handleStartConversion = async () => {
    if (!file) return;
    
    if (!uploadResult) {
      setUploading(true);
      setError('');

      try {
        const formData = new FormData();
        formData.append('file', file);

        const response = await axios.post(`${API_URL}/api/converter/upload`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });

        setUploadResult(response.data);
        
        // Now convert
        setUploading(false);
        setConverting(true);

        const convertFormData = new FormData();
        convertFormData.append('file_id', response.data.file_id);
        convertFormData.append('format', format);
        convertFormData.append('resolution', resolution);
        convertFormData.append('mipmaps', mipmaps.toString());

        const convertResponse = await axios.post(`${API_URL}/api/converter/convert`, convertFormData, {
          responseType: 'blob'
        });

        // Create download link
        const url = window.URL.createObjectURL(new Blob([convertResponse.data]));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `${file.name.replace(/\.[^/.]+$/, '')}.dds`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);

        setDone(true);
      } catch (err) {
        setError(err.response?.data?.detail || 'Erreur lors de la conversion');
      } finally {
        setUploading(false);
        setConverting(false);
      }
    } else {
      await handleConvert();
    }
  };

  const resetConverter = () => {
    setFile(null);
    setPreview(null);
    setUploadResult(null);
    setDone(false);
    setError('');
  };

  return (
    <div className="min-h-screen py-12 px-4" data-testid="converter-page">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-[#D4AF37]/10 border border-[#D4AF37]/20 rounded-full mb-6">
            <Zap size={16} className="text-[#D4AF37]" />
            <span className="text-[#D4AF37] text-sm font-medium">Optimisé pour FiveM</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-4">
            Convertisseur DDS
          </h1>
          <p className="text-xl text-gray-400 max-w-2xl mx-auto">
            Convertissez vos textures PNG, JPG ou WEBP en format DDS optimisé pour FiveM
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Upload Zone */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Upload size={20} className="text-[#D4AF37]" />
              Fichier source
            </h2>

            {!file ? (
              <div
                className={`drop-zone ${dragActive ? 'dragging' : ''}`}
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
                <FileImage size={48} className="mx-auto mb-4 text-gray-500" />
                <p className="text-lg font-medium mb-2">
                  Glissez-déposez votre image ici
                </p>
                <p className="text-gray-500 text-sm">
                  ou cliquez pour sélectionner
                </p>
                <p className="text-gray-600 text-xs mt-4">
                  PNG, JPG, WEBP • Max 10MB
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {preview && (
                  <div className="relative aspect-square rounded-xl overflow-hidden bg-white/5">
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
                )}
                <div className="flex items-center gap-3 p-3 bg-white/5 rounded-xl">
                  <FileImage size={24} className="text-[#D4AF37]" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{file.name}</p>
                    <p className="text-sm text-gray-500">
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                  {done && <Check size={20} className="text-green-400" />}
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-center gap-2 mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
                <AlertCircle size={18} />
                {error}
              </div>
            )}
          </div>

          {/* Options */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Settings size={20} className="text-[#D4AF37]" />
              Options de conversion
            </h2>

            <div className="space-y-6">
              {/* Format */}
              <div>
                <label className="text-sm text-gray-400 mb-2 block">Format DDS</label>
                <div className="grid grid-cols-2 gap-2">
                  {DDS_FORMATS.map(f => (
                    <button
                      key={f.id}
                      onClick={() => setFormat(f.id)}
                      className={`p-3 rounded-xl text-left transition-colors ${
                        format === f.id 
                          ? 'bg-[#D4AF37] text-black' 
                          : 'bg-white/5 hover:bg-white/10'
                      }`}
                      data-testid={`format-${f.id}`}
                    >
                      <div className="font-medium">{f.name}</div>
                      <div className={`text-xs ${format === f.id ? 'text-black/60' : 'text-gray-500'}`}>
                        {f.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Resolution */}
              <div>
                <label className="text-sm text-gray-400 mb-2 block">Résolution de sortie</label>
                <div className="flex gap-2">
                  {RESOLUTIONS.map(res => (
                    <button
                      key={res}
                      onClick={() => setResolution(res)}
                      className={`flex-1 py-2 rounded-xl font-medium transition-colors ${
                        resolution === res 
                          ? 'bg-[#D4AF37] text-black' 
                          : 'bg-white/5 hover:bg-white/10'
                      }`}
                      data-testid={`res-${res}`}
                    >
                      {res}²
                    </button>
                  ))}
                </div>
              </div>

              {/* Mipmaps */}
              <div className="flex items-center justify-between p-4 bg-white/5 rounded-xl">
                <div className="flex items-center gap-3">
                  <Layers size={20} className="text-[#D4AF37]" />
                  <div>
                    <div className="font-medium">Générer les mipmaps</div>
                    <div className="text-sm text-gray-500">Améliore la qualité à distance</div>
                  </div>
                </div>
                <button
                  onClick={() => setMipmaps(!mipmaps)}
                  className={`w-12 h-6 rounded-full transition-colors relative ${
                    mipmaps ? 'bg-[#D4AF37]' : 'bg-white/20'
                  }`}
                  data-testid="mipmaps-toggle"
                >
                  <div 
                    className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
                      mipmaps ? 'left-7' : 'left-1'
                    }`}
                  />
                </button>
              </div>

              {/* Convert Button */}
              <button
                onClick={handleStartConversion}
                disabled={!file || uploading || converting}
                className="btn-gold w-full justify-center py-4 text-lg"
                data-testid="convert-btn"
              >
                {uploading || converting ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    {uploading ? 'Upload en cours...' : 'Conversion...'}
                  </>
                ) : done ? (
                  <>
                    <Check size={20} />
                    Télécharger à nouveau
                  </>
                ) : (
                  <>
                    <Zap size={20} />
                    Convertir en DDS
                  </>
                )}
              </button>

              {done && (
                <div className="flex items-center gap-2 p-3 bg-green-500/10 border border-green-500/20 rounded-xl text-green-400 text-sm">
                  <Check size={18} />
                  Conversion réussie ! Le fichier a été téléchargé.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Info Cards */}
        <div className="grid sm:grid-cols-3 gap-4 mt-8">
          {DDS_FORMATS.slice(0, 3).map((f, i) => (
            <div key={f.id} className="card p-4">
              <div className="flex items-center gap-2 mb-2">
                <Info size={16} className="text-[#D4AF37]" />
                <h3 className="font-medium">{f.name}</h3>
              </div>
              <p className="text-sm text-gray-400">{f.desc}</p>
              <p className="text-xs text-gray-500 mt-2">
                {i === 0 && 'Idéal pour les textures sans transparence.'}
                {i === 1 && 'Pour les textures avec transparence nette.'}
                {i === 2 && 'Meilleur choix pour la plupart des textures.'}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
