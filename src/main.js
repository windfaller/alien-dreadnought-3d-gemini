/**
 * Main Three.js Application — Helios-Phage Armada vs. Aegis Coalition (Cinema Director's Cut)
 *
 * Key Upgrades:
 * - Cosmic PMREM HDR Environment Reflection Map for realistic metallic specular sheen
 * - Over-the-Shoulder Monumental Depth Framing (12km Flagship dominates foreground-left,
 *   Greebled Terran Fleet & Photorealistic Planet Aethelgard command deep space on the right!)
 * - Automatic 4-Act Director's Cut Camera Choreography (yields immediately to user mouse orbit!)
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
import { createDreadnoughtMaterialLibrary, buildCosmicPMREMEnvironment } from './materials.js';
import { createCosmicVFXSystem } from './vfxSystem.js';
import { createBattleTheatre, PLANET_CENTER, PLANET_RADIUS } from './battleTheatre.js';
import { createSciFiSoundEngine } from './soundEngine.js';
import { I18N } from './i18n.js';

// ---------------------------------------------------------------------------
// 1. Safe Viewport Sizing, WebGL Renderer, PMREM Reflections & Selective Bloom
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
// 36 deg Anamorphic Cinema Focal Length (eliminates wide-angle fish-eye distortion, maximizes monumental scale!)
const camera = new THREE.PerspectiveCamera(36, initVp.width / initVp.height, 0.15, 850);

// 7 Monumental Cinema Camera Presets!
// Default "battlePanorama" uses Over-the-Shoulder 3D Depth Foreshortening so BOTH the colossal
// foreground Dreadnought AND the distant Terran Fleet + Planet Aethelgard look massive!
const CAMERA_PRESETS = {
  battlePanorama: {
    pos: new THREE.Vector3(-1.8, 3.1, 24.8),
    target: new THREE.Vector3(14.6, -0.1, -1.2),
  },
  planetBuster: {
    pos: new THREE.Vector3(15.5, 4.2, 23.5),
    target: new THREE.Vector3(31.5, -0.2, -2.0),
  },
  dogfight: {
    pos: new THREE.Vector3(8.5, 2.1, 10.5),
    target: new THREE.Vector3(14.2, 0.2, -0.2),
  },
  terranFleet: {
    pos: new THREE.Vector3(13.2, 2.2, 8.2),
    target: new THREE.Vector3(21.0, 0.8, 0.2),
  },
  rightAction: {
    pos: new THREE.Vector3(1.6, 1.25, 13.6),
    target: new THREE.Vector3(2.1, 0.0, 0.0),
  },
  refHomage: {
    pos: new THREE.Vector3(7.4, -2.35, 5.9),
    target: new THREE.Vector3(0.45, 0.15, 0.0),
  },
  solarCore: {
    pos: new THREE.Vector3(0.4, 0.85, 5.6),
    target: new THREE.Vector3(0.0, 0.0, 0.0),
  },
};

camera.position.copy(CAMERA_PRESETS.battlePanorama.pos);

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
  renderer.toneMappingExposure = 1.04;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  rootEl.appendChild(renderer.domElement);

  // Bind realistic Cosmic PMREM metallic environment reflections!
  scene.environment = buildCosmicPMREMEnvironment(renderer);

  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(
    new THREE.Vector2(initVp.width, initVp.height),
    0.22,
    0.38,
    1.08
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
} catch (glErr) {
  console.error('WebGL Initialization Error:', glErr);
  loadingDetail.textContent = `WebGL 初始化失敗: ${glErr.message || glErr}`;
}

const controls = new OrbitControls(camera, renderer ? renderer.domElement : rootEl);
controls.target.copy(CAMERA_PRESETS.battlePanorama.target);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.minDistance = 3.2;
controls.maxDistance = 120.0;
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
// 2. Chiaroscuro Cinema Lighting Rig
// ---------------------------------------------------------------------------
const ambientLight = new THREE.HemisphereLight(0x5a82e8, 0x160c18, 0.48);
scene.add(ambientLight);

const solarPointLight = new THREE.PointLight(0xffb84d, 16.0, 28.0, 1.5);
solarPointLight.position.set(0, 0, 0);
scene.add(solarPointLight);

const muzzlePointLight = new THREE.PointLight(0xffe6a3, 0.0, 42.0, 1.35);
muzzlePointLight.position.set(6.9, 0, 0);
scene.add(muzzlePointLight);

// Crisp icy sapphire rim light sculpting obsidian spikes & titanium bevels
const cosmicRimDir = new THREE.DirectionalLight(0x78b8ff, 3.1);
cosmicRimDir.position.set(-5.0, 11.0, -8.5);
scene.add(cosmicRimDir);

// Warm solar key light from left-front
const warmKeyDir = new THREE.DirectionalLight(0xffdfa8, 1.85);
warmKeyDir.position.set(-10.0, 5.0, 14.0);
scene.add(warmKeyDir);

// ---------------------------------------------------------------------------
// 3. Subsystems
// ---------------------------------------------------------------------------
const matLib = createDreadnoughtMaterialLibrary();
const soundSys = createSciFiSoundEngine();
const vfxSys = createCosmicVFXSystem(scene);
const battleTheatre = createBattleTheatre(scene, matLib, soundSys);

// ---------------------------------------------------------------------------
// 4. Synchronous Zero-Blob GLB Decompression
// ---------------------------------------------------------------------------
let shipRoot = null;
const boneMap = {};
const gltfLoader = new GLTFLoader();

function decodeEmbeddedGzipBase64(elementId) {
  const el = document.getElementById(elementId);
  if (!el || !el.textContent || el.textContent.trim().length <= 64) return null;
  const b64 = el.textContent.trim();
  const binStr = atob(b64);
  const compressed = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    compressed[i] = binStr.charCodeAt(i);
  }
  const rawBytes = gunzipSync(compressed);
  return rawBytes.buffer.slice(rawBytes.byteOffset, rawBytes.byteOffset + rawBytes.byteLength);
}

function onFlagshipLoaded(gltf) {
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

function onFleetUnitsLoaded(gltf) {
  battleTheatre.bindFleetTemplates(gltf.scene);
}

function onShipError(err) {
  console.error('GLB Parse/Load Error:', err);
  loadingDetail.textContent = `模型解析錯誤: ${err?.message || err}`;
}

function initAllModels() {
  try {
    const flagBuf = decodeEmbeddedGzipBase64('embedded-glb-gzip-b64');
    if (flagBuf) {
      gltfLoader.parse(flagBuf, '', onFlagshipLoaded, onShipError);
    } else {
      gltfLoader.load('./models/helios_phage_dreadnought.glb', onFlagshipLoaded, undefined, onShipError);
    }
  } catch (e) {
    onShipError(e);
  }

  try {
    const fleetBuf = decodeEmbeddedGzipBase64('embedded-fleet-glb-gzip-b64');
    if (fleetBuf) {
      gltfLoader.parse(fleetBuf, '', onFleetUnitsLoaded, (e) => console.warn('Fleet GLB err:', e));
    } else {
      gltfLoader.load('./models/battle_fleet_units.glb', onFleetUnitsLoaded, undefined, (e) => console.warn('Fleet GLB err:', e));
    }
  } catch (e) {
    console.warn('Fleet decode err:', e);
  }
}

initAllModels();

// ---------------------------------------------------------------------------
// 5. 4-Act Fleet War & Director's Cut Camera State Machine
// ---------------------------------------------------------------------------
const appState = {
  lang: 'zh-TW',
  theatreMode: true,
  directorCam: true,     // Smoothly frames each act until user manually orbits or clicks a camera chip!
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
  planetFracture: 0.0,
  planetShattered: false,
  shatterTimer: 0.0,
  hudHidden: false,
};

// Yield Director's Cut camera immediately when user touches mouse/touch controls!
controls.addEventListener('start', () => {
  appState.directorCam = false;
  camAnim = null;
});

function smoothstep(a, b, x) {
  const t = Math.max(0.0, Math.min(1.0, (x - a) / (b - a)));
  return t * t * (3.0 - 2.0 * t);
}

function resetPlanetIntact() {
  appState.planetFracture = 0.0;
  appState.planetShattered = false;
  appState.shatterTimer = 0.0;
}

function triggerPlanetBusterSequence() {
  resetPlanetIntact();
  appState.firingActive = true;
  appState.fireTimer = 0.0;
  soundSys.playChargeUp(1.02);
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
  camBattle: document.getElementById('cam-battle'),
  camPlanet: document.getElementById('cam-planet'),
  camDogfight: document.getElementById('cam-dogfight'),
  camTerran: document.getElementById('cam-terran'),
  camRight: document.getElementById('cam-right'),
  camRef: document.getElementById('cam-ref'),
  camCore: document.getElementById('cam-core'),
  btnTheatre: document.getElementById('btn-theatre-toggle'),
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
  dom.camBattle.textContent = t.camBattle;
  dom.camPlanet.textContent = t.camPlanet;
  dom.camDogfight.textContent = t.camDogfight;
  dom.camTerran.textContent = t.camTerran;
  dom.camRight.textContent = t.camRightAction;
  dom.camRef.textContent = t.camRefHomage;
  dom.camCore.textContent = t.camSolarCore;
  dom.btnTheatre.textContent = appState.theatreMode ? t.btnTheatreOn : t.btnTheatreOff;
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

let camAnim = null;
function flyToPreset(key, keepDirector = false) {
  const p = CAMERA_PRESETS[key];
  if (!p) return;
  appState.directorCam = keepDirector;
  camAnim = {
    t0: performance.now(),
    dur: 1150,
    fromPos: camera.position.clone(),
    toPos: p.pos.clone(),
    fromTgt: controls.target.clone(),
    toTgt: p.target.clone(),
  };
  document.querySelectorAll('.cam-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.cam === key);
  });
}

dom.btnAuto.addEventListener('click', () => {
  appState.mode = 'auto';
  appState.directorCam = true;
  appState.autoClock = 0.0;
  appState.firingActive = false;
  resetPlanetIntact();
  setActiveModeButton('btn-mode-auto');
});

dom.btnCruise.addEventListener('click', () => {
  if (appState.unfoldRatio > 0.3) soundSys.playTransformClank(false);
  appState.mode = 'cruise';
  appState.directorCam = false;
  appState.targetUnfold = 0.0;
  appState.firingActive = false;
  resetPlanetIntact();
  setActiveModeButton('btn-mode-cruise');
});

dom.btnUnfold.addEventListener('click', () => {
  if (appState.unfoldRatio < 0.7) soundSys.playTransformClank(true);
  appState.mode = 'unfold';
  appState.directorCam = false;
  appState.targetUnfold = 1.0;
  appState.firingActive = false;
  resetPlanetIntact();
  setActiveModeButton('btn-mode-unfold');
});

dom.btnFire.addEventListener('click', () => {
  if (appState.unfoldRatio < 0.8) soundSys.playTransformClank(true);
  appState.mode = 'fire';
  appState.directorCam = false;
  appState.targetUnfold = 1.0;
  setActiveModeButton('btn-mode-fire');
  triggerPlanetBusterSequence();
});

dom.rngUnfold.addEventListener('input', (e) => {
  appState.mode = 'manual';
  appState.directorCam = false;
  appState.firingActive = false;
  appState.targetUnfold = Number(e.target.value) / 100.0;
  appState.unfoldRatio = appState.targetUnfold;
  setActiveModeButton('');
});

dom.rngSpeed.addEventListener('input', (e) => {
  appState.userSpeed = Number(e.target.value) / 10.0;
  dom.valSpeed.textContent = `${appState.userSpeed.toFixed(1)}x`;
});

document.querySelectorAll('.cam-btn').forEach((btn) => {
  btn.addEventListener('click', () => flyToPreset(btn.dataset.cam, false));
});

dom.btnTheatre.addEventListener('click', () => {
  appState.theatreMode = !appState.theatreMode;
  battleTheatre.setVisible(appState.theatreMode);
  const t = I18N[appState.lang];
  dom.btnTheatre.textContent = appState.theatreMode ? t.btnTheatreOn : t.btnTheatreOff;
  dom.btnTheatre.classList.toggle('active', appState.theatreMode);
  flyToPreset(appState.theatreMode ? 'battlePanorama' : 'rightAction', false);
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
  // Ignore URL access errors in restricted sandboxes
}
applyLanguage(initialLang);

// ---------------------------------------------------------------------------
// 7. Real-Time 60fps Director's Cut, Fleet War & Planet-Buster Loop
// ---------------------------------------------------------------------------
const tempQuat = new THREE.Quaternion();
const tempAxis = new THREE.Vector3();
const dirGoalPos = new THREE.Vector3();
const dirGoalTgt = new THREE.Vector3();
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

  // 19.0-Second 4-Act Cinema Director's Cut Cycle
  const AUTO_PERIOD = 19.0;
  let statusKey = 'stateCruise';
  let dotClass = 'status-dot';
  let progressPct = 0;

  if (appState.mode === 'auto') {
    const nextClock = appState.autoClock + dt;
    if (nextClock >= AUTO_PERIOD) {
      appState.autoClock = nextClock % AUTO_PERIOD;
      resetPlanetIntact();
      prevAutoTrigger = false;
    } else {
      appState.autoClock = nextClock;
    }
    const t = appState.autoClock;
    progressPct = (t / AUTO_PERIOD) * 100.0;

    if (t < 4.8) {
      appState.targetUnfold = 0.0;
      appState.flightSpeed = appState.userSpeed * 1.2;
      statusKey = 'stateCruise';
      if (appState.directorCam && appState.theatreMode && !camAnim) {
        dirGoalPos.set(-1.8 + t * 0.25, 3.1, 24.8 - t * 0.25);
        dirGoalTgt.set(14.6, -0.1, -1.2);
      }
    } else if (t < 7.8) {
      if (t < 4.95 && appState.unfoldRatio < 0.1) soundSys.playTransformClank(true);
      appState.targetUnfold = smoothstep(4.8, 7.2, t);
      appState.flightSpeed = appState.userSpeed * 0.85;
      statusKey = 'stateUnfold';
      dotClass = 'status-dot unfold';
      if (appState.directorCam && appState.theatreMode && !camAnim) {
        dirGoalPos.set(-0.6, 3.3, 25.8);
        dirGoalTgt.set(14.8, -0.1, -1.3);
      }
    } else if (t < 16.5) {
      appState.targetUnfold = 1.0;
      appState.flightSpeed = appState.userSpeed * 0.55;
      if (!prevAutoTrigger) {
        prevAutoTrigger = true;
        triggerPlanetBusterSequence();
      }
      if (appState.planetShattered) {
        statusKey = 'stateShatter';
        dotClass = 'status-dot shatter';
        if (appState.directorCam && appState.theatreMode && !camAnim) {
          dirGoalPos.set(5.2, 3.8, 25.5);
          dirGoalTgt.set(21.5, -0.2, -1.8);
        }
      } else {
        statusKey = appState.beamPower > 0.05 ? 'stateFire' : 'stateCharge';
        dotClass = 'status-dot fire';
        if (appState.directorCam && appState.theatreMode && !camAnim) {
          dirGoalPos.set(1.2, 3.4, 26.2);
          dirGoalTgt.set(16.8, -0.15, -1.5);
        }
      }
    } else {
      if (t < 16.65 && appState.unfoldRatio > 0.9) soundSys.playTransformClank(false);
      appState.targetUnfold = 1.0 - smoothstep(16.5, 18.6, t);
      appState.flightSpeed = appState.userSpeed * 1.1;
      statusKey = appState.planetShattered ? 'stateShatter' : 'stateCruise';
      dotClass = appState.planetShattered ? 'status-dot shatter' : 'status-dot';
      if (appState.directorCam && appState.theatreMode && !camAnim) {
        dirGoalPos.set(-1.8, 3.1, 24.8);
        dirGoalTgt.set(14.6, -0.1, -1.2);
      }
    }

    if (appState.directorCam && appState.theatreMode && !camAnim) {
      camera.position.lerp(dirGoalPos, Math.min(1.0, dt * 1.65));
      controls.target.lerp(dirGoalTgt, Math.min(1.0, dt * 1.85));
    }
  } else {
    appState.flightSpeed = appState.userSpeed;
    if (appState.planetShattered) {
      progressPct = 100;
      statusKey = 'stateShatter';
      dotClass = 'status-dot shatter';
    } else if (appState.firingActive) {
      progressPct = Math.min(100, (appState.fireTimer / 4.4) * 100);
      statusKey = appState.beamPower > 0.05 ? 'stateFire' : 'stateCharge';
      dotClass = 'status-dot fire';
    } else if (appState.targetUnfold > 0.45) {
      progressPct = appState.unfoldRatio * 100;
      statusKey = 'stateUnfold';
      dotClass = 'status-dot unfold';
    } else {
      progressPct = appState.unfoldRatio * 100;
      statusKey = 'stateCruise';
    }
  }

  if (appState.mode !== 'manual') {
    appState.unfoldRatio += (appState.targetUnfold - appState.unfoldRatio) * Math.min(1.0, dt * 4.2);
    dom.rngUnfold.value = String(Math.round(appState.unfoldRatio * 100));
  }
  dom.valUnfold.textContent = `${Math.round(appState.unfoldRatio * 100)}%`;

  // Super-Cannon Beam + Planetary Crust Meltdown + Shatter Detonation
  let beamElapsed = 0.0;
  let beamHitIntensity = 0.0;

  if (appState.firingActive) {
    appState.fireTimer += dt;
    const ft = appState.fireTimer;

    if (ft < 1.02) {
      appState.chargeRatio = smoothstep(0.0, 1.02, ft);
      appState.beamPower = 0.0;
      appState.recoilOffset = 0.0;
    } else if (ft < 4.45) {
      beamElapsed = ft - 1.02;
      appState.chargeRatio = 1.0 - smoothstep(3.7, 4.45, ft);
      const rampIn = smoothstep(1.02, 1.15, ft);
      const rampOut = 1.0 - smoothstep(3.95, 4.45, ft);
      appState.beamPower = rampIn * rampOut;

      if (ft < 1.20) {
        appState.recoilOffset = smoothstep(1.02, 1.18, ft);
      } else {
        appState.recoilOffset = 1.0 - smoothstep(1.20, 3.25, ft);
      }

      if (appState.theatreMode) {
        if (ft < 3.65) {
          beamHitIntensity = appState.beamPower;
          appState.planetFracture = smoothstep(1.08, 3.62, ft);
        } else if (!appState.planetShattered) {
          appState.planetShattered = true;
          appState.shatterTimer = 0.0;
          soundSys.playPlanetShatterBoom();
        }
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

  if (appState.planetShattered) {
    appState.shatterTimer += dt;
  }

  const tDict = I18N[appState.lang];
  dom.statusValue.textContent = tDict[statusKey];
  dom.statusDot.className = dotClass;
  dom.timelineFill.style.width = `${progressPct.toFixed(1)}%`;

  // Drive Blender 4.0 Flagship Armature Bones
  const uf = appState.unfoldRatio;
  const rec = appState.recoilOffset;

  if (shipRoot) {
    const hoverY = Math.sin(elapsed * 1.2) * 0.07;
    const hoverPitch = Math.sin(elapsed * 0.9) * 0.009;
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
      const rollAngle = elapsed * 0.20 * (0.20 + uf * 0.80);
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

    const waveFreq = 2.4 + appState.flightSpeed * 1.2;
    for (let tIdx = 1; tIdx <= 12; tIdx++) {
      const pad = String(tIdx).padStart(2, '0');
      const ang = (tIdx / 12.0) * Math.PI * 2.0;
      tempAxis.set(0, Math.cos(ang), Math.sin(ang)).normalize();
      ['A', 'B', 'C'].forEach((seg, jIdx) => {
        const bt = boneMap[`BONE_Tendril_${pad}_${seg}`];
        if (!bt) return;
        const swim = Math.sin(elapsed * waveFreq - jIdx * 0.9 + tIdx * 0.85) * (0.065 + jIdx * 0.05);
        const whip = rec * (0.16 + jIdx * 0.11);
        tempQuat.setFromAxisAngle(tempAxis, swim + whip);
        bt.quaternion.copy(bt.userData.restQuat).multiply(tempQuat);
      });
    }
  }

  const shatterFlash = appState.planetShattered ? Math.max(0.0, 1.0 - appState.shatterTimer * 0.85) : 0.0;
  const energySurge = Math.max(appState.chargeRatio * 0.7, appState.beamPower, shatterFlash);
  solarPointLight.intensity = 15.0 + energySurge * 12.0;
  muzzlePointLight.intensity = appState.beamPower * 16.0 + appState.chargeRatio * 5.0;
  if (bloomPass) {
    bloomPass.strength = 0.22 + appState.chargeRatio * 0.05 + appState.beamPower * 0.12 + shatterFlash * 0.16;
  }

  matLib.materials.goldCoreGlow.emissiveIntensity = 1.55 + uf * 0.5 + energySurge * 2.1;
  matLib.materials.solarCore.emissiveIntensity = 2.25 + energySurge * 2.8;

  const shakeAmt = appState.beamPower * 0.025 + shatterFlash * 0.11;
  if (shakeAmt > 0.004 && !camAnim) {
    camera.position.x += (Math.random() - 0.5) * shakeAmt;
    camera.position.y += (Math.random() - 0.5) * shakeAmt;
  }

  const muzzleX = 6.85 - appState.recoilOffset * 0.58;
  const beamLen = appState.theatreMode && !appState.planetShattered
    ? Math.max(10.0, PLANET_CENTER.x - PLANET_RADIUS * 0.90 - muzzleX)
    : 90.0;

  vfxSys.update(dt, elapsed, {
    flightSpeed: appState.flightSpeed,
    chargeRatio: appState.chargeRatio,
    beamPower: appState.beamPower,
    beamElapsed,
    recoilOffset: appState.recoilOffset,
    beamLength: beamLen,
  });

  battleTheatre.update(dt, elapsed, {
    beamHitIntensity,
    planetFracture: appState.planetFracture,
    planetShattered: appState.planetShattered,
    shatterElapsed: appState.shatterTimer,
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
