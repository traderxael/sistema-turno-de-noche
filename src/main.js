import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import './style.css';

const ASSET = (path) => `${import.meta.env.BASE_URL}${path}`;
const canvas = document.getElementById('game-canvas');
const loading = document.getElementById('loading');
const loadingText = document.getElementById('loading-text');
const hpFill = document.getElementById('hp-fill');
const hpText = document.getElementById('hp-text');
const xpFill = document.getElementById('xp-fill');
const levelLabel = document.getElementById('level-label');
const dashLabel = document.getElementById('dash-label');
const questTitle = document.getElementById('quest-title');
const questDetail = document.getElementById('quest-detail');
const systemMessage = document.getElementById('system-message');
const prompt = document.getElementById('prompt');
const promptText = document.getElementById('prompt-text');
const dialogueEl = document.getElementById('dialogue');
const dialogueSpeaker = document.getElementById('dialogue-speaker');
const dialogueText = document.getElementById('dialogue-text');
const levelupEl = document.getElementById('levelup');
const upgradeOptions = document.getElementById('upgrade-options');
const kiFill = document.getElementById('ki-fill');
const kiText = document.getElementById('ki-text');
const skillBar = document.getElementById('skill-bar');
const walletLabel = document.getElementById('wallet-label');
const shopEl = document.getElementById('shop');
const shopTitle = document.getElementById('shop-title');
const shopRole = document.getElementById('shop-role');
const shopCoins = document.getElementById('shop-coins');
const shopInventory = document.getElementById('shop-inventory');
const shopItems = document.getElementById('shop-items');
const shopCloseBtn = document.getElementById('shop-close');
const inventoryEl = document.getElementById('inventory');
const inventoryGrid = document.getElementById('inventory-grid');
const inventoryDetail = document.getElementById('inventory-detail');
const inventoryStats = document.getElementById('inventory-stats');
const inventoryWallet = document.getElementById('inventory-wallet');
const inventoryHp = document.getElementById('inventory-hp');
const inventoryCloseBtn = document.getElementById('inventory-close');
const inventoryButton = document.getElementById('inventory-button');

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const rand = (a, b) => a + Math.random() * (b - a);
const SAVE_KEY = 'sistema-turno-noche-3d-slice-v1';

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050914);
scene.fog = new THREE.FogExp2(0x0a1026, 0.018);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 17, 27);

const state = {
  mode: 'loading', // loading | play | dialogue | levelup | shop
  time: 0,
  shake: 0,
  hitStop: 0,
  msgTimer: 0,
  questStage: 0,
  shadowsDefeated: 0,
  fragmentTaken: false,
  pendingLevelUps: 0,
  marketTimer: 0,
  marketMinute: 0,
  metBruno: false
};

const player = {
  group: new THREE.Group(),
  pos: new THREE.Vector3(0, 0, 9),
  vel: new THREE.Vector3(),
  angle: Math.PI,
  radius: 0.42,
  hp: 100,
  maxHp: 100,
  level: 1,
  xp: 0,
  xpNext: 30,
  speedMul: 1,
  damageBonus: 0,
  attackCd: 0,
  combo: 0,
  comboTimer: 0,
  dashTime: 0,
  dashCd: 0,
  dashDir: new THREE.Vector3(0, 0, -1),
  invuln: 0,
  hasDash: false,
  lifesteal: 0,
  invulnBonus: 0,
  ki: 60,
  kiMax: 60,
  skills: {
    corte: { unlocked: true, level: 1, cd: 0 },
    palma: { unlocked: false, level: 1, cd: 0 },
    paso: { unlocked: false, level: 1, cd: 0 },
    espadas: { unlocked: false, level: 1, cd: 0 }
  },
  coins: 30,
  inventory: { potion: 0, bread: 1, kiPill: 1, essence: 0 },
  walkPhase: 0
};
player.group.position.copy(player.pos);

const colliders = [];
const enemies = [];
const orbs = [];
const projectiles = [];
const skillEffects = [];
const particles = [];
const floatTexts = [];
const npcs = [];
const updatables = [];

const ITEM_DEFS = {
  potion: { name: 'Poción lunar', icon: '🧪', heal: 45, desc: 'Cura 45 de vida · Q' },
  bread: { name: 'Pan de ceniza', icon: '🍞', heal: 25, desc: 'Cura 25 de vida · F' },
  kiPill: { name: 'Píldora de Ki', icon: '💊', ki: 55, desc: 'Restaura 55 Ki · H' },
  essence: { name: 'Esencia de sombra', icon: '◆', heal: 0, desc: 'Vendela a Tomás u Ulises' }
};
const STOCK_CAPS = { tomasPotion: 4, tomasBread: 5, tomasPill: 3, nievesBread: 7, nievesPotion: 2, ulisesPotion: 2, ulisesPill: 2 };
let shopStock = { ...STOCK_CAPS };
let shopLevels = { blade: 0, boots: 0, guard: 0, vitality: 0 };
let currentShopNpc = null;
let plazaCat = null;
let inventorySelected = 0;
let inventoryEntriesCache = [];

const input = { keys: new Set(), attackQueued: false, dashQueued: false, interactQueued: false };
let dialogue = null;
let levelOptions = [];
let audioCtx = null;
let muted = false;
let cameraShake = new THREE.Vector3();

function showSystemMessage(text, duration = 3.6) {
  systemMessage.textContent = text;
  systemMessage.classList.add('show');
  state.msgTimer = duration;
}

function playTone(freq, dur = 0.08, type = 'square', vol = 0.12, slide = 0) {
  if (!audioCtx || muted) return;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function playNoise(dur = 0.08, vol = 0.12, freq = 900) {
  if (!audioCtx || muted) return;
  const len = Math.floor(audioCtx.sampleRate * dur);
  const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  src.connect(filter).connect(gain).connect(audioCtx.destination);
  src.start();
}

function ensureAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    const master = audioCtx.createGain();
    master.gain.value = 0.35;
    master.connect(audioCtx.destination);
    audioCtx._destination = master;
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
}
const sfx = {
  swing() { playNoise(0.07, 0.16, 1800); },
  hit() { playTone(160, 0.08, 'square', 0.18, -90); playNoise(0.05, 0.12, 700); },
  hurt() { playTone(120, 0.13, 'sawtooth', 0.2, -60); },
  dash() { playNoise(0.15, 0.14, 520); },
  pickup() { playTone(660, 0.07, 'sine', 0.14); setTimeout(() => playTone(990, 0.09, 'sine', 0.12), 55); },
  heal() { [392, 523, 659].forEach((f, i) => setTimeout(() => playTone(f, 0.12, 'sine', 0.14), i * 65)); },
  coin() { playTone(880, 0.06, 'triangle', 0.16); setTimeout(() => playTone(1318, 0.09, 'triangle', 0.13), 45); },
  levelup() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 0.16, 'triangle', 0.16), i * 90)); },
  talk() { playTone(430 + Math.random() * 90, 0.03, 'square', 0.05); }
};

function makeCobbleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#111827';
  g.fillRect(0, 0, 512, 512);
  const tile = 64;
  for (let y = 0; y < 512; y += tile) {
    for (let x = -tile; x < 512; x += tile) {
      const off = ((y / tile) % 2) ? tile / 2 : 0;
      const v = Math.random();
      g.fillStyle = v < 0.35 ? '#252b44' : v < 0.7 ? '#20263c' : '#2b2038';
      g.beginPath();
      g.roundRect(x + off + 3, y + 3, tile - 6, tile - 6, 10);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.05)';
      g.fillRect(x + off + 8, y + 7, tile - 18, 5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeGlowTexture(inner = 'rgba(255,190,110,0.9)', outer = 'rgba(255,140,60,0)') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, inner);
  grd.addColorStop(0.45, inner.replace(/[\d.]+\)$/, '0.28)'));
  grd.addColorStop(1, outer);
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: opts.roughness ?? 0.85, metalness: opts.metalness ?? 0.02, ...opts.extra });
}

function addCollider(x, z, r) {
  colliders.push({ x, z, r });
}

function resolveCollisions(pos, radius) {
  const maxR = 46;
  const len = Math.hypot(pos.x, pos.z);
  if (len > maxR) {
    pos.x *= maxR / len;
    pos.z *= maxR / len;
  }
  for (const col of colliders) {
    const dx = pos.x - col.x;
    const dz = pos.z - col.z;
    const d2 = dx * dx + dz * dz;
    const min = col.r + radius;
    if (d2 < min * min && d2 > 0.0001) {
      const d = Math.sqrt(d2);
      pos.x = col.x + (dx / d) * min;
      pos.z = col.z + (dz / d) * min;
    }
  }
}

function buildSky() {
  const skyGeo = new THREE.SphereGeometry(260, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {},
    vertexShader: `varying vec3 vPos; void main(){ vPos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vPos; void main(){ float h=normalize(vPos).y*0.5+0.5; vec3 top=vec3(0.008,0.012,0.045); vec3 mid=vec3(0.035,0.07,0.20); vec3 low=vec3(0.10,0.15,0.34); vec3 c=mix(low,mid,smoothstep(0.0,0.45,h)); c=mix(c,top,smoothstep(0.45,1.0,h)); gl_FragColor=vec4(c,1.0); }`
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  const starGeo = new THREE.BufferGeometry();
  const pts = [];
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * Math.PI * 2;
    const y = rand(28, 190);
    const r = rand(170, 245);
    pts.push(Math.cos(a) * r, y, Math.sin(a) * r);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.35, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false }));
  scene.add(stars);

  const eclipse = new THREE.Group();
  eclipse.position.set(-30, 38, -118);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(8.5, 64), new THREE.MeshBasicMaterial({ color: 0x02030a, fog: false }));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(8.7, 0.35, 12, 80), new THREE.MeshBasicMaterial({ color: 0xff9a54, fog: false }));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeGlowTexture(), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  glow.scale.setScalar(54);
  eclipse.add(disc, rim, glow);
  scene.add(eclipse);

  const moon = new THREE.Group();
  moon.position.set(62, 48, -125);
  const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(5.4, 32, 16), new THREE.MeshStandardMaterial({ color: 0xc9d4f2, emissive: 0x93a8d8, emissiveIntensity: 0.45, roughness: 0.9 }));
  const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeGlowTexture('rgba(190,210,255,0.85)', 'rgba(150,180,255,0)'), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  moonGlow.scale.setScalar(34);
  moon.add(moonMesh, moonGlow);
  scene.add(moon);
}

function buildLights() {
  scene.add(new THREE.HemisphereLight(0x7f9cff, 0x1a1424, 0.85));
  const moonLight = new THREE.DirectionalLight(0xaec6ff, 1.65);
  moonLight.position.set(-24, 34, 12);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  moonLight.shadow.camera.left = -52;
  moonLight.shadow.camera.right = 52;
  moonLight.shadow.camera.top = 52;
  moonLight.shadow.camera.bottom = -52;
  moonLight.shadow.camera.far = 95;
  moonLight.shadow.bias = -0.00035;
  scene.add(moonLight, moonLight.target);

  const eclipseLight = new THREE.PointLight(0xff8c50, 260, 150, 1.8);
  eclipseLight.position.set(-22, 20, -58);
  scene.add(eclipseLight);
}

function buildGround() {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(118, 106, 1, 1),
    new THREE.MeshStandardMaterial({ map: makeCobbleTexture(), roughness: 0.92, metalness: 0.02 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const plazaRing = new THREE.Mesh(
    new THREE.RingGeometry(7.2, 8.1, 72),
    new THREE.MeshStandardMaterial({ color: 0x31375f, roughness: 0.8, emissive: 0x112244, emissiveIntensity: 0.35 })
  );
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.set(0, 0.025, -6);
  plazaRing.receiveShadow = true;
  scene.add(plazaRing);

  const outer = new THREE.Mesh(new THREE.CircleGeometry(52, 72), new THREE.MeshStandardMaterial({ color: 0x08101d, roughness: 1 }));
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = -0.04;
  scene.add(outer);
}

function roofPrism(width, depth, height, material) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(0, height);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geo.translate(0, 0, -depth / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createHouse(x, z, rotY, w = rand(7, 11), d = rand(6, 8), h = rand(4.8, 7.2), palette = 0) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;
  const wallColors = [0x2a3049, 0x332a42, 0x263747, 0x3a3040];
  const roofColors = [0x3d2d4d, 0x5a3636, 0x2f3d55, 0x4a3b2c];
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(wallColors[palette % wallColors.length], { roughness: 0.95 }));
  wall.position.y = h / 2;
  wall.castShadow = wall.receiveShadow = true;
  group.add(wall);

  const roof = roofPrism(w + 1.1, d + 1.0, rand(2.0, 3.0), mat(roofColors[palette % roofColors.length], { roughness: 0.9 }));
  roof.position.y = h;
  group.add(roof);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.1, 0.55), mat(0x4a3a3a));
  chimney.position.set(w * 0.28, h + 1.55, 0);
  chimney.castShadow = true;
  group.add(chimney);

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.0, 0.12), mat(0x17111f, { roughness: 0.9 }));
  door.position.set(0, 1.0, d / 2 + 0.06);
  group.add(door);

  const windowMat = new THREE.MeshStandardMaterial({ color: 0xffca7a, emissive: 0xffa64d, emissiveIntensity: 1.8, roughness: 0.4 });
  const darkMat = mat(0x101625, { roughness: 0.6 });
  const cols = Math.max(2, Math.floor(w / 2.4));
  for (let i = 0; i < cols; i++) {
    const wx = -w / 2 + (i + 0.5) * (w / cols);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.0, 0.08), Math.random() > 0.32 ? windowMat : darkMat);
    win.position.set(wx, h * 0.62, d / 2 + 0.05);
    group.add(win);
    const win2 = win.clone();
    win2.position.y = h * 0.28;
    if (Math.abs(wx) > 0.8) group.add(win2);
  }
  scene.add(group);
  addCollider(x, z, Math.max(w, d) * 0.62);
  return group;
}

function createLantern(x, z, withLight = true) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.1, 8), mat(0x141826, { metalness: 0.35, roughness: 0.55 }));
  pole.position.y = 1.55;
  pole.castShadow = true;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.42), new THREE.MeshStandardMaterial({ color: 0xffd09a, emissive: 0xffab4a, emissiveIntensity: 2.4, roughness: 0.4 }));
  head.position.y = 3.25;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.34, 4), mat(0x1d2233, { metalness: 0.3 }));
  cap.position.y = 3.68;
  cap.rotation.y = Math.PI / 4;
  group.add(pole, head, cap);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeGlowTexture(), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.setScalar(2.8);
  glow.position.y = 3.25;
  group.add(glow);
  if (withLight) {
    const light = new THREE.PointLight(0xffb45e, 26, 15, 1.9);
    light.position.y = 3.25;
    group.add(light);
  }
  scene.add(group);
  addCollider(x, z, 0.32);
}

function createTree(x, z, s = 1) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.scale.setScalar(s);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 1.8, 8), mat(0x241610, { roughness: 1 }));
  trunk.position.y = 0.9;
  trunk.castShadow = true;
  group.add(trunk);
  const leafMat = mat(0x14352f, { roughness: 1 });
  const leafMat2 = mat(0x1d4a3d, { roughness: 1 });
  [[0, 2.7, 0, 1.35], [-0.85, 2.2, 0.2, 0.95], [0.8, 2.25, -0.15, 1.0]].forEach(([lx, ly, lz, r], i) => {
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), i ? leafMat2 : leafMat);
    blob.position.set(lx, ly, lz);
    blob.castShadow = true;
    group.add(blob);
  });
  scene.add(group);
  addCollider(x, z, 0.45 * s);
}

function createCrate(x, z, rot = 0) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rot;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.0, 1.15), mat(0x4a3421, { roughness: 0.95 }));
  body.position.y = 0.5;
  body.castShadow = body.receiveShadow = true;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 0.92), mat(0x3a2819, { roughness: 0.95 }));
  lid.position.y = 1.32;
  lid.rotation.y = 0.35;
  lid.castShadow = true;
  group.add(body, lid);
  scene.add(group);
  addCollider(x, z, 0.78);
}

function createBarrels(x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  [[0, 0], [0.75, 0.2]].forEach(([bx, bz]) => {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 1.05, 14), mat(0x543722, { roughness: 0.9 }));
    barrel.position.set(bx, 0.53, bz);
    barrel.castShadow = barrel.receiveShadow = true;
    group.add(barrel);
  });
  scene.add(group);
  addCollider(x, z, 0.85);
}

function createBench(x, z, rotY = 0) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.55), mat(0x4a3421, { roughness: 0.95 }));
  seat.position.y = 0.48;
  seat.castShadow = seat.receiveShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 0.12), mat(0x3a2819, { roughness: 0.95 }));
  back.position.set(0, 0.82, -0.26);
  back.castShadow = true;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.5), mat(0x241a12));
  legL.position.set(-0.8, 0.24, 0);
  const legR = legL.clone();
  legR.position.x = 0.8;
  group.add(seat, back, legL, legR);
  scene.add(group);
  addCollider(x, z, 0.85);
}

function createMarketStall(x, z, rotY, colorA = 0x8a4a3a, colorB = 0xd9a35e, goodsColor = 0xffca7a) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.95, 1.15), mat(0x3a2a1c, { roughness: 0.95 }));
  counter.position.y = 0.48;
  counter.castShadow = counter.receiveShadow = true;
  group.add(counter);
  const top = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.12, 1.35), mat(0x54402a, { roughness: 0.9 }));
  top.position.y = 1.0;
  top.castShadow = true;
  group.add(top);
  [-1.45, 1.45].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.7, 8), mat(0x241a12));
    post.position.set(px, 1.35, -0.45);
    post.castShadow = true;
    group.add(post);
  });
  for (let i = 0; i < 6; i++) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.08, 1.9), mat(i % 2 ? colorA : colorB, { roughness: 0.85 }));
    stripe.position.set(-1.48 + i * 0.59, 2.62, 0.08);
    stripe.rotation.x = 0.22;
    stripe.castShadow = true;
    group.add(stripe);
  }
  const goodsMat = new THREE.MeshStandardMaterial({ color: goodsColor, emissive: goodsColor, emissiveIntensity: 0.35, roughness: 0.55 });
  for (let i = 0; i < 7; i++) {
    const item = new THREE.Mesh(new THREE.SphereGeometry(rand(0.13, 0.22), 10, 8), goodsMat);
    item.position.set(rand(-1.35, 1.35), 1.18, rand(-0.32, 0.38));
    item.castShadow = true;
    group.add(item);
  }
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.55, 0.72), mat(0x4a3421, { roughness: 0.95 }));
  crate.position.set(1.85, 0.28, 0.25);
  crate.castShadow = crate.receiveShadow = true;
  group.add(crate);
  scene.add(group);
  addCollider(x, z, 1.35);
  return group;
}

function buildFountain() {
  const group = new THREE.Group();
  group.position.set(0, 0, -6);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.35, 4.7, 0.85, 40), mat(0x303650, { roughness: 0.72 }));
  basin.position.y = 0.43;
  basin.castShadow = basin.receiveShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.22, 12, 64), mat(0x3d4668, { roughness: 0.65 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.88;
  rim.castShadow = true;
  const water = new THREE.Mesh(new THREE.CircleGeometry(3.85, 48), new THREE.MeshStandardMaterial({ color: 0x1c5b86, roughness: 0.18, metalness: 0.05, transparent: true, opacity: 0.86, emissive: 0x0b2f52, emissiveIntensity: 0.55 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.79;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 2.5, 16), mat(0x394262, { roughness: 0.7 }));
  pillar.position.y = 1.55;
  pillar.castShadow = true;
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 16), new THREE.MeshStandardMaterial({ color: 0x9fd0ff, emissive: 0x4a9eff, emissiveIntensity: 1.4, roughness: 0.25 }));
  orb.position.y = 3.05;
  group.add(basin, rim, water, pillar, orb);
  const light = new THREE.PointLight(0x7fb2ff, 38, 18, 1.8);
  light.position.set(0, 2.2, 0);
  group.add(light);

  const sprayGeo = new THREE.BufferGeometry();
  const sprayPts = [];
  for (let i = 0; i < 180; i++) sprayPts.push(0, 3.2, 0);
  sprayGeo.setAttribute('position', new THREE.Float32BufferAttribute(sprayPts, 3));
  const spray = new THREE.Points(sprayGeo, new THREE.PointsMaterial({ color: 0x9fd0ff, size: 0.11, transparent: true, opacity: 0.72 }));
  group.add(spray);
  updatables.push((t) => {
    const pos = spray.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const seed = i * 1.618;
      const a = seed * 6.2831;
      const life = (t * 0.85 + (i % 37) / 37) % 1;
      const r = life * 2.6;
      pos.setXYZ(i, Math.cos(a) * r, 3.15 + Math.sin(life * Math.PI) * 1.25 - life * life * 2.15, Math.sin(a) * r);
    }
    pos.needsUpdate = true;
    orb.position.y = 3.05 + Math.sin(t * 1.7) * 0.08;
  });
  scene.add(group);
  addCollider(0, -6, 4.55);
}

function buildPlaza() {
  buildGround();
  buildFountain();

  const houses = [
    [-30, -28, 0.65], [-16, -34, 0.25], [16, -34, -0.25], [30, -28, -0.65],
    [-38, -8, 1.25], [38, -8, -1.25], [-38, 14, 1.9], [38, 14, -1.9],
    [-24, 30, 2.75], [24, 30, -2.75], [-8, 38, Math.PI], [10, 38, Math.PI],
    [-18, -12, 1.05], [20, -16, -1.05]
  ];
  houses.forEach(([x, z, r], i) => createHouse(x, z, r, rand(7, 11), rand(6, 8.5), rand(5, 7.5), i));

  [[-12, -18], [12, -18], [-14, 6], [14, 6], [-8, 18], [9, 20]].forEach(([x, z], i) => createLantern(x, z, i % 2 === 0));
  [[-20, -2], [21, -3], [-19, 16], [20, 17], [-5, -25], [7, -26]].forEach(([x, z]) => createTree(x, z, rand(0.9, 1.25)));
  createCrate(-17, 2, 0.4); createCrate(18, 9, -0.3); createBarrels(16, -12); createBarrels(-15, -20);

  // puestos con vida comercial + bancos alrededor de la fuente
  createMarketStall(-10, 4, 1.05, 0x8a4a3a, 0xd9c9a8, 0xff9a6a);   // Tomás
  createMarketStall(10, 4, -1.05, 0x4a7a3a, 0xe8d9a0, 0xffca7a);   // Nieves (panadería)
  createMarketStall(12, -4, -1.5, 0x3a3f55, 0x8a8f9a, 0x9fd0ff);   // Ovidio (forja)
  createMarketStall(-11, -5, 1.5, 0x5a2a4a, 0xb26bff, 0xbfe0ff);  // Ulises (anticuario)
  createBench(0, 2.5, Math.PI);
  createBench(8, -12, -0.7);
  createBench(-8, -12, 0.7);

  // faroles flotantes
  for (let i = 0; i < 14; i++) {
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.28), new THREE.MeshStandardMaterial({ color: 0xffd09a, emissive: 0xffab4a, emissiveIntensity: 2.0 }));
    const a = Math.random() * Math.PI * 2;
    const r = rand(8, 34);
    lantern.position.set(Math.cos(a) * r, rand(2.5, 7.5), Math.sin(a) * r - 4);
    lantern.userData.baseY = lantern.position.y;
    lantern.userData.phase = Math.random() * 10;
    scene.add(lantern);
    updatables.push((t) => {
      lantern.position.y = lantern.userData.baseY + Math.sin(t * 0.9 + lantern.userData.phase) * 0.35;
      lantern.rotation.y = t * 0.35 + lantern.userData.phase;
    });
  }

  // Grieta al norte
  const rift = new THREE.Group();
  rift.position.set(0, 2.1, -40);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.18, 12, 64), new THREE.MeshStandardMaterial({ color: 0xb26bff, emissive: 0x7b2bff, emissiveIntensity: 2.2, roughness: 0.3 }));
  rim.scale.set(0.55, 1.45, 1);
  const core = new THREE.Mesh(new THREE.CircleGeometry(2.45, 48), new THREE.MeshBasicMaterial({ color: 0x05010d, transparent: true, opacity: 0.92 }));
  core.scale.set(0.55, 1.45, 1);
  const light = new THREE.PointLight(0xb26bff, 55, 24, 1.8);
  rift.add(rim, core, light);
  scene.add(rift);
  updatables.push((t) => {
    const s = 1 + Math.sin(t * 2.4) * 0.045;
    rim.scale.set(0.55 * s, 1.45 / s, 1);
    core.scale.copy(rim.scale);
    light.intensity = 48 + Math.sin(t * 5.1) * 10;
  });
  addCollider(0, -40, 2.2);
}

let avatarClips = new Map();
let bodyTemplate = null;
let hairTemplate = null;
let avatarScale = 1;
let avatarYOffset = 0;

function normalizeTemplates(body, hair) {
  body.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(body);
  const size = box.getSize(new THREE.Vector3());
  avatarScale = 1.72 / Math.max(0.001, size.y);
  avatarYOffset = -box.min.y * avatarScale;
  bodyTemplate = body;
  hairTemplate = hair;
}

function tintAvatar(root, colorHex) {
  const tint = new THREE.Color(colorHex);
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = false;
    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map((m) => { const c = m.clone(); if (c.color) c.color.multiply(tint); return c; });
    } else if (obj.material) {
      obj.material = obj.material.clone();
      if (obj.material.color) obj.material.color.multiply(tint);
    }
  });
}

function createAvatar({ hair = true, tint = 0xffffff } = {}) {
  const group = new THREE.Group();
  const rig = new THREE.Group();
  rig.scale.setScalar(avatarScale);
  rig.position.y = avatarYOffset;
  group.add(rig);

  const body = SkeletonUtils.clone(bodyTemplate);
  rig.add(body);
  tintAvatar(body, tint);
  const parts = [body];

  if (hair && hairTemplate) {
    const hairMesh = SkeletonUtils.clone(hairTemplate);
    rig.add(hairMesh);
    tintAvatar(hairMesh, 0xffffff);
    parts.push(hairMesh);
  }

  const avatar = { group, rig, parts, mixers: parts.map((p) => new THREE.AnimationMixer(p)), actions: new Map(), current: '' };
  group.userData.avatar = avatar;
  return avatar;
}

function playAvatarAnim(avatar, name, { fade = 0.14, loop = true } = {}) {
  if (!avatar || !avatarClips.has(name)) return false;
  if (avatar.current === name) return true;
  const clip = avatarClips.get(name);
  avatar.actions.forEach((action) => { if (action.isRunning()) action.fadeOut(fade); });
  avatar.actions.clear();
  avatar.mixers.forEach((mixer, idx) => {
    const action = mixer.clipAction(clip);
    action.enabled = true;
    action.reset();
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = !loop;
    action.fadeIn(fade);
    action.play();
    avatar.actions.set(idx, action);
  });
  avatar.current = name;
  return true;
}

function updateAvatarMixers(avatar, dt) {
  if (!avatar) return;
  for (const mixer of avatar.mixers) mixer.update(dt);
}

async function loadAvatars() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  loadingText.textContent = 'Cargando personajes CC0 de Quaternius…';
  const [bodyGltf, hairGltf, anim1, anim2] = await Promise.all([
    loader.loadAsync(ASSET('models/quaternius/female.glb')),
    loader.loadAsync(ASSET('models/quaternius/hair_long.glb')),
    loader.loadAsync(ASSET('models/quaternius/anim1.glb')),
    loader.loadAsync(ASSET('models/quaternius/anim2.glb'))
  ]);
  normalizeTemplates(bodyGltf.scene, hairGltf.scene);
  avatarClips = new Map();
  for (const clip of [...anim1.animations, ...anim2.animations]) avatarClips.set(clip.name, clip);
}

function createShadowEnemy(x, z, type = 'sombra') {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const robeMat = new THREE.MeshStandardMaterial({ color: type === 'acechador' ? 0x2a0f1e : 0x180b2b, roughness: 0.9, emissive: type === 'acechador' ? 0x330510 : 0x12051f, emissiveIntensity: 0.7 });
  const robe = new THREE.Mesh(new THREE.ConeGeometry(type === 'guardian' ? 0.95 : 0.62, type === 'guardian' ? 2.7 : 1.85, 18), robeMat);
  robe.position.y = type === 'guardian' ? 1.45 : 1.0;
  robe.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(type === 'guardian' ? 0.42 : 0.3, 18, 12), robeMat);
  head.position.y = type === 'guardian' ? 2.65 : 1.92;
  head.castShadow = true;
  const eyeMat = new THREE.MeshBasicMaterial({ color: type === 'acechador' ? 0xff5a7a : type === 'guardian' ? 0xffb35c : 0xb26bff });
  const eyeGeo = new THREE.SphereGeometry(0.045, 8, 6);
  const e1 = new THREE.Mesh(eyeGeo, eyeMat); e1.position.set(-0.11, head.position.y + 0.02, 0.28);
  const e2 = new THREE.Mesh(eyeGeo, eyeMat); e2.position.set(0.11, head.position.y + 0.02, 0.28);
  group.add(robe, head, e1, e2);

  const c = document.createElement('canvas'); c.width = 128; c.height = 18;
  const tex = new THREE.CanvasTexture(c);
  const bar = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  bar.scale.set(1.5, 0.22, 1);
  bar.position.y = type === 'guardian' ? 3.25 : 2.45;
  bar.renderOrder = 20;
  group.add(bar);

  const stats = {
    sombra: { hp: 42, speed: 2.15, dmg: 8, xp: 12, radius: 0.55 },
    acechador: { hp: 30, speed: 3.25, dmg: 10, xp: 14, radius: 0.48 },
    guardian: { hp: 150, speed: 1.55, dmg: 16, xp: 45, radius: 0.85 }
  }[type];
  const enemy = {
    group, type, home: new THREE.Vector3(x, 0, z), pos: group.position,
    hp: stats.hp, maxHp: stats.hp, speed: stats.speed, dmg: stats.dmg, xp: stats.xp, radius: stats.radius,
    state: 'idle', attackCd: 0, flash: 0, knock: new THREE.Vector3(), dead: false, phase: Math.random() * 10,
    barCanvas: c, barTex: tex, robeMat
  };
  drawEnemyBar(enemy);
  scene.add(group);
  enemies.push(enemy);
  return enemy;
}

function drawEnemyBar(enemy) {
  const g = enemy.barCanvas.getContext('2d');
  g.clearRect(0, 0, 128, 18);
  g.fillStyle = 'rgba(8,4,18,0.82)';
  g.fillRect(0, 5, 128, 8);
  g.fillStyle = enemy.type === 'acechador' ? '#ff5a7a' : enemy.type === 'guardian' ? '#ffb35c' : '#b26bff';
  g.fillRect(2, 7, 124 * clamp(enemy.hp / enemy.maxHp, 0, 1), 4);
  enemy.barTex.needsUpdate = true;
}

function spawnParticleBurst(pos, color = 0xb26bff, count = 14, speed = 3.2) {
  const geo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
  const material = new THREE.MeshBasicMaterial({ color, transparent: true });
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(geo, material.clone());
    mesh.position.copy(pos);
    mesh.position.y += rand(0.4, 1.6);
    const a = Math.random() * Math.PI * 2;
    particles.push({
      mesh,
      vel: new THREE.Vector3(Math.cos(a) * rand(0.4, speed), rand(1.2, 3.4), Math.sin(a) * rand(0.4, speed)),
      life: rand(0.35, 0.85), maxLife: 0.85, spin: rand(-8, 8)
    });
    scene.add(mesh);
  }
}

function spawnFloatText(worldPos, text, color = '#ffffff') {
  const el = document.createElement('div');
  el.textContent = text;
  el.style.cssText = `position:absolute;z-index:25;pointer-events:none;font-family:"Press Start 2P",monospace;font-size:11px;color:${color};text-shadow:0 2px 0 #000;transform:translate(-50%,-50%);`;
  document.getElementById('app').appendChild(el);
  floatTexts.push({ el, pos: worldPos.clone(), life: 0.85 });
}

function spawnOrb(pos, value) {
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10), new THREE.MeshStandardMaterial({ color: 0x9fd0ff, emissive: 0x4a9eff, emissiveIntensity: 2.2 }));
  orb.position.copy(pos);
  orb.position.y = 1.0;
  scene.add(orb);
  orbs.push({ mesh: orb, value, vel: new THREE.Vector3(rand(-1, 1), rand(2, 3), rand(-1, 1)), t: 0 });
}

const UPGRADES = [
  { icon: '✦', name: 'Filo Mejorado', desc: '+4 de daño', apply: () => { player.damageBonus += 4; } },
  { icon: '➤', name: 'Piernas Ligeras', desc: '+8% velocidad', apply: () => { player.speedMul *= 1.08; } },
  { icon: '♥', name: 'Corazón de Forja', desc: '+20 vida máx. y cura 20', apply: () => { player.maxHp += 20; player.hp = Math.min(player.maxHp, player.hp + 20); } },
  { icon: '◈', name: 'Alcance Sombrío', desc: '+18% daño al tercer golpe', apply: () => { player.damageBonus += 2; } },
  { icon: '❖', name: 'Sed de Tormenta', desc: '+12% robo de vida', apply: () => { player.lifesteal = Math.min(0.45, player.lifesteal + 0.12); } }
];

const SKILL_DEFS = {
  corte: { key: 'KeyZ', label: 'Z', name: 'Corte de Espada Qi', icon: '⚔', cost: 15, cd: 1.1, desc: 'Onda frontal penetrante' },
  palma: { key: 'KeyX', label: 'X', name: 'Palma Giratoria', icon: '✋', cost: 30, cd: 4, desc: 'AoE circular con empuje' },
  paso: { key: 'KeyC', label: 'C', name: 'Paso de Nubes', icon: '☁', cost: 20, cd: 3, desc: 'Blink corto de cultivador' },
  espadas: { key: 'KeyV', label: 'V', name: 'Lluvia de Espadas', icon: '🌧', cost: 70, cd: 22, desc: 'Nova final + ralentización' }
};
const SKILL_ORDER = ['corte', 'palma', 'paso', 'espadas'];

function realmInfo(level = player.level) {
  const realms = [
    { name: 'Templado Corporal', stages: 2 },
    { name: 'Apertura de Meridianos', stages: 2 },
    { name: 'Qi Condensado', stages: 3 },
    { name: 'Fundación', stages: 4 },
    { name: 'Núcleo Naciente', stages: 99 }
  ];
  let remaining = Math.max(1, level);
  let index = 0;
  while (index < realms.length - 1 && remaining > realms[index].stages) {
    remaining -= realms[index].stages;
    index++;
  }
  return {
    name: realms[index].name,
    stage: remaining,
    index,
    kiMax: 60 + (Math.max(1, level) - 1) * 10 + index * 15
  };
}

function syncKiMax(refill = 0) {
  const info = realmInfo();
  player.kiMax = info.kiMax;
  player.ki = clamp((player.ki ?? info.kiMax) + refill, 0, player.kiMax);
  return info;
}

function addKi(amount, announce = false, worldPos = null) {
  player.ki = clamp(player.ki + amount, 0, player.kiMax);
  if (announce) spawnFloatText(worldPos ? new THREE.Vector3(worldPos.x, 2.6, worldPos.z) : new THREE.Vector3(player.pos.x, 2.6, player.pos.z), `+${Math.round(amount)} Ki`, '#5eead4');
}

function useKiPill() {
  if (!(state.mode === 'play' || state.mode === 'inventory')) return false;
  if ((player.inventory.kiPill || 0) <= 0) {
    showSystemMessage('No tenés píldoras de Ki. Comprá en la plaza (H)');
    return false;
  }
  if (player.ki >= player.kiMax) {
    showSystemMessage('Tu Ki ya está lleno');
    return false;
  }
  player.inventory.kiPill--;
  addKi(55, true);
  spawnParticleBurst(new THREE.Vector3(player.pos.x, 1.1, player.pos.z), 0x5eead4, 12, 2.2);
  sfx.heal();
  updateHud();
  saveProgress();
  return true;
}

function skillDamage(base, skillId) {
  const lvl = player.skills[skillId]?.level || 1;
  return (base + player.level * 2 + player.damageBonus) * (1 + 0.25 * (lvl - 1));
}

function unlockSkill(skillId, message) {
  const st = player.skills[skillId];
  if (!st || st.unlocked) return false;
  st.unlocked = true;
  st.cd = 0;
  if (message) showSystemMessage(message);
  sfx.levelup();
  updateSkillBar();
  saveProgress();
  return true;
}

function buildSkillBar() {
  if (!skillBar) return;
  skillBar.innerHTML = '';
  for (const id of SKILL_ORDER) {
    const def = SKILL_DEFS[id];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'skill-slot';
    btn.dataset.skill = id;
    btn.title = `${def.name} — ${def.desc} · ${def.cost} Ki`;
    btn.innerHTML = `<span class="skill-key">${def.label}</span><span class="skill-cost">${def.cost} Ki</span><span class="skill-icon">${def.icon}</span><span class="skill-name">${def.name}</span><div class="skill-cd" hidden></div>`;
    btn.addEventListener('click', () => { if (state.mode === 'play') trySkill(id); });
    skillBar.appendChild(btn);
  }
  updateSkillBar();
}

function updateSkillBar() {
  if (!skillBar || !skillBar.children.length) return;
  SKILL_ORDER.forEach((id, idx) => {
    const slot = skillBar.children[idx];
    const def = SKILL_DEFS[id];
    const st = player.skills[id];
    slot.classList.toggle('locked', !st.unlocked);
    slot.classList.toggle('insufficient', st.unlocked && player.ki < def.cost);
    const icon = slot.querySelector('.skill-icon');
    if (icon) icon.textContent = st.unlocked ? def.icon : '🔒';
    const cd = slot.querySelector('.skill-cd');
    if (cd) {
      if (st.cd > 0) {
        cd.hidden = false;
        cd.style.height = `${clamp((st.cd / def.cd) * 100, 0, 100)}%`;
        cd.textContent = Math.ceil(st.cd);
      } else {
        cd.hidden = true;
        cd.style.height = '0%';
      }
    }
  });
}

function spawnRingEffect(pos, maxRadius, color = 0x5eead4, dur = 0.45) {
  const matRing = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 10, 64), matRing);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(pos.x, 0.18, pos.z);
  scene.add(mesh);
  skillEffects.push({ kind: 'ring', mesh, t: 0, dur, maxRadius });
}

function spawnFallingSword(targetPos, delay = 0) {
  const group = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xbfe0ff, emissive: 0x4a9eff, emissiveIntensity: 1.8, roughness: 0.25, metalness: 0.4 });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.5, 0.3), bladeMat);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 4), bladeMat);
  tip.position.y = -0.95;
  tip.rotation.z = Math.PI;
  group.add(blade, tip);
  group.position.set(targetPos.x + rand(-0.4, 0.4), 8.5, targetPos.z + rand(-0.4, 0.4));
  group.rotation.set(rand(0.3, 0.8), rand(0, Math.PI), rand(-0.3, 0.3));
  scene.add(group);
  skillEffects.push({ kind: 'sword', mesh: group, t: -delay, dur: 0.5, fromY: 8.5, toY: 1.0 });
}

function spawnSkillProjectile() {
  const defLevel = player.skills.corte.level || 1;
  const group = new THREE.Group();
  const matBlade = new THREE.MeshStandardMaterial({ color: 0xa5f3fc, emissive: 0x2dd4bf, emissiveIntensity: 2.4, roughness: 0.25, metalness: 0.3, transparent: true, opacity: 0.95 });
  const blade = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.7, 12), matBlade);
  blade.rotation.x = Math.PI / 2;
  group.add(blade);
  const dir = new THREE.Vector3(Math.sin(player.angle), 0, Math.cos(player.angle));
  group.position.set(player.pos.x + dir.x * 0.8, 1.25, player.pos.z + dir.z * 0.8);
  group.rotation.y = player.angle;
  scene.add(group);
  projectiles.push({
    mesh: group,
    vel: dir.clone().multiplyScalar(19 + defLevel * 0.7),
    life: 1.05,
    dmg: skillDamage(17, 'corte'),
    radius: 0.55,
    hit: new Set()
  });
}

function trySkill(skillId) {
  if (state.mode !== 'play') return false;
  const def = SKILL_DEFS[skillId];
  const st = player.skills[skillId];
  if (!def || !st) return false;
  if (!st.unlocked) {
    showSystemMessage(`Habilidad bloqueada: ${def.name}`);
    return false;
  }
  if (st.cd > 0) return false;
  if (player.ki < def.cost) {
    showSystemMessage(`Ki insuficiente para ${def.name} (${Math.floor(player.ki)}/${def.cost})`);
    playTone(180, 0.08, 'square', 0.1);
    return false;
  }
  player.ki -= def.cost;
  st.cd = def.cd * (1 - 0.07 * Math.max(0, st.level - 1));
  const avatar = player.group.userData.avatar;

  if (skillId === 'corte') {
    playAvatarAnim(avatar, 'Spell_Simple_Shoot', { fade: 0.05, loop: false });
    player.attackAnimT = 0.32;
    player.didHitThisSwing = true;
    spawnSkillProjectile();
    playNoise(0.14, 0.16, 2400);
  } else if (skillId === 'palma') {
    playAvatarAnim(avatar, 'Melee_Hook', { fade: 0.05, loop: false });
    player.attackAnimT = 0.34;
    player.didHitThisSwing = true;
    const radius = 3.1 + 0.35 * (st.level - 1);
    spawnRingEffect(player.pos, radius, 0x5eead4, 0.5);
    spawnRingEffect(player.pos, radius * 0.62, 0xffd166, 0.38);
    for (const enemy of [...enemies]) {
      if (enemy.dead) continue;
      if (enemy.pos.distanceTo(player.pos) <= radius + enemy.radius) {
        damageEnemy(enemy, skillDamage(21, 'palma'), player.pos);
        const dir = new THREE.Vector3(enemy.pos.x - player.pos.x, 0, enemy.pos.z - player.pos.z).normalize();
        enemy.knock.addScaledVector(dir, 6.5);
      }
    }
    state.shake = Math.max(state.shake, 0.22);
    state.hitStop = Math.max(state.hitStop, 0.06);
    playNoise(0.18, 0.2, 420);
    playTone(110, 0.18, 'sine', 0.18, -40);
  } else if (skillId === 'paso') {
    const wish = getWishDir();
    const dir = wish.lengthSq() > 0.01 ? wish.normalize() : new THREE.Vector3(Math.sin(player.angle), 0, Math.cos(player.angle));
    spawnGhost(); spawnGhost();
    spawnParticleBurst(new THREE.Vector3(player.pos.x, 1.0, player.pos.z), 0x5eead4, 12, 2.6);
    player.pos.addScaledVector(dir, 4.1 + 0.5 * (st.level - 1));
    resolveCollisions(player.pos, player.radius);
    player.angle = Math.atan2(dir.x, dir.z);
    player.group.position.copy(player.pos);
    player.group.rotation.y = player.angle;
    player.invuln = Math.max(player.invuln, 0.32);
    playAvatarAnim(avatar, 'Roll', { fade: 0.04, loop: false });
    player.dashAnimT = 0.24;
    spawnParticleBurst(new THREE.Vector3(player.pos.x, 1.0, player.pos.z), 0xa5f3fc, 12, 2.6);
    playNoise(0.14, 0.16, 700);
  } else if (skillId === 'espadas') {
    playAvatarAnim(avatar, 'Spell_Simple_Shoot', { fade: 0.05, loop: false });
    player.attackAnimT = 0.4;
    player.didHitThisSwing = true;
    const radius = 11;
    spawnRingEffect(player.pos, radius, 0xffd166, 0.8);
    spawnRingEffect(player.pos, radius * 0.7, 0x5eead4, 0.6);
    const targets = enemies.filter((e) => !e.dead && e.pos.distanceTo(player.pos) <= radius + e.radius)
      .sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos));
    targets.forEach((enemy, i) => {
      spawnFallingSword(enemy.pos, i * 0.06);
      enemy.slowT = 3.2;
      damageEnemy(enemy, skillDamage(58, 'espadas'), player.pos);
    });
    if (!targets.length) spawnFallingSword(player.pos.clone().add(new THREE.Vector3(Math.sin(player.angle) * 3, 0, Math.cos(player.angle) * 3)), 0);
    state.shake = Math.max(state.shake, 0.45);
    state.hitStop = Math.max(state.hitStop, 0.09);
    [220, 330, 440, 660].forEach((f, i) => setTimeout(() => playTone(f, 0.16, 'sawtooth', 0.12, -60), i * 70));
  }
  updateHud();
  return true;
}

function updateSkillFx(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    if (Math.random() < 0.5) spawnParticleBurst(p.mesh.position.clone(), 0x5eead4, 1, 0.7);
    for (const enemy of enemies) {
      if (enemy.dead || p.hit.has(enemy)) continue;
      if (p.mesh.position.distanceTo(enemy.pos) < p.radius + enemy.radius) {
        p.hit.add(enemy);
        const from = p.mesh.position.clone().addScaledVector(p.vel, -0.08);
        damageEnemy(enemy, p.dmg, from);
      }
    }
    if (p.life <= 0 || Math.hypot(p.mesh.position.x, p.mesh.position.z) > 52) {
      scene.remove(p.mesh);
      p.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      projectiles.splice(i, 1);
    }
  }
  for (let i = skillEffects.length - 1; i >= 0; i--) {
    const fx = skillEffects[i];
    fx.t += dt;
    if (fx.t < 0) continue;
    const prog = clamp(fx.t / fx.dur, 0, 1);
    if (fx.kind === 'ring') {
      const s = Math.max(0.01, fx.maxRadius * prog);
      fx.mesh.scale.set(s, s, s);
      if (fx.mesh.material) fx.mesh.material.opacity = 0.9 * (1 - prog);
    } else if (fx.kind === 'sword') {
      fx.mesh.position.y = lerp(fx.fromY, fx.toY, prog);
      fx.mesh.rotation.x += dt * 2.2;
      if (prog >= 1) {
        spawnParticleBurst(fx.mesh.position.clone(), 0xbfe0ff, 4, 1.6);
      }
    }
    if (prog >= 1) {
      scene.remove(fx.mesh);
      fx.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      skillEffects.splice(i, 1);
    }
  }
}

function marketFactor(seed = 0) {
  const tick = Math.floor(state.time / 60) + seed * 17;
  const x = Math.sin(tick * 127.1 + 311.7) * 43758.5453;
  return 0.85 + (x - Math.floor(x)) * 0.35;
}

function priceFor(base, seed = 0) {
  return Math.max(1, Math.round(base * marketFactor(seed)));
}

function addCoins(amount, worldPos = null, announce = false) {
  player.coins = Math.max(0, Math.floor(player.coins + amount));
  if (announce && worldPos) spawnFloatText(new THREE.Vector3(worldPos.x, 2.45, worldPos.z), `+${amount} piedras espirituales`, '#ffd166');
  updateHud();
}

function inventorySummary() {
  return `🧪 ${player.inventory.potion} · 🍞 ${player.inventory.bread} · 💊 ${player.inventory.kiPill || 0} · ◆ ${player.inventory.essence}`;
}

function applyShopUpgrade(key) {
  if (key === 'blade') player.damageBonus += 3;
  if (key === 'boots') player.speedMul *= 1.05;
  if (key === 'guard') player.invulnBonus += 0.12;
  if (key === 'vitality') { player.maxHp += 20; player.hp = Math.min(player.maxHp, player.hp + 20); }
}

function useConsumable(kind) {
  const def = ITEM_DEFS[kind];
  if (!def || !(state.mode === 'play' || state.mode === 'inventory')) return false;
  if ((player.inventory[kind] || 0) <= 0) {
    showSystemMessage(kind === 'potion' ? 'No tenés pociones. Comprá en la plaza (Q)' : 'No tenés pan. Nieves vende en la plaza (F)');
    return false;
  }
  if (player.hp >= player.maxHp) {
    showSystemMessage('Ya estás al máximo de vida');
    return false;
  }
  player.inventory[kind]--;
  player.hp = Math.min(player.maxHp, player.hp + def.heal);
  spawnFloatText(new THREE.Vector3(player.pos.x, 2.35, player.pos.z), `+${def.heal}`, '#7fe8a0');
  spawnParticleBurst(new THREE.Vector3(player.pos.x, 0.8, player.pos.z), 0x7fe8a0, 12, 2.2);
  sfx.heal();
  updateHud();
  saveProgress();
  return true;
}

function getShopOffers(npc) {
  const essenceCount = player.inventory.essence;
  const sellEssence = (base, seed) => ({
    kind: 'sellItem', item: 'essence', icon: '◆', title: 'Vender esencia de sombra',
    desc: `Tenés ${essenceCount}. Precio fluctuante del mercado`,
    price: priceFor(base, seed), cta: 'Vender',
    disabled: essenceCount <= 0, disabledText: 'Sin esencias'
  });
  const buyItem = (item, base, seed, stockKey, merchantName) => {
    const stock = stockKey ? (shopStock[stockKey] ?? 0) : 99;
    const price = priceFor(base, seed);
    return {
      kind: 'buyItem', item, stockKey, icon: ITEM_DEFS[item].icon, title: ITEM_DEFS[item].name,
      desc: `${ITEM_DEFS[item].desc} · Stock ${stock}${stockKey ? '' : ''}`,
      price, cta: 'Comprar',
      disabled: player.coins < price || stock <= 0,
      disabledText: stock <= 0 ? 'Sin stock' : 'Sin piedras espirituales'
    };
  };
  const buyUpgrade = (key, cap, base, seed, title, descFn) => {
    const level = shopLevels[key] || 0;
    const price = priceFor(base + level * 60, seed);
    return {
      kind: 'buyUpgrade', upgrade: key, icon: key === 'blade' ? '⚔' : key === 'boots' ? '➤' : key === 'guard' ? '◌' : '♥',
      title, desc: `${descFn(level)} · Nivel ${level}/${cap}`,
      price, cta: 'Mejorar', disabled: level >= cap || player.coins < price,
      disabledText: level >= cap ? 'Al máximo' : 'Sin piedras espirituales'
    };
  };

  const buySkill = (skillId, base, seed) => {
    const def = SKILL_DEFS[skillId];
    const st = player.skills[skillId];
    const price = priceFor(base + Math.max(0, st.level - 1) * 70, seed);
    return {
      kind: 'buySkill', skill: skillId, icon: def.icon, title: `${def.name} · Nv ${st.level}`,
      desc: `${def.desc} · ${def.cost} Ki · Tecla ${def.label}`,
      price, cta: 'Refinar',
      disabled: !st.unlocked || st.level >= 3 || player.coins < price,
      disabledText: !st.unlocked ? 'Bloqueada' : st.level >= 3 ? 'Al máximo' : 'Sin piedras espirituales'
    };
  };

  switch (npc.id) {
    case 'tomas':
      return [
        buyItem('potion', 38, 1, 'tomasPotion', npc.name),
        buyItem('bread', 20, 2, 'tomasBread', npc.name),
        buyItem('kiPill', 30, 13, 'tomasPill', npc.name),
        sellEssence(16, 3)
      ];
    case 'nieves':
      return [
        buyItem('bread', 15, 4, 'nievesBread', npc.name),
        buyItem('potion', 42, 5, 'nievesPotion', npc.name),
        sellEssence(14, 6)
      ];
    case 'ovidio':
      return [
        buyUpgrade('blade', 3, 110, 7, 'Filo de hierro lunar', () => '+3 de daño permanente'),
        buyUpgrade('boots', 3, 90, 8, 'Botas de viento', () => '+5% de velocidad permanente'),
        buyUpgrade('guard', 3, 100, 9, 'Guardia de eco', () => '+0.12s de invulnerabilidad al recibir daño'),
        buySkill('corte', 80, 15),
        buySkill('palma', 100, 16),
        buySkill('paso', 90, 17)
      ];
    case 'ulises':
      return [
        buyItem('potion', 56, 10, 'ulisesPotion', npc.name),
        buyItem('kiPill', 55, 14, 'ulisesPill', npc.name),
        sellEssence(25, 11),
        buyUpgrade('vitality', 2, 150, 12, 'Amuleto de memoria', () => '+20 vida máxima y cura 20'),
        buySkill('espadas', 180, 18)
      ];
    default:
      return [];
  }
}

function renderShop() {
  if (!currentShopNpc) return;
  shopTitle.textContent = currentShopNpc.name;
  shopRole.textContent = currentShopNpc.role || 'Puesto de la plaza';
  shopCoins.textContent = `◆ ${player.coins} piedras espirituales`;
  shopInventory.textContent = inventorySummary();
  shopItems.innerHTML = '';
  const offers = getShopOffers(currentShopNpc);
  offers.forEach((offer, idx) => {
    const row = document.createElement('div');
    row.className = 'shop-row';
    const btnLabel = offer.disabled ? `${offer.disabledText}` : `${offer.cta} · ${offer.price} ◆`;
    row.innerHTML = `
      <div class="shop-icon">${offer.icon}</div>
      <div><span class="shop-name">${idx + 1}. ${offer.title}</span><span class="shop-desc">${offer.desc}</span></div>
      <button type="button" class="shop-btn ${offer.kind === 'sellItem' ? 'sell' : ''}" ${offer.disabled ? 'disabled' : ''}>${btnLabel}</button>`;
    const btn = row.querySelector('button');
    btn.addEventListener('click', () => handleShopAction(idx));
    shopItems.appendChild(row);
  });
}

function afterEconomyChange() {
  updateHud();
  saveProgress();
  if (currentShopNpc) renderShop();
}

function handleShopAction(index) {
  if (!currentShopNpc || state.mode !== 'shop') return;
  const offers = getShopOffers(currentShopNpc);
  const offer = offers[index];
  if (!offer || offer.disabled) return;
  if (player.coins < offer.price) {
    showSystemMessage('No tenés piedras espirituales suficientes');
    return;
  }
  if (offer.kind === 'buyItem') {
    if (offer.stockKey) {
      if ((shopStock[offer.stockKey] || 0) <= 0) { showSystemMessage('Sin stock por ahora'); return; }
      shopStock[offer.stockKey]--;
    }
    player.coins -= offer.price;
    player.inventory[offer.item] = (player.inventory[offer.item] || 0) + 1;
    spawnFloatText(new THREE.Vector3(player.pos.x, 2.4, player.pos.z), `+1 ${ITEM_DEFS[offer.item].name}`, '#ffd166');
  } else if (offer.kind === 'sellItem') {
    if ((player.inventory[offer.item] || 0) <= 0) { showSystemMessage('No tenés esencias para vender'); return; }
    player.inventory[offer.item]--;
    player.coins += offer.price;
    spawnFloatText(new THREE.Vector3(player.pos.x, 2.4, player.pos.z), `+${offer.price} piedras espirituales`, '#ffd166');
  } else if (offer.kind === 'buyUpgrade') {
    player.coins -= offer.price;
    shopLevels[offer.upgrade] = (shopLevels[offer.upgrade] || 0) + 1;
    applyShopUpgrade(offer.upgrade);
    spawnFloatText(new THREE.Vector3(player.pos.x, 2.4, player.pos.z), '¡Mejora instalada!', '#7fb2ff');
  } else if (offer.kind === 'buySkill') {
    const st = player.skills[offer.skill];
    if (!st || !st.unlocked || st.level >= 3) return;
    player.coins -= offer.price;
    st.level++;
    spawnFloatText(new THREE.Vector3(player.pos.x, 2.4, player.pos.z), '¡Habilidad refinada!', '#5eead4');
  }
  sfx.coin();
  afterEconomyChange();
}

function openShop(npc) {
  currentShopNpc = npc;
  state.mode = 'shop';
  shopEl.hidden = false;
  input.keys.clear();
  renderShop();
  sfx.talk();
}

function closeShop() {
  shopEl.hidden = true;
  currentShopNpc = null;
  input.keys.clear();
  state.mode = 'play';
  updateHud();
  saveProgress();
}

function getInventoryEntries() {
  return [
    {
      id: 'potion', kind: 'consumable', icon: '🧪', name: 'Poción lunar', count: player.inventory.potion,
      desc: 'Cura 45 de vida al instante.',
      detail: 'Una botella de vidrio azul que huele a tormenta y menta. Uso rápido con Q, también desde este inventario.',
      actionLabel: 'Usar poción · Q'
    },
    {
      id: 'bread', kind: 'consumable', icon: '🍞', name: 'Pan de ceniza', count: player.inventory.bread,
      desc: 'Cura 25 de vida al instante.',
      detail: 'El pan de Nieves: tibio por dentro, frío como Vharen por fuera. Uso rápido con F.',
      actionLabel: 'Comer pan · F'
    },
    {
      id: 'kiPill', kind: 'kiPill', icon: '💊', name: 'Píldora de Ki', count: player.inventory.kiPill || 0,
      desc: 'Restaura 55 de Ki al instante.',
      detail: 'Una píldora amarga de Tomás/Ulises que ordena tus meridianos. Uso rápido con H.',
      actionLabel: 'Tomar píldora · H'
    },
    {
      id: 'essence', kind: 'material', icon: '◆', name: 'Esencia de sombra', count: player.inventory.essence,
      desc: 'Material que sueltan las sombras de la grieta.',
      detail: 'Tomás la compra a buen precio. Ulises paga más... y también vende más caro todo lo demás.',
      actionLabel: 'Vender en la plaza'
    },
    {
      id: 'fragment', kind: 'quest', icon: '✦', name: state.fragmentTaken ? 'Recuerdo recuperado' : 'Recuerdo perdido',
      count: state.fragmentTaken ? 1 : 0,
      desc: state.fragmentTaken ? 'Un fragmento de memoria vuelve a ser tuyo.' : 'Todavía no recuperaste el recuerdo de la grieta.',
      detail: state.fragmentTaken
        ? 'Te devuelve un pedazo de tu mundo: el ruido de Madrid, la risa de Nico. No lo vendas. Nunca.'
        : 'Completá la prueba de Kael: derrotá las sombras y recuperá el fragmento brillante al noroeste.',
      actionLabel: ''
    },
    {
      id: 'dash', kind: 'quest', icon: '⟫', name: player.hasDash ? 'Dash de Kael' : 'Sin dash', count: player.hasDash ? 1 : 0,
      desc: player.hasDash ? 'Esquivá con Espacio en el momento justo.' : 'Hablá con Kael junto a la fuente para desbloquearlo.',
      detail: player.hasDash
        ? 'Un paso fuera del peligro: breve invulnerabilidad y estela fantasma. Recarga en el HUD.'
        : 'Kael guarda esta salida desde hace veinte años. Hablá con él junto a la fuente.',
      actionLabel: ''
    }
  ];
}

function renderInventory() {
  if (!inventoryEl) return;
  const entries = getInventoryEntries();
  inventoryEntriesCache = entries;
  inventorySelected = clamp(inventorySelected, 0, Math.max(0, entries.length - 1));
  if (inventoryWallet) inventoryWallet.textContent = `◆ ${player.coins} piedras espirituales`;
  if (inventoryHp) inventoryHp.textContent = `${Math.max(0, Math.ceil(player.hp))}/${player.maxHp} HP · Nv ${player.level}`;
  inventoryGrid.innerHTML = '';
  entries.forEach((entry, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `inventory-item${idx === inventorySelected ? ' selected' : ''}${entry.count <= 0 ? ' empty' : ''}`;
    btn.innerHTML = `
      <span class="inv-icon">${entry.icon}</span>
      <span class="inv-name">${entry.name}</span>
      <span class="inv-count">x${entry.count}</span>`;
    btn.addEventListener('click', () => { inventorySelected = idx; renderInventory(); });
    inventoryGrid.appendChild(btn);
  });

  const selected = entries[inventorySelected];
  if (selected) {
    const canUseConsumable = selected.kind === 'consumable' && selected.count > 0 && player.hp < player.maxHp;
    const canUseKiPill = selected.kind === 'kiPill' && selected.count > 0 && player.ki < player.kiMax;
    const actionBtn = selected.kind === 'consumable'
      ? `<button type="button" class="inv-use-btn" id="inv-use-btn" ${canUseConsumable ? '' : 'disabled'}>${selected.count <= 0 ? 'Sin stock' : player.hp >= player.maxHp ? 'Vida llena' : selected.actionLabel}</button>`
      : selected.kind === 'kiPill'
        ? `<button type="button" class="inv-use-btn" id="inv-use-btn" ${canUseKiPill ? '' : 'disabled'}>${selected.count <= 0 ? 'Sin stock' : player.ki >= player.kiMax ? 'Ki lleno' : selected.actionLabel}</button>`
        : selected.kind === 'material'
        ? `<button type="button" class="inv-use-btn" id="inv-use-btn">Ver dónde vender</button>`
        : '';
    inventoryDetail.innerHTML = `
      <h3>${selected.icon} ${selected.name} <span style="color:#ffd166">x${selected.count}</span></h3>
      <p>${selected.desc}</p>
      <p>${selected.detail}</p>
      ${actionBtn}`;
    const useBtn = inventoryDetail.querySelector('#inv-use-btn');
    if (useBtn) useBtn.addEventListener('click', useSelectedInventory);
  }

  const damage = Math.round(13 + player.level * 2 + player.damageBonus);
  const realm = realmInfo();
  const chips = [
    `Reino: ${realm.name} ${realm.stage}`,
    `Ki ${Math.floor(player.ki)}/${player.kiMax}`,
    `Nivel ${player.level} · XP ${player.xp}/${player.xpNext}`,
    `Piedras espirituales ◆ ${player.coins}`,
    `Daño base ${damage} · combo x1.55`,
    `Velocidad +${Math.round((player.speedMul - 1) * 100)}%`,
    `Robo de vida ${Math.round(player.lifesteal * 100)}%`,
    `Guardia +${player.invulnBonus.toFixed(2)}s`,
    `Habilidades: ⚔${player.skills.corte.level} ✋${player.skills.palma.level} ☁${player.skills.paso.level} 🌧${player.skills.espadas.level}`,
    `Tienda: filo ${shopLevels.blade}/3 · botas ${shopLevels.boots}/3 · guardia ${shopLevels.guard}/3 · amuleto ${shopLevels.vitality}/2`
  ];
  inventoryStats.innerHTML = chips.map((c) => `<span class="inv-chip">${c}</span>`).join('');
}

function openInventory() {
  if (state.mode !== 'play') return;
  state.mode = 'inventory';
  inventoryEl.hidden = false;
  input.keys.clear();
  inventorySelected = clamp(inventorySelected, 0, 4);
  renderInventory();
  sfx.talk();
}

function closeInventory() {
  if (!inventoryEl) return;
  inventoryEl.hidden = true;
  input.keys.clear();
  state.mode = 'play';
  updateHud();
}

function useSelectedInventory() {
  if (state.mode !== 'inventory') return;
  const entry = inventoryEntriesCache[inventorySelected] || getInventoryEntries()[inventorySelected];
  if (!entry) return;
  if (entry.kind === 'consumable') {
    if (useConsumable(entry.id)) renderInventory();
  } else if (entry.kind === 'kiPill') {
    if (useKiPill()) renderInventory();
  } else if (entry.kind === 'material') {
    closeInventory();
    showSystemMessage('Vendé esencias con Tomás o Ulises en los puestos de la plaza');
  }
}

function updateInventorySelection(delta) {
  const count = getInventoryEntries().length;
  inventorySelected = (inventorySelected + delta + count) % count;
  renderInventory();
}

if (inventoryCloseBtn) inventoryCloseBtn.addEventListener('click', closeInventory);
if (inventoryButton) inventoryButton.addEventListener('click', () => { if (state.mode === 'play') openInventory(); });
if (walletLabel) walletLabel.addEventListener('click', () => { if (state.mode === 'play') openInventory(); });

function updateEconomy(dt) {
  state.marketTimer += dt;
  const minute = Math.floor(state.time / 60);
  if (minute !== state.marketMinute) {
    state.marketMinute = minute;
    if (state.mode === 'shop') renderShop();
  }
  if (state.marketTimer >= 90) {
    state.marketTimer = 0;
    shopStock = { ...STOCK_CAPS };
    if (state.mode === 'play') showSystemMessage('Los puestos repusieron stock · los precios se movieron');
    if (state.mode === 'shop') renderShop();
    saveProgress();
  }
}

if (shopCloseBtn) shopCloseBtn.addEventListener('click', closeShop);

function saveProgress() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      hp: player.hp, maxHp: player.maxHp, level: player.level, xp: player.xp, xpNext: player.xpNext,
      hasDash: player.hasDash, questStage: state.questStage, fragmentTaken: state.fragmentTaken, shadowsDefeated: state.shadowsDefeated,
      coins: player.coins, inventory: player.inventory, shopStock, shopLevels,
      damageBonus: player.damageBonus, speedMul: player.speedMul, lifesteal: player.lifesteal, invulnBonus: player.invulnBonus,
      ki: player.ki, skills: player.skills,
      metBruno: state.metBruno
    }));
  } catch {}
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const s = JSON.parse(raw);
    Object.assign(player, {
      hp: s.hp ?? 100, maxHp: s.maxHp ?? 100, level: s.level ?? 1, xp: s.xp ?? 0,
      xpNext: s.xpNext ?? 30, hasDash: !!s.hasDash,
      coins: s.coins ?? player.coins,
      inventory: { ...player.inventory, ...(s.inventory || {}) },
      damageBonus: s.damageBonus ?? player.damageBonus,
      speedMul: s.speedMul ?? player.speedMul,
      lifesteal: s.lifesteal ?? player.lifesteal,
      invulnBonus: s.invulnBonus ?? player.invulnBonus
    });
    if (s.shopStock) shopStock = { ...STOCK_CAPS, ...s.shopStock };
    if (s.shopLevels) shopLevels = { ...shopLevels, ...s.shopLevels };
    if (typeof s.ki === 'number') player.ki = s.ki;
    if (s.skills) {
      for (const id of Object.keys(player.skills)) {
        if (s.skills[id]) Object.assign(player.skills[id], s.skills[id]);
      }
    }
    syncKiMax(0);
    state.metBruno = !!s.metBruno;
    state.questStage = s.questStage ?? 0;
    state.fragmentTaken = !!s.fragmentTaken;
    state.shadowsDefeated = s.shadowsDefeated ?? 0;
  } catch {}
}

function addXp(amount) {
  player.xp += Math.round(amount);
  let leveled = false;
  while (player.xp >= player.xpNext) {
    player.xp -= player.xpNext;
    player.level++;
    player.xpNext = Math.floor(30 + player.level * 26);
    leveled = true;
  }
  if (leveled) {
    state.pendingLevelUps++;
    syncKiMax(35);
  }
  updateHud();
  if (leveled && player.level >= 2) unlockSkill('paso', 'HABILIDAD DESBLOQUEADA: Paso de Nubes — C (20 Ki)');
}

function openLevelUp() {
  if (!state.pendingLevelUps) return;
  state.pendingLevelUps--;
  const pool = [...UPGRADES].sort(() => Math.random() - 0.5).slice(0, 3);
  levelOptions = pool;
  upgradeOptions.innerHTML = '';
  pool.forEach((up, i) => {
    const btn = document.createElement('button');
    btn.className = 'upgrade-card';
    btn.innerHTML = `<span class="icon">${up.icon}</span><span class="name">${up.name}</span><span class="desc">${up.desc}</span><span class="key">${i + 1}</span>`;
    btn.addEventListener('click', () => chooseUpgrade(i));
    upgradeOptions.appendChild(btn);
  });
  levelupEl.hidden = false;
  state.mode = 'levelup';
  sfx.levelup();
  spawnParticleBurst(new THREE.Vector3(player.pos.x, 0.8, player.pos.z), 0x7fb2ff, 22, 2.4);
}

function chooseUpgrade(index) {
  const up = levelOptions[index];
  if (!up) return;
  up.apply();
  levelupEl.hidden = true;
  state.mode = 'play';
  updateHud();
  saveProgress();
  showSystemMessage(`VENTAJA OBTENIDA: ${up.name} — ${up.desc}`);
  sfx.pickup();
  if (state.pendingLevelUps) setTimeout(openLevelUp, 250);
}

function updateHud() {
  hpFill.style.width = `${clamp(player.hp / player.maxHp, 0, 1) * 100}%`;
  hpText.textContent = `${Math.max(0, Math.ceil(player.hp))}/${player.maxHp}`;
  xpFill.style.width = `${clamp(player.xp / player.xpNext, 0, 1) * 100}%`;
  levelLabel.textContent = `Nv ${player.level}`;
  if (kiFill) kiFill.style.width = `${clamp(player.ki / player.kiMax, 0, 1) * 100}%`;
  if (kiText) kiText.textContent = `${Math.floor(player.ki)}/${player.kiMax} Ki`;
  const ready = player.hasDash && player.dashCd <= 0;
  dashLabel.textContent = !player.hasDash ? 'Dash bloqueado · buscá a Kael' : ready ? 'Dash listo' : `Dash ${player.dashCd.toFixed(1)}s`;
  dashLabel.classList.toggle('cooling', !ready);
  if (walletLabel) walletLabel.textContent = `◆ ${player.coins} piedras espirituales · 🧪${player.inventory.potion} 🍞${player.inventory.bread} 💊${player.inventory.kiPill || 0} ◆${player.inventory.essence}`;
  updateSkillBar();
}

function setQuest(title, detail) {
  questTitle.textContent = title;
  questDetail.textContent = detail;
}

function refreshQuestUI() {
  if (state.questStage === 0) setQuest('Sobreviví tu primera noche', 'Llegá a la fuente de la Plaza del Eclipse');
  else if (state.questStage === 1) setQuest('Hablá con Kael', 'Está junto a la fuente, al este');
  else if (state.questStage === 2) setQuest('Cerrá la Grieta · prueba', `Sombras derrotadas: ${state.shadowsDefeated}/3`);
  else if (state.questStage === 3) setQuest('Recuperá el recuerdo', 'Hay un fragmento brillante al noroeste');
  else if (state.questStage === 4) setQuest('Volvé con Kael', 'La prueba de la grieta está casi completa');
  else setQuest('Vertical slice completada', 'Esto es solo la primera zona. La versión 2D legacy tiene la historia completa.');
}

function openDialogue(lines, after) {
  dialogue = { lines, index: 0, chars: 0, after: after || null };
  state.mode = 'dialogue';
  dialogueEl.hidden = false;
  dialogueSpeaker.textContent = lines[0].who.toUpperCase();
  dialogueText.textContent = '';
  sfx.talk();
}

function advanceDialogue() {
  if (!dialogue) return;
  const line = dialogue.lines[dialogue.index];
  if (dialogue.chars < line.text.length) {
    dialogue.chars = line.text.length;
    dialogueText.textContent = line.text;
    return;
  }
  dialogue.index++;
  dialogue.chars = 0;
  if (dialogue.index >= dialogue.lines.length) {
    const after = dialogue.after;
    dialogue = null;
    dialogueEl.hidden = true;
    state.mode = 'play';
    if (after) after();
    if (state.pendingLevelUps) setTimeout(openLevelUp, 200);
  } else {
    dialogueSpeaker.textContent = dialogue.lines[dialogue.index].who.toUpperCase();
    dialogueText.textContent = '';
    sfx.talk();
  }
}

function damageEnemy(enemy, dmg, fromPos) {
  if (enemy.dead) return;
  enemy.hp -= dmg;
  enemy.flash = 0.12;
  const dir = new THREE.Vector3(enemy.pos.x - fromPos.x, 0, enemy.pos.z - fromPos.z).normalize();
  enemy.knock.addScaledVector(dir, enemy.type === 'guardian' ? 1.2 : 3.2);
  spawnParticleBurst(new THREE.Vector3(enemy.pos.x, 0.8, enemy.pos.z), enemy.type === 'acechador' ? 0xff5a7a : 0xb26bff, 8, 2.4);
  spawnFloatText(new THREE.Vector3(enemy.pos.x, 2.35, enemy.pos.z), `${Math.round(dmg)}`, '#ffffff');
  drawEnemyBar(enemy);
  sfx.hit();
  state.shake = Math.max(state.shake, 0.08);
  state.hitStop = Math.max(state.hitStop, 0.045);
  if (player.lifesteal) player.hp = Math.min(player.maxHp, player.hp + dmg * player.lifesteal);
  addKi(1);
  if (enemy.hp <= 0) killEnemy(enemy);
  updateHud();
}

function killEnemy(enemy) {
  enemy.dead = true;
  spawnParticleBurst(new THREE.Vector3(enemy.pos.x, 0.8, enemy.pos.z), 0xb26bff, 24, 4.2);
  spawnOrb(enemy.pos.clone(), enemy.xp);
  const coinReward = enemy.type === 'guardian' ? 35 : enemy.type === 'acechador' ? rand(9, 15) : rand(7, 12);
  addCoins(Math.round(coinReward), enemy.pos, true);
  spawnParticleBurst(new THREE.Vector3(enemy.pos.x, 1.1, enemy.pos.z), 0xffd166, 7, 2.0);
  const essences = enemy.type === 'guardian' ? 2 : Math.random() < (enemy.type === 'acechador' ? 0.6 : 0.45) ? 1 : 0;
  if (essences > 0) {
    player.inventory.essence += essences;
    spawnFloatText(new THREE.Vector3(enemy.pos.x, 2.75, enemy.pos.z), `+${essences} esencia`, '#bfe0ff');
  }
  addKi(8);
  if (state.questStage === 2) {
    state.shadowsDefeated = Math.min(3, state.shadowsDefeated + 1);
    if (state.shadowsDefeated >= 3) {
      state.questStage = 3;
      showSystemMessage('MISIÓN COMPLETADA: Cerrá la Grieta · prueba');
      addXp(35);
    } else {
      showSystemMessage(`Sombra derrotada (${state.shadowsDefeated}/3)`);
    }
    refreshQuestUI();
  }
  scene.remove(enemy.group);
  saveProgress();
}

function damagePlayer(dmg, fromPos) {
  if (state.mode !== 'play' || player.invuln > 0 || player.dashTime > 0) return;
  player.hp -= dmg;
  player.invuln = 0.85 + player.invulnBonus;
  const dir = new THREE.Vector3(player.pos.x - fromPos.x, 0, player.pos.z - fromPos.z).normalize();
  player.vel.addScaledVector(dir, 7);
  spawnFloatText(new THREE.Vector3(player.pos.x, 2.3, player.pos.z), `-${dmg}`, '#ff7a8a');
  sfx.hurt();
  state.shake = Math.max(state.shake, 0.22);
  playAvatarAnim(player.group.userData.avatar, 'Hit_Chest', { fade: 0.05, loop: false });
  player.hurtAnimT = 0.32;
  updateHud();
  if (player.hp <= 0) {
    player.hp = player.maxHp;
    player.pos.set(0, 0, 9);
    player.vel.set(0, 0, 0);
    player.invuln = 2.5;
    for (const e of enemies) {
      if (!e.dead) { e.hp = e.maxHp; e.pos.copy(e.home); drawEnemyBar(e); }
    }
    showSystemMessage('El Sistema te levantó. Otra vez.');
    spawnParticleBurst(new THREE.Vector3(player.pos.x, 1, player.pos.z), 0x7fb2ff, 24, 3);
    updateHud();
  }
}

function tryAttack() {
  if (state.mode !== 'play' || player.attackCd > 0) return;
  player.combo = player.comboTimer > 0 ? (player.combo % 3) + 1 : 1;
  const clipName = player.combo === 1 ? 'Punch_Jab' : player.combo === 2 ? 'Punch_Cross' : 'Melee_Hook';
  playAvatarAnim(player.group.userData.avatar, clipName, { fade: 0.04, loop: false });
  player.attackCd = 0.36;
  player.comboTimer = 0.85;
  player.attackAnimT = 0.34;
  player.didHitThisSwing = false;
  sfx.swing();
}

function applyAttackHit() {
  if (player.didHitThisSwing) return;
  player.didHitThisSwing = true;
  const facing = new THREE.Vector3(Math.sin(player.angle), 0, Math.cos(player.angle));
  const base = 13 + player.level * 2 + player.damageBonus;
  const dmg = base * (player.combo === 3 ? 1.55 : 1);
  for (const enemy of enemies) {
    if (enemy.dead) continue;
    const to = new THREE.Vector3(enemy.pos.x - player.pos.x, 0, enemy.pos.z - player.pos.z);
    const d = to.length();
    if (d > 2.35 + enemy.radius) continue;
    const dot = to.normalize().dot(facing);
    if (dot > 0.25) damageEnemy(enemy, dmg, player.pos);
  }
}

function tryDash() {
  if (state.mode !== 'play') return;
  if (!player.hasDash) {
    showSystemMessage('Todavía no tenés dash. Hablá con Kael junto a la fuente.');
    return;
  }
  if (player.dashCd > 0 || player.dashTime > 0) return;
  const wish = getWishDir();
  player.dashDir.copy(wish.lengthSq() > 0.01 ? wish.normalize() : new THREE.Vector3(Math.sin(player.angle), 0, Math.cos(player.angle)));
  player.dashTime = 0.17;
  player.dashCd = 1.35;
  player.invuln = Math.max(player.invuln, 0.28);
  playAvatarAnim(player.group.userData.avatar, 'Roll', { fade: 0.05, loop: false });
  player.dashAnimT = 0.22;
  sfx.dash();
  updateHud();
}

function getWishDir() {
  const v = new THREE.Vector3();
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) v.x -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) v.x += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) v.z -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) v.z += 1;
  return v.normalize();
}

function spawnGhost() {
  const ghost = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.34, 1.05, 4, 12),
    new THREE.MeshBasicMaterial({ color: 0x7fb2ff, transparent: true, opacity: 0.32, depthWrite: false })
  );
  ghost.position.copy(player.pos);
  ghost.position.y = 0.95;
  scene.add(ghost);
  particles.push({ mesh: ghost, vel: new THREE.Vector3(), life: 0.28, maxLife: 0.28, spin: 0, ghost: true });
}

function createNPC(name, x, z, tint, linesFn, wanderRadius = 1.2, opts = {}) {
  const avatar = createAvatar({ hair: false, tint });
  avatar.group.position.set(x, 0, z);
  avatar.group.rotation.y = opts.faceAngle ?? rand(0, Math.PI * 2);
  scene.add(avatar.group);
  const npc = {
    name, avatar, home: new THREE.Vector3(x, 0, z), pos: avatar.group.position,
    target: new THREE.Vector3(x, 0, z), wait: rand(0.5, 3), walking: false, phase: rand(0, 10), linesFn, wanderRadius,
    id: opts.id || name.toLowerCase(), role: opts.role || '', merchant: !!opts.merchant, fixed: !!opts.fixed
  };
  npcs.push(npc);
  return npc;
}

function talkToNPC(npc) {
  if (npc.merchant) {
    openShop(npc);
    return;
  }
  const lines = npc.linesFn();
  openDialogue(lines, npc.afterTalk || null);
}

function nearestNPC() {
  let best = null;
  let bd = 3.2;
  for (const npc of npcs) {
    const d = npc.pos.distanceTo(player.pos);
    if (d < bd) { bd = d; best = npc; }
  }
  return best;
}

function createPlazaCat() {
  const group = new THREE.Group();
  group.position.set(1.5, 0, 4.5);
  const fur = mat(0x77798a, { roughness: 0.95 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), fur);
  body.scale.set(1.25, 0.75, 0.8);
  body.position.y = 0.32;
  body.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), fur);
  head.position.set(0.38, 0.52, 0);
  head.castShadow = true;
  const earGeo = new THREE.ConeGeometry(0.09, 0.18, 4);
  const earL = new THREE.Mesh(earGeo, fur); earL.position.set(0.32, 0.72, 0.13);
  const earR = new THREE.Mesh(earGeo, fur); earR.position.set(0.32, 0.72, -0.13);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.55, 8), fur);
  tail.position.set(-0.42, 0.52, 0);
  tail.rotation.z = 0.75;
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  const eyeGeo = new THREE.SphereGeometry(0.028, 8, 6);
  const eye1 = new THREE.Mesh(eyeGeo, eyeMat); eye1.position.set(0.58, 0.55, 0.1);
  const eye2 = new THREE.Mesh(eyeGeo, eyeMat); eye2.position.set(0.58, 0.55, -0.1);
  group.add(body, head, earL, earR, tail, eye1, eye2);
  scene.add(group);
  plazaCat = {
    group, pos: group.position, home: new THREE.Vector3(0, 0, 4),
    target: new THREE.Vector3(1.5, 0, 4.5), wait: 1.5, tail, phase: 0
  };
  return plazaCat;
}

function updatePlazaCat(dt) {
  if (!plazaCat) return;
  plazaCat.phase += dt;
  const cat = plazaCat;
  cat.tail.rotation.y = Math.sin(cat.phase * 5) * 0.45;
  const toPlayer = new THREE.Vector3(cat.pos.x - player.pos.x, 0, cat.pos.z - player.pos.z);
  const dPlayer = toPlayer.length();
  if (dPlayer < 2.1 && dPlayer > 0.01) {
    toPlayer.normalize();
    cat.pos.addScaledVector(toPlayer, dt * 2.4);
    cat.group.rotation.y = Math.atan2(toPlayer.x, toPlayer.z) - Math.PI / 2;
    resolveCatBounds();
    return;
  }
  if (cat.wait > 0) { cat.wait -= dt; return; }
  const toTarget = new THREE.Vector3(cat.target.x - cat.pos.x, 0, cat.target.z - cat.pos.z);
  const d = toTarget.length();
  if (d < 0.3) {
    cat.wait = rand(1.2, 3.8);
    cat.target.set(cat.home.x + rand(-5, 5), 0, cat.home.z + rand(-3.5, 3.5));
  } else {
    toTarget.normalize();
    cat.pos.addScaledVector(toTarget, dt * 1.05);
    cat.group.rotation.y = lerpAngle(cat.group.rotation.y, Math.atan2(toTarget.x, toTarget.z) - Math.PI / 2, dt * 7);
    resolveCatBounds();
  }
}

function resolveCatBounds() {
  plazaCat.pos.x = clamp(plazaCat.pos.x, -20, 20);
  plazaCat.pos.z = clamp(plazaCat.pos.z, -18, 20);
}

function createFragment() {
  const group = new THREE.Group();
  group.position.set(-17, 1.25, -21);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.48), new THREE.MeshStandardMaterial({ color: 0xbfe0ff, emissive: 0x4a9eff, emissiveIntensity: 2.2, roughness: 0.2 }));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeGlowTexture('rgba(140,190,255,0.9)', 'rgba(80,140,255,0)'), transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.setScalar(3.2);
  group.add(core, glow);
  const light = new THREE.PointLight(0x7fb2ff, 18, 11, 1.8);
  group.add(light);
  group.visible = state.questStage >= 2 && !state.fragmentTaken;
  scene.add(group);
  return { group, core, pos: group.position };
}

let fragment = null;
let kaelMarker = null;

function buildNPCsAndObjectives() {
  const kael = createNPC('Kael', 5.6, -1.5, 0x8a8f9a, () => {
    if (state.questStage === 1) return [
      { who: 'Kael', text: 'Así que el Sistema te eligió a vos. A mí me eligió hace veinte años.' },
      { who: 'Kael', text: 'Te voy a dar algo que él no da: una salida. Con esto podés esquivar lo que no podés vencer.' },
      { who: 'Sistema', text: 'HABILIDAD DESBLOQUEADA: DASH — Espacio' }
    ];
    if (state.questStage === 4) return [
      { who: 'Kael', text: 'La grieta respira más tranquila. Pero esto era solo una prueba, forastera.' },
      { who: 'Kael', text: 'En la versión completa seguirán el Puerto, la Torre y la decisión contra Vor.' }
    ];
    return [{ who: 'Kael', text: 'Esa grieta escupe sombras. Cortalas hasta que la luz vuelva... si es que vuelve.' }];
  }, 0.4);
  kael.afterTalk = () => {
    if (state.questStage === 1) {
      player.hasDash = true;
      state.questStage = 2;
      showSystemMessage('MISIÓN ACTUALIZADA: Derrotá 3 sombras de la grieta');
      addXp(20);
      addCoins(20, player.pos, true);
      unlockSkill('palma', 'HABILIDAD DESBLOQUEADA: Palma Giratoria — X (30 Ki)');
      refreshQuestUI();
      updateHud();
      saveProgress();
    } else if (state.questStage === 4) {
      state.questStage = 5;
      showSystemMessage('VERTICAL SLICE COMPLETADA — probá la versión legacy para la historia completa');
      addXp(50);
      addCoins(50, player.pos, true);
      refreshQuestUI();
      saveProgress();
    }
  };
  kael.id = 'kael';

  const lua = createNPC('Lúa', -6.4, -0.5, 0xb8a6d8, () => [
    { who: 'Lúa', text: 'Las heridas se curan. Los recuerdos, no tanto.' },
    { who: 'Lúa', text: 'Si ves un fragmento brillante al noroeste, no lo pises. Agarralo con cuidado.' }
  ], 1.5);
  lua.afterTalk = () => { if (state.questStage === 3) showSystemMessage('El fragmento está al noroeste, junto a los árboles.'); };

  // --- Vida y comercio de la plaza ---
  const tomas = createNPC('Tomás', -11.4, 4.6, 0xc9a37a, () => [
    { who: 'Tomás', text: 'Pañuelos, pociones y pan. Y si traés esencias de sombra, las compro sin hacer preguntas.' }
  ], 0, { id: 'tomas', merchant: true, fixed: true, role: 'Comerciante · pociones, pan y compra de esencias', faceAngle: Math.PI / 2 });

  const nieves = createNPC('Nieves', 11.4, 4.6, 0xe8c9a0, () => [
    { who: 'Nieves', text: 'Pan de ceniza recién horneado. Calienta más que el sol de Vharen, y dura menos... pero menos.' }
  ], 0, { id: 'nieves', merchant: true, fixed: true, role: 'Panadera · pan y pociones', faceAngle: -Math.PI / 2 });

  const ovidio = createNPC('Ovidio', 13.4, -4.2, 0x9a8f8a, () => [
    { who: 'Ovidio', text: 'El hierro de acá recuerda a quien lo martilló. Traé piedras espirituales y te mejoro el filo, las botas o la guardia.' }
  ], 0, { id: 'ovidio', merchant: true, fixed: true, role: 'Herrero · mejoras permanentes', faceAngle: -Math.PI / 2 });

  const ulises = createNPC('Ulises', -12.4, -5.2, 0x8a7ab8, () => [
    { who: 'Ulises', text: 'Compro esencias mejor que nadie... y vendo pociones peores que nadie. Equilibrio de mercado.' }
  ], 0, { id: 'ulises', merchant: true, fixed: true, role: 'Anticuario · compra esencias caro, vende caro', faceAngle: Math.PI / 2 });

  createNPC('Roldán', 3.2, -17, 0x7a9ac9, () => [
    { who: 'Roldán', text: 'La grieta del norte escupe sombras. Si entrás, llevá una poción. Q para usarla.' },
    { who: 'Roldán', text: 'Y si juntás esencias, Tomás paga bien. Ulises paga mejor... a veces.' }
  ], 2.6, { id: 'roldan' });

  createNPC('Elisa', -4.5, -12.5, 0xd8a0b8, () => {
    if (player.inventory.essence > 0) return [{ who: 'Elisa', text: `Brillás con ${player.inventory.essence} esencia${player.inventory.essence > 1 ? 's' : ''}. Podría escribir cien versos... o vendelas, como prefieras.` }];
    return [{ who: 'Elisa', text: 'Dos lunas, una fuente, y una forastera con mochila térmica. Podría escribir cien versos.' }];
  }, 2.2, { id: 'elisa' });

  const bruno = createNPC('Bruno', 6, 10.5, 0xc98a5a, () => [
    { who: 'Bruno', text: '¿Te animás a pelear contra las sombras del norte? Traé pociones (Q) y pan (F).' },
    { who: 'Bruno', text: 'Las esencias que sueltan valen piedras espirituales. La arena de oleadas viene en la versión completa.' }
  ], 1.8, { id: 'bruno', role: 'Retador de la plaza' });
  bruno.afterTalk = () => {
    if (state.questStage >= 2 && !state.metBruno) {
      state.metBruno = true;
      addCoins(20, bruno.pos, true);
      showSystemMessage('Bruno te apostó 20 piedras espirituales a que cerrás la grieta');
      saveProgress();
    }
  };

  createNPC('Doña Prudencia', -3.2, 5.2, 0xb8a8c8, () => [
    { who: 'Doña Prudencia', text: 'Michi anda suelto otra vez. Si lo ves, no lo persigas: él caza siestas, no sombras.' }
  ], 1.1, { id: 'prudencia' });

  const tin = createNPC('Tin', -5.2, 7.2, 0xa8c8e8, () => [
    { who: 'Tin', text: '¡Michi se escapó del banco! Corre como una sombra... pero sin dientes.' }
  ], 2.4, { id: 'tin' });
  tin.avatar.group.scale.setScalar(0.78);
  tin.avatar.group.rotation.y = Math.atan2(-tin.pos.x, -6 - tin.pos.z);

  createNPC('Mateo', -8, 17.5, 0x8ab89a, () => [
    { who: 'Mateo', text: 'Las farolas grises no alumbran porque nadie las mira. Vos sí. Se nota.' }
  ], 2.0, { id: 'mateo' });

  createPlazaCat();

  kaelMarker = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xffb020, emissiveIntensity: 1.8 }));
  kaelMarker.position.set(kael.pos.x, 2.45, kael.pos.z);
  scene.add(kaelMarker);

  fragment = createFragment();

  createShadowEnemy(2.5, -29, 'sombra');
  createShadowEnemy(-5, -25, 'acechador');
  createShadowEnemy(7, -21, 'sombra');
  createShadowEnemy(0, -36, 'guardian');
}

function updatePlayer(dt) {
  const p = player;
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.comboTimer = Math.max(0, p.comboTimer - dt);
  p.dashCd = Math.max(0, p.dashCd - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.attackAnimT = Math.max(0, (p.attackAnimT || 0) - dt);
  p.hurtAnimT = Math.max(0, (p.hurtAnimT || 0) - dt);
  p.dashAnimT = Math.max(0, (p.dashAnimT || 0) - dt);
  for (const skillState of Object.values(p.skills)) skillState.cd = Math.max(0, skillState.cd - dt);
  if (p.attackAnimT > 0.22 && !p.didHitThisSwing) applyAttackHit();
  if (p.attackAnimT > 0 && p.attackAnimT < 0.3 && !p.didHitThisSwing) applyAttackHit();

  const running = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
  const wish = getWishDir();
  const meditating = wish.lengthSq() < 0.01 && p.vel.length() < 0.6;
  p.ki = clamp(p.ki + (meditating ? 11 : 4) * dt, 0, p.kiMax);
  const speed = (running ? 7.4 : 4.6) * p.speedMul;
  let targetVel = new THREE.Vector3();

  if (p.dashTime > 0) {
    p.dashTime -= dt;
    targetVel.copy(p.dashDir).multiplyScalar(17);
    p.vel.lerp(targetVel, 1 - Math.exp(-18 * dt));
    if (Math.random() < 0.65) spawnGhost();
  } else {
    targetVel.copy(wish).multiplyScalar(speed);
    p.vel.lerp(targetVel, 1 - Math.exp(-10 * dt));
  }

  const moving = wish.lengthSq() > 0.01 || p.vel.length() > 0.35;
  if (wish.lengthSq() > 0.01) {
    const targetAngle = Math.atan2(wish.x, wish.z);
    let delta = targetAngle - p.angle;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    p.angle += delta * Math.min(1, dt * 14);
  }

  p.pos.addScaledVector(p.vel, dt);
  resolveCollisions(p.pos, p.radius);
  p.group.position.copy(p.pos);
  p.group.rotation.y = p.angle;
  p.walkPhase += dt * (running ? 11 : 8);

  const avatar = p.group.userData.avatar;
  const speed2d = Math.hypot(p.vel.x, p.vel.z);
  if (p.hurtAnimT <= 0 && p.dashAnimT <= 0 && p.attackAnimT <= 0) {
    if (speed2d > 5.4) playAvatarAnim(avatar, 'Jog_Fwd_Loop', { fade: 0.08 });
    else if (speed2d > 0.45) playAvatarAnim(avatar, 'Walk_Loop', { fade: 0.08 });
    else playAvatarAnim(avatar, 'Idle_Loop', { fade: 0.12 });
  }

  // inclinación corporal sutil al correr/girar
  const lean = clamp(speed2d * 0.018, 0, 0.13);
  avatar.rig.rotation.x = lerp(avatar.rig.rotation.x, lean, Math.min(1, dt * 8));
  avatar.rig.position.y = avatarYOffset + (speed2d > 0.5 ? Math.abs(Math.sin(p.walkPhase)) * 0.035 : 0);
  p.group.visible = !(p.invuln > 0 && Math.floor(state.time * 14) % 2 === 0 && p.dashTime <= 0);
  updateAvatarMixers(avatar, dt);
}

function updateNPCs(dt) {
  for (const npc of npcs) {
    npc.phase += dt;
    const dPlayer = npc.pos.distanceTo(player.pos);
    const toPlayer = new THREE.Vector3(player.pos.x - npc.pos.x, 0, player.pos.z - npc.pos.z);
    if (dPlayer < 3.2) {
      const targetAngle = Math.atan2(toPlayer.x, toPlayer.z);
      npc.avatar.group.rotation.y = lerpAngle(npc.avatar.group.rotation.y, targetAngle, dt * 5);
      playAvatarAnim(npc.avatar, npc.name === 'Kael' ? 'Idle_FoldArms_Loop' : 'Idle_Loop', { fade: 0.15 });
      npc.walking = false;
    } else if (npc.fixed) {
      npc.walking = false;
      playAvatarAnim(npc.avatar, npc.id === 'ovidio' ? 'Spell_Simple_Idle_Loop' : 'Idle_Loop', { fade: 0.15 });
    } else if (npc.wait > 0) {
      npc.wait -= dt;
      npc.walking = false;
      playAvatarAnim(npc.avatar, 'Idle_Loop', { fade: 0.15 });
    } else {
      const toTarget = new THREE.Vector3(npc.target.x - npc.pos.x, 0, npc.target.z - npc.pos.z);
      const d = toTarget.length();
      if (d < 0.25) {
        npc.wait = rand(1.4, 4.5);
        npc.target.set(npc.home.x + rand(-npc.wanderRadius, npc.wanderRadius), 0, npc.home.z + rand(-npc.wanderRadius, npc.wanderRadius));
        npc.walking = false;
      } else {
        toTarget.normalize();
        npc.pos.addScaledVector(toTarget, dt * 0.85);
        npc.avatar.group.rotation.y = lerpAngle(npc.avatar.group.rotation.y, Math.atan2(toTarget.x, toTarget.z), dt * 6);
        npc.walking = true;
        playAvatarAnim(npc.avatar, 'Walk_Loop', { fade: 0.12 });
      }
    }
    updateAvatarMixers(npc.avatar, dt);
  }
  updatePlazaCat(dt);
}

function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, t);
}

function updateEnemies(dt) {
  for (const enemy of enemies) {
    if (enemy.dead) continue;
    enemy.attackCd = Math.max(0, enemy.attackCd - dt);
    enemy.slowT = Math.max(0, (enemy.slowT || 0) - dt);
    const slowFactor = enemy.slowT > 0 ? 0.45 : 1;
    enemy.flash = Math.max(0, enemy.flash - dt);
    enemy.robeMat.emissiveIntensity = enemy.flash > 0 ? 2.4 : 0.7;
    const toPlayer = new THREE.Vector3(player.pos.x - enemy.pos.x, 0, player.pos.z - enemy.pos.z);
    const d = toPlayer.length();
    const homeD = enemy.pos.distanceTo(enemy.home);
    let move = new THREE.Vector3();
    if (d < 13) {
      enemy.state = 'chase';
      if (d > enemy.radius + player.radius + 0.25) move.copy(toPlayer.normalize()).multiplyScalar(enemy.speed * slowFactor);
      enemy.group.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
      if (d < 1.45 + enemy.radius && enemy.attackCd <= 0) {
        enemy.attackCd = enemy.type === 'acechador' ? 0.75 : 1.05;
        enemy.lungeT = 0.28;
        damagePlayer(enemy.dmg, enemy.pos);
      }
    } else if (homeD > 1.2) {
      move.copy(new THREE.Vector3(enemy.home.x - enemy.pos.x, 0, enemy.home.z - enemy.pos.z).normalize()).multiplyScalar(enemy.speed * 0.45 * slowFactor);
    }
    if (enemy.lungeT > 0) {
      enemy.lungeT -= dt;
      move.multiplyScalar(2.6);
    }
    enemy.knock.multiplyScalar(Math.exp(-8 * dt));
    enemy.pos.addScaledVector(move, dt).addScaledVector(enemy.knock, dt);
    resolveCollisions(enemy.pos, enemy.radius);
    enemy.group.position.y = 0.08 + Math.sin(state.time * 3.2 + enemy.phase) * 0.09;
    enemy.group.rotation.z = Math.sin(state.time * 2.1 + enemy.phase) * 0.035;
  }
}

function updateOrbsAndParticles(dt) {
  for (let i = orbs.length - 1; i >= 0; i--) {
    const orb = orbs[i];
    orb.t += dt;
    const toPlayer = new THREE.Vector3(player.pos.x - orb.mesh.position.x, 1.1 - orb.mesh.position.y, player.pos.z - orb.mesh.position.z);
    const d = toPlayer.length();
    if (d < 5.5) {
      orb.vel.lerp(toPlayer.normalize().multiplyScalar(9), Math.min(1, dt * 8));
    } else {
      orb.vel.y -= dt * 2.5;
      orb.vel.multiplyScalar(Math.exp(-2.2 * dt));
    }
    orb.mesh.position.addScaledVector(orb.vel, dt);
    if (orb.mesh.position.y < 0.25) orb.mesh.position.y = 0.25;
    if (d < 0.75) {
      addXp(orb.value);
      spawnFloatText(new THREE.Vector3(player.pos.x, 2.2, player.pos.z), `+${orb.value} XP`, '#9fd0ff');
      sfx.pickup();
      scene.remove(orb.mesh);
      orbs.splice(i, 1);
      if (state.mode === 'play' && state.pendingLevelUps) openLevelUp();
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      scene.remove(p.mesh);
      if (p.mesh.geometry) p.mesh.geometry.dispose();
      if (p.mesh.material) p.mesh.material.dispose();
      particles.splice(i, 1);
      continue;
    }
    p.mesh.position.addScaledVector(p.vel, dt);
    if (!p.ghost) {
      p.vel.y -= dt * 5.5;
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.y += p.spin * 0.7 * dt;
      const s = clamp(p.life / p.maxLife, 0, 1);
      p.mesh.scale.setScalar(s);
    }
    if (p.mesh.material.transparent) p.mesh.material.opacity = (p.ghost ? 0.32 : 0.9) * clamp(p.life / p.maxLife, 0, 1);
  }

  for (let i = floatTexts.length - 1; i >= 0; i--) {
    const f = floatTexts[i];
    f.life -= dt;
    f.pos.y += dt * 1.1;
    if (f.life <= 0) {
      f.el.remove();
      floatTexts.splice(i, 1);
    }
  }
}

function updateFragment(dt) {
  if (!fragment) return;
  fragment.group.visible = state.questStage >= 2 && !state.fragmentTaken;
  if (!fragment.group.visible) return;
  fragment.core.rotation.y += dt * 2.4;
  fragment.core.rotation.x += dt * 0.7;
  fragment.core.position.y = Math.sin(state.time * 2.2) * 0.18;
  if (state.mode === 'play' && state.questStage === 3 && fragment.pos.distanceTo(player.pos) < 1.25) {
    state.fragmentTaken = true;
    state.questStage = 4;
    fragment.group.visible = false;
    spawnParticleBurst(fragment.pos.clone(), 0x7fb2ff, 22, 3);
    addXp(25);
    refreshQuestUI();
    showSystemMessage('RECUERDO RECUPERADO · Volvé con Kael junto a la fuente');
    sfx.pickup();
    saveProgress();
    unlockSkill('espadas', 'HABILIDAD DESBLOQUEADA: Lluvia de Espadas — V (70 Ki)');
  }
}

function updateQuest(dt) {
  if (state.questStage === 0 && player.pos.distanceTo(new THREE.Vector3(0, 0, -1)) < 6.5) {
    state.questStage = 1;
    refreshQuestUI();
    showSystemMessage('MISIÓN COMPLETADA: Sobreviví tu primera noche');
    addXp(10);
    saveProgress();
  }
  if (kaelMarker) {
    const kael = npcs.find((n) => n.name === 'Kael');
    kaelMarker.visible = !!kael && (state.questStage === 1 || state.questStage === 4);
    if (kael) {
      kaelMarker.position.set(kael.pos.x, 2.45 + Math.sin(state.time * 3) * 0.12, kael.pos.z);
      kaelMarker.rotation.y += dt * 2;
    }
  }
  const npc = state.mode === 'play' ? nearestNPC() : null;
  if (npc) {
    prompt.hidden = false;
    promptText.textContent = npc.merchant ? `Comerciar con ${npc.name}` : `Hablar con ${npc.name}`;
  } else if (state.mode === 'play' && plazaCat && plazaCat.pos.distanceTo(player.pos) < 2.2) {
    prompt.hidden = false;
    promptText.textContent = 'Acariciar a Michi';
  } else {
    prompt.hidden = true;
  }
}

function updateCamera(dt) {
  const target = new THREE.Vector3(player.pos.x, 1.35, player.pos.z - 4.2);
  const desired = new THREE.Vector3(player.pos.x, 11.5, player.pos.z + 12.5);
  camera.position.lerp(desired, 1 - Math.exp(-5.5 * dt));
  if (state.shake > 0) {
    camera.position.x += rand(-state.shake, state.shake) * 0.18;
    camera.position.y += rand(-state.shake, state.shake) * 0.12;
    state.shake = Math.max(0, state.shake - dt * 1.8);
  }
  camera.lookAt(target);
}

function projectFloatTexts() {
  const v = new THREE.Vector3();
  for (const f of floatTexts) {
    v.copy(f.pos).project(camera);
    const x = (v.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
    f.el.style.left = `${x}px`;
    f.el.style.top = `${y}px`;
    f.el.style.opacity = clamp(f.life * 1.6, 0, 1).toFixed(2);
  }
}

function onKeyDown(e) {
  ensureAudio();
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  input.keys.add(e.code);
  if (e.repeat) return;

  if (e.code === 'KeyM') {
    muted = !muted;
    showSystemMessage(muted ? 'Audio silenciado' : 'Audio activado');
    return;
  }
  if (e.code === 'KeyR') {
    try { localStorage.removeItem(SAVE_KEY); } catch {}
    location.reload();
    return;
  }
  if (state.mode === 'inventory') {
    if (e.code === 'Escape' || e.code === 'KeyI' || e.code === 'Tab') { closeInventory(); return; }
    if (e.code === 'ArrowRight' || e.code === 'ArrowDown') { updateInventorySelection(1); return; }
    if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') { updateInventorySelection(-1); return; }
    if (e.code === 'Enter' || e.code === 'KeyE') { useSelectedInventory(); return; }
    if (e.code === 'KeyQ') { if (useConsumable('potion')) renderInventory(); return; }
    if (e.code === 'KeyF') { if (useConsumable('bread')) renderInventory(); return; }
    if (e.code === 'KeyH') { if (useKiPill()) renderInventory(); return; }
    const invIdx = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].indexOf(e.code);
    if (invIdx >= 0) { inventorySelected = invIdx; renderInventory(); }
    return;
  }
  if (state.mode === 'shop') {
    if (e.code === 'Escape' || e.code === 'KeyE') { closeShop(); return; }
    const idx = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9'].indexOf(e.code);
    if (idx >= 0) handleShopAction(idx);
    return;
  }
  if (state.mode === 'levelup') {
    const idx = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
    if (idx >= 0) chooseUpgrade(idx);
    return;
  }
  if (state.mode === 'dialogue') {
    if (['KeyE', 'Space', 'Enter'].includes(e.code)) advanceDialogue();
    return;
  }
  if (state.mode !== 'play') return;
  if (e.code === 'KeyI' || e.code === 'Tab') { openInventory(); return; }
  if (e.code === 'Space') tryDash();
  if (e.code === 'KeyJ') tryAttack();
  if (e.code === 'KeyQ') useConsumable('potion');
  if (e.code === 'KeyF') useConsumable('bread');
  if (e.code === 'KeyH') useKiPill();
  if (e.code === 'KeyZ') trySkill('corte');
  if (e.code === 'KeyX') trySkill('palma');
  if (e.code === 'KeyC') trySkill('paso');
  if (e.code === 'KeyV') trySkill('espadas');
  if (e.code === 'KeyE') {
    const npc = nearestNPC();
    if (npc) {
      talkToNPC(npc);
    } else if (plazaCat && plazaCat.pos.distanceTo(player.pos) < 2.2) {
      openDialogue([
        { who: 'Michi', text: 'Miau. (Traducción del Sistema: este gato no tiene esencias, pero sí opiniones.)' },
        { who: 'Doña Prudencia', text: '¡Michi! Vení acá, vago...' }
      ]);
    }
  }
}

window.addEventListener('keydown', onKeyDown);
window.addEventListener('keyup', (e) => input.keys.delete(e.code));
window.addEventListener('blur', () => input.keys.clear());
window.addEventListener('pointerdown', () => {
  ensureAudio();
  if (state.mode === 'play') tryAttack();
});
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const rawDt = Math.min(clock.getDelta(), 0.05);
  let dt = rawDt;
  if (state.hitStop > 0) {
    state.hitStop -= rawDt;
    dt *= 0.22;
  }
  state.time += dt;

  if (state.msgTimer > 0) {
    state.msgTimer -= rawDt;
    if (state.msgTimer <= 0) systemMessage.classList.remove('show');
  }
  if (state.mode !== 'loading') updateEconomy(rawDt);

  if (dialogue && state.mode === 'dialogue') {
    dialogue.chars = Math.min(dialogue.lines[dialogue.index].text.length, dialogue.chars + dt * 48);
    dialogueText.textContent = dialogue.lines[dialogue.index].text.slice(0, Math.floor(dialogue.chars));
    updateAvatarMixers(player.group.userData.avatar, dt);
    for (const npc of npcs) updateAvatarMixers(npc.avatar, dt);
  } else if (state.mode === 'play') {
    updatePlayer(dt);
    updateNPCs(dt);
    updateEnemies(dt);
    updateQuest(dt);
    updateFragment(dt);
    updateSkillFx(dt);
    updateOrbsAndParticles(dt);
    if (player.dashCd <= 0.01 || player.dashCd > 1.34) updateHud();
  } else if (state.mode === 'shop' || state.mode === 'inventory') {
    updateAvatarMixers(player.group.userData.avatar, dt);
    for (const npc of npcs) updateAvatarMixers(npc.avatar, dt);
  } else {
    // en levelup/pausa visual, mantenemos animaciones idle suaves
    updateAvatarMixers(player.group.userData.avatar, dt * 0.35);
    for (const npc of npcs) updateAvatarMixers(npc.avatar, dt * 0.35);
    if (state.mode === 'levelup') updateOrbsAndParticles(dt * 0.25);
  }

  for (const fn of updatables) fn(state.time);
  updateCamera(dt);
  projectFloatTexts();
  renderer.render(scene, camera);
}

async function init() {
  try {
    loadingText.textContent = 'Armando la Plaza del Eclipse…';
    buildSky();
    buildLights();
    buildPlaza();

    await loadAvatars();

    const playerAvatar = createAvatar({ hair: true, tint: 0xffffff });
    player.group.add(playerAvatar.group);
    player.group.userData.avatar = playerAvatar;
    player.group.position.copy(player.pos);
    player.group.rotation.y = player.angle;
    scene.add(player.group);
    playAvatarAnim(playerAvatar, 'Idle_Loop', { fade: 0.01 });

    loadProgress();
    buildNPCsAndObjectives();
    buildSkillBar();
    player.pos.set(0, 0, 9);
    player.group.position.copy(player.pos);
    if (state.questStage >= 2 && state.shadowsDefeated >= 3) {
      for (const e of enemies) if (e.type !== 'guardian') { e.dead = true; scene.remove(e.group); }
      if (state.questStage < 3) state.questStage = 3;
    }
    refreshQuestUI();
    updateHud();
    state.mode = 'play';
    if (new URLSearchParams(window.location.search).has('inventory')) openInventory();
    loading.classList.add('done');
    setTimeout(() => loading.remove(), 450);
    showSystemMessage(player.hasDash ? 'Bienvenida de nuevo a Vharen' : 'Llegá a la fuente y buscá a Kael');
    window.__gameSlice = { scene, camera, player, enemies, npcs, state, renderer, addCoins, useConsumable, useKiPill, trySkill, realmInfo, buildSkillBar, openShop, closeShop, getShopOffers, handleShopAction, openInventory, closeInventory, renderInventory, getInventoryEntries, plazaCat: () => plazaCat };
    animate();
  } catch (err) {
    console.error(err);
    loadingText.textContent = `Error al cargar assets: ${err.message}`;
  }
}

init();
