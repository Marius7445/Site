import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin, Eye, X,
  Compass as CompassIcon,
  CaretUp, CaretDown, CaretLeft, CaretRight,
  Question, ArrowLeft
} from '@phosphor-icons/react';

// =============== DATA ===============
const VIEWPOINTS = [
  { id: 0, name: 'Downtown LS', pos: [0, 30, 20], lookAt: [0, 0, 0], desc: 'Le coeur de Los Santos', zone: 'downtown', connections: [1, 3, 4] },
  { id: 1, name: 'Vinewood Blvd', pos: [0, 25, -15], lookAt: [0, 0, -28], desc: 'Boulevard des stars', zone: 'vinewood', connections: [0, 2] },
  { id: 2, name: 'Vinewood Hills', pos: [5, 20, -40], lookAt: [0, 0, -50], desc: 'Quartier residentiel chic', zone: 'residential', connections: [1] },
  { id: 3, name: 'Vespucci Beach', pos: [-20, 22, 15], lookAt: [-30, 0, 0], desc: 'La plage de Vespucci', zone: 'beach', connections: [0, 6] },
  { id: 4, name: 'Little Seoul', pos: [22, 22, 15], lookAt: [30, 0, 0], desc: 'Quartier neons et street food', zone: 'commercial', connections: [0, 5] },
  { id: 5, name: 'Port Industrial', pos: [22, 18, 38], lookAt: [30, 0, 30], desc: 'Zone portuaire industrielle', zone: 'industrial', connections: [4, 7] },
  { id: 6, name: 'Del Perro Pier', pos: [-22, 18, 38], lookAt: [-30, 0, 30], desc: 'La jetee et attractions', zone: 'beach', connections: [3, 7] },
  { id: 7, name: 'LSIA Airport', pos: [5, 25, 55], lookAt: [0, 0, 45], desc: 'Aeroport International LS', zone: 'airport', connections: [5, 6] },
];

const ZONE_COLORS = {
  downtown: '#ff1493', vinewood: '#ff69b4', residential: '#88ff88',
  beach: '#00bfff', commercial: '#ff4444', industrial: '#ffaa00', airport: '#00ff88',
};

// =============== 3D COMPONENTS (using React.createElement) ===============

function SceneSetup() {
  var ctx = useThree();
  useEffect(function() {
    ctx.scene.background = new THREE.Color('#070b14');
    ctx.scene.fog = new THREE.Fog('#070b14', 50, 140);
    ctx.gl.toneMapping = THREE.ACESFilmicToneMapping;
    ctx.gl.toneMappingExposure = 1.0;
  }, [ctx.scene, ctx.gl]);
  return null;
}

function CameraCtrl(props) {
  var cam = useThree().camera;
  var anim = useRef(false);
  var sP = useRef(new THREE.Vector3());
  var eP = useRef(new THREE.Vector3());
  var prog = useRef(0);
  var rotX = useRef(0), rotY = useRef(0);
  var baseLk = useRef(new THREE.Vector3(0,0,0));

  useEffect(function() {
    cam.position.set(VIEWPOINTS[0].pos[0], VIEWPOINTS[0].pos[1], VIEWPOINTS[0].pos[2]);
    baseLk.current.set(VIEWPOINTS[0].lookAt[0], VIEWPOINTS[0].lookAt[1], VIEWPOINTS[0].lookAt[2]);
    cam.lookAt(baseLk.current);
  }, [cam]);

  useEffect(function() {
    if (props.tPos && props.tLk) {
      sP.current.copy(cam.position);
      eP.current.set(props.tPos[0], props.tPos[1], props.tPos[2]);
      prog.current = 0;
      anim.current = true;
      rotX.current = 0; rotY.current = 0;
    }
  }, [props.tPos, props.tLk, cam]);

  useFrame(function(st, dt) {
    if (anim.current) {
      prog.current = Math.min(1, prog.current + dt * 1.5);
      var t = 1 - Math.pow(1 - prog.current, 3);
      cam.position.lerpVectors(sP.current, eP.current, t);
      var tLk = new THREE.Vector3(props.tLk[0], props.tLk[1], props.tLk[2]);
      var cLk = new THREE.Vector3().lerpVectors(baseLk.current, tLk, t);
      cam.lookAt(cLk);
      if (prog.current >= 1) {
        baseLk.current.copy(tLk);
        anim.current = false;
        if (props.done) props.done();
      }
    } else {
      if (props.dd) {
        rotX.current += props.dd.x * 0.003;
        rotY.current = Math.max(-0.5, Math.min(0.5, rotY.current + props.dd.y * 0.003));
      }
      var lk = baseLk.current.clone();
      lk.x += Math.sin(rotX.current) * 30;
      lk.y += rotY.current * 30;
      lk.z += (Math.cos(rotX.current) - 1) * 30;
      cam.lookAt(lk);
    }
  });
  return null;
}

function City() {
  var buildings = useMemo(function() {
    var d = [], sr = function(s){ var x = Math.sin(s*127.1+311.7)*43758.5453; return x-Math.floor(x); };
    var G=6, B=12, S=4, SPAN=G*(B+S);
    for(var bx=0;bx<G;bx++){
      for(var bz=0;bz<G;bz++){
        var cx=bx*(B+S)-SPAN/2+B/2, cz=bz*(B+S)-SPAN/2+B/2;
        if(Math.abs(cx)<4||Math.abs(cz)<4) continue;
        var dist=Math.sqrt(cx*cx+cz*cz), seed=bx*137+bz*311;
        var n=1+Math.floor(sr(seed)*2);
        for(var b=0;b<n;b++){
          var s=seed*7+b*31;
          var maxH=dist<20?28:dist<35?14:dist<50?7:3;
          var h=2+sr(s)*maxH, w=(B/n)*(0.5+sr(s+1)*0.4), dd=B*(0.4+sr(s+2)*0.5);
          var ox=(b-(n-1)/2)*(B/n);
          var hue=210+sr(s+3)*30, sat=12+sr(s+4)*12, lit=22+sr(s+5)*18;
          d.push({
            p:[cx+ox,h/2,cz+(sr(s+6)-0.5)*2], s:[w,h,dd],
            c:'hsl('+hue+','+sat+'%,'+lit+'%)',
            e:dist<25?'hsl('+(hue+20)+',15%,'+(8+sr(s+7)*6)+'%)':'#000',
            ei:dist<25?0.25:0.05
          });
        }
      }
    }
    return d;
  },[]);

  var neons = [
    [-15,8,-12,'#ff1493',3], [18,6,-6,'#00bfff',2.5],
    [-9,7,13,'#ff4444',2], [14,5,19,'#ffaa00',2.5],
    [-19,6,-21,'#ff69b4',2], [9,10,-9,'#00ff88',3.5]
  ];

  return React.createElement('group', null,
    // Ground
    React.createElement('mesh', {rotation:[-Math.PI/2,0,0], position:[0,-0.01,0]},
      React.createElement('planeGeometry', {args:[200,200]}),
      React.createElement('meshStandardMaterial', {color:'#141420', roughness:0.95})
    ),
    // Roads N-S
    React.createElement('mesh', {rotation:[-Math.PI/2,0,0], position:[0,0.01,0]},
      React.createElement('planeGeometry', {args:[5,140]}),
      React.createElement('meshStandardMaterial', {color:'#222230', roughness:0.85})
    ),
    // Roads E-W
    React.createElement('mesh', {rotation:[-Math.PI/2,0,0], position:[0,0.01,0]},
      React.createElement('planeGeometry', {args:[140,5]}),
      React.createElement('meshStandardMaterial', {color:'#222230', roughness:0.85})
    ),
    // Buildings
    buildings.map(function(b,i){
      return React.createElement('mesh', {key:'b'+i, position:b.p},
        React.createElement('boxGeometry', {args:b.s}),
        React.createElement('meshStandardMaterial', {color:b.c, emissive:b.e, emissiveIntensity:b.ei, roughness:0.7, metalness:0.2})
      );
    }),
    // Neon signs (only meshBasicMaterial - no expensive lights)
    neons.map(function(s,i){
      return React.createElement('mesh', {key:'n'+i, position:[s[0],s[1],s[2]]},
        React.createElement('boxGeometry', {args:[s[4],0.8,0.15]}),
        React.createElement('meshBasicMaterial', {color:s[3]})
      );
    }),
    // Only 4 strategic point lights instead of 40+
    React.createElement('pointLight', {position:[0,12,0], color:'#ffd700', intensity:3, distance:40, decay:2}),
    React.createElement('pointLight', {position:[-30,10,0], color:'#00bfff', intensity:2, distance:35, decay:2}),
    React.createElement('pointLight', {position:[30,10,0], color:'#ff4444', intensity:2, distance:35, decay:2}),
    React.createElement('pointLight', {position:[0,10,40], color:'#ffaa00', intensity:2, distance:35, decay:2})
  );
}

function NavCones(props) {
  var grp = useRef();
  useFrame(function(st){ if(grp.current) grp.current.children.forEach(function(c,i){ c.position.y=0.8+Math.sin(st.clock.elapsedTime*2.5+i)*0.3; }); });
  if(props.mv) return null;
  var fLk = props.cur.lookAt;
  return React.createElement('group', {ref:grp},
    props.conns.map(function(cn){
      var tLk=cn.lookAt, dx=tLk[0]-fLk[0], dz=tLk[2]-fLk[2], len=Math.sqrt(dx*dx+dz*dz);
      return React.createElement('group', {key:cn.id, position:[fLk[0]+(dx/len)*8,0.8,fLk[2]+(dz/len)*8], rotation:[0,Math.atan2(dx/len,dz/len),0]},
        React.createElement('mesh', {onClick:function(e){e.stopPropagation();props.nav(cn.id);}},
          React.createElement('coneGeometry', {args:[1,2,4]}),
          React.createElement('meshBasicMaterial', {color:'#B7A486', transparent:true, opacity:0.75})
        )
      );
    })
  );
}

function VPMarkers(props) {
  var grp = useRef();
  useFrame(function(st){ if(grp.current) grp.current.children.forEach(function(c,i){ c.position.y=15+Math.sin(st.clock.elapsedTime*1.5+i*2)*0.6; }); });
  var filtered = props.vps.filter(function(v){return v.id!==props.cid;});
  return React.createElement('group', {ref:grp},
    filtered.map(function(vp){
      var col = ZONE_COLORS[vp.zone]||'#B7A486';
      return React.createElement('group', {key:vp.id, position:[vp.lookAt[0],15,vp.lookAt[2]]},
        React.createElement('mesh', {onClick:function(e){e.stopPropagation();props.nav(vp.id);}},
          React.createElement('sphereGeometry', {args:[1.2,12,12]}),
          React.createElement('meshBasicMaterial', {color:col, transparent:true, opacity:0.6})
        )
      );
    })
  );
}

function ThreeScene(props) {
  return React.createElement(React.Fragment, null,
    React.createElement(SceneSetup),
    React.createElement('ambientLight', {intensity:0.6, color:'#8899cc'}),
    React.createElement('directionalLight', {position:[50,80,-30], intensity:0.8, color:'#aabbee'}),
    React.createElement('hemisphereLight', {intensity:0.35, groundColor:'#1a1a2e', color:'#334466'}),
    React.createElement(City),
    React.createElement(VPMarkers, {vps:VIEWPOINTS, cid:props.cid, nav:props.nav}),
    React.createElement(NavCones, {cur:props.cur, conns:props.conns, nav:props.nav, mv:props.mv}),
    React.createElement(CameraCtrl, {tPos:props.aT?props.aT.pos:null, tLk:props.aT?props.aT.lookAt:null, done:props.done, dd:props.dd})
  );
}

// =============== MINIMAP ===============
function Minimap(props) {
  var canvasRef = useRef(null);
  useEffect(function() {
    var c = canvasRef.current; if(!c) return;
    var ctx = c.getContext('2d'), w=c.width, h=c.height, sc=80;
    ctx.fillStyle='#0a0e1a'; ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='rgba(183,164,134,0.06)'; ctx.lineWidth=0.5;
    for(var i=0;i<w;i+=20){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,h);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(w,i);ctx.stroke();}
    ctx.strokeStyle='rgba(183,164,134,0.15)'; ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(w/2,0);ctx.lineTo(w/2,h);ctx.stroke();
    ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();
    ctx.strokeStyle='rgba(183,164,134,0.12)'; ctx.lineWidth=1;
    props.vps.forEach(function(vp){vp.connections.forEach(function(ci){
      var t=props.vps.find(function(v){return v.id===ci;});
      if(t&&t.id>vp.id){ctx.beginPath();ctx.moveTo((vp.lookAt[0]/sc+0.5)*w,(vp.lookAt[2]/sc+0.5)*h);ctx.lineTo((t.lookAt[0]/sc+0.5)*w,(t.lookAt[2]/sc+0.5)*h);ctx.stroke();}
    });});
    props.vps.forEach(function(vp){
      var x=(vp.lookAt[0]/sc+0.5)*w,y=(vp.lookAt[2]/sc+0.5)*h,act=vp.id===props.cid,col=ZONE_COLORS[vp.zone]||'#B7A486';
      if(act){ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.fillStyle=col+'33';ctx.fill();ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fillStyle=col;ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.stroke();}
      else{ctx.beginPath();ctx.arc(x,y,3.5,0,Math.PI*2);ctx.fillStyle=col+'99';ctx.fill();}
    });
  }, [props.vps, props.cid]);
  var handleClick = function(e){
    var c=canvasRef.current,rect=c.getBoundingClientRect(),mx=(e.clientX-rect.left)*(c.width/rect.width),my=(e.clientY-rect.top)*(c.height/rect.height);
    props.vps.forEach(function(vp){var x=(vp.lookAt[0]/80+0.5)*c.width,y=(vp.lookAt[2]/80+0.5)*c.height;if(Math.sqrt(Math.pow(mx-x,2)+Math.pow(my-y,2))<14) props.sel(vp.id);});
  };
  return React.createElement('canvas', {ref:canvasRef,width:200,height:200,onClick:handleClick,className:'rounded-xl border border-[#B7A486]/20 cursor-pointer','data-testid':'minimap-canvas'});
}

// =============== MAIN PAGE ===============
const LosSantosMapPage = () => {
  const [curVP, setCurVP] = useState(0);
  const [animTarget, setAnimTarget] = useState(null);
  const [showCtrls, setShowCtrls] = useState(true);
  const [showPanel, setShowPanel] = useState(true);
  const [moving, setMoving] = useState(false);
  const [dd, setDd] = useState(null);
  const dragRef = useRef(false);
  const lastM = useRef({x:0,y:0});

  const cur = VIEWPOINTS[curVP];
  const conns = cur.connections.map(id => VIEWPOINTS[id]);

  const nav = useCallback((id) => {
    if (moving || id === curVP) return;
    setMoving(true);
    setAnimTarget({pos:[...VIEWPOINTS[id].pos],lookAt:[...VIEWPOINTS[id].lookAt]});
    setCurVP(id);
  }, [moving, curVP]);

  const done = useCallback(() => { setMoving(false); setAnimTarget(null); }, []);

  const mDown = (e) => { dragRef.current = true; lastM.current = {x:e.clientX,y:e.clientY}; };
  const mMove = (e) => { if(!dragRef.current) return; setDd({x:e.clientX-lastM.current.x,y:e.clientY-lastM.current.y}); lastM.current={x:e.clientX,y:e.clientY}; };
  const mUp = () => { dragRef.current=false; setDd(null); };

  useEffect(() => {
    const handleKey = (e) => {
      if(moving) return; const lk=cur.lookAt; let tid;
      if(e.key==='ArrowUp'||e.key==='w') tid=cur.connections.find(id=>VIEWPOINTS[id].lookAt[2]<lk[2]);
      else if(e.key==='ArrowDown'||e.key==='s') tid=cur.connections.find(id=>VIEWPOINTS[id].lookAt[2]>lk[2]);
      else if(e.key==='ArrowLeft'||e.key==='a') tid=cur.connections.find(id=>VIEWPOINTS[id].lookAt[0]<lk[0]);
      else if(e.key==='ArrowRight'||e.key==='d') tid=cur.connections.find(id=>VIEWPOINTS[id].lookAt[0]>lk[0]);
      if(tid!==undefined) nav(tid);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [curVP, moving, cur, nav]);

  useEffect(() => { const t = setTimeout(()=>setShowCtrls(false),6000); return ()=>clearTimeout(t); }, []);

  const getC = (dir) => conns.find(c => {
    const cl=c.lookAt,lk=cur.lookAt;
    if(dir==='up') return cl[2]<lk[2]; if(dir==='down') return cl[2]>lk[2];
    if(dir==='left') return cl[0]<lk[0]; if(dir==='right') return cl[0]>lk[0];
    return false;
  });

  return (
    <div className="fixed inset-0 z-30 bg-[#050A11]" data-testid="los-santos-map-page"
      onMouseDown={mDown} onMouseMove={mMove} onMouseUp={mUp} onMouseLeave={mUp}
      style={{cursor:dragRef.current?'grabbing':'grab'}}>

      <Canvas camera={{position:[0,30,20],fov:65,near:0.5,far:300}} gl={{antialias:true,powerPreference:'high-performance'}} dpr={[1,1.5]}>
        <ThreeScene cid={curVP} cur={cur} conns={conns} nav={nav} mv={moving} aT={animTarget} done={done} dd={dd} />
      </Canvas>

      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-20 left-0 right-0 flex justify-center">
          <AnimatePresence mode="wait">
            <motion.div key={curVP} initial={{opacity:0,y:-20}} animate={{opacity:1,y:0}} exit={{opacity:0,y:20}}
              className="glass-card px-6 py-3 pointer-events-auto" data-testid="location-name">
              <div className="flex items-center gap-3">
                <MapPin size={20} className="text-[#B7A486]" weight="fill" />
                <div>
                  <h2 className="font-heading font-bold text-[#FFE9C5] text-lg">{cur.name}</h2>
                  <p className="text-xs text-[#FFE9C5]/50">{cur.desc}</p>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="absolute top-24 right-4 pointer-events-auto" data-testid="minimap-container">
          <div className="glass-card p-2">
            <Minimap vps={VIEWPOINTS} cid={curVP} sel={nav} />
            <p className="text-[10px] text-[#FFE9C5]/40 text-center mt-1">Cliquez pour naviguer</p>
          </div>
        </div>

        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 pointer-events-auto" data-testid="nav-controls">
          <div className="flex flex-col items-center gap-2">
            {getC('up')&&<motion.button whileHover={{scale:1.1}} whileTap={{scale:0.9}} onClick={()=>nav(getC('up').id)} className="w-12 h-12 rounded-xl glass flex items-center justify-center hover:bg-[#B7A486]/20 transition-colors" data-testid="nav-up"><CaretUp size={24} className="text-[#B7A486]" weight="bold"/></motion.button>}
            <div className="flex gap-2">
              {getC('left')&&<motion.button whileHover={{scale:1.1}} whileTap={{scale:0.9}} onClick={()=>nav(getC('left').id)} className="w-12 h-12 rounded-xl glass flex items-center justify-center hover:bg-[#B7A486]/20 transition-colors" data-testid="nav-left"><CaretLeft size={24} className="text-[#B7A486]" weight="bold"/></motion.button>}
              <div className="w-12 h-12 rounded-xl glass flex items-center justify-center"><CompassIcon size={20} className="text-[#FFE9C5]/40"/></div>
              {getC('right')&&<motion.button whileHover={{scale:1.1}} whileTap={{scale:0.9}} onClick={()=>nav(getC('right').id)} className="w-12 h-12 rounded-xl glass flex items-center justify-center hover:bg-[#B7A486]/20 transition-colors" data-testid="nav-right"><CaretRight size={24} className="text-[#B7A486]" weight="bold"/></motion.button>}
            </div>
            {getC('down')&&<motion.button whileHover={{scale:1.1}} whileTap={{scale:0.9}} onClick={()=>nav(getC('down').id)} className="w-12 h-12 rounded-xl glass flex items-center justify-center hover:bg-[#B7A486]/20 transition-colors" data-testid="nav-down"><CaretDown size={24} className="text-[#B7A486]" weight="bold"/></motion.button>}
          </div>
        </div>

        <AnimatePresence>
          {showPanel&&<motion.div initial={{opacity:0,x:-20}} animate={{opacity:1,x:0}} exit={{opacity:0,x:-20}} className="absolute bottom-8 left-4 pointer-events-auto" data-testid="location-panel">
            <div className="glass-card p-4 w-64">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-heading font-semibold text-sm text-[#FFE9C5]">Destinations</h3>
                <button onClick={()=>setShowPanel(false)} className="text-[#FFE9C5]/40 hover:text-[#FFE9C5]"><X size={14}/></button>
              </div>
              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {VIEWPOINTS.map(vp=>(
                  <button key={vp.id} onClick={()=>nav(vp.id)} disabled={moving} data-testid={'dest-'+vp.id}
                    className={'w-full text-left px-3 py-2 rounded-lg transition-all text-sm '+(vp.id===curVP?'bg-[#B7A486]/15 text-[#B7A486] border border-[#B7A486]/30':'text-[#FFE9C5]/70 hover:bg-[#B7A486]/5 hover:text-[#FFE9C5] border border-transparent')}>
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{backgroundColor:ZONE_COLORS[vp.zone]||'#B7A486'}}/>
                      <span className="font-medium truncate">{vp.name}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>}
        </AnimatePresence>

        {!showPanel&&<motion.button initial={{opacity:0}} animate={{opacity:1}} onClick={()=>setShowPanel(true)} className="absolute bottom-8 left-4 pointer-events-auto glass-card p-3 hover:bg-[#B7A486]/10 transition-colors"><Eye size={20} className="text-[#B7A486]"/></motion.button>}

        <AnimatePresence>
          {showCtrls&&<motion.div initial={{opacity:0,y:20}} animate={{opacity:1,y:0}} exit={{opacity:0,y:20}} className="absolute bottom-28 left-1/2 -translate-x-1/2">
            <div className="glass-card px-5 py-3">
              <div className="flex items-center gap-4 text-xs text-[#FFE9C5]/60">
                <div className="flex items-center gap-1.5"><Question size={14} className="text-[#B7A486]"/><span>Glissez pour regarder</span></div>
                <div className="w-px h-3 bg-[#B7A486]/20"/>
                <div className="flex items-center gap-1.5"><span className="px-1.5 py-0.5 rounded bg-[#B7A486]/10 text-[#B7A486] font-mono">WASD</span><span>ou fleches pour naviguer</span></div>
              </div>
            </div>
          </motion.div>}
        </AnimatePresence>

        <a href="/" className="absolute top-20 left-4 pointer-events-auto glass-card px-4 py-2 flex items-center gap-2 hover:bg-[#B7A486]/10 transition-colors" data-testid="back-btn">
          <ArrowLeft size={16} className="text-[#B7A486]"/><span className="text-sm text-[#FFE9C5]">Retour</span>
        </a>
      </div>
    </div>
  );
};

export default LosSantosMapPage;
