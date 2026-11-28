// 나만의 피규어 시제품: 캡슐 개봉 → 등급 뽑기 → 돌리기·기울이기·흔들기 → 도색 → 저장
// 실제 서비스에서는 절차적으로 만든 이 임시 피규어 대신 Meshy로 변환한 GLB 모델을 불러온다.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const TEAMS = {
  // 색은 각 팀 공식 사이트(t1.gg, geng.gg)에서 실제로 쓰는 값 (2026.11.28 확인)
  t1: { label: 'RED', main: '#e2012b', dark: '#0a0a0a', accent: '#d4af37', rim: '#ff2a4d', bg: ['#4a0610', '#050505'],
        swatches: ['#e2012b', '#8b0a1f', '#0a0a0a', '#ffffff', '#d4af37'] },
  geng: { label: 'GOLD', main: '#d2b883', dark: '#0a0a0a', accent: '#d2b883', rim: '#f2dfb4', bg: ['#3a3020', '#050505'],
          swatches: ['#d2b883', '#a8905f', '#0a0a0a', '#ffffff', '#5c4f36'] },
};
const TIERS = [
  { key: 'legendary', label: 'LEGENDARY', p: 0.10 },
  { key: 'rare', label: 'RARE', p: 0.30 },
  { key: 'normal', label: 'NORMAL', p: 0.60 },
];
const TOTAL = 40;

// ---------- 상태 (URL 해시에 저장해 '내 링크'로 다시 열 수 있게 함) ----------
const state = { team: 't1', tier: null, color: null, no: null };
const fromLink = readHash();

function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (!h.get('tier')) return false;
  state.team = TEAMS[h.get('team')] ? h.get('team') : 't1';
  state.tier = TIERS.some(t => t.key === h.get('tier')) ? h.get('tier') : 'normal';
  state.color = /^[0-9a-f]{6}$/i.test(h.get('color') || '') ? '#' + h.get('color') : null;
  state.no = Math.min(TOTAL, Math.max(1, parseInt(h.get('no'), 10) || 1));
  return true;
}
function writeHash() {
  const h = new URLSearchParams({ team: state.team, tier: state.tier, color: state.color.slice(1), no: state.no });
  history.replaceState(null, '', '#' + h.toString());
}
function rollTier() {
  let r = Math.random();
  for (const t of TIERS) { if ((r -= t.p) < 0) return t.key; }
  return 'normal';
}

// ---------- 렌더러·장면 ----------
const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
const lookY = 1.0;

scene.add(new THREE.HemisphereLight(0xffffff, 0x222233, 0.35));
const key = new THREE.DirectionalLight(0xffffff, 1.6);
key.position.set(2.5, 4, 4);
scene.add(key);
const rim = new THREE.DirectionalLight(0xff3355, 2.2);
rim.position.set(-3, 2.5, -3);
scene.add(rim);

const bgCanvas = document.createElement('canvas');
bgCanvas.width = 512; bgCanvas.height = 1024;
const bgTex = new THREE.CanvasTexture(bgCanvas);
bgTex.colorSpace = THREE.SRGBColorSpace;
scene.background = bgTex;
function paintBackground() {
  const [c1, c2] = TEAMS[state.team].bg;
  const g = bgCanvas.getContext('2d');
  const grd = g.createRadialGradient(256, 420, 40, 256, 520, 620);
  grd.addColorStop(0, c1); grd.addColorStop(1, c2);
  g.fillStyle = grd; g.fillRect(0, 0, 512, 1024);
  bgTex.needsUpdate = true;
}

// ---------- 재질 ----------
const mat = {
  main: new THREE.MeshPhysicalMaterial({ name: 'main' }),
  cape: new THREE.MeshPhysicalMaterial({ name: 'cape', side: THREE.DoubleSide }),
  dark: new THREE.MeshPhysicalMaterial({ name: 'dark' }),
  accent: new THREE.MeshPhysicalMaterial({ name: 'accent' }),
  skin: new THREE.MeshStandardMaterial({ name: 'skin', color: '#f3d2b8', roughness: 0.55 }),
  eye: new THREE.MeshStandardMaterial({ name: 'eye', color: '#15161a', roughness: 0.2 }),
  shine: new THREE.MeshBasicMaterial({ name: 'shine', color: '#ffffff' }),
};

function applyTier() {
  const armor = [mat.main, mat.cape, mat.dark];
  for (const m of armor) {
    m.metalness = 0.05; m.roughness = 0.6; m.clearcoat = 0; m.iridescence = 0;
  }
  mat.accent.metalness = 0.6; mat.accent.roughness = 0.4; mat.accent.iridescence = 0;
  if (state.tier === 'rare') {
    for (const m of armor) { m.roughness = 0.35; m.clearcoat = 1; m.clearcoatRoughness = 0.06; }
    mat.accent.metalness = 0.9; mat.accent.roughness = 0.22;
  }
  if (state.tier === 'legendary') {
    for (const m of [mat.main, mat.cape]) {
      m.metalness = 0.7; m.roughness = 0.18; m.clearcoat = 1; m.clearcoatRoughness = 0.03;
      m.iridescence = 1; m.iridescenceIOR = 1.7; m.iridescenceThicknessRange = [180, 760];
    }
    mat.dark.roughness = 0.25; mat.dark.clearcoat = 1;
    mat.accent.metalness = 1; mat.accent.roughness = 0.12;
    mat.accent.iridescence = 0.6; mat.accent.iridescenceIOR = 1.5;
  }
  for (const m of Object.values(mat)) m.needsUpdate = true;
}
function applyColors() {
  const t = TEAMS[state.team];
  mat.main.color.set(state.color);
  mat.cape.color.set(state.color).multiplyScalar(0.55);
  mat.dark.color.set(t.dark);
  mat.accent.color.set(t.accent);
  rim.color.set(t.rim);
}

// ---------- 임시 피규어 (치비 비율의 '모래의 황제' 모티프) ----------
const figure = new THREE.Group();
const body = new THREE.Group(); // 점프·회전은 body에, 받침대는 figure에
figure.add(body);
scene.add(figure);

function mesh(geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  return o;
}

// 받침대 (육각형) + 명판
const base = mesh(new THREE.CylinderGeometry(0.95, 1.0, 0.18, 6), mat.dark, 0, 0.09, 0);
base.rotation.y = Math.PI / 6;
figure.add(base);
const baseRim = mesh(new THREE.CylinderGeometry(1.0, 1.03, 0.05, 6), mat.accent, 0, 0.025, 0);
baseRim.rotation.y = Math.PI / 6;
figure.add(baseRim);

const plateCanvas = document.createElement('canvas');
plateCanvas.width = 512; plateCanvas.height = 96;
const plateTex = new THREE.CanvasTexture(plateCanvas);
plateTex.colorSpace = THREE.SRGBColorSpace;
plateTex.anisotropy = 4;
const plate = mesh(new THREE.PlaneGeometry(0.86, 0.16), new THREE.MeshStandardMaterial({ name: 'plate', map: plateTex, metalness: 0.4, roughness: 0.4 }), 0, 0.1, 0.855);
figure.add(plate);
function paintPlate() {
  const g = plateCanvas.getContext('2d');
  g.fillStyle = '#0b0b0e'; g.fillRect(0, 0, 512, 96);
  g.strokeStyle = TEAMS[state.team].accent; g.lineWidth = 6; g.strokeRect(5, 5, 502, 86);
  g.fillStyle = TEAMS[state.team].accent;
  g.font = '800 44px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(`No. ${String(state.no).padStart(2, '0')} / ${TOTAL}`, 256, 50);
  plateTex.needsUpdate = true;
}

// 몸
body.add(mesh(new THREE.CapsuleGeometry(0.13, 0.2, 6, 16), mat.dark, -0.17, 0.42, 0));
body.add(mesh(new THREE.CapsuleGeometry(0.13, 0.2, 6, 16), mat.dark, 0.17, 0.42, 0));
body.add(mesh(new THREE.CylinderGeometry(0.33, 0.42, 0.62, 32), mat.main, 0, 0.9, 0));
const belt = mesh(new THREE.TorusGeometry(0.41, 0.045, 12, 40), mat.accent, 0, 0.66, 0);
belt.rotation.x = Math.PI / 2;
body.add(belt);
const star = mesh(new THREE.OctahedronGeometry(0.09), mat.accent, 0, 1.0, 0.37);
star.scale.set(1, 1.3, 0.45);
body.add(star);
const cape = mesh(new THREE.CylinderGeometry(0.42, 0.66, 0.98, 32, 1, true, Math.PI / 2, Math.PI), mat.cape, 0, 0.78, -0.02);
body.add(cape);
for (const s of [-1, 1]) {
  body.add(mesh(new THREE.SphereGeometry(0.17, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat.accent, 0.42 * s, 1.17, 0));
}
const armL = mesh(new THREE.CapsuleGeometry(0.09, 0.32, 6, 12), mat.main, -0.5, 0.92, 0.02);
armL.rotation.z = -0.25;
body.add(armL);
body.add(mesh(new THREE.SphereGeometry(0.1, 16, 12), mat.skin, -0.56, 0.7, 0.04));
const armR = mesh(new THREE.CapsuleGeometry(0.09, 0.3, 6, 12), mat.main, 0.52, 1.0, 0.08);
armR.rotation.z = 0.5;
body.add(armR);
body.add(mesh(new THREE.SphereGeometry(0.1, 16, 12), mat.skin, 0.64, 1.12, 0.1));

// 창
const spear = new THREE.Group();
spear.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.3, 12), mat.accent, 0, 0, 0));
spear.add(mesh(new THREE.ConeGeometry(0.09, 0.34, 4), mat.accent, 0, 1.32, 0));
const guard = mesh(new THREE.TorusGeometry(0.08, 0.025, 8, 16), mat.accent, 0, 1.12, 0);
guard.rotation.x = Math.PI / 2;
spear.add(guard);
spear.position.set(0.66, 1.15, 0.1);
spear.rotation.z = -0.08;
body.add(spear);

// 머리 + 매 투구
body.add(mesh(new THREE.SphereGeometry(0.52, 48, 32), mat.skin, 0, 1.72, 0));
for (const s of [-1, 1]) {
  const e = mesh(new THREE.SphereGeometry(0.075, 20, 16), mat.eye, 0.18 * s, 1.66, 0.46);
  e.scale.set(1, 1.25, 0.6);
  body.add(e);
  body.add(mesh(new THREE.SphereGeometry(0.022, 10, 8), mat.shine, 0.18 * s + 0.025, 1.70, 0.505));
}
body.add(mesh(new THREE.SphereGeometry(0.565, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.47), mat.main, 0, 1.76, -0.02));
const band = mesh(new THREE.TorusGeometry(0.56, 0.04, 12, 48), mat.accent, 0, 1.8, -0.02);
band.rotation.x = Math.PI / 2;
body.add(band);
const beak = mesh(new THREE.ConeGeometry(0.12, 0.36, 4), mat.accent, 0, 1.98, 0.52);
beak.rotation.x = Math.PI / 2 + 0.75;
body.add(beak);
for (const s of [-1, 1]) {
  const wing = mesh(new THREE.ConeGeometry(0.13, 0.62, 4), mat.accent, 0.5 * s, 2.08, -0.08);
  wing.scale.set(0.35, 1, 1);
  wing.rotation.z = -0.75 * s;
  wing.rotation.x = -0.25;
  body.add(wing);
}
const crest = mesh(new THREE.ConeGeometry(0.08, 0.42, 4), mat.main, 0, 2.38, -0.12);
crest.rotation.x = -0.35;
body.add(crest);

// ---------- 반짝이 입자 ----------
const dotCanvas = document.createElement('canvas');
dotCanvas.width = dotCanvas.height = 64;
{
  const g = dotCanvas.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(255,255,255,.8)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
}
const dotTex = new THREE.CanvasTexture(dotCanvas);

function makeSparkles(n) {
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = 0.8 + Math.random() * 0.9;
    pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.random() * 2.8; pos[i * 3 + 2] = Math.sin(a) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.07, map: dotTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#fff3c4',
  }));
}
let ambient = null;
function setAmbientSparkles() {
  if (ambient) { scene.remove(ambient); ambient.geometry.dispose(); }
  const n = state.tier === 'legendary' ? 160 : state.tier === 'rare' ? 50 : 0;
  ambient = n ? makeSparkles(n) : null;
  if (ambient) {
    ambient.material.color.set(state.tier === 'legendary' ? '#fff3c4' : '#bcdcff');
    scene.add(ambient);
  }
}

const bursts = [];
function burst(count = 90) {
  const pos = new Float32Array(count * 3), vel = [];
  for (let i = 0; i < count; i++) {
    pos[i * 3 + 1] = 1.2;
    const a = Math.random() * Math.PI * 2, up = Math.random() * 2.2 + 0.4, out = Math.random() * 2.4 + 0.6;
    vel.push(Math.cos(a) * out, up, Math.sin(a) * out);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.09, map: dotTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    color: new THREE.Color(TEAMS[state.team].accent),
  }));
  scene.add(p);
  bursts.push({ p, vel, life: 0 });
}
function updateBursts(dt) {
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.life += dt;
    const a = b.p.geometry.attributes.position;
    for (let k = 0; k < a.count; k++) {
      b.vel[k * 3 + 1] -= 3.2 * dt;
      a.array[k * 3] += b.vel[k * 3] * dt;
      a.array[k * 3 + 1] += b.vel[k * 3 + 1] * dt;
      a.array[k * 3 + 2] += b.vel[k * 3 + 2] * dt;
    }
    a.needsUpdate = true;
    b.p.material.opacity = Math.max(0, 1 - b.life / 1.3);
    if (b.life > 1.3) { scene.remove(b.p); b.p.geometry.dispose(); bursts.splice(i, 1); }
  }
}

// ---------- 캡슐 (개봉 연출) ----------
const capsule = new THREE.Group();
const capTop = mesh(new THREE.SphereGeometry(0.85, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
  new THREE.MeshPhysicalMaterial({ color: '#2a2f3a', metalness: 0.2, roughness: 0.08, clearcoat: 1, iridescence: 0.8, iridescenceIOR: 1.6, transparent: true }));
const capBottom = mesh(new THREE.SphereGeometry(0.85, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
  new THREE.MeshPhysicalMaterial({ color: '#15171d', metalness: 0.5, roughness: 0.35, transparent: true }));
const capBand = mesh(new THREE.TorusGeometry(0.85, 0.06, 12, 48), new THREE.MeshPhysicalMaterial({ color: '#e8c45a', metalness: 1, roughness: 0.2, transparent: true }));
capBand.rotation.x = Math.PI / 2;
capsule.add(capTop, capBottom, capBand);
capsule.position.y = 1.2;

// ---------- 화면 크기 ----------
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const portrait = camera.aspect < 0.8;
  camera.fov = portrait ? 38 : 30;
  camera.position.set(0, 1.9, portrait ? 8.4 : 9.4);
  camera.lookAt(0, lookY + 0.3, 0);
  // 아래쪽 조작 패널에 가리지 않도록 화면 속 피규어를 위로 올린다
  camera.setViewOffset(w, h, 0, h * 0.15, w, h);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------- 조작: 드래그·관성·자동 회전 ----------
let yaw = 0.35, targetYaw = 0.35, spin = 0, pitch = 0;
let dragging = false, lastX = 0, lastInteract = 0;
let tiltOn = false, tiltYaw = 0, tiltPitch = 0, beta0 = null;
let hopY = 0, hopV = 0;
let recording = null;
let revealed = false, revealT = 0;

canvas.addEventListener('pointerdown', e => {
  if (!revealed) return;
  dragging = true; lastX = e.clientX; spin = 0; lastInteract = performance.now();
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (!dragging) return;
  const d = (e.clientX - lastX) * 0.012;
  targetYaw += d; spin = d; lastX = e.clientX; lastInteract = performance.now();
});
const endDrag = () => { dragging = false; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('dblclick', () => revealed && shake()); // PC에서 흔들기 시험용

// ---------- 기울이기·흔들기 ----------
function onOrient(e) {
  if (e.gamma == null) return;
  tiltOn = true;
  if (beta0 === null) beta0 = e.beta;
  const clamp = v => Math.max(-1, Math.min(1, v));
  tiltYaw = clamp(e.gamma / 35) * 0.75;
  tiltPitch = clamp((e.beta - beta0) / 35) * 0.22;
}
let lastAcc = null, lastShake = 0;
function onMotion(e) {
  const a = e.accelerationIncludingGravity;
  if (!a || a.x == null) return;
  if (lastAcc) {
    const d = Math.abs(a.x - lastAcc.x) + Math.abs(a.y - lastAcc.y) + Math.abs(a.z - lastAcc.z);
    const now = performance.now();
    if (d > 22 && now - lastShake > 700) { lastShake = now; shake(); }
  }
  lastAcc = { x: a.x, y: a.y, z: a.z };
}
function shake() {
  if (hopY === 0) hopV = 3.2;
  spin += 0.22;
  burst(state.tier === 'legendary' ? 140 : 90);
  if (navigator.vibrate) navigator.vibrate(30);
}
async function enableTilt() {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const r = await DeviceOrientationEvent.requestPermission();
      if (r !== 'granted') { toast('기울기 권한이 거절되었어요. 드래그로 돌려 보세요'); return; }
      if (typeof DeviceMotionEvent?.requestPermission === 'function') await DeviceMotionEvent.requestPermission();
    }
  } catch (err) {
    toast('기울기 센서를 켤 수 없어요 (HTTPS 주소에서만 동작해요)');
    return;
  }
  window.addEventListener('deviceorientation', onOrient);
  window.addEventListener('devicemotion', onMotion);
  beta0 = null;
  setTimeout(() => { if (!tiltOn) toast('이 기기에는 기울기 센서가 없어요. 드래그로 돌리고, 더블클릭하면 흔들기예요'); }, 1200);
  document.getElementById('tiltBtn').textContent = '📱 기울기 켜짐';
}

// ---------- 개봉 ----------
function reveal(instant) {
  revealed = true;
  revealT = instant ? 1 : 0;
  document.getElementById('intro').classList.add('hidden');
  document.getElementById('panel').classList.remove('hidden');
  const badge = document.getElementById('tierBadge');
  badge.textContent = TIERS.find(t => t.key === state.tier).label;
  badge.className = 'tier ' + state.tier;
  if (!instant) {
    flash();
    burst(state.tier === 'legendary' ? 220 : 120);
    if (navigator.vibrate) navigator.vibrate([40, 60, 40]);
  }
}
function flash() {
  const f = document.createElement('div');
  f.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:.85;pointer-events:none;transition:opacity .6s ease-out;z-index:5';
  document.body.appendChild(f);
  requestAnimationFrame(() => requestAnimationFrame(() => { f.style.opacity = '0'; }));
  setTimeout(() => f.remove(), 700);
}

let opening = -1;
document.getElementById('openBtn').addEventListener('click', () => {
  if (opening >= 0) return;
  state.tier = rollTier();
  state.no = state.no || Math.floor(Math.random() * TOTAL) + 1; // 실제로는 서버가 완료 순서대로 발급
  refreshAll();
  opening = 0;
});

// ---------- 팀·도색 UI ----------
const swatchBox = document.getElementById('swatches');
function renderSwatches() {
  swatchBox.innerHTML = '';
  for (const c of TEAMS[state.team].swatches) {
    const b = document.createElement('button');
    b.style.background = c;
    b.setAttribute('aria-label', '색 ' + c);
    if (c.toLowerCase() === state.color.toLowerCase()) b.classList.add('on');
    b.addEventListener('click', () => { state.color = c; refreshAll(); });
    swatchBox.appendChild(b);
  }
  document.getElementById('customColor').value = state.color;
}
document.getElementById('customColor').addEventListener('input', e => { state.color = e.target.value; refreshAll(); });
document.querySelectorAll('#teamSeg button').forEach(b => b.addEventListener('click', () => {
  state.team = b.dataset.team;
  state.color = TEAMS[state.team].main;
  refreshAll();
}));
document.getElementById('tiltBtn').addEventListener('click', enableTilt);

function refreshAll() {
  if (!state.color) state.color = TEAMS[state.team].main;
  document.querySelectorAll('#teamSeg button').forEach(b => b.classList.toggle('on', b.dataset.team === state.team));
  document.getElementById('serial').textContent = state.no ? `No. ${String(state.no).padStart(2, '0')} / ${TOTAL}` : `No. -- / ${TOTAL}`;
  applyColors();
  if (state.tier) { applyTier(); setAmbientSparkles(); writeHash(); }
  paintBackground();
  paintPlate();
  renderSwatches();
}

// ---------- 저장 ----------
const toastEl = document.getElementById('toast');
let toastTimer;
function toast(msg) {
  toastEl.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.textContent = ''; }, 3500);
}
function fileBase() { return `my-figure_No${String(state.no).padStart(2, '0')}_${state.tier}`; }

async function deliver(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [file], title: '나만의 피규어' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

document.getElementById('saveCard').addEventListener('click', () => {
  renderer.render(scene, camera);
  const W = 1080, H = 1920;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const src = renderer.domElement;
  const s = Math.max(W / src.width, H / src.height);
  g.drawImage(src, (W - src.width * s) / 2, (H - src.height * s) / 2 - 60, src.width * s, src.height * s);
  const t = TEAMS[state.team];
  g.strokeStyle = t.accent; g.lineWidth = 14; g.strokeRect(28, 28, W - 56, H - 56);
  g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(28, H - 330, W - 56, 302);
  g.textAlign = 'center';
  g.fillStyle = '#ffffff'; g.font = '600 34px system-ui, sans-serif';
  g.fillText('HAI 2026 · 연구 참여 기념 피규어', W / 2, 110);
  g.fillStyle = t.accent; g.font = '900 120px system-ui, sans-serif';
  g.fillText(`No. ${String(state.no).padStart(2, '0')}`, W / 2, H - 175);
  g.fillStyle = '#ffffff'; g.font = '800 44px system-ui, sans-serif';
  g.fillText(`${TIERS.find(x => x.key === state.tier).label} · ${t.label} / ${TOTAL}`, W / 2, H - 100);
  g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '400 24px system-ui, sans-serif';
  g.fillText('AI로 생성한 비상업적 연구 보상 이미지', W / 2, H - 52);
  c.toBlob(b => deliver(b, fileBase() + '.png'), 'image/png');
});

document.getElementById('saveVideo').addEventListener('click', () => {
  if (recording) return;
  if (!canvas.captureStream || typeof MediaRecorder === 'undefined') { toast('이 브라우저는 영상 저장을 지원하지 않아요'); return; }
  const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const mime = types.find(t => MediaRecorder.isTypeSupported(t)) || '';
  const rec = new MediaRecorder(canvas.captureStream(30), mime ? { mimeType: mime, videoBitsPerSecond: 8e6 } : undefined);
  const chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec.onstop = () => {
    const type = rec.mimeType || 'video/webm';
    deliver(new Blob(chunks, { type }), fileBase() + (type.includes('mp4') ? '.mp4' : '.webm'));
    toast('360° 영상을 저장했어요');
  };
  recording = { start: performance.now(), from: yaw, dur: 4500, rec };
  rec.start();
  toast('360° 영상 녹화 중… (4.5초)');
});

document.getElementById('saveGlb').addEventListener('click', () => {
  new GLTFExporter().parse(figure, glb => {
    deliver(new Blob([glb], { type: 'model/gltf-binary' }), fileBase() + '.glb');
  }, err => toast('3D 파일 저장 실패: ' + err.message), { binary: true });
});

document.getElementById('copyLink').addEventListener('click', async () => {
  writeHash();
  try { await navigator.clipboard.writeText(location.href); toast('내 피규어 링크를 복사했어요. 언제든 이 링크로 다시 볼 수 있어요'); }
  catch { prompt('이 링크를 저장하세요', location.href); }
});

// ---------- 매 프레임 ----------
const clock = new THREE.Clock();
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const now = performance.now();

  // 캡슐 개봉 연출
  if (!revealed) {
    if (!capsule.parent) scene.add(capsule);
    figure.visible = false;
    if (opening < 0) {
      capsule.rotation.z = Math.sin(now / 180) * 0.08 * (Math.sin(now / 900) > 0.6 ? 1 : 0.15);
      capsule.rotation.y += dt * 0.6;
    } else {
      opening += dt;
      capsule.rotation.z = Math.sin(opening * 60) * 0.12;
      if (opening > 0.6) { reveal(false); }
    }
  } else {
    figure.visible = true;
    revealT = Math.min(1, revealT + dt * 1.6);
    const k = revealT;
    const ease = 1 - Math.pow(2, -10 * k) * Math.cos(k * 10.5); // 살짝 튕기는 등장
    figure.scale.setScalar(Math.max(0.001, ease));
    if (capsule.parent) {
      capTop.position.y += dt * 6; capBottom.position.y -= dt * 6;
      capTop.rotation.z += dt * 4;
      for (const m of [capTop.material, capBottom.material, capBand.material]) m.opacity = Math.max(0, m.opacity - dt * 2.5);
      if (capTop.material.opacity <= 0) scene.remove(capsule);
    }

    // 회전: 녹화 중이면 정확히 한 바퀴, 아니면 드래그 + 관성 + 자동 회전 + 기울기
    if (recording) {
      const p = Math.min(1, (now - recording.start) / recording.dur);
      yaw = recording.from + p * Math.PI * 2;
      body.rotation.x = 0;
      if (p >= 1) { recording.rec.stop(); recording = null; }
    } else {
      if (!dragging) {
        targetYaw += spin; spin *= 0.94;
        if (!tiltOn && now - lastInteract > 2500) targetYaw += dt * 0.5;
      }
      const goal = targetYaw + (tiltOn ? tiltYaw : 0);
      yaw += (goal - yaw) * Math.min(1, dt * 9);
      pitch += ((tiltOn ? tiltPitch : 0) - pitch) * Math.min(1, dt * 9);
    }
    figure.rotation.y = yaw;
    figure.rotation.x = pitch;

    // 반사광이 기울기를 따라 흘러가게 → 실물을 손에 들고 돌려 보는 느낌
    key.position.set(2.5 - tiltYaw * 4, 4 + tiltPitch * 6, 4);
    rim.position.set(-3 + tiltYaw * 3, 2.5, -3);

    // 흔들기 점프
    if (hopV !== 0 || hopY > 0) {
      hopV -= 14 * dt; hopY += hopV * dt;
      if (hopY <= 0) { hopY = 0; hopV = hopV < -2 ? -hopV * 0.3 : 0; }
    }
    body.position.y = hopY;
  }

  if (ambient) {
    ambient.rotation.y += dt * 0.25;
    ambient.material.opacity = 0.65 + Math.sin(now / 260) * 0.35;
  }
  updateBursts(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

// ---------- 시작 ----------
if (fromLink) {
  refreshAll();
  reveal(true);
} else {
  state.color = TEAMS[state.team].main;
  refreshAll();
}
tick();
