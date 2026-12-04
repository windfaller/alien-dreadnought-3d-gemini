/**
 * Main Three.js Application — Helios-Phage Alien Star-Eater Dreadnought (噬星級・異型恆星巨艦)
 *
 * Hardened for 100% CSP-safe rendering across Sandboxed Artifact Previews, <agent-embed>,
 * file:// offline HTML, and Vite dev servers:
 * - Synchronous pure-JS fflate gunzipSync (Zero DecompressionStream / Response / fetch / blob:!)
 * - Synchronous CanvasTexture PBR & Micro-City Window Materials (Zero async Image / blob:!)
 * - Safe viewport dimensions + ResizeObserver (Zero 0x0 NaN aspect or incomplete framebuffers!)
 */

import './style.css';
import * as THREE from 'three';
import { gunzipSync } from 'fflate';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import dreadnoughtMeta from './dreadnought_metadata.json';
import { createDreadnoughtMaterialLibrary } from './materials.js';
import { createCosmicVFXSystem } from './vfxSystem.js';
import { createSciFiSoundEngine } from './soundEngine.js';
import { I18N } from './i18n.js';

// ---------------------------------------------------------------------------
// 1. Safe Viewport Sizing, WebGL Renderer, Camera, Controls & HDR Bloom
// ---------------------------------------------------------------------------
const rootEl = document.getElementById('canvas-root');
const loadingEl = document.getElementById('loading-screen');
const loadingDetail = document.getElementById('loading-detail');

function getSafeViewport() {
  const w = rootEl?.clientWidth || window.innerWidth || document.documentElement.clientWidth || 960;
  const h = rootEl?.clientHeight || window.innerHeight || document.documentElement.clientHeight || 580;
  return {
    width: Math.max(320, w),
    height: Math.max(240, h),
  };
}

const scene = new THREE.Scene();
const initVp = getSafeViewport();
const camera = new THREE.PerspectiveCamera(42, initVp.width / initVp.height, 0.15, 450);

const CAMERA_PRESETS = {
  rightAction: {
    pos: new THREE.Vector3(1.8, 1.35, 13.8),
    target: new THREE.Vector3(2.35, 0.0, 0.0),
  },
  refHomage: {
    pos: new THREE.Vector3(7.4, -2.35, 5.9),
    target: new THREE.Vector3(0.45, 0.15, 0.0),
  },
  solarCore: {
    pos: new THREE.Vector3(0.4, 0.85, 5.6),
    target: new THREE.Vector3(0.0, 0.0, 0.0),
  },
  muzzle: {
    pos: new THREE.Vector3(8.8, 1.1, 4.9),
    target: new THREE.Vector3(4.8, 0.0, 0.0),
  },
  stern: {
    pos: new THREE.Vector3(-7.8, 1.4, 5.8),
    target: new THREE.Vector3(-2.6, 0.0, 0.0),
  },
};

camera.position.copy(CAMERA_PRESETS.rightAction.pos);

let renderer = null;
let composer = null;
let bloomPass = null;
let useDirectRenderFallback = false;

try {
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(initVp.width, initVp.height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  rootEl.appendChild(renderer.domElement);

  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(
    new THREE.Vector2(initVp.width, initVp.height),
    0.24,
    0.42,
    1.05
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
} catch (glErr) {
  console.error('WebGL Initialization Error:', glErr);
  loadingDetail.textContent = `WebGL 初始化失敗: ${glErr.message || glErr}`;
}

const controls = new OrbitControls(camera, renderer ? renderer.domElement : rootEl);
controls.target.copy(CAMERA_PRESETS.rightAction.target);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 3.2;
controls.maxDistance = 42.0;
controls.update();

function handleViewportResize() {
  if (!renderer) return;
  const { width, height } = getSafeViewport();
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  if (composer && !useDirectRenderFallback) {
    composer.setSize(width, height);
    if (bloomPass) bloomPass.setSize(width, height);
  }
}

window.addEventListener('resize', handleViewportResize);
if (typeof ResizeObserver !== 'undefined' && rootEl) {
  const ro = new ResizeObserver(() => handleViewportResize());
  ro.observe(rootEl);
}

// ---------------------------------------------------------------------------
// 2. Cosmic Lighting Rig
// ---------------------------------------------------------------------------
const ambientLight = new THREE.HemisphereLight(0x6b90ff, 0x291528, 0.65);
scene.add(ambientLight);

const solarPointLight = new THREE.PointLight(0xffb84d, 15.0, 26.0, 1.55);
solarPointLight.position.set(0, 0, 0);
scene.add(solarPointLight);

const muzzlePointLight = new THREE.PointLight(0xffe6a3, 0.0, 35.0, 1.4);
muzzlePointLight.position.set(6.9, 0, 0);
scene.add(muzzlePointLight);

const cosmicRimDir = new THREE.DirectionalLight(0x7cb6ff, 2.8);
cosmicRimDir.position.set(-6.0, 9.5, -7.5);
scene.add(cosmicRimDir);

const warmKeyDir = new THREE.DirectionalLight(0xffdca8, 1.45);
warmKeyDir.position.set(5.5, 3.5, 10.0);
scene.add(warmKeyDir);

// ---------------------------------------------------------------------------
// 3. Materials, Cosmic VFX & Procedural Sci-Fi Sound Subsystems
// ---------------------------------------------------------------------------
const matLib = createDreadnoughtMaterialLibrary();
const vfxSys = createCosmicVFXSystem(scene, dreadnoughtMeta);
const soundSys = createSciFiSoundEngine();

// ---------------------------------------------------------------------------
// 4. Synchronous Zero-Blob GLB Decompression & Bone Binding
// ---------------------------------------------------------------------------
let shipRoot = null;
const boneMap = {};
const gltfLoader = new GLTFLoader();

function onShipLoaded(gltf) {
  shipRoot = gltf.scene;
  matLib.applyToScene(shipRoot);

  shipRoot.traverse((obj) => {
    if (obj.isBone) {
      boneMap[obj.name] = obj;
      obj.userData.restPos = obj.position.clone();
      obj.userData.restQuat = obj.quaternion.clone();
    }
  });

  scene.add(shipRoot);
  handleViewportResize();

  requestAnimationFrame(() => {
    loadingEl.classList.add('loaded');
  });
}

function onShipError(err) {
  console.error('GLB Parse/Load Error:', err);
  loadingDetail.textContent = `模型解析錯誤: ${err?.message || err}`;
}

function loadDreadnoughtModel() {
  const embeddedEl = document.getElementById('embedded-glb-gzip-b64');
  if (embeddedEl && embeddedEl.textContent && embeddedEl.textContent.trim().length > 128) {
    try {
      const b64 = embeddedEl.textContent.trim();
      const binStr = atob(b64);
      const compressed = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) {
        compressed[i] = binStr.charCodeAt(i);
      }
      // 100% Synchronous pure-JS gunzip (no Response, no DecompressionStream, no CSP issues!)
      const rawBytes = gunzipSync(compressed);
      const exactBuffer = rawBytes.buffer.slice(
        rawBytes.byteOffset,
        rawBytes.byteOffset + rawBytes.byteLength
      );
      gltfLoader.parse(exactBuffer, '', onShipLoaded, onShipError);
      return;
    } catch (e) {
      onShipError(e);
      return;
    }
  }

  gltfLoader.load('./models/helios_phage_dreadnought.glb', onShipLoaded, undefined, onShipError);
}

loadDreadnoughtModel();

// ---------------------------------------------------------------------------
// 5. Rightward Animation State Machine (Auto Cinema Loop + Manual Triggers)
// ---------------------------------------------------------------------------
const appState = {
  lang: 'zh-TW',
  mode: 'auto',
  autoClock: 0.0,
  unfoldRatio: 0.0,
  targetUnfold: 0.0,
  flightSpeed: 1.5,
  userSpeed: 1.5,
  firingActive: false,
  fireTimer: 0.0,
  chargeRatio: 0.0,
  beamPower: 0.0,
  recoilOffset: 0.0,
  hudHidden: false,
};

function smoothstep(a, b, x) {
  const t = Math.max(0.0, Math.min(1.0, (x - a) / (b - a)));
  return t * t * (3.0 - 2.0 * t);
}

function triggerSuperCannonFire() {
  appState.firingActive = true;
  appState.fireTimer = 0.0;
  soundSys.playChargeUp(1.0);
  setTimeout(() => {
    if (appState.firingActive) {
      soundSys.playCannonBlast();
    }
  }, 1020);
}

// ---------------------------------------------------------------------------
// 6. UI Wiring & 5-Language i18n
// ---------------------------------------------------------------------------
const dom = {
  badge: document.getElementById('txt-badge'),
  title: document.getElementById('txt-title'),
  subtitle: document.getElementById('txt-subtitle'),
  statusLabel: document.getElementById('txt-status-label'),
  statusValue: document.getElementById('txt-status-value'),
  statusDot: document.getElementById('status-dot'),
  timelineFill: document.getElementById('timeline-fill'),
  secModes: document.getElementById('txt-sec-modes'),
  btnAuto: document.getElementById('btn-mode-auto'),
  btnCruise: document.getElementById('btn-mode-cruise'),
  btnUnfold: document.getElementById('btn-mode-unfold'),
  btnFire: document.getElementById('btn-mode-fire'),
  lblUnfold: document.getElementById('txt-lbl-unfold'),
  valUnfold: document.getElementById('val-unfold'),
  rngUnfold: document.getElementById('rng-unfold'),
  lblSpeed: document.getElementById('txt-lbl-speed'),
  valSpeed: document.getElementById('val-speed'),
  rngSpeed: document.getElementById('rng-speed'),
  secCameras: document.getElementById('txt-sec-cameras'),
  camRight: document.getElementById('cam-right'),
  camRef: document.getElementById('cam-ref'),
  camCore: document.getElementById('cam-core'),
  camMuzzle: document.getElementById('cam-muzzle'),
  camStern: document.getElementById('cam-stern'),
  btnSound: document.getElementById('btn-sound'),
  btnHideHud: document.getElementById('btn-hide-hud'),
  btnRestoreHud: document.getElementById('btn-restore-hud'),
  hint: document.getElementById('txt-hint'),
  loadingTitle: document.getElementById('loading-title'),
};

function applyLanguage(lang) {
  if (!I18N[lang]) return;
  appState.lang = lang;
  const t = I18N[lang];
  dom.badge.textContent = t.badge;
  dom.title.textContent = t.title;
  dom.subtitle.textContent = t.subtitle;
  dom.statusLabel.textContent = t.statusLabel;
  dom.secModes.textContent = t.secModes;
  dom.btnAuto.textContent = t.btnAuto;
  dom.btnCruise.textContent = t.btnCruise;
  dom.btnUnfold.textContent = t.btnUnfold;
  dom.btnFire.textContent = t.btnFire;
  dom.lblUnfold.textContent = t.lblUnfoldSlider;
  dom.lblSpeed.textContent = t.lblSpeedSlider;
  dom.secCameras.textContent = t.secCameras;
  dom.camRight.textContent = t.camRightAction;
  dom.camRef.textContent = t.camRefHomage;
  dom.camCore.textContent = t.camSolarCore;
  dom.camMuzzle.textContent = t.camMuzzle;
  dom.camStern.textContent = t.camStern;
  dom.btnSound.textContent = soundSys.isEnabled() ? t.btnSoundOn : t.btnSoundOff;
  dom.btnHideHud.textContent = t.btnHideHud;
  dom.btnRestoreHud.textContent = t.btnShowHud;
  dom.hint.textContent = t.hintControls;
  dom.loadingTitle.textContent = t.loadingTitle;

  document.querySelectorAll('.lang-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.lang === lang);
  });
}

document.querySelectorAll('.lang-btn').forEach((btn) => {
  btn.addEventListener('click', () => applyLanguage(btn.dataset.lang));
});

function setActiveModeButton(activeId) {
  [dom.btnAuto, dom.btnCruise, dom.btnUnfold, dom.btnFire].forEach((b) => {
    b.classList.toggle('active', b.id === activeId);
  });
}

dom.btnAuto.addEventListener('click', () => {
  appState.mode = 'auto';
  appState.autoClock = 0.0;
  appState.firingActive = false;
  setActiveModeButton('btn-mode-auto');
});

dom.btnCruise.addEventListener('click', () => {
  if (appState.unfoldRatio > 0.3) soundSys.playTransformClank(false);
  appState.mode = 'cruise';
  appState.targetUnfold = 0.0;
  appState.firingActive = false;
  setActiveModeButton('btn-mode-cruise');
});

dom.btnUnfold.addEventListener('click', () => {
  if (appState.unfoldRatio < 0.7) soundSys.playTransformClank(true);
  appState.mode = 'unfold';
  appState.targetUnfold = 1.0;
  appState.firingActive = false;
  setActiveModeButton('btn-mode-unfold');
});

dom.btnFire.addEventListener('click', () => {
  if (appState.unfoldRatio < 0.8) soundSys.playTransformClank(true);
  appState.mode = 'fire';
  appState.targetUnfold = 1.0;
  setActiveModeButton('btn-mode-fire');
  triggerSuperCannonFire();
});

dom.rngUnfold.addEventListener('input', (e) => {
  appState.mode = 'manual';
  appState.firingActive = false;
  appState.targetUnfold = Number(e.target.value) / 100.0;
  appState.unfoldRatio = appState.targetUnfold;
  setActiveModeButton('');
});

dom.rngSpeed.addEventListener('input', (e) => {
  appState.userSpeed = Number(e.target.value) / 10.0;
  dom.valSpeed.textContent = `${appState.userSpeed.toFixed(1)}x`;
});

let camAnim = null;
function flyToPreset(key) {
  const p = CAMERA_PRESETS[key];
  if (!p) return;
  camAnim = {
    t0: performance.now(),
    dur: 1050,
    fromPos: camera.position.clone(),
    toPos: p.pos.clone(),
    fromTgt: controls.target.clone(),
    toTgt: p.target.clone(),
  };
  document.querySelectorAll('.cam-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.cam === key);
  });
}

document.querySelectorAll('.cam-btn').forEach((btn) => {
  btn.addEventListener('click', () => flyToPreset(btn.dataset.cam));
});

dom.btnSound.addEventListener('click', () => {
  const on = soundSys.toggle();
  const t = I18N[appState.lang];
  dom.btnSound.textContent = on ? t.btnSoundOn : t.btnSoundOff;
  dom.btnSound.classList.toggle('active', on);
});

function toggleHud() {
  appState.hudHidden = !appState.hudHidden;
  document.body.classList.toggle('hud-hidden', appState.hudHidden);
  dom.btnRestoreHud.classList.toggle('hidden', !appState.hudHidden);
}

dom.btnHideHud.addEventListener('click', toggleHud);
dom.btnRestoreHud.addEventListener('click', toggleHud);

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyH') {
    toggleHud();
  } else if (e.code === 'Space') {
    e.preventDefault();
    dom.btnFire.click();
  }
});

let initialLang = 'zh-TW';
try {
  const qLang = new URLSearchParams(window.location.search).get('lang');
  if (qLang && I18N[qLang]) initialLang = qLang;
} catch (_) {
  // Ignore URL access errors in restricted sandbox iframes
}
applyLanguage(initialLang);

// ---------------------------------------------------------------------------
// 7. Real-Time 60fps Skeletal Bone & VFX Animation Loop
// ---------------------------------------------------------------------------
const tempQuat = new THREE.Quaternion();
const tempAxis = new THREE.Vector3();
const xAxis = new THREE.Vector3(1, 0, 0);
const zAxis = new THREE.Vector3(0, 0, 1);

const astroAxes = [
  new THREE.Vector3(0.92, 0.24, 0.31).normalize(),
  new THREE.Vector3(0.32, 0.86, -0.39).normalize(),
  new THREE.Vector3(-0.28, 0.44, 0.85).normalize(),
];

let prevTime = performance.now();
let prevAutoTrigger = false;

function animate(now) {
  requestAnimationFrame(animate);
  if (!renderer) return;

  const dt = Math.min(0.05, Math.max(0.0001, (now - prevTime) / 1000.0));
  prevTime = now;
  const elapsed = now / 1000.0;

  if (camAnim) {
    const u = Math.min(1.0, (now - camAnim.t0) / camAnim.dur);
    const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    camera.position.lerpVectors(camAnim.fromPos, camAnim.toPos, ease);
    controls.target.lerpVectors(camAnim.fromTgt, camAnim.toTgt, ease);
    if (u >= 1.0) camAnim = null;
  }

  const AUTO_PERIOD = 13.5;
  let statusKey = 'stateCruise';
  let dotClass = 'status-dot';
  let progressPct = 0;

  if (appState.mode === 'auto') {
    appState.autoClock = (appState.autoClock + dt) % AUTO_PERIOD;
    const t = appState.autoClock;
    progressPct = (t / AUTO_PERIOD) * 100.0;

    if (t < 3.6) {
      appState.targetUnfold = 0.0;
      appState.flightSpeed = appState.userSpeed * 1.35;
      statusKey = 'stateCruise';
      prevAutoTrigger = false;
    } else if (t < 6.4) {
      if (t < 3.75 && appState.unfoldRatio < 0.1) soundSys.playTransformClank(true);
      appState.targetUnfold = smoothstep(3.6, 5.9, t);
      appState.flightSpeed = appState.userSpeed * 0.85;
      statusKey = 'stateUnfold';
      dotClass = 'status-dot unfold';
    } else if (t < 10.9) {
      appState.targetUnfold = 1.0;
      appState.flightSpeed = appState.userSpeed * 0.55;
      if (!prevAutoTrigger) {
        prevAutoTrigger = true;
        triggerSuperCannonFire();
      }
      statusKey = appState.beamPower > 0.05 ? 'stateFire' : 'stateCharge';
      dotClass = 'status-dot fire';
    } else {
      if (t < 11.05 && appState.unfoldRatio > 0.9) soundSys.playTransformClank(false);
      appState.targetUnfold = 1.0 - smoothstep(10.9, 13.1, t);
      appState.flightSpeed = appState.userSpeed * 1.15;
      statusKey = 'stateCruise';
    }
  } else {
    appState.flightSpeed = appState.userSpeed;
    progressPct = appState.firingActive ? Math.min(100, (appState.fireTimer / 3.8) * 100) : appState.unfoldRatio * 100;
    if (appState.firingActive) {
      statusKey = appState.beamPower > 0.05 ? 'stateFire' : 'stateCharge';
      dotClass = 'status-dot fire';
    } else if (appState.targetUnfold > 0.45) {
      statusKey = 'stateUnfold';
      dotClass = 'status-dot unfold';
    } else {
      statusKey = 'stateCruise';
    }
  }

  if (appState.mode !== 'manual') {
    appState.unfoldRatio += (appState.targetUnfold - appState.unfoldRatio) * Math.min(1.0, dt * 4.2);
    dom.rngUnfold.value = String(Math.round(appState.unfoldRatio * 100));
  }
  dom.valUnfold.textContent = `${Math.round(appState.unfoldRatio * 100)}%`;

  let beamElapsed = 0.0;
  if (appState.firingActive) {
    appState.fireTimer += dt;
    const ft = appState.fireTimer;

    if (ft < 1.02) {
      appState.chargeRatio = smoothstep(0.0, 1.02, ft);
      appState.beamPower = 0.0;
      appState.recoilOffset = 0.0;
    } else if (ft < 3.35) {
      beamElapsed = ft - 1.02;
      appState.chargeRatio = 1.0 - smoothstep(2.7, 3.35, ft);
      const rampIn = smoothstep(1.02, 1.14, ft);
      const rampOut = 1.0 - smoothstep(2.85, 3.35, ft);
      appState.beamPower = rampIn * rampOut;

      if (ft < 1.20) {
        appState.recoilOffset = smoothstep(1.02, 1.18, ft);
      } else {
        appState.recoilOffset = 1.0 - smoothstep(1.20, 2.95, ft);
      }
    } else {
      appState.firingActive = false;
      appState.chargeRatio = 0.0;
      appState.beamPower = 0.0;
      appState.recoilOffset = 0.0;
    }
  } else {
    appState.chargeRatio *= Math.max(0, 1 - dt * 6);
    appState.beamPower *= Math.max(0, 1 - dt * 8);
    appState.recoilOffset *= Math.max(0, 1 - dt * 5);
  }

  const tDict = I18N[appState.lang];
  dom.statusValue.textContent = tDict[statusKey];
  dom.statusDot.className = dotClass;
  dom.timelineFill.style.width = `${progressPct.toFixed(1)}%`;

  const uf = appState.unfoldRatio;
  const rec = appState.recoilOffset;

  if (shipRoot) {
    const hoverY = Math.sin(elapsed * 1.45) * 0.09;
    const hoverPitch = Math.sin(elapsed * 1.1) * 0.012;
    shipRoot.position.set(-rec * 0.16, hoverY, 0.0);
    shipRoot.rotation.set(0, 0, hoverPitch);

    const spinBoost = 1.0 + uf * 1.4 + appState.chargeRatio * 2.2;
    ['BONE_Astrolabe_01', 'BONE_Astrolabe_02', 'BONE_Astrolabe_03'].forEach((bname, idx) => {
      const b = boneMap[bname];
      if (!b) return;
      const dir = idx === 1 ? -1.15 : idx === 0 ? 1.45 : 0.95;
      tempQuat.setFromAxisAngle(astroAxes[idx], elapsed * dir * spinBoost);
      b.quaternion.copy(b.userData.restQuat).multiply(tempQuat);
    });

    const bHub = boneMap.BONE_ClawHub;
    if (bHub) {
      const rollAngle = elapsed * 0.24 * (0.25 + uf * 0.75);
      tempQuat.setFromAxisAngle(xAxis, rollAngle);
      bHub.quaternion.copy(bHub.userData.restQuat).multiply(tempQuat);
    }

    dreadnoughtMeta.claws.forEach((clawInfo) => {
      const bClaw = boneMap[clawInfo.bone];
      if (!bClaw) return;
      const tierScale = clawInfo.tier === 'outer' ? 1.0 : 0.80;
      const foldInCruise = 0.27;
      const flareOutUnfold = -0.32;
      const angle = (foldInCruise + uf * (flareOutUnfold - foldInCruise) - rec * 0.09) * tierScale;
      tempAxis.fromArray(clawInfo.hingeAxis).normalize();
      tempQuat.setFromAxisAngle(tempAxis, angle);
      bClaw.quaternion.copy(bClaw.userData.restQuat).multiply(tempQuat);
    });

    const splitY = uf * 0.28 + appState.chargeRatio * 0.04 + rec * 0.05;
    const slideX = uf * 0.24 - rec * 0.62;
    [
      { name: 'BONE_CannonRail_Upper', signY: 1.0 },
      { name: 'BONE_CannonRail_Lower', signY: -1.0 },
    ].forEach(({ name, signY }) => {
      const bRail = boneMap[name];
      if (!bRail) return;
      bRail.position.set(
        bRail.userData.restPos.x + slideX,
        bRail.userData.restPos.y + signY * splitY,
        bRail.userData.restPos.z
      );
      const jawPitch = (uf * 0.028 + rec * 0.025) * signY;
      tempQuat.setFromAxisAngle(zAxis, jawPitch);
      bRail.quaternion.copy(bRail.userData.restQuat).multiply(tempQuat);
    });

    const waveFreq = 2.6 + appState.flightSpeed * 1.4;
    for (let tIdx = 1; tIdx <= 12; tIdx++) {
      const pad = String(tIdx).padStart(2, '0');
      const ang = (tIdx / 12.0) * Math.PI * 2.0;
      tempAxis.set(0, Math.cos(ang), Math.sin(ang)).normalize();
      ['A', 'B', 'C'].forEach((seg, jIdx) => {
        const bt = boneMap[`BONE_Tendril_${pad}_${seg}`];
        if (!bt) return;
        const swim = Math.sin(elapsed * waveFreq - jIdx * 0.9 + tIdx * 0.85) * (0.07 + jIdx * 0.055);
        const whip = rec * (0.16 + jIdx * 0.11);
        tempQuat.setFromAxisAngle(tempAxis, swim + whip);
        bt.quaternion.copy(bt.userData.restQuat).multiply(tempQuat);
      });
    }
  }

  const energySurge = Math.max(appState.chargeRatio * 0.7, appState.beamPower);
  solarPointLight.intensity = 14.0 + energySurge * 14.0;
  muzzlePointLight.intensity = appState.beamPower * 18.0 + appState.chargeRatio * 6.0;
  if (bloomPass) {
    bloomPass.strength = 0.24 + appState.chargeRatio * 0.06 + appState.beamPower * 0.14;
  }

  matLib.materials.goldCoreGlow.emissiveIntensity = 1.65 + uf * 0.55 + energySurge * 2.4;
  matLib.materials.solarCore.emissiveIntensity = 2.35 + energySurge * 3.2;

  if (appState.beamPower > 0.15 && !camAnim) {
    const shake = appState.beamPower * 0.035;
    camera.position.x += (Math.random() - 0.5) * shake;
    camera.position.y += (Math.random() - 0.5) * shake;
  }

  vfxSys.update(dt, elapsed, {
    flightSpeed: appState.flightSpeed,
    chargeRatio: appState.chargeRatio,
    beamPower: appState.beamPower,
    beamElapsed,
    recoilOffset: appState.recoilOffset,
  });

  controls.update();

  if (composer && !useDirectRenderFallback) {
    try {
      composer.render();
    } catch (compErr) {
      console.warn('EffectComposer fallback to direct WebGLRenderer:', compErr);
      useDirectRenderFallback = true;
      renderer.render(scene, camera);
    }
  } else {
    renderer.render(scene, camera);
  }
}

requestAnimationFrame(animate);
