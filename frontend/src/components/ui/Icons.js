import React from 'react';
import { 
  User, Crown, BadgeCheck, Shield, Palette, Map, Award, Heart,
  Chrome, Github, MessageCircle, Star, Zap, Trophy, Medal,
  Home, Compass, MessageSquare, Image, Settings, LogOut,
  Upload, Download, FileImage, Layers, RefreshCw, Check,
  X, Plus, Minus, Search, Filter, Grid, List, Eye, EyeOff,
  ChevronDown, ChevronUp, ChevronLeft, ChevronRight,
  MoreHorizontal, MoreVertical, Edit, Trash2, Share2,
  Heart as HeartIcon, MessageCircle as CommentIcon, Repeat2, Bookmark,
  MapPin, Navigation, ZoomIn, ZoomOut, Maximize2, Minimize2,
  Bell, Mail, Lock, Unlock, AlertCircle, Info, HelpCircle,
  Sun, Moon, Monitor, Sparkles, Flame, TrendingUp, Clock,
  Calendar, Users, BarChart3, PieChart, Activity, Target,
  Folder, File, FileText, Code, Terminal, Database, Server,
  Globe, Link, ExternalLink, Copy, Clipboard, ClipboardCheck,
  Play, Pause, Square, SkipForward, SkipBack, Volume2, VolumeX,
  Camera, Video, Mic, MicOff, Phone, PhoneOff, Wifi, WifiOff,
  Battery, BatteryCharging, Bluetooth, Cast, Airplay, Radio,
  Cpu, HardDrive, Memory, Monitor as Screen, Smartphone, Tablet,
  Watch, Headphones, Speaker, Printer, Scan, QrCode, Fingerprint,
  Key, KeyRound, ShieldCheck, ShieldAlert, ShieldOff, UserCheck,
  UserX, UserPlus, UserMinus, UserCog, Users2, Building, Building2,
  Store, ShoppingCart, ShoppingBag, CreditCard, Wallet, Banknote,
  Coins, DollarSign, Euro, PoundSterling, Percent, Calculator,
  Receipt, Tag, Tags, Gift, Package, Truck, Plane, Car, Train,
  Bus, Bike, Ship, Anchor, Rocket, Satellite, Mountain, Trees,
  Flower, Leaf, Cloud, CloudRain, CloudSnow, CloudSun, Umbrella,
  Wind, Thermometer, Droplet, Waves, Flame as Fire, Snowflake,
  Loader2
} from 'lucide-react';

// Badge icon mapping
const BADGE_ICONS = {
  member: User,
  premium: Crown,
  verified: BadgeCheck,
  admin: Shield,
  creator: Palette,
  mapper: Map,
  google: Chrome,
  github: Github,
  discord: MessageCircle,
  veteran: Award,
  contributor: Heart,
  star: Star,
  zap: Zap,
  trophy: Trophy,
  medal: Medal
};

// Badge color mapping
const BADGE_COLORS = {
  member: 'badge-gray',
  premium: 'badge-gold',
  verified: 'badge-blue',
  admin: 'badge-red',
  creator: 'badge-purple',
  mapper: 'badge-green',
  google: 'badge-red',
  github: 'badge-gray',
  discord: 'badge-purple',
  veteran: 'badge-gold',
  contributor: 'badge-pink'
};

export function BadgeIcon({ badge, size = 14 }) {
  const Icon = BADGE_ICONS[badge] || Star;
  return <Icon size={size} />;
}

export function Badge({ badge, label, showLabel = true }) {
  const Icon = BADGE_ICONS[badge] || Star;
  const colorClass = BADGE_COLORS[badge] || 'badge-gray';
  
  return (
    <span className={`badge ${colorClass}`} data-testid={`badge-${badge}`}>
      <Icon size={12} />
      {showLabel && <span>{label || badge}</span>}
    </span>
  );
}

export function BadgeList({ badges = [], max = 3 }) {
  const displayBadges = badges.slice(0, max);
  const remaining = badges.length - max;
  
  return (
    <div className="flex items-center gap-1 flex-wrap">
      {displayBadges.map((badge, i) => (
        <Badge key={i} badge={badge} showLabel={false} />
      ))}
      {remaining > 0 && (
        <span className="badge badge-gray">+{remaining}</span>
      )}
    </div>
  );
}

export function Avatar({ src, name, size = 40, className = '' }) {
  const initials = name ? name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) : '?';
  
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={`avatar ${className}`}
        style={{ width: size, height: size }}
        onError={(e) => {
          e.target.style.display = 'none';
          e.target.nextSibling.style.display = 'flex';
        }}
      />
    );
  }
  
  // Generate color from name
  const colors = ['#D4AF37', '#3B82F6', '#10B981', '#8B5CF6', '#F59E0B', '#EF4444'];
  const colorIndex = name ? name.charCodeAt(0) % colors.length : 0;
  
  return (
    <div
      className={`avatar flex items-center justify-center font-semibold ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: colors[colorIndex],
        color: '#000'
      }}
    >
      {initials}
    </div>
  );
}

export function VerifiedIcon({ size = 16 }) {
  return <BadgeCheck size={size} className="text-blue-400" />;
}

export function PremiumIcon({ size = 16 }) {
  return <Crown size={size} className="text-[#D4AF37]" />;
}

export function LoadingSpinner({ size = 24 }) {
  return <Loader2 size={size} className="animate-spin text-[#D4AF37]" />;
}

export function Button({ 
  children, 
  variant = 'primary', 
  size = 'md', 
  disabled = false, 
  loading = false,
  icon: Icon,
  className = '',
  ...props 
}) {
  const baseClasses = 'inline-flex items-center justify-center gap-2 font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed';
  
  const variants = {
    primary: 'btn-gold',
    secondary: 'btn-secondary',
    ghost: 'bg-transparent hover:bg-white/5 text-white rounded-full',
    danger: 'bg-red-500/10 text-red-400 hover:bg-red-500/20 rounded-full border border-red-500/20'
  };
  
  const sizes = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2',
    lg: 'px-6 py-3 text-lg'
  };
  
  return (
    <button
      className={`${baseClasses} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : Icon && <Icon size={16} />}
      {children}
    </button>
  );
}

export function Input({ label, error, icon: Icon, className = '', ...props }) {
  return (
    <div className="space-y-1.5">
      {label && <label className="text-sm text-gray-400">{label}</label>}
      <div className="relative">
        {Icon && (
          <Icon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        )}
        <input
          className={`${Icon ? 'pl-10' : ''} ${error ? 'border-red-500' : ''} ${className}`}
          {...props}
        />
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </div>
  );
}

export function Card({ children, className = '', hover = true, ...props }) {
  return (
    <div className={`card p-4 ${hover ? '' : 'hover:border-white/5'} ${className}`} {...props}>
      {children}
    </div>
  );
}

export function Modal({ isOpen, onClose, title, children, size = 'md' }) {
  if (!isOpen) return null;
  
  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
    full: 'max-w-[90vw]'
  };
  
  return (
    <div className="modal-overlay" onClick={onClose} data-testid="modal-overlay">
      <div 
        className={`modal-content ${sizes[size]} w-full m-4`} 
        onClick={e => e.stopPropagation()}
        data-testid="modal-content"
      >
        <div className="flex items-center justify-between p-4 border-b border-white/5">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-white/5 rounded-full transition-colors"
            data-testid="modal-close"
          >
            <X size={20} />
          </button>
        </div>
        <div className="p-4">
          {children}
        </div>
      </div>
    </div>
  );
}

export function Tabs({ tabs, activeTab, onChange }) {
  return (
    <div className="flex items-center gap-1 p-1 bg-white/5 rounded-full">
      {tabs.map(tab => (
        <button
          key={tab.id}
          className={`tab ${activeTab === tab.id ? 'active' : ''}`}
          onClick={() => onChange(tab.id)}
          data-testid={`tab-${tab.id}`}
        >
          {tab.icon && <tab.icon size={16} />}
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function Toast({ message, type = 'info', onClose }) {
  const icons = {
    success: Check,
    error: AlertCircle,
    info: Info,
    warning: AlertCircle
  };
  const Icon = icons[type];
  
  React.useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);
  
  return (
    <div className={`toast toast-${type} flex items-center gap-3`} data-testid="toast">
      <Icon size={20} />
      <span>{message}</span>
      <button onClick={onClose} className="ml-2">
        <X size={16} />
      </button>
    </div>
  );
}

// Export all icons for convenience
export {
  User, Crown, BadgeCheck, Shield, Palette, Map, Award, Heart,
  Chrome, Github, MessageCircle, Star, Zap, Trophy, Medal,
  Home, Compass, MessageSquare, Image, Settings, LogOut,
  Upload, Download, FileImage, Layers, RefreshCw, Check,
  X, Plus, Minus, Search, Filter, Grid, List, Eye, EyeOff,
  ChevronDown, ChevronUp, ChevronLeft, ChevronRight,
  MoreHorizontal, MoreVertical, Edit, Trash2, Share2,
  HeartIcon, CommentIcon, Repeat2, Bookmark,
  MapPin, Navigation, ZoomIn, ZoomOut, Maximize2, Minimize2,
  Bell, Mail, Lock, Unlock, AlertCircle, Info, HelpCircle,
  Sun, Moon, Monitor, Sparkles, Flame, TrendingUp, Clock,
  Calendar, Users, BarChart3, PieChart, Activity, Target,
  Folder, File, FileText, Code, Terminal, Database, Server,
  Globe, Link, ExternalLink, Copy, Clipboard, ClipboardCheck,
  Loader2
};
