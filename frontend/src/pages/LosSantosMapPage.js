import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { Canvas, useFrame, useThree, useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin, Eye, X,
  Compass as CompassIcon,
  CaretUp, CaretDown, CaretLeft, CaretRight,
  MagnifyingGlassPlus, MagnifyingGlassMinus,
  ArrowLeft, Crosshair, Globe
} from '@phosphor-icons/react';

// =============== LOCATIONS DATA (mapped to GTA V map coordinates) ===============
// Map is roughly 100x120 units, with (0,0) at center
// Los Santos city is in the south, wilderness in the north

const LOCATIONS = [
  { id: 0, name: 'Downtown LS', pos: [5, 0, 28], desc: 'Centre-ville de Los Santos', zone: 'downtown', connections: [1, 3, 4, 8] },
  { id: 1, name: 'Vinewood', pos: [8, 0, 15], desc: 'Hollywood de Los Santos', zone: 'vinewood', connections: [0, 2, 9] },
  { id: 2, name: 'Vinewood Hills', pos: [15, 0, 5], desc: 'Collines residentielles chic', zone: 'residential', connections: [1, 9] },
  { id: 3, name: 'Vespucci Beach', pos: [-15, 0, 30], desc: 'Plage et promenade', zone: 'beach', connections: [0, 6] },
  { id: 4, name: 'Little Seoul', pos: [-3, 0, 32], desc: 'Quartier asiatique', zone: 'commercial', connections: [0, 5] },
  { id: 5, name: 'Port de LS', pos: [15, 0, 38], desc: 'Zone portuaire industrielle', zone: 'industrial', connections: [4, 7] },
  { id: 6, name: 'Del Perro', pos: [-20, 0, 25], desc: 'Del Perro et la jetee', zone: 'beach', connections: [3, 10] },
  { id: 7, name: 'LSIA Airport', pos: [-5, 0, 40], desc: 'Aeroport International LS', zone: 'airport', connections: [5, 3] },
  { id: 8, name: 'Textile City', pos: [3, 0, 25], desc: 'Quartier des affaires', zone: 'downtown', connections: [0, 4] },
  { id: 9, name: 'Rockford Hills', pos: [-5, 0, 18], desc: 'Quartier haut de gamme', zone: 'residential', connections: [1, 2, 10] },
  { id: 10, name: 'Pacific Bluffs', pos: [-22, 0, 15], desc: 'Falaises du Pacifique', zone: 'beach', connections: [6, 9] },
  { id: 11, name: 'Sandy Shores', pos: [18, 0, -20], desc: 'Desert et lac Alamo', zone: 'desert', connections: [12] },
  { id: 12, name: 'Paleto Bay', pos: [-5, 0, -42], desc: 'Village au nord de l\'ile', zone: 'rural', connections: [11] },
  { id: 13, name: 'Mt Chiliad', pos: [-15, 0, -30], desc: 'Le plus haut sommet', zone: 'mountain', connections: [12] },
  { id: 14, name: 'Fort Zancudo', pos: [-25, 0, -10], desc: 'Base militaire', zone: 'military', connections: [10, 13] },
];

const ZONE_COLORS = {
  downtown: '#ff1493', vinewood: '#ff69b4', residential: '#88ff88',
  beach: '#00bfff', commercial: '#ff4444', industrial: '#ffaa00',
  airport: '#00ff88', desert: '#ffcc44', rural: '#66cc66',
  mountain: '#aaaacc', military: '#ff6666',
};

// =============== 3D SCENE COMPONENTS ===============

function SceneSetup() {
  var ctx = useThree();
  useEffect(function() {
    ctx.scene.background = new THREE.Color('#1a3050');
    ctx.gl.toneMapping = THREE.ACESFilmicToneMapping;
    ctx.gl.toneMappingExposure = 1.2;
  }, [ctx.scene, ctx.gl]);
  return null;
}

function SatelliteMap() {
  var texture = useLoader(THREE.TextureLoader, '/los_santos_map.png');

  var mapMesh = useMemo(function() {
    if (!texture) return null;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    return texture;
  }, [texture]);

  if (!mapMesh) return null;

  // The GTA V map image is roughly portrait-shaped
  // We'll map it to a plane that matches the aspect ratio
  return React.createElement('mesh', {
    rotation: [-Math.PI / 2, 0, 0],
    position: [0, 0, 0]
  },
    React.createElement('planeGeometry', { args: [80, 100] }),
    React.createElement('meshBasicMaterial', {
      map: mapMesh,
      side: THREE.DoubleSide
    })
  );
}

function WaterPlane() {
  return React.createElement('mesh', {
    rotation: [-Math.PI / 2, 0, 0],
    position: [0, -0.1, 0]
  },
    React.createElement('planeGeometry', { args: [300, 300] }),
    React.createElement('meshBasicMaterial', { color: '#1a6090', transparent: true, opacity: 0.9 })
  );
}

function LocationPin(props) {
  var loc = props.loc;
  var isSelected = props.selected;
  var isHovered = props.hovered;
  var groupRef = useRef();
  var col = ZONE_COLORS[loc.zone] || '#B7A486';

  useFrame(function(state) {
    if (groupRef.current) {
      groupRef.current.position.y = 2 + Math.sin(state.clock.elapsedTime * 2 + loc.id) * 0.3;
    }
  });

  var pinHeight = isSelected ? 4 : (isHovered ? 3.5 : 2.5);
  var pinRadius = isSelected ? 1.2 : (isHovered ? 1 : 0.7);

  return React.createElement('group', {
    ref: groupRef,
    position: [loc.pos[0], 2, loc.pos[2]]
  },
    // Pin stem
    React.createElement('mesh', { position: [0, -1, 0] },
      React.createElement('cylinderGeometry', { args: [0.1, 0.1, pinHeight, 8] }),
      React.createElement('meshBasicMaterial', { color: col, transparent: true, opacity: 0.8 })
    ),
    // Pin head
    React.createElement('mesh', {
      onClick: function(e) { e.stopPropagation(); props.onClick(loc.id); },
      onPointerEnter: function() { props.onHover(loc.id); },
      onPointerLeave: function() { props.onHover(null); }
    },
      React.createElement('sphereGeometry', { args: [pinRadius, 16, 16] }),
      React.createElement('meshBasicMaterial', { color: col, transparent: true, opacity: isSelected ? 1 : 0.75 })
    ),
    // Glow ring for selected
    isSelected && React.createElement('mesh', { rotation: [-Math.PI / 2, 0, 0], position: [0, -pinHeight / 2 - 0.5, 0] },
      React.createElement('ringGeometry', { args: [1.5, 2.5, 32] }),
      React.createElement('meshBasicMaterial', { color: col, transparent: true, opacity: 0.3, side: THREE.DoubleSide })
    ),
    // Pulse ring for selected
    isSelected && React.createElement(PulseRing, { color: col })
  );
}

function PulseRing(props) {
  var meshRef = useRef();
  useFrame(function(state) {
    if (meshRef.current) {
      var scale = 1 + Math.sin(state.clock.elapsedTime * 3) * 0.3;
      meshRef.current.scale.set(scale, scale, 1);
      meshRef.current.material.opacity = 0.4 - Math.sin(state.clock.elapsedTime * 3) * 0.2;
    }
  });
  return React.createElement('mesh', {
    ref: meshRef,
    rotation: [-Math.PI / 2, 0, 0],
    position: [0, -2, 0]
  },
    React.createElement('ringGeometry', { args: [2.5, 3.5, 32] }),
    React.createElement('meshBasicMaterial', { color: props.color, transparent: true, opacity: 0.3, side: THREE.DoubleSide })
  );
}

function ConnectionLines(props) {
  var lines = useMemo(function() {
    var seenPairs = {};
    var result = [];
    props.locs.forEach(function(loc) {
      loc.connections.forEach(function(cid) {
        var key = Math.min(loc.id, cid) + '-' + Math.max(loc.id, cid);
        if (!seenPairs[key]) {
          seenPairs[key] = true;
          var target = props.locs.find(function(l) { return l.id === cid; });
          if (target) {
            result.push({ from: loc.pos, to: target.pos });
          }
        }
      });
    });
    return result;
  }, [props.locs]);

  return React.createElement('group', null,
    lines.map(function(line, i) {
      var midX = (line.from[0] + line.to[0]) / 2;
      var midZ = (line.from[2] + line.to[2]) / 2;
      var dx = line.to[0] - line.from[0];
      var dz = line.to[2] - line.from[2];
      var len = Math.sqrt(dx * dx + dz * dz);
      var rot = Math.atan2(dx, dz);

      return React.createElement('mesh', {
        key: i,
        position: [midX, 0.2, midZ],
        rotation: [-Math.PI / 2, 0, -rot]
      },
        React.createElement('planeGeometry', { args: [0.3, len] }),
        React.createElement('meshBasicMaterial', { color: '#B7A486', transparent: true, opacity: 0.15, side: THREE.DoubleSide })
      );
    })
  );
}

function CameraCtrl(props) {
  var cam = useThree().camera;
  var anim = useRef(false);
  var sP = useRef(new THREE.Vector3());
  var eP = useRef(new THREE.Vector3());
  var sLk = useRef(new THREE.Vector3());
  var eLk = useRef(new THREE.Vector3());
  var prog = useRef(0);
  var currentLookAt = useRef(new THREE.Vector3(0, 0, 0));

  useEffect(function() {
    cam.position.set(0, 80, 30);
    currentLookAt.current.set(0, 0, 0);
    cam.lookAt(currentLookAt.current);
  }, [cam]);

  useEffect(function() {
    if (props.tPos && props.tLk) {
      sP.current.copy(cam.position);
      eP.current.set(props.tPos[0], props.tPos[1], props.tPos[2]);
      sLk.current.copy(currentLookAt.current);
      eLk.current.set(props.tLk[0], props.tLk[1], props.tLk[2]);
      prog.current = 0;
      anim.current = true;
    }
  }, [props.tPos, props.tLk, cam]);

  // Handle drag rotation
  useEffect(function() {
    if (!anim.current && props.dd) {
      cam.position.x -= props.dd.x * 0.1;
      cam.position.z -= props.dd.y * 0.1;
      currentLookAt.current.x -= props.dd.x * 0.1;
      currentLookAt.current.z -= props.dd.y * 0.1;
      cam.lookAt(currentLookAt.current);
    }
  }, [props.dd, cam]);

  // Handle zoom
  useEffect(function() {
    if (props.zoom !== undefined && !anim.current) {
      var newY = Math.max(15, Math.min(120, cam.position.y + props.zoom));
      cam.position.y = newY;
      cam.lookAt(currentLookAt.current);
    }
  }, [props.zoom, cam]);

  useFrame(function(st, dt) {
    if (anim.current) {
      prog.current = Math.min(1, prog.current + dt * 2);
      var t = 1 - Math.pow(1 - prog.current, 3);
      cam.position.lerpVectors(sP.current, eP.current, t);
      currentLookAt.current.lerpVectors(sLk.current, eLk.current, t);
      cam.lookAt(currentLookAt.current);
      if (prog.current >= 1) {
        anim.current = false;
        if (props.done) props.done();
      }
    }
  });

  return null;
}

function ThreeScene(props) {
  return React.createElement(React.Fragment, null,
    React.createElement(SceneSetup),
    React.createElement('ambientLight', { intensity: 1.2 }),
    React.createElement('directionalLight', { position: [30, 60, 20], intensity: 0.5 }),
    React.createElement(WaterPlane),
    React.createElement(SatelliteMap),
    React.createElement(ConnectionLines, { locs: LOCATIONS }),
    LOCATIONS.map(function(loc) {
      return React.createElement(LocationPin, {
        key: loc.id,
        loc: loc,
        selected: loc.id === props.selId,
        hovered: loc.id === props.hovId,
        onClick: props.onSelect,
        onHover: props.onHover
      });
    }),
    React.createElement(CameraCtrl, {
      tPos: props.camPos, tLk: props.camLk,
      done: props.done, dd: props.dd, zoom: props.zoomDelta
    })
  );
}

// =============== MINIMAP ===============
function Minimap(props) {
  var canvasRef = useRef(null);
  useEffect(function() {
    var c = canvasRef.current; if (!c) return;
    var ctx = c.getContext('2d'), w = c.width, h = c.height;
    var mapToCanvas = function(x, z) {
      return [(x / 80 + 0.5) * w, (z / 100 + 0.5) * h];
    };

    ctx.fillStyle = '#1a3050'; ctx.fillRect(0, 0, w, h);

    // Simplified island shape
    ctx.fillStyle = '#2a4a2a';
    ctx.beginPath();
    ctx.ellipse(w * 0.48, h * 0.4, w * 0.38, h * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    // City area (south)
    ctx.fillStyle = '#3a3a4a';
    ctx.beginPath();
    ctx.ellipse(w * 0.48, h * 0.65, w * 0.3, h * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Connection lines
    ctx.strokeStyle = 'rgba(183,164,134,0.15)';
    ctx.lineWidth = 1;
    var seen = {};
    LOCATIONS.forEach(function(loc) {
      loc.connections.forEach(function(cid) {
        var k = Math.min(loc.id, cid) + '-' + Math.max(loc.id, cid);
        if (!seen[k]) {
          seen[k] = true;
          var t = LOCATIONS.find(function(l) { return l.id === cid; });
          if (t) {
            var f = mapToCanvas(loc.pos[0], loc.pos[2]);
            var tt = mapToCanvas(t.pos[0], t.pos[2]);
            ctx.beginPath(); ctx.moveTo(f[0], f[1]); ctx.lineTo(tt[0], tt[1]); ctx.stroke();
          }
        }
      });
    });

    // Location dots
    LOCATIONS.forEach(function(loc) {
      var p = mapToCanvas(loc.pos[0], loc.pos[2]);
      var active = loc.id === props.selId;
      var col = ZONE_COLORS[loc.zone] || '#B7A486';
      if (active) {
        ctx.beginPath(); ctx.arc(p[0], p[1], 8, 0, Math.PI * 2);
        ctx.fillStyle = col + '33'; ctx.fill();
        ctx.beginPath(); ctx.arc(p[0], p[1], 4, 0, Math.PI * 2);
        ctx.fillStyle = col; ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(p[0], p[1], 3, 0, Math.PI * 2);
        ctx.fillStyle = col + '99'; ctx.fill();
      }
    });
  }, [props.selId]);

  var handleClick = function(e) {
    var c = canvasRef.current, rect = c.getBoundingClientRect();
    var mx = (e.clientX - rect.left) * (c.width / rect.width);
    var my = (e.clientY - rect.top) * (c.height / rect.height);
    LOCATIONS.forEach(function(loc) {
      var p = [(loc.pos[0] / 80 + 0.5) * c.width, (loc.pos[2] / 100 + 0.5) * c.height];
      if (Math.sqrt(Math.pow(mx - p[0], 2) + Math.pow(my - p[1], 2)) < 12) props.onSelect(loc.id);
    });
  };

  return React.createElement('canvas', {
    ref: canvasRef, width: 180, height: 220, onClick: handleClick,
    className: 'rounded-xl border border-[#B7A486]/20 cursor-pointer',
    'data-testid': 'minimap-canvas'
  });
}

// =============== MAIN PAGE ===============
const LosSantosMapPage = () => {
  const [selLoc, setSelLoc] = useState(null);
  const [hovLoc, setHovLoc] = useState(null);
  const [camTarget, setCamTarget] = useState(null);
  const [moving, setMoving] = useState(false);
  const [dd, setDd] = useState(null);
  const [zoomDelta, setZoomDelta] = useState(undefined);
  const [showPanel, setShowPanel] = useState(true);
  const [viewMode, setViewMode] = useState('satellite');
  const dragRef = useRef(false);
  const lastM = useRef({ x: 0, y: 0 });

  const selectLocation = useCallback((id) => {
    if (moving) return;
    const loc = LOCATIONS[id];
    setSelLoc(id);
    setMoving(true);
    setCamTarget({
      pos: [loc.pos[0], 35, loc.pos[2] + 15],
      lookAt: [loc.pos[0], 0, loc.pos[2]]
    });
  }, [moving]);

  const resetView = useCallback(() => {
    if (moving) return;
    setSelLoc(null);
    setMoving(true);
    setCamTarget({ pos: [0, 80, 30], lookAt: [0, 0, 0] });
  }, [moving]);

  const onAnimDone = useCallback(() => {
    setMoving(false);
    setCamTarget(null);
  }, []);

  // Mouse handlers for pan
  const mDown = (e) => { if (e.button === 0) { dragRef.current = true; lastM.current = { x: e.clientX, y: e.clientY }; } };
  const mMove = (e) => {
    if (!dragRef.current) return;
    setDd({ x: e.clientX - lastM.current.x, y: e.clientY - lastM.current.y });
    lastM.current = { x: e.clientX, y: e.clientY };
  };
  const mUp = () => { dragRef.current = false; setDd(null); };

  // Scroll zoom
  const handleWheel = useCallback((e) => {
    setZoomDelta(e.deltaY * 0.05);
    setTimeout(() => setZoomDelta(undefined), 50);
  }, []);

  const selected = selLoc !== null ? LOCATIONS[selLoc] : null;

  return (
    <div
      className="fixed inset-0 z-30 bg-[#0a1929]"
      data-testid="los-santos-map-page"
      onMouseDown={mDown} onMouseMove={mMove} onMouseUp={mUp} onMouseLeave={mUp}
      onWheel={handleWheel}
      style={{ cursor: dragRef.current ? 'grabbing' : 'grab' }}
    >
      <Canvas
        camera={{ position: [0, 80, 30], fov: 55, near: 0.5, far: 500 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        dpr={[1, 1.5]}
      >
        <ThreeScene
          selId={selLoc} hovId={hovLoc}
          onSelect={selectLocation} onHover={setHovLoc}
          camPos={camTarget?.pos} camLk={camTarget?.lookAt}
          done={onAnimDone} dd={dd} zoomDelta={zoomDelta}
        />
      </Canvas>

      {/* HUD Overlay */}
      <div className="absolute inset-0 pointer-events-none">
        {/* Title bar */}
        <div className="absolute top-20 left-1/2 -translate-x-1/2 pointer-events-auto">
          <div className="glass-card px-6 py-2.5 flex items-center gap-3">
            <Globe size={20} className="text-[#B7A486]" weight="fill" />
            <h2 className="font-heading font-bold text-[#FFE9C5] text-base">
              {selected ? selected.name : 'Los Santos - Vue Satellite'}
            </h2>
            {selected && (
              <span className="text-xs text-[#FFE9C5]/50 border-l border-[#B7A486]/20 pl-3">{selected.desc}</span>
            )}
          </div>
        </div>

        {/* Minimap */}
        <div className="absolute top-24 right-4 pointer-events-auto" data-testid="minimap-container">
          <div className="glass-card p-2">
            <Minimap selId={selLoc} onSelect={selectLocation} />
          </div>
        </div>

        {/* Zoom controls */}
        <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-auto flex flex-col gap-2">
          <button onClick={() => { setZoomDelta(-10); setTimeout(() => setZoomDelta(undefined), 50); }}
            className="w-10 h-10 rounded-lg glass flex items-center justify-center hover:bg-[#B7A486]/20 transition-colors"
            data-testid="zoom-in">
            <MagnifyingGlassPlus size={20} className="text-[#B7A486]" />
          </button>
          <button onClick={() => { setZoomDelta(10); setTimeout(() => setZoomDelta(undefined), 50); }}
            className="w-10 h-10 rounded-lg glass flex items-center justify-center hover:bg-[#B7A486]/20 transition-colors"
            data-testid="zoom-out">
            <MagnifyingGlassMinus size={20} className="text-[#B7A486]" />
          </button>
          <button onClick={resetView}
            className="w-10 h-10 rounded-lg glass flex items-center justify-center hover:bg-[#B7A486]/20 transition-colors"
            data-testid="reset-view">
            <Crosshair size={20} className="text-[#B7A486]" />
          </button>
        </div>

        {/* Selected Location Info */}
        <AnimatePresence>
          {selected && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="absolute bottom-8 left-1/2 -translate-x-1/2 pointer-events-auto"
              data-testid="location-info"
            >
              <div className="glass-card px-8 py-5 text-center">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: ZONE_COLORS[selected.zone] || '#B7A486' }} />
                  <h3 className="font-heading font-bold text-xl text-[#FFE9C5]">{selected.name}</h3>
                </div>
                <p className="text-sm text-[#FFE9C5]/60 mb-3">{selected.desc}</p>
                <div className="flex items-center justify-center gap-3 text-xs text-[#FFE9C5]/40">
                  <span>Zone: <span className="text-[#B7A486]">{selected.zone}</span></span>
                  <span>|</span>
                  <span>Connexions: {selected.connections.length} lieux</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Destinations Panel */}
        <AnimatePresence>
          {showPanel && (
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="absolute bottom-8 left-4 pointer-events-auto"
              data-testid="location-panel"
            >
              <div className="glass-card p-4 w-64">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-heading font-semibold text-sm text-[#FFE9C5]">Lieux</h3>
                  <button onClick={() => setShowPanel(false)} className="text-[#FFE9C5]/40 hover:text-[#FFE9C5]"><X size={14} /></button>
                </div>
                <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
                  {LOCATIONS.map(loc => (
                    <button
                      key={loc.id}
                      onClick={() => selectLocation(loc.id)}
                      disabled={moving}
                      data-testid={'dest-' + loc.id}
                      className={`w-full text-left px-3 py-2 rounded-lg transition-all text-sm ${
                        loc.id === selLoc
                          ? 'bg-[#B7A486]/15 text-[#B7A486] border border-[#B7A486]/30'
                          : 'text-[#FFE9C5]/70 hover:bg-[#B7A486]/5 hover:text-[#FFE9C5] border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ backgroundColor: ZONE_COLORS[loc.zone] || '#B7A486' }} />
                        <span className="font-medium truncate">{loc.name}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {!showPanel && (
          <motion.button
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            onClick={() => setShowPanel(true)}
            className="absolute bottom-8 left-4 pointer-events-auto glass-card p-3 hover:bg-[#B7A486]/10 transition-colors"
          >
            <Eye size={20} className="text-[#B7A486]" />
          </motion.button>
        )}

        {/* Controls hint */}
        <div className="absolute bottom-4 right-4 pointer-events-none">
          <div className="text-[10px] text-[#FFE9C5]/30 text-right">
            <p>Glissez pour deplacer</p>
            <p>Molette pour zoomer</p>
            <p>Cliquez un lieu pour zoomer</p>
          </div>
        </div>

        {/* Back */}
        <a href="/"
          className="absolute top-20 left-4 pointer-events-auto glass-card px-4 py-2 flex items-center gap-2 hover:bg-[#B7A486]/10 transition-colors"
          data-testid="back-btn">
          <ArrowLeft size={16} className="text-[#B7A486]" />
          <span className="text-sm text-[#FFE9C5]">Retour</span>
        </a>
      </div>
    </div>
  );
};

export default LosSantosMapPage;
