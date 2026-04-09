import React, { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import axios from 'axios';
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
  Sparkle
} from '@phosphor-icons/react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const ConverterPage = () => {
  const { user, isAuthenticated, isPremium } = useAuth();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploadedTexture, setUploadedTexture] = useState(null);
  const [compression, setCompression] = useState('DXT5');
  const [converting, setConverting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [ddsReady, setDdsReady] = useState(false);
  const [error, setError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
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
      setError('Please drop a valid image file (PNG, JPG, WEBP)');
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
    
    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => {
      setPreview(e.target.result);
    };
    reader.readAsDataURL(f);
  };

  const handleUploadAndConvert = async () => {
    if (!file) return;
    
    if (!isAuthenticated) {
      setError('Please login to convert textures');
      return;
    }

    setError(null);
    setUploading(true);

    try {
      // Step 1: Upload the file
      const formData = new FormData();
      formData.append('file', file);
      formData.append('name', file.name.replace(/\.[^/.]+$/, ''));

      const uploadResponse = await axios.post(
        `${API_URL}/api/textures/upload`,
        formData,
        { 
          withCredentials: true,
          headers: { 'Content-Type': 'multipart/form-data' }
        }
      );

      setUploadedTexture(uploadResponse.data);
      setUploading(false);
      setConverting(true);

      // Step 2: Convert to DDS
      const convertResponse = await axios.post(
        `${API_URL}/api/textures/${uploadResponse.data.id}/convert-dds?compression=${compression}`,
        {},
        { withCredentials: true }
      );

      setDdsReady(true);
      setConverting(false);
    } catch (err) {
      setError(err.response?.data?.detail || 'Conversion failed. Please try again.');
      setUploading(false);
      setConverting(false);
    }
  };

  const handleDownload = async () => {
    if (!uploadedTexture) return;
    
    try {
      const response = await axios.get(
        `${API_URL}/api/textures/${uploadedTexture.id}/download-dds`,
        { 
          withCredentials: true,
          responseType: 'blob'
        }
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
      setError('Download failed. Please try again.');
    }
  };

  const resetConverter = () => {
    setFile(null);
    setPreview(null);
    setUploadedTexture(null);
    setDdsReady(false);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="min-h-screen pt-24 pb-12 px-4" data-testid="converter-page">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#B7A486]/10 border border-[#B7A486]/20 mb-6">
            <FileArrowDown size={18} className="text-[#B7A486]" />
            <span className="text-sm text-[#B7A486]">Texture Converter</span>
          </div>
          <h1 className="font-heading text-4xl sm:text-5xl font-bold text-[#FFE9C5] mb-4">
            Convertisseur <span className="gradient-text">DDS</span>
          </h1>
          <p className="text-[#FFE9C5]/60 max-w-xl mx-auto">
            Convertissez vos textures PNG/JPG en format DDS compatible FiveM et GTA V 
            avec compression DXT1 ou DXT5.
          </p>
        </motion.div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Upload Zone */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
          >
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`drop-zone p-8 text-center cursor-pointer h-80 flex flex-col items-center justify-center ${
                isDragging ? 'active' : ''
              }`}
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
                    src={preview} 
                    alt="Preview" 
                    className="w-full h-full object-contain rounded-lg"
                  />
                  <button
                    onClick={(e) => { e.stopPropagation(); resetConverter(); }}
                    className="absolute top-2 right-2 p-2 rounded-full bg-red-500/20 hover:bg-red-500/40 transition-colors"
                  >
                    <XCircle size={20} className="text-red-400" />
                  </button>
                </div>
              ) : (
                <>
                  <motion.div
                    animate={{ y: isDragging ? -10 : 0 }}
                    className="mb-4"
                  >
                    <Upload size={56} className={isDragging ? 'text-[#B7A486]' : 'text-[#FFE9C5]/30'} />
                  </motion.div>
                  <p className="text-[#FFE9C5] font-medium mb-2">
                    Glissez votre texture ici
                  </p>
                  <p className="text-sm text-[#FFE9C5]/40">
                    ou cliquez pour sélectionner (PNG, JPG, WEBP)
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
          </motion.div>

          {/* Conversion Options */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="glass-card p-6 h-fit"
          >
            <h3 className="font-heading text-xl font-semibold text-[#FFE9C5] mb-6">
              Options de conversion
            </h3>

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
                  >
                    <p className="font-semibold">{type}</p>
                    <p className="text-xs mt-1 opacity-60">
                      {type === 'DXT1' ? 'Sans alpha' : 'Avec alpha'}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Info Box */}
            <div className="mb-6 p-4 rounded-xl bg-[#B7A486]/5 border border-[#B7A486]/10">
              <div className="flex items-start gap-3">
                <Info size={18} className="text-[#B7A486] mt-0.5" />
                <div className="text-sm text-[#FFE9C5]/60">
                  <p className="mb-1"><strong className="text-[#FFE9C5]">DXT1:</strong> Compression 4:1, idéal pour textures opaques</p>
                  <p><strong className="text-[#FFE9C5]">DXT5:</strong> Compression avec canal alpha, pour textures transparentes</p>
                </div>
              </div>
            </div>

            {/* Error Message */}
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

            {/* Conversion Limit Info */}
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
            {!ddsReady ? (
              <button
                onClick={handleUploadAndConvert}
                disabled={!file || uploading || converting || !isAuthenticated}
                className="btn-primary w-full py-4 text-base disabled:opacity-50 disabled:cursor-not-allowed"
                data-testid="convert-btn"
              >
                {uploading ? (
                  <>
                    <SpinnerGap size={20} className="mr-2 animate-spin" />
                    Upload en cours...
                  </>
                ) : converting ? (
                  <>
                    <SpinnerGap size={20} className="mr-2 animate-spin" />
                    Conversion en cours...
                  </>
                ) : !isAuthenticated ? (
                  'Connectez-vous pour convertir'
                ) : (
                  <>
                    Convertir en DDS
                    <ArrowRight size={18} className="ml-2" />
                  </>
                )}
              </button>
            ) : (
              <div className="space-y-3">
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-center"
                >
                  <CheckCircle size={32} className="text-green-400 mx-auto mb-2" weight="fill" />
                  <p className="text-green-400 font-medium">Conversion réussie !</p>
                </motion.div>
                
                <button
                  onClick={handleDownload}
                  className="btn-primary w-full py-4 text-base"
                  data-testid="download-btn"
                >
                  <Download size={20} className="mr-2" />
                  Télécharger le DDS
                </button>
                
                <button
                  onClick={resetConverter}
                  className="btn-secondary w-full py-3"
                >
                  Nouvelle conversion
                </button>
              </div>
            )}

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
            { icon: FileArrowDown, title: 'Format DDS', desc: 'Compatible FiveM et GTA V' },
            { icon: Sparkle, title: 'Compression WASM', desc: 'Conversion rapide et efficace' },
            { icon: Download, title: 'Téléchargement', desc: 'Fichier prêt à utiliser' }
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
