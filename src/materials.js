/**
 * Cinema-Grade Procedural PBR, Sobel Normal Map & PMREM Environment Engine
 * - Generates 1024x1024 tangent-space Sobel normal maps, roughness maps & restrained
 *   architectural micro-city window emissives (82% clean beveled armor vs 18% focal deck lights!)
 * - Generates a custom HDR Cosmic PMREM Environment Map so high-metalness obsidian,
 *   auric-gold & titanium-steel hulls catch realistic directional specular reflections!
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

function heightCanvasToNormalTexture(heightCanvas, strength = 2.8) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const outCanvas = makeCanvas(w);
  const outCtx = outCanvas.getContext('2d');
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sampleH = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255.0;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hL = sampleH(x - 1, y);
      const hR = sampleH(x + 1, y);
      const hU = sampleH(x, y - 1);
      const hD = sampleH(x, y + 1);
      let nx = (hL - hR) * strength;
      let ny = (hU - hD) * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1.0;
      nx /= len;
      ny /= len;
      nz /= len;
      const idx = (y * w + x) * 4;
      dst[idx + 0] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function toTiledTexture(canvas, isSRGB = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a realistic cosmic lighting environment for metallic PBR hulls:
 * - Warm golden starlight on -X/+Y, cool icy sapphire nebula rim above, deep void below
 */
export function buildCosmicPMREMEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const domeGeo = new THREE.SphereGeometry(50, 32, 20);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float skyBand = smoothstep(-0.3, 0.85, d.y);
        vec3 col = mix(vec3(0.015, 0.02, 0.04), vec3(0.10, 0.22, 0.42), skyBand);
        // Warm golden solar core reflection lobe
        float sunLobe = pow(max(0.0, dot(d, normalize(vec3(-0.65, 0.35, 0.55)))), 6.0);
        col += vec3(1.15, 0.72, 0.25) * sunLobe;
        // Cool planet-side rim lobe
        float rimLobe = pow(max(0.0, dot(d, normalize(vec3(0.75, 0.45, -0.35)))), 5.0);
        col += vec3(0.32, 0.68, 1.15) * rimLobe;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  domeGeo.dispose();
  domeMat.dispose();
  return rt.texture;
}

function buildAlienObsidianHullMaps() {
  const S = 1024;
  const rand = mulberry32(77123);

  const albC = makeCanvas(S);
  const aCtx = albC.getContext('2d');
  const hgtC = makeCanvas(S);
  const hCtx = hgtC.getContext('2d');
  const rghC = makeCanvas(S);
  const rCtx = rghC.getContext('2d');
  const emiC = makeCanvas(S);
  const eCtx = emiC.getContext('2d');

  aCtx.fillStyle = '#0d111a';
  aCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#909090';
  hCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#484848';
  rCtx.fillRect(0, 0, S, S);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, S, S);

  // Clean, heavy interlocking obsidian-gunmetal armor plates (82% dark clean rest areas!)
  let y = 0;
  while (y < S) {
    const bandH = 44 + Math.floor(rand() * 68);
    const y2 = Math.min(S, y + bandH);
    const shade = Math.floor(rand() * 14) - 5;
    aCtx.fillStyle = `rgb(${15 + shade},${19 + shade},${29 + shade})`;
    aCtx.fillRect(0, y, S, y2 - y);

    const rgh = 58 + Math.floor(rand() * 52);
    rCtx.fillStyle = `rgb(${rgh},${rgh},${rgh})`;
    rCtx.fillRect(0, y, S, y2 - y);

    // Deep crisp armor trench seam
    hCtx.fillStyle = '#1c1c1c';
    hCtx.fillRect(0, y, S, 3);
    hCtx.fillStyle = '#c8c8c8';
    hCtx.fillRect(0, y + 3, S, 2);

    const isWindowDeckBand = rand() < 0.24; // Only ~1 in 4 bands carries concentrated bridge/city lights!
    let x = 0;
    while (x < S) {
      const segW = 80 + Math.floor(rand() * 160);
      const x2 = Math.min(S, x + segW);
      const skew = Math.floor((rand() - 0.5) * 26);

      aCtx.strokeStyle = '#06080d';
      aCtx.lineWidth = 2;
      aCtx.beginPath();
      aCtx.moveTo(x, y);
      aCtx.lineTo(x + skew, y2);
      aCtx.stroke();

      hCtx.strokeStyle = '#202020';
      hCtx.lineWidth = 3;
      hCtx.beginPath();
      hCtx.moveTo(x, y);
      hCtx.lineTo(x + skew, y2);
      hCtx.stroke();

      // Recessed armor sub-panel for crisp metallic normal relief
      if (segW > 100 && rand() < 0.55) {
        hCtx.fillStyle = rand() < 0.5 ? '#727272' : '#ababab';
        hCtx.fillRect(x + 12, y + 10, segW - 28, bandH - 20);
      }

      // Subtle antique-gold hairline inlay on select command plates
      if (rand() < 0.14) {
        aCtx.fillStyle = '#9e742e';
        aCtx.fillRect(x + 8, y + 5, segW - 18, 2);
        rCtx.fillStyle = '#2c2c2c';
        rCtx.fillRect(x + 8, y + 5, segW - 18, 2);
      }

      // Concentrated, razor-fine 1px warm-amber superstructure window decks (not noisy all-over dots!)
      if (isWindowDeckBand && rand() < 0.62) {
        const nRows = 2 + Math.floor(rand() * 2);
        for (let rIdx = 0; rIdx < nRows; rIdx++) {
          const wy = y + 12 + rIdx * 6;
          if (wy >= y2 - 6) break;
          for (let wx = x + 16; wx < x2 - 18; wx += 4 + Math.floor(rand() * 6)) {
            if (rand() < 0.7) {
              eCtx.fillStyle = rand() < 0.85 ? '#ffbe4f' : '#fff1d0';
              eCtx.fillRect(wx, wy, rand() < 0.7 ? 2 : 3, 1);
            }
          }
        }
      }
      x = x2;
    }
    y = y2;
  }

  // Biomechanical spine ribs (pure metallic normal relief, no distracting polka-dots!)
  [192, 576, 864].forEach((ry) => {
    aCtx.fillStyle = '#090c13';
    aCtx.fillRect(0, ry - 9, S, 18);
    hCtx.fillStyle = '#282828';
    hCtx.fillRect(0, ry - 9, S, 18);
    for (let rx = 0; rx < S; rx += 14) {
      hCtx.fillStyle = '#dadada';
      hCtx.fillRect(rx, ry - 7, 7, 14);
      aCtx.fillStyle = '#1d2434';
      aCtx.fillRect(rx, ry - 7, 7, 14);
    }
  });

  return {
    map: toTiledTexture(albC, true),
    normalMap: heightCanvasToNormalTexture(hgtC, 3.2),
    roughnessMap: toTiledTexture(rghC, false),
    emissiveMap: toTiledTexture(emiC, true),
  };
}

function buildClawCarapaceMaps() {
  const S = 512;
  const albC = makeCanvas(S);
  const aCtx = albC.getContext('2d');
  const hgtC = makeCanvas(S);
  const hCtx = hgtC.getContext('2d');

  aCtx.fillStyle = '#10141e';
  aCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, S, S);

  for (let y = 0; y < S; y += 28) {
    aCtx.fillStyle = '#07090e';
    aCtx.fillRect(0, y, S, 3);
    hCtx.fillStyle = '#1e1e1e';
    hCtx.fillRect(0, y, S, 3);
    for (let x = 0; x < S; x += 56) {
      aCtx.fillStyle = '#181e2c';
      aCtx.fillRect(x + 4, y + 5, 48, 19);
      hCtx.fillStyle = '#c4c4c4';
      hCtx.fillRect(x + 4, y + 5, 48, 19);
    }
  }

  return {
    map: toTiledTexture(albC, true),
    normalMap: heightCanvasToNormalTexture(hgtC, 3.4),
  };
}

function buildTerranTitaniumMaps() {
  const S = 1024;
  const rand = mulberry32(50511);

  const albC = makeCanvas(S);
  const aCtx = albC.getContext('2d');
  const hgtC = makeCanvas(S);
  const hCtx = hgtC.getContext('2d');
  const emiC = makeCanvas(S);
  const eCtx = emiC.getContext('2d');

  aCtx.fillStyle = '#8d9cb0';
  aCtx.fillRect(0, 0, S, S);
  hCtx.fillStyle = '#888888';
  hCtx.fillRect(0, 0, S, S);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, S, S);

  for (let y = 0; y < S; y += 48) {
    const sh = Math.floor(rand() * 24) - 10;
    aCtx.fillStyle = `rgb(${138 + sh},${152 + sh},${172 + sh})`;
    aCtx.fillRect(0, y, S, 48);
    hCtx.fillStyle = '#222222';
    hCtx.fillRect(0, y, S, 2);

    const hasWindows = rand() < 0.28;
    for (let x = 0; x < S; x += 96) {
      aCtx.strokeStyle = '#425066';
      aCtx.lineWidth = 2;
      aCtx.strokeRect(x + 2, y + 2, 92, 44);
      hCtx.strokeStyle = '#303030';
      hCtx.strokeRect(x + 2, y + 2, 92, 44);

      if (rand() < 0.45) {
        hCtx.fillStyle = '#a8a8a8';
        hCtx.fillRect(x + 10, y + 10, 76, 28);
      }
      if (rand() < 0.18) {
        aCtx.fillStyle = '#243a59';
        aCtx.fillRect(x + 6, y + 6, 84, 6);
      }
      if (hasWindows && rand() < 0.55) {
        for (let wx = x + 16; wx < x + 80; wx += 7) {
          if (rand() < 0.65) {
            eCtx.fillStyle = '#7ce4ff';
            eCtx.fillRect(wx, y + 22, 3, 1);
          }
        }
      }
    }
  }

  return {
    map: toTiledTexture(albC, true),
    normalMap: heightCanvasToNormalTexture(hgtC, 2.8),
    emissiveMap: toTiledTexture(emiC, true),
  };
}

function buildSolarTexture() {
  const S = 512;
  const rand = mulberry32(90909);
  const c = makeCanvas(S);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#ff9418';
  ctx.fillRect(0, 0, S, S);

  for (let i = 0; i < 650; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 6 + rand() * 32;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    if (rand() < 0.72) {
      g.addColorStop(0, 'rgba(255, 252, 224, 0.52)');
      g.addColorStop(0.5, 'rgba(255, 192, 62, 0.25)');
      g.addColorStop(1, 'rgba(255, 112, 14, 0.0)');
    } else {
      g.addColorStop(0, 'rgba(195, 64, 8, 0.48)');
      g.addColorStop(1, 'rgba(255, 132, 20, 0.0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return toTiledTexture(c, true);
}

export function createDreadnoughtMaterialLibrary() {
  const hullT = buildAlienObsidianHullMaps();
  const clawT = buildClawCarapaceMaps();
  const terranT = buildTerranTitaniumMaps();
  const sunT = buildSolarTexture();

  const materials = {
    obsidianHull: new THREE.MeshStandardMaterial({
      name: 'MAT_Dreadnought_ObsidianHull',
      map: hullT.map,
      normalMap: hullT.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: hullT.roughnessMap,
      metalness: 0.88,
      roughness: 0.34,
      envMapIntensity: 1.35,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: hullT.emissiveMap,
      emissiveIntensity: 1.55,
    }),
    clawCarapace: new THREE.MeshStandardMaterial({
      name: 'MAT_Dreadnought_ClawCarapace',
      map: clawT.map,
      normalMap: clawT.normalMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      metalness: 0.90,
      roughness: 0.28,
      envMapIntensity: 1.5,
    }),
    auricGold: new THREE.MeshStandardMaterial({
      name: 'MAT_Dreadnought_AuricGold',
      color: new THREE.Color(0xe2b85c),
      normalMap: clawT.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      metalness: 0.95,
      roughness: 0.20,
      envMapIntensity: 1.6,
      emissive: new THREE.Color(0xff9e22),
      emissiveIntensity: 0.18,
    }),
    goldCoreGlow: new THREE.MeshStandardMaterial({
      name: 'MAT_Dreadnought_GoldCoreGlow',
      color: new THREE.Color(0xffd268),
      metalness: 0.45,
      roughness: 0.18,
      emissive: new THREE.Color(0xffb833),
      emissiveIntensity: 1.55,
    }),
    solarCore: new THREE.MeshStandardMaterial({
      name: 'MAT_Dreadnought_SolarCore',
      map: sunT,
      roughness: 0.15,
      metalness: 0.0,
      emissive: new THREE.Color(0xffe699),
      emissiveMap: sunT,
      emissiveIntensity: 2.25,
    }),
    plasmaThruster: new THREE.MeshStandardMaterial({
      name: 'MAT_Dreadnought_PlasmaThruster',
      color: new THREE.Color(0xff8533),
      roughness: 0.18,
      metalness: 0.1,
      emissive: new THREE.Color(0xff6b1a),
      emissiveIntensity: 2.1,
    }),
    terranHull: new THREE.MeshStandardMaterial({
      name: 'MAT_Terran_TitaniumHull',
      map: terranT.map,
      normalMap: terranT.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      metalness: 0.76,
      roughness: 0.32,
      envMapIntensity: 1.35,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: terranT.emissiveMap,
      emissiveIntensity: 1.35,
    }),
    terranSlate: new THREE.MeshStandardMaterial({
      name: 'MAT_Terran_ArmorSlate',
      color: new THREE.Color(0x28364d),
      normalMap: terranT.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      metalness: 0.84,
      roughness: 0.35,
      envMapIntensity: 1.3,
    }),
    terranCobaltGlow: new THREE.MeshStandardMaterial({
      name: 'MAT_Terran_CobaltGlow',
      color: new THREE.Color(0x90eeff),
      metalness: 0.2,
      roughness: 0.15,
      emissive: new THREE.Color(0x38c8ff),
      emissiveIntensity: 2.15,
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
