/**
 * 100% Synchronous CSP-Safe Procedural PBR & Micro-City Emissive Texture Engine
 * Generates crisp 512x512 CanvasTextures directly in memory (Zero blob: / network / Image loads!)
 * Covers BOTH Factions:
 * 1. Helios-Phage Alien Armada (Obsidian-Gunmetal + Molten-Gold Micro-City Windows)
 * 2. Aegis Terran Coalition Fleet (Titanium-White & Navy-Slate Armor + Cobalt-Cyan Windows)
 */

import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

function toTiledTexture(canvas, isSRGB = true, repeat = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (repeat !== 1) {
    tex.repeat.set(repeat, repeat);
  }
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildHullTextures() {
  const S = 512;
  const rand = mulberry32(10101);

  const albC = makeCanvas(S);
  const aCtx = albC.getContext('2d');
  const bumpC = makeCanvas(S);
  const bCtx = bumpC.getContext('2d');
  const rghC = makeCanvas(S);
  const rCtx = rghC.getContext('2d');
  const emiC = makeCanvas(S);
  const eCtx = emiC.getContext('2d');

  aCtx.fillStyle = '#111520';
  aCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#585858';
  rCtx.fillRect(0, 0, S, S);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, S, S);

  let y = 0;
  while (y < S) {
    const bandH = 22 + Math.floor(rand() * 38);
    const y2 = Math.min(S, y + bandH);
    const shade = Math.floor(rand() * 16) - 6;
    const r = Math.max(8, 18 + shade);
    const g = Math.max(10, 22 + shade);
    const b = Math.max(15, 33 + shade);
    aCtx.fillStyle = `rgb(${r},${g},${b})`;
    aCtx.fillRect(0, y, S, y2 - y);

    const rghVal = 65 + Math.floor(rand() * 65);
    rCtx.fillStyle = `rgb(${rghVal},${rghVal},${rghVal})`;
    rCtx.fillRect(0, y, S, y2 - y);

    bCtx.fillStyle = '#262626';
    bCtx.fillRect(0, y, S, 2);
    bCtx.fillStyle = '#b6b6b6';
    bCtx.fillRect(0, y + 2, S, 1);

    let x = 0;
    while (x < S) {
      const segW = 36 + Math.floor(rand() * 88);
      const x2 = Math.min(S, x + segW);

      aCtx.strokeStyle = '#080a10';
      aCtx.lineWidth = 1.5;
      aCtx.beginPath();
      aCtx.moveTo(x, y);
      aCtx.lineTo(x + (rand() - 0.5) * 14, y2);
      aCtx.stroke();

      bCtx.strokeStyle = '#282828';
      bCtx.lineWidth = 2;
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x + (rand() - 0.5) * 14, y2);
      bCtx.stroke();

      if (rand() < 0.25) {
        aCtx.fillStyle = '#b48434';
        aCtx.fillRect(x + 3, y + 2, Math.max(4, segW - 8), 1.5);
        rCtx.fillStyle = '#323232';
        rCtx.fillRect(x + 3, y + 2, Math.max(4, segW - 8), 1.5);
      }

      if (bandH >= 24 && rand() < 0.80) {
        const rows = 2 + Math.floor(rand() * 4);
        for (let rIdx = 0; rIdx < rows; rIdx++) {
          const wy = y + 5 + rIdx * 4;
          if (wy >= y2 - 3) break;
          let wx = x + 5;
          while (wx < x2 - 5) {
            if (rand() < 0.68) {
              const wLen = rand() < 0.72 ? 1 : 2;
              if (rand() < 0.85) {
                const green = 175 + Math.floor(rand() * 45);
                const blue = 55 + Math.floor(rand() * 50);
                eCtx.fillStyle = `rgb(255,${green},${blue})`;
              } else {
                eCtx.fillStyle = '#fff3d6';
              }
              eCtx.fillRect(wx, wy, wLen, 1);
              aCtx.fillStyle = '#c49b52';
              aCtx.fillRect(wx, wy, wLen, 1);
            }
            wx += 2 + Math.floor(rand() * 5);
          }
        }
      }
      x = x2;
    }
    y = y2;
  }

  [96, 256, 416].forEach((ry) => {
    aCtx.fillStyle = '#0c0e15';
    aCtx.fillRect(0, ry - 5, S, 10);
    bCtx.fillStyle = '#383838';
    bCtx.fillRect(0, ry - 5, S, 10);
    for (let rx = 0; rx < S; rx += 8) {
      bCtx.fillStyle = '#d4d4d4';
      bCtx.fillRect(rx, ry - 4, 4, 8);
      aCtx.fillStyle = '#242a38';
      aCtx.fillRect(rx, ry - 4, 4, 8);
      if ((rx / 8) % 9 === 0) {
        eCtx.fillStyle = '#ffa828';
        eCtx.fillRect(rx + 1, ry - 1, 2, 2);
      }
    }
  });

  return {
    map: toTiledTexture(albC, true),
    bumpMap: toTiledTexture(bumpC, false),
    roughnessMap: toTiledTexture(rghC, false),
    emissiveMap: toTiledTexture(emiC, true),
  };
}

function buildTerranTextures() {
  const S = 512;
  const rand = mulberry32(40409);

  const albC = makeCanvas(S);
  const aCtx = albC.getContext('2d');
  const bumpC = makeCanvas(S);
  const bCtx = bumpC.getContext('2d');
  const emiC = makeCanvas(S);
  const eCtx = emiC.getContext('2d');

  aCtx.fillStyle = '#9aa8bc';
  aCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, S, S);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, S, S);

  for (let y = 0; y < S; y += 32) {
    const shade = Math.floor(rand() * 28) - 12;
    const r = Math.min(225, Math.max(120, 162 + shade));
    const g = Math.min(232, Math.max(132, 174 + shade));
    const b = Math.min(242, Math.max(148, 192 + shade));
    aCtx.fillStyle = `rgb(${r},${g},${b})`;
    aCtx.fillRect(0, y, S, 32);

    bCtx.fillStyle = '#383838';
    bCtx.fillRect(0, y, S, 2);

    for (let x = 0; x < S; x += 64) {
      aCtx.strokeStyle = '#4e5d73';
      aCtx.lineWidth = 1.5;
      aCtx.strokeRect(x + 1, y + 1, 62, 30);
      bCtx.strokeStyle = '#404040';
      bCtx.strokeRect(x + 1, y + 1, 62, 30);

      // Navy-blue tactical hull stripe
      if (rand() < 0.22) {
        aCtx.fillStyle = '#2d466b';
        aCtx.fillRect(x + 4, y + 4, 56, 5);
      }

      // Crisp cool-cyan & ice-white battleship deck windows!
      if (rand() < 0.72) {
        for (let wy = y + 12; wy < y + 26; wy += 5) {
          for (let wx = x + 8; wx < x + 56; wx += 4 + Math.floor(rand() * 4)) {
            if (rand() < 0.65) {
              eCtx.fillStyle = rand() < 0.8 ? '#6ce0ff' : '#e8f8ff';
              eCtx.fillRect(wx, wy, 2, 1);
            }
          }
        }
      }
    }
  }

  return {
    map: toTiledTexture(albC, true),
    bumpMap: toTiledTexture(bumpC, false),
    emissiveMap: toTiledTexture(emiC, true),
  };
}

function buildClawTextures() {
  const S = 512;
  const albC = makeCanvas(S);
  const aCtx = albC.getContext('2d');
  const bumpC = makeCanvas(S);
  const bCtx = bumpC.getContext('2d');
  const emiC = makeCanvas(S);
  const eCtx = emiC.getContext('2d');

  aCtx.fillStyle = '#12151f';
  aCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, S, S);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, S, S);

  for (let y = 0; y < S; y += 24) {
    aCtx.fillStyle = '#08090e';
    aCtx.fillRect(0, y, S, 2);
    bCtx.fillStyle = '#242424';
    bCtx.fillRect(0, y, S, 2);
    for (let x = 0; x < S; x += 48) {
      aCtx.fillStyle = '#1b202e';
      aCtx.fillRect(x + 4, y + 4, 40, 16);
      bCtx.fillStyle = '#bcbcbc';
      bCtx.fillRect(x + 4, y + 4, 40, 16);
      if (((x / 48 + y / 24) | 0) % 3 === 0) {
        eCtx.fillStyle = '#ffb834';
        eCtx.fillRect(x + 8, y + 11, 32, 1.5);
        aCtx.fillStyle = '#cca044';
        aCtx.fillRect(x + 8, y + 11, 32, 1.5);
      }
    }
  }

  return {
    map: toTiledTexture(albC, true),
    bumpMap: toTiledTexture(bumpC, false),
    emissiveMap: toTiledTexture(emiC, true),
  };
}

function buildSolarTexture() {
  const S = 256;
  const rand = mulberry32(90909);
  const c = makeCanvas(S);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#ff9d24';
  ctx.fillRect(0, 0, S, S);

  for (let i = 0; i < 420; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 6 + rand() * 28;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    if (rand() < 0.72) {
      g.addColorStop(0, 'rgba(255, 252, 220, 0.55)');
      g.addColorStop(0.5, 'rgba(255, 196, 68, 0.28)');
      g.addColorStop(1, 'rgba(255, 120, 18, 0.0)');
    } else {
      g.addColorStop(0, 'rgba(215, 82, 12, 0.45)');
      g.addColorStop(1, 'rgba(255, 140, 24, 0.0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return toTiledTexture(c, true);
}

export function createDreadnoughtMaterialLibrary() {
  const hullT = buildHullTextures();
  const clawT = buildClawTextures();
  const sunT = buildSolarTexture();
  const terranT = buildTerranTextures();

  const materials = {
    obsidianHull: new THREE.MeshStandardMaterial({
      name: 'MAT_Dreadnought_ObsidianHull',
      map: hullT.map,
      bumpMap: hullT.bumpMap,
      bumpScale: 0.045,
      roughnessMap: hullT.roughnessMap,
      metalness: 0.86,
      roughness: 0.36,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: hullT.emissiveMap,
      emissiveIntensity: 1.85,
    }),
    clawCarapace: new THREE.MeshStandardMaterial({
      name: 'MAT_Dreadnought_ClawCarapace',
      map: clawT.map,
      bumpMap: clawT.bumpMap,
      bumpScale: 0.05,
      metalness: 0.88,
      roughness: 0.30,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: clawT.emissiveMap,
      emissiveIntensity: 1.65,
    }),
    auricGold: new THREE.MeshStandardMaterial({
      name: 'MAT_Dreadnought_AuricGold',
      color: new THREE.Color(0xdcb054),
      bumpMap: clawT.bumpMap,
      bumpScale: 0.025,
      metalness: 0.94,
      roughness: 0.22,
      emissive: new THREE.Color(0xff9e22),
      emissiveIntensity: 0.24,
    }),
    goldCoreGlow: new THREE.MeshStandardMaterial({
      name: 'MAT_Dreadnought_GoldCoreGlow',
      color: new THREE.Color(0xffd268),
      metalness: 0.45,
      roughness: 0.18,
      emissive: new THREE.Color(0xffb833),
      emissiveIntensity: 1.75,
    }),
    solarCore: new THREE.MeshStandardMaterial({
      name: 'MAT_Dreadnought_SolarCore',
      map: sunT,
      roughness: 0.15,
      metalness: 0.0,
      emissive: new THREE.Color(0xffe699),
      emissiveMap: sunT,
      emissiveIntensity: 2.45,
    }),
    plasmaThruster: new THREE.MeshStandardMaterial({
      name: 'MAT_Dreadnought_PlasmaThruster',
      color: new THREE.Color(0xff8533),
      roughness: 0.18,
      metalness: 0.1,
      emissive: new THREE.Color(0xff6b1a),
      emissiveIntensity: 2.3,
    }),
    terranHull: new THREE.MeshStandardMaterial({
      name: 'MAT_Terran_TitaniumHull',
      map: terranT.map,
      bumpMap: terranT.bumpMap,
      bumpScale: 0.035,
      metalness: 0.68,
      roughness: 0.34,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: terranT.emissiveMap,
      emissiveIntensity: 1.55,
    }),
    terranSlate: new THREE.MeshStandardMaterial({
      name: 'MAT_Terran_ArmorSlate',
      color: new THREE.Color(0x2a384f),
      bumpMap: terranT.bumpMap,
      bumpScale: 0.03,
      metalness: 0.78,
      roughness: 0.38,
      emissive: new THREE.Color(0x3a90c8),
      emissiveMap: terranT.emissiveMap,
      emissiveIntensity: 0.9,
    }),
    terranCobaltGlow: new THREE.MeshStandardMaterial({
      name: 'MAT_Terran_CobaltGlow',
      color: new THREE.Color(0x88ebff),
      metalness: 0.2,
      roughness: 0.15,
      emissive: new THREE.Color(0x38c8ff),
      emissiveIntensity: 2.35,
    }),
  };

  function applyToScene(gltfScene) {
    gltfScene.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.frustumCulled = false;
      const mapMat = (m) => {
        if (!m || !m.name) return materials.obsidianHull;
        if (m.name.includes('ObsidianHull')) return materials.obsidianHull;
        if (m.name.includes('ClawCarapace')) return materials.clawCarapace;
        if (m.name.includes('AuricGold')) return materials.auricGold;
        if (m.name.includes('GoldCoreGlow')) return materials.goldCoreGlow;
        if (m.name.includes('SolarCore')) return materials.solarCore;
        if (m.name.includes('PlasmaThruster')) return materials.plasmaThruster;
        if (m.name.includes('TitaniumHull')) return materials.terranHull;
        if (m.name.includes('ArmorSlate')) return materials.terranSlate;
        if (m.name.includes('CobaltGlow')) return materials.terranCobaltGlow;
        return materials.obsidianHull;
      };
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map(mapMat);
      } else {
        obj.material = mapMat(obj.material);
      }
    });
  }

  return { materials, applyToScene };
}
