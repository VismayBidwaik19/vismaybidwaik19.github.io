// 나만의 피규어: 캡슐 개봉 → 등급 공개 → 자유 회전·확대·기울이기·흔들기 → 도색 → 저장
// 지금 피규어는 three.js 도형으로 만든 임시 모델이다. 실제 서비스에서는 Meshy로 변환한 GLB를 불러온다.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { TEAMS, TOTAL } from './config.js';

const TIERS = [
  { key: 'legendary', label: 'LEGENDARY', p: 0.10 },
  { key: 'rare', label: 'RARE', p: 0.30 },
  { key: 'normal', label: 'NORMAL', p: 0.60 },
];
const PIVOT_Y = 1.25; // 피규어 몸 중심. 이 점을 기준으로 돌려야 위·아래를 자연스럽게 볼 수 있다

// ---------- 상태 (URL 해시에 저장해 '내 링크'로 다시 열 수 있게 함) ----------
// figure.html?open=1#... 은 설문 직후: 등급·번호는 정해져 있고 캡슐 개봉 연출만 남은 상태
const state = { team: 't1', tier: null, color: null, no: null };
const fromLink = readHash();
const openFresh = new URLSearchParams(location.search).get('open') === '1';

function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (!h.get('tier')) return false;
  state.team = TEAMS[h.get('team')]?.figure ? h.get('team') : 't1';
  state.tier = TIERS.some(t => t.key === h.get('tier')) ? h.get('tier') : 'normal';
  state.color = /^[0-9a-f]{6}$/i.test(h.get('color') || '') ? '#' + h.get('color') : null;
  state.no = Math.min(TOTAL, Math.max(1, parseInt(h.get('no'), 10) || 1));
  return true;
}
function writeHash() {
  const h = new URLSearchParams({ team: state.team, tier: state.tier, color: state.color.slice(1), no: state.no });
  history.replaceState(null, '', location.pathname + '#' + h.toString());
}
function rollTier() {
  let r = Math.random();
  for (const t of TIERS) { if ((r -= t.p) < 0) return t.key; }
  return 'normal';
}
const fig = () => TEAMS[state.team].figure;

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

scene.add(new THREE.HemisphereLight(0xffffff, 0x222233, 0.35));
const key = new THREE.DirectionalLight(0xffffff, 1.6);
key.position.set(2.5, 4, 4);
scene.add(key);
const fill = new THREE.DirectionalLight(0xffffff, 0.5);
fill.position.set(0, -4, 2); // 발밑을 들여다볼 때도 어둡지 않게
scene.add(fill);
const rim = new THREE.DirectionalLight(0xff3355, 2.2);
rim.position.set(-3, 2.5, -3);
scene.add(rim);

const bgCanvas = document.createElement('canvas');
bgCanvas.width = 512; bgCanvas.height = 1024;
const bgTex = new THREE.CanvasTexture(bgCanvas);
bgTex.colorSpace = THREE.SRGBColorSpace;
scene.background = bgTex;
function paintBackground() {
  const [c1, c2] = fig().bg;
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
  for (const m of armor) { m.metalness = 0.05; m.roughness = 0.6; m.clearcoat = 0; m.iridescence = 0; }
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
  const f = fig();
  mat.main.color.set(state.color);
  mat.cape.color.set(state.color).multiplyScalar(0.55);
  mat.dark.color.set(f.dark);
  mat.accent.color.set(f.accent);
  rim.color.set(f.rim);
}

// ---------- 임시 피규어 (치비 비율의 '모래의 황제' 모티프) ----------
const pivot = new THREE.Group();   // 회전 중심
pivot.position.y = PIVOT_Y;
scene.add(pivot);
const figure = new THREE.Group();  // 받침대 포함 전체
figure.position.y = -PIVOT_Y;
pivot.add(figure);
const body = new THREE.Group();    // 흔들기 점프는 body만
figure.add(body);

function mesh(geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  return o;
}
function textCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return [c, t];
}

// 받침대 (육각형) + 앞 명판 + 바닥 각인
const base = mesh(new THREE.CylinderGeometry(0.95, 1.0, 0.18, 6), mat.dark, 0, 0.09, 0);
base.rotation.y = Math.PI / 6;
figure.add(base);
const baseRim = mesh(new THREE.CylinderGeometry(1.0, 1.03, 0.05, 6), mat.accent, 0, 0.025, 0);
baseRim.rotation.y = Math.PI / 6;
figure.add(baseRim);

const [plateCanvas, plateTex] = textCanvas(512, 96);
figure.add(mesh(new THREE.PlaneGeometry(0.86, 0.16),
  new THREE.MeshStandardMaterial({ name: 'plate', map: plateTex, metalness: 0.4, roughness: 0.4 }), 0, 0.1, 0.855));
function paintPlate() {
  const g = plateCanvas.getContext('2d');
  g.fillStyle = '#0b0b0e'; g.fillRect(0, 0, 512, 96);
  g.strokeStyle = fig().accent; g.lineWidth = 6; g.strokeRect(5, 5, 502, 86);
  g.fillStyle = fig().accent;
  g.font = '800 44px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(`No. ${String(state.no || 0).padStart(2, '0')} / ${TOTAL}`, 256, 50);
  plateTex.needsUpdate = true;
}

const [stampCanvas, stampTex] = textCanvas(512, 512);
const stamp = mesh(new THREE.CircleGeometry(0.72, 48),
  new THREE.MeshStandardMaterial({ name: 'stamp', map: stampTex, roughness: 0.7 }), 0, -0.002, 0);
stamp.rotation.x = Math.PI / 2; // 아래를 향함: 피규어를 뒤집으면 보이는 바닥 각인
figure.add(stamp);
function paintStamp() {
  const g = stampCanvas.getContext('2d');
  g.fillStyle = '#16171c'; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = fig().accent; g.lineWidth = 8;
  g.beginPath(); g.arc(256, 256, 236, 0, Math.PI * 2); g.stroke();
  g.fillStyle = fig().accent; g.textAlign = 'center';
  g.font = '700 34px system-ui, sans-serif'; g.fillText('HAI RESEARCH EDITION', 256, 170);
  g.font = '900 96px system-ui, sans-serif'; g.fillText(`No.${String(state.no || 0).padStart(2, '0')}`, 256, 285);
  g.font = '600 30px system-ui, sans-serif'; g.fillText(`${TIERS.find(t => t.key === state.tier)?.label || ''} · 2026`, 256, 350);
  g.fillStyle = 'rgba(255,255,255,.45)'; g.font = '400 22px system-ui, sans-serif';
  g.fillText('NOT FOR SALE', 256, 400);
  stampTex.needsUpdate = true;
}

// 몸
body.add(mesh(new THREE.CapsuleGeometry(0.13, 0.2, 6, 16), mat.dark, -0.17, 0.42, 0));
body.add(mesh(new THREE.CapsuleGeometry(0.13, 0.2, 6, 16), mat.dark, 0.17, 0.42, 0));
for (const s of [-1, 1]) { // 신발 밑창: 발밑을 볼 때 보이는 부분
  const sole = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 20), mat.accent, 0.17 * s, 0.21, 0.03);
  sole.scale.z = 1.3;
  body.add(sole);
}
body.add(mesh(new THREE.CylinderGeometry(0.33, 0.42, 0.62, 32), mat.main, 0, 0.9, 0));
const belt = mesh(new THREE.TorusGeometry(0.41, 0.045, 12, 40), mat.accent, 0, 0.66, 0);
belt.rotation.x = Math.PI / 2;
body.add(belt);
const star = mesh(new THREE.OctahedronGeometry(0.09), mat.accent, 0, 1.0, 0.37);
star.scale.set(1, 1.3, 0.45);
body.add(star);
body.add(mesh(new THREE.CylinderGeometry(0.42, 0.66, 0.98, 32, 1, true, Math.PI / 2, Math.PI), mat.cape, 0, 0.78, -0.02));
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

const spear = new THREE.Group();
spear.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.3, 12), mat.accent, 0, 0, 0));
spear.add(mesh(new THREE.ConeGeometry(0.09, 0.34, 4), mat.accent, 0, 1.32, 0));
const guard = mesh(new THREE.TorusGeometry(0.08, 0.025, 8, 16), mat.accent, 0, 1.12, 0);
guard.rotation.x = Math.PI / 2;
spear.add(guard);
spear.position.set(0.66, 1.15, 0.1);
spear.rotation.z = -0.08;
body.add(spear);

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
// 정수리 보석: 위에서 내려다볼 때의 포인트
body.add(mesh(new THREE.OctahedronGeometry(0.07), mat.accent, 0, 2.33, 0.05));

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
    const a = Math.random() * Math.PI * 2, r = 0.9 + Math.random() * 0.9;
    pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.random() * 2.8; pos[i * 3 + 2] = Math.sin(a) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.07, map: dotTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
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
    color: new THREE.Color(fig().accent),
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

// ---------- 카메라·확대 ----------
let zoom = 1;
function placeCamera() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  const portrait = camera.aspect < 0.8;
  camera.fov = portrait ? 38 : 30;
  const dist = (portrait ? 9.4 : 9.4) * zoom;
  camera.position.set(0, PIVOT_Y + 0.45 * zoom, dist);
  camera.lookAt(0, PIVOT_Y, 0);
  // 아래쪽 조작 패널에 가리지 않도록 화면 속 피규어를 위로 올린다
  camera.setViewOffset(w, h, 0, h * 0.15, w, h);
  camera.updateProjectionMatrix();
}
function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  placeCamera();
}
window.addEventListener('resize', resize);
resize();

// ---------- 조작: 자유 회전(위·아래·뒤 모두) + 관성 + 핀치 확대 ----------
// 드래그 방향 그대로 화면 기준 축으로 돌린다 (트랙볼). 위아래 제한이 없어서 정수리·발밑·바닥 각인까지 볼 수 있다.
const AX_Y = new THREE.Vector3(0, 1, 0), AX_X = new THREE.Vector3(1, 0, 0);
const userQ = new THREE.Quaternion().setFromAxisAngle(AX_Y, 0.35);
const tiltQ = new THREE.Quaternion();
const tmpQ = new THREE.Quaternion();
let vx = 0, vy = 0;
let lastInteract = 0;
const pointers = new Map();
let pinch0 = null;

function rotateBy(dx, dy) {
  userQ.premultiply(tmpQ.setFromAxisAngle(AX_Y, dx));
  userQ.premultiply(tmpQ.setFromAxisAngle(AX_X, dy));
  userQ.normalize();
}
canvas.addEventListener('pointerdown', e => {
  if (!revealed) return;
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  vx = vy = 0;
  lastInteract = performance.now();
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), zoom };
  }
});
canvas.addEventListener('pointermove', e => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  lastInteract = performance.now();
  if (pointers.size >= 2 && pinch0) {
    const [a, b] = [...pointers.values()];
    zoom = THREE.MathUtils.clamp(pinch0.zoom * pinch0.d / Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), 0.5, 1.6);
    placeCamera();
    return;
  }
  const k = 0.0085; // 화면 너비만큼 끌면 약 반 바퀴
  rotateBy(dx * k, dy * k);
  vx = dx * k; vy = dy * k;
});
function endPointer(e) {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch0 = null;
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  zoom = THREE.MathUtils.clamp(zoom * (1 + e.deltaY * 0.001), 0.5, 1.6);
  placeCamera();
  lastInteract = performance.now();
}, { passive: false });
canvas.addEventListener('dblclick', () => revealed && shake()); // PC에서 흔들기 시험용

// 손을 떼고 잠시 지나면 천천히 똑바로 서며 자동 회전
const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const uprightQ = new THREE.Quaternion();
function settleUpright(dt) {
  euler.setFromQuaternion(userQ, 'YXZ');
  uprightQ.setFromAxisAngle(AX_Y, euler.y);
  userQ.slerp(uprightQ, Math.min(1, dt * 1.4));
}
function resetView() {
  vx = vy = 0; zoom = 1; placeCamera();
  lastInteract = 0;
}

// ---------- 기울이기·흔들기 ----------
// 폰을 기울인 만큼 피규어도 크게 기울어진다 (좌우 ±65°, 앞뒤 ±50°). 오래 들고 있으면 기준 각도가 천천히 따라온다.
let tiltOn = false, tiltYaw = 0, tiltPitch = 0, beta0 = null, gammaF = 0, betaF = 0;
function onOrient(e) {
  if (e.gamma == null) return;
  tiltOn = true;
  let gamma = e.gamma, beta = e.beta;
  const ang = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  if (ang === 90) [gamma, beta] = [-beta, gamma];
  else if (ang === -90 || ang === 270) [gamma, beta] = [beta, -gamma];
  if (beta0 === null) beta0 = beta;
  beta0 += (beta - beta0) * 0.004;
  gammaF += (gamma - gammaF) * 0.35;
  betaF += (beta - betaF) * 0.35;
  const clamp = v => Math.max(-1, Math.min(1, v));
  tiltYaw = clamp(gammaF / 40) * 1.13;
  tiltPitch = clamp((betaF - beta0) / 35) * 0.87;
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
  vx += 0.2;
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
let revealed = false, revealT = 0, opening = -1;
let hopY = 0, hopV = 0;
let recording = null;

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
  writeHash(); // ?open=1 을 지워서, 저장한 링크는 다시 열어도 캡슐 없이 바로 보이게
}
function flash() {
  const f = document.createElement('div');
  f.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:.85;pointer-events:none;transition:opacity .6s ease-out;z-index:5';
  document.body.appendChild(f);
  requestAnimationFrame(() => requestAnimationFrame(() => { f.style.opacity = '0'; }));
  setTimeout(() => f.remove(), 700);
}
document.getElementById('openBtn').addEventListener('click', () => {
  if (opening >= 0) return;
  if (!state.tier) state.tier = rollTier();                          // 시제품 단독 실행일 때만
  if (!state.no) state.no = Math.floor(Math.random() * TOTAL) + 1;   // 설문을 거치면 서버가 정한 값이 온다
  refreshAll();
  opening = 0;
});

// ---------- 팀·도색 UI ----------
const swatchBox = document.getElementById('swatches');
function renderSwatches() {
  swatchBox.innerHTML = '';
  for (const c of fig().swatches) {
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
  state.color = fig().main;
  refreshAll();
}));
document.getElementById('tiltBtn').addEventListener('click', enableTilt);
document.getElementById('resetBtn').addEventListener('click', resetView);

function refreshAll() {
  if (!state.color) state.color = fig().main;
  document.querySelectorAll('#teamSeg button').forEach(b => b.classList.toggle('on', b.dataset.team === state.team));
  document.getElementById('serial').textContent = state.no ? `No. ${String(state.no).padStart(2, '0')} / ${TOTAL}` : `No. -- / ${TOTAL}`;
  applyColors();
  if (state.tier) { applyTier(); setAmbientSparkles(); }
  if (revealed) writeHash();
  paintBackground();
  paintPlate();
  paintStamp();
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
  const f = fig();
  g.strokeStyle = f.accent; g.lineWidth = 14; g.strokeRect(28, 28, W - 56, H - 56);
  g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(28, H - 330, W - 56, 302);
  g.textAlign = 'center';
  g.fillStyle = '#ffffff'; g.font = '600 34px system-ui, sans-serif';
  g.fillText('HAI 2026 · 연구 참여 기념 피규어', W / 2, 110);
  g.fillStyle = f.accent; g.font = '900 120px system-ui, sans-serif';
  g.fillText(`No. ${String(state.no).padStart(2, '0')}`, W / 2, H - 175);
  g.fillStyle = '#ffffff'; g.font = '800 44px system-ui, sans-serif';
  g.fillText(`${TIERS.find(x => x.key === state.tier).label} · ${f.label} / ${TOTAL}`, W / 2, H - 100);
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
  euler.setFromQuaternion(userQ, 'YXZ');
  recording = { start: performance.now(), from: euler.y, dur: 4500, rec };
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
const tiltEuler = new THREE.Euler(0, 0, 0, 'YXZ');
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const now = performance.now();

  if (!revealed) {
    if (!capsule.parent) scene.add(capsule);
    figure.visible = false;
    if (opening < 0) {
      capsule.rotation.z = Math.sin(now / 180) * 0.08 * (Math.sin(now / 900) > 0.6 ? 1 : 0.15);
      capsule.rotation.y += dt * 0.6;
    } else {
      opening += dt;
      capsule.rotation.z = Math.sin(opening * 60) * 0.12;
      if (opening > 0.6) reveal(false);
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

    if (recording) {
      // 360° 영상: 똑바로 세워 정확히 한 바퀴
      const p = Math.min(1, (now - recording.start) / recording.dur);
      userQ.setFromAxisAngle(AX_Y, recording.from + p * Math.PI * 2);
      tiltQ.identity();
      if (p >= 1) { recording.rec.stop(); recording = null; }
    } else {
      const holding = pointers.size > 0;
      if (!holding) {
        if (Math.abs(vx) + Math.abs(vy) > 1e-4) { rotateBy(vx, vy); vx *= 0.94; vy *= 0.94; }
        if (now - lastInteract > 3000) {
          settleUpright(dt);
          if (!tiltOn) rotateBy(dt * 0.45, 0);
        }
      }
      tiltEuler.set(tiltOn ? tiltPitch : 0, tiltOn ? tiltYaw : 0, 0, 'YXZ');
      tmpQ.setFromEuler(tiltEuler);
      tiltQ.slerp(tmpQ, Math.min(1, dt * 10));
    }
    pivot.quaternion.copy(tiltQ).multiply(userQ);

    // 반사광이 기울기를 따라 흘러가게 → 실물을 손에 들고 돌려 보는 느낌
    key.position.set(2.5 - tiltYaw * 4, 4 + tiltPitch * 5, 4);
    rim.position.set(-3 + tiltYaw * 3, 2.5, -3);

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
if (fromLink && !openFresh) {
  refreshAll();
  reveal(true);
} else {
  if (!fromLink) state.color = fig().main;
  refreshAll();
}
tick();
