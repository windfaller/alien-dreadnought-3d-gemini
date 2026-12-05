/**
 * Cinema-Grade Two-Faction Fleet War & Physically-Styled Planet-Buster Engine
 *
 * Designed for Monumental Scale, High Micro-Detail & Clean Uncluttered Composition:
 * 1. Disciplined 3D Echelon Capital Formations (2 High-Detail Bio-Cruisers vs 3 Greebled Terran Dreadnoughts)
 * 2. 6 Synchronized 4-Ship Tactical V-Squadrons (24 Fighters in military wedge runs, zero chaotic swarm clutter!)
 * 3. Crisp, weighty capital-ship railgun/lance salvos with localized hull spark bursts (no plastic bubble cages!)
 * 4. Photorealistic High-Detail Planet "Aethelgard":
 *    - Terrain relief bump along terminator, dual cloud shadows, coastal city webs & Cassini-gap planetary ring
 *    - Branching dendritic magma fault canyons & spherical atmospheric shockwave upon Super-Cannon impact
 *    - Majestic slow-motion Planetary Core Detonation: volumetric filament blast wave + 220 multi-scale basalt slabs + 1,600 molten core embers!
 */

import * as THREE from 'three';

export const PLANET_CENTER = new THREE.Vector3(37.5, -0.2, -2.6);
export const PLANET_RADIUS = 10.2;

export function createBattleTheatre(scene, matLib, soundSys) {
  const root = new THREE.Group();
  root.name = 'GRP_BattleTheatre';
  scene.add(root);

  // Soft circular glow sprite
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 128;
  glowCanvas.height = 128;
  const gctx = glowCanvas.getContext('2d');
  const radG = gctx.createRadialGradient(64, 64, 1, 64, 64, 62);
  radG.addColorStop(0.0, 'rgba(255,255,248,1.0)');
  radG.addColorStop(0.22, 'rgba(255,198,92,0.72)');
  radG.addColorStop(0.58, 'rgba(255,84,18,0.18)');
  radG.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  gctx.fillStyle = radG;
  gctx.fillRect(0, 0, 128, 128);
  const glowTex = new THREE.CanvasTexture(glowCanvas);

  // ===========================================================================
  // 1. Photorealistic High-Detail Planet "Aethelgard" (GLSL Relief + Dendritic Magma)
  // ===========================================================================
  const planetGroup = new THREE.Group();
  planetGroup.position.copy(PLANET_CENTER);
  root.add(planetGroup);

  const planetGeo = new THREE.SphereGeometry(PLANET_RADIUS, 96, 64);
  const planetMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBeamHit: { value: 0 },
      uFracture: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uFracture;
      varying vec3 vNormalLocal;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vPosLocal;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vPosLocal = normalize(position);
        vNormalLocal = normalize(normal);
        float plate = hash(floor(vPosLocal * 8.0));
        vec3 displaced = position + normal * (pow(uFracture, 2.4) * plate * 0.42);
        vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBeamHit;
      uniform float uFracture;
      varying vec3 vNormalLocal;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vPosLocal;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.07 + vec3(0.13, -0.17, 0.21);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        float rot = uTime * 0.032;
        mat2 rm = mat2(cos(rot), -sin(rot), sin(rot), cos(rot));
        vec3 sp = vPosLocal;
        sp.xz = rm * sp.xz;

        // Continents, mountain ridges & coastal shelves (fast 4-octave + detail)
        float cont = fbm(sp * 2.5 + vec3(1.4, 0.3, -0.7));
        float micro = noise(sp * 15.0) * 0.65 + noise(sp * 31.0) * 0.35;
        float elevation = cont + micro * 0.14;
        float landMask = smoothstep(0.49, 0.515, elevation);
        float shelfMask = smoothstep(0.44, 0.50, elevation);
        float polar = smoothstep(0.74, 0.91, abs(vPosLocal.y) + micro * 0.07);

        vec3 abyssOcean = vec3(0.012, 0.055, 0.16);
        vec3 shallowSea = vec3(0.035, 0.22, 0.38);
        vec3 oceanCol = mix(abyssOcean, shallowSea, shelfMask);

        vec3 lowland = vec3(0.065, 0.19, 0.10);
        vec3 desert = vec3(0.28, 0.22, 0.14);
        vec3 alpine = vec3(0.42, 0.40, 0.38);
        vec3 landCol = mix(lowland, desert, smoothstep(0.52, 0.68, cont));
        landCol = mix(landCol, alpine, smoothstep(0.66, 0.80, elevation));

        vec3 surfaceCol = mix(oceanCol, landCol, landMask);
        surfaceCol = mix(surfaceCol, vec3(0.86, 0.91, 0.96), polar);

        // Zero-cost screen-space derivative bump normal for crisp terminator mountain relief!
        vec3 pertN = normalize(vNormalLocal - vec3(dFdx(elevation), dFdy(elevation), 0.0) * landMask * 6.5);

        // Swirling cyclone & trade-wind cloud deck
        vec3 cp = sp;
        cp.xz = mat2(cos(uTime * 0.018), -sin(uTime * 0.018), sin(uTime * 0.018), cos(uTime * 0.018)) * cp.xz;
        float cloudFbm = fbm(cp * 4.2 + vec3(3.7, -1.5, 2.1));
        float clouds = smoothstep(0.50, 0.76, cloudFbm) * (1.0 - uFracture * 0.85);
        surfaceCol *= (1.0 - clouds * 0.15);
        surfaceCol = mix(surfaceCol, vec3(0.92, 0.95, 0.99), clouds * 0.68);

        // Dramatic cinema terminator lighting
        vec3 lightDir = normalize(vec3(-0.78, 0.26, 0.56));
        float ndl = max(0.0, dot(pertN, lightDir));
        float wrapAtmo = smoothstep(-0.18, 0.25, dot(vNormalLocal, lightDir));
        vec3 litCol = surfaceCol * (0.018 + 0.98 * ndl);
        float terminatorBand = exp(-pow(dot(vNormalLocal, lightDir) - 0.04, 2.0) * 36.0);
        litCol += vec3(0.24, 0.09, 0.03) * terminatorBand * (0.4 + 0.6 * clouds);

        vec3 halfV = normalize(lightDir + vec3(-0.2, 0.1, 0.95));
        float oceanSpec = pow(max(0.0, dot(vNormalLocal, halfV)), 42.0);
        litCol += vec3(0.42, 0.62, 0.88) * oceanSpec * (1.0 - landMask) * (1.0 - clouds) * ndl;

        // Delicate coastal civilization city-light networks on the night hemisphere!
        float nightMask = smoothstep(0.08, -0.22, dot(vNormalLocal, lightDir));
        float coastal = smoothstep(0.49, 0.52, elevation) * smoothstep(0.62, 0.52, elevation);
        float cityWeb = smoothstep(0.62, 0.74, micro) * coastal * (1.0 - polar);
        litCol += vec3(1.0, 0.74, 0.32) * cityWeb * nightMask * 0.95;

        // =====================================================================
        // PHYSICALLY-STYLED DENDRITIC MAGMA CANYONS & SHOCKWAVE ("滅星"!)
        // =====================================================================
        vec3 impactDir = normalize(vec3(-0.96, 0.02, 0.26));
        float distAng = acos(clamp(dot(vPosLocal, impactDir), -1.0, 1.0));

        float waveFront = uFracture * 3.15;
        float reached = smoothstep(waveFront + 0.18, waveFront - 0.10, distAng);

        // Moving incandescent shockwave ring sweeping across the globe!
        float shockRing = exp(-pow(distAng - waveFront, 2.0) * 85.0) * smoothstep(0.02, 0.15, uFracture) * smoothstep(1.0, 0.82, uFracture);
        litCol += vec3(1.0, 0.62, 0.22) * shockRing * 1.8;

        // Primary & hair-thin secondary dendritic magma fault rivers
        float fPrimary = abs(noise(sp * 7.2) - 0.5) * 2.0;
        float fSecondary = abs(noise(sp * 19.5 + 2.4) - 0.5) * 2.0;
        float wPrim = 0.028 + uFracture * 0.055;
        float wSec = 0.018 + uFracture * 0.032;
        float crackPrim = smoothstep(wPrim, 0.0, fPrimary * 0.8 + fSecondary * 0.2) * reached;
        float crackSec = smoothstep(wSec, 0.0, fSecondary) * smoothstep(0.18, 0.0, fPrimary) * reached;
        float totalCrack = clamp(crackPrim + crackSec * 0.65, 0.0, 1.0) * smoothstep(0.02, 0.15, uFracture);

        // Darken scorched continents into black obsidian ash around glowing lava canyons
        litCol = mix(litCol, vec3(0.014, 0.010, 0.010), reached * smoothstep(0.05, 0.65, uFracture) * 0.88);

        vec3 lavaCol = mix(vec3(0.92, 0.14, 0.01), vec3(1.0, 0.88, 0.48), pow(totalCrack, 2.2));
        litCol += lavaCol * totalCrack * (1.75 + uFracture * 1.85);

        // Focused white-hot beam entry crater + final 0.12s core collapse!
        float bore = exp(-distAng * 12.0) * uBeamHit;
        litCol += vec3(1.0, 0.86, 0.52) * bore * 2.4;
        litCol += vec3(1.0, 0.78, 0.36) * pow(uFracture, 13.0) * 2.2;

        // Crisp Rayleigh Atmospheric Limb
        float fres = pow(1.0 - max(0.0, dot(vNormalView, vViewDir)), 3.8);
        vec3 atmoCol = mix(vec3(0.20, 0.58, 1.0), vec3(1.0, 0.28, 0.04), uFracture);
        litCol += atmoCol * fres * (0.35 + 0.55 * wrapAtmo);

        gl_FragColor = vec4(litCol, 1.0);
      }
    `,
  });
  planetGroup.add(new THREE.Mesh(planetGeo, planetMat));

  // Thin Rayleigh Atmospheric Limb Halo
  const atmoGeo = new THREE.SphereGeometry(PLANET_RADIUS * 1.055, 64, 40);
  const atmoMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    uniforms: { uFracture: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFracture;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float rim = pow(max(0.0, dot(-vNormal, vViewDir)), 3.2);
        vec3 col = mix(vec3(0.18, 0.56, 1.0), vec3(1.0, 0.32, 0.06), uFracture);
        gl_FragColor = vec4(col * (0.72 + uFracture * 0.65), rim * 0.52);
      }
    `,
  });
  planetGroup.add(new THREE.Mesh(atmoGeo, atmoMat));

  // Delicate Multi-Band Ice-Dust Planetary Ring with Cassini Division Gap!
  const pRingGeo = new THREE.RingGeometry(PLANET_RADIUS * 1.32, PLANET_RADIUS * 1.88, 96, 1);
  const pRingMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: { uFracture: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFracture;
      varying vec3 vLocalPos;
      void main() {
        float rNorm = (length(vLocalPos.xy) - ${ (PLANET_RADIUS * 1.32).toFixed(2) }) / ${ (PLANET_RADIUS * 0.56).toFixed(2) };
        // Realistic Cassini division gap at rNorm ~ 0.58 + fine micro-ringlets!
        float cassini = smoothstep(0.03, 0.07, abs(rNorm - 0.58));
        float ringlets = 0.55 + 0.45 * sin(rNorm * 95.0) * cos(rNorm * 37.0);
        float edgeFade = smoothstep(0.0, 0.08, rNorm) * smoothstep(1.0, 0.90, rNorm);
        // Planet shadow cast across back of ring (+X side!)
        float shadow = smoothstep(-1.5, 2.5, -vLocalPos.x + abs(vLocalPos.y) * 1.4);
        vec3 col = mix(vec3(0.58, 0.72, 0.88), vec3(1.0, 0.48, 0.16), uFracture) * (0.25 + 0.75 * shadow);
        gl_FragColor = vec4(col * ringlets, 0.26 * cassini * ringlets * edgeFade);
      }
    `,
  });
  const pRingMesh = new THREE.Mesh(pRingGeo, pRingMat);
  pRingMesh.rotation.set(Math.PI * 0.43, 0.20, -0.14);
  planetGroup.add(pRingMesh);

  // Focused Coronal Ejecta Flare right at the beam entry point
  const impactFlare = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffe498,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  impactFlare.position.set(-PLANET_RADIUS * 0.96, 0.2, 2.4);
  planetGroup.add(impactFlare);

  // ===========================================================================
  // 2. Cinema Planetary Core Detonation (Volumetric Blast Wave + 220 Basalt Slabs + 1,600 Embers!)
  // ===========================================================================
  const shatterGroup = new THREE.Group();
  shatterGroup.position.copy(PLANET_CENTER);
  shatterGroup.visible = false;
  root.add(shatterGroup);

  // Volumetric Shader Blast-Wave Plane (soft radial plasma filaments — NO cartoon flat ring!)
  const wavePlaneGeo = new THREE.PlaneGeometry(2.0, 2.0, 1, 1);
  const wavePlaneMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    uniforms: {
      uProgress: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vPos;
      void main() {
        vPos = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform float uTime;
      varying vec2 vPos;
      void main() {
        float r = length(vPos);
        if (r > 1.0) discard;
        float ang = atan(vPos.y, vPos.x);
        // Soft expanding shockwave front with radial ejecta filaments!
        float rays = 0.65 + 0.35 * sin(ang * 28.0 + r * 8.0 - uTime * 2.0) * cos(ang * 17.0 - r * 5.0);
        float ring = exp(-pow(r - 0.78, 2.0) * 32.0);
        float innerGlow = exp(-r * 4.5) * (1.0 - uProgress);
        float fade = pow(max(0.0, 1.0 - uProgress), 1.45);
        vec3 col = mix(vec3(1.0, 0.34, 0.05), vec3(1.0, 0.90, 0.62), ring * 0.7 + innerGlow);
        float alpha = (ring * rays * 0.85 + innerGlow * 0.65) * fade;
        gl_FragColor = vec4(col * 1.6, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
  const blastWaveDisc = new THREE.Mesh(wavePlaneGeo, wavePlaneMat);
  blastWaveDisc.rotation.set(Math.PI * 0.43, 0.20, -0.14);
  shatterGroup.add(blastWaveDisc);

  // 220 Multi-Scale Jagged Dark Basalt-Lava Crust Slabs
  const DEBRIS_COUNT = 220;
  const shardGeo = new THREE.DodecahedronGeometry(0.55, 1);
  const sp = shardGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const vx = sp.getX(i);
    const vy = sp.getY(i);
    const vz = sp.getZ(i);
    const s = 0.72 + 0.42 * Math.abs(Math.sin(vx * 11.3 + vy * 6.7 + vz * 8.1));
    sp.setXYZ(i, vx * s, vy * s * 0.68, vz * s);
  }
  shardGeo.computeVertexNormals();

  const rockAlbC = document.createElement('canvas');
  rockAlbC.width = 256;
  rockAlbC.height = 256;
  const raCtx = rockAlbC.getContext('2d');
  raCtx.fillStyle = '#141110';
  raCtx.fillRect(0, 0, 256, 256);

  const rockEmiC = document.createElement('canvas');
  rockEmiC.width = 256;
  rockEmiC.height = 256;
  const reCtx = rockEmiC.getContext('2d');
  reCtx.fillStyle = '#000000';
  reCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 110; i++) {
    raCtx.fillStyle = i % 2 === 0 ? '#241e1b' : '#0e0c0b';
    raCtx.beginPath();
    raCtx.arc((i * 73) % 256, (i * 137) % 256, 6 + (i % 18), 0, Math.PI * 2);
    raCtx.fill();
  }
  reCtx.lineCap = 'round';
  for (let v = 0; v < 20; v++) {
    let vx = (v * 61) % 256;
    let vy = (v * 97) % 256;
    reCtx.strokeStyle = v % 3 === 0 ? '#ffa834' : '#ff3b05';
    reCtx.lineWidth = v % 4 === 0 ? 2.2 : 1.2;
    reCtx.beginPath();
    reCtx.moveTo(vx, vy);
    for (let s = 0; s < 4; s++) {
      vx += ((v * 17 + s * 31) % 38) - 19;
      vy += ((v * 23 + s * 19) % 38) - 19;
      reCtx.lineTo(vx, vy);
    }
    reCtx.stroke();
  }
  const rockAlbTex = new THREE.CanvasTexture(rockAlbC);
  rockAlbTex.colorSpace = THREE.SRGBColorSpace;
  const rockEmiTex = new THREE.CanvasTexture(rockEmiC);
  rockEmiTex.colorSpace = THREE.SRGBColorSpace;

  const shardMat = new THREE.MeshStandardMaterial({
    map: rockAlbTex,
    bumpMap: rockAlbTex,
    bumpScale: 0.08,
    roughness: 0.85,
    metalness: 0.15,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: rockEmiTex,
    emissiveIntensity: 1.65,
  });
  const debrisInstanced = new THREE.InstancedMesh(shardGeo, shardMat, DEBRIS_COUNT);
  debrisInstanced.frustumCulled = false;
  shatterGroup.add(debrisInstanced);

  const debrisMeta = [];
  for (let i = 0; i < DEBRIS_COUNT; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const dir = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi) * 0.72,
      Math.sin(phi) * Math.sin(theta)
    ).normalize();
    // Power-law size distribution: many small realistic fragments + a few continental slabs!
    const sz = 0.16 + Math.pow(Math.random(), 2.4) * 1.25;
    debrisMeta.push({
      dir,
      startR: 1.5 + Math.random() * (PLANET_RADIUS * 0.78),
      speed: 3.5 + Math.random() * 11.5, // Majestic cosmic inertia, not arcade pop!
      scale: sz,
      rotAxis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
      rotSpeed: 0.4 + Math.random() * 1.8,
    });
  }

  // 1,600 Incandescent Molten Core & Star-Ash Ember Particles!
  const EMBER_COUNT = 1600;
  const emberPos = new Float32Array(EMBER_COUNT * 3);
  const emberCol = new Float32Array(EMBER_COUNT * 3);
  const emberDirs = [];
  for (let i = 0; i < EMBER_COUNT; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const d = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi) * 0.65,
      Math.sin(phi) * Math.sin(theta)
    ).normalize();
    emberDirs.push({
      dir: d,
      r0: Math.random() * PLANET_RADIUS * 0.65,
      spd: 2.2 + Math.pow(Math.random(), 1.5) * 15.0,
    });
    const hot = Math.random();
    emberCol[i * 3 + 0] = 1.0;
    emberCol[i * 3 + 1] = 0.25 + hot * 0.68;
    emberCol[i * 3 + 2] = hot * hot * 0.55;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  emberGeo.setAttribute('color', new THREE.BufferAttribute(emberCol, 3));
  const emberMat = new THREE.PointsMaterial({
    size: 0.36,
    map: glowTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  emberPoints.frustumCulled = false;
  shatterGroup.add(emberPoints);

  const coreDetonationSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffe4a0,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  shatterGroup.add(coreDetonationSprite);

  // ===========================================================================
  // 3. Echelon Capital Warships & 6 Disciplined 4-Ship V-Wedge Fighter Squadrons!
  // ===========================================================================
  const fleetContainer = new THREE.Group();
  root.add(fleetContainer);

  const alienCruisers = [];
  const terranBattleships = [];
  const squadrons = []; // 6 disciplined 4-ship V-wedge wings!

  function bindFleetTemplates(gltfScene) {
    matLib.applyToScene(gltfScene);

    const tplAlienCruiser = gltfScene.getObjectByName('SHP_Alien_Cruiser');
    const tplAlienFighter = gltfScene.getObjectByName('SHP_Alien_Fighter');
    const tplTerranBS = gltfScene.getObjectByName('SHP_Terran_Battleship');
    const tplTerranFighter = gltfScene.getObjectByName('SHP_Terran_Fighter');

    // 1. 2 Alien Escort Bio-Cruisers in staggered 3D echelon flanking the Flagship (NO bubble cages!)
    if (tplAlienCruiser) {
      [
        { pos: new THREE.Vector3(-2.6, 3.15, -4.4), scale: 1.15, phase: 0.0 },
        { pos: new THREE.Vector3(-1.2, -2.85, 3.8), scale: 1.10, phase: 2.2 },
      ].forEach((cfg) => {
        const g = new THREE.Group();
        const clone = tplAlienCruiser.clone(true);
        clone.scale.setScalar(cfg.scale);
        g.add(clone);
        g.position.copy(cfg.pos);
        fleetContainer.add(g);
        alienCruisers.push({ group: g, basePos: cfg.pos.clone(), phase: cfg.phase });
      });
    }

    // 2. 3 High-Detail Terran Coalition Aegis-Titan Dreadnoughts defending Planet Aethelgard!
    if (tplTerranBS) {
      [
        { pos: new THREE.Vector3(19.2, 1.45, 2.2), scale: 1.22, phase: 0.4, isVanguard: true },
        { pos: new THREE.Vector3(22.6, 2.95, -3.8), scale: 1.18, phase: 1.9, isVanguard: false },
        { pos: new THREE.Vector3(21.8, -2.55, 3.5), scale: 1.18, phase: 3.4, isVanguard: false },
      ].forEach((cfg) => {
        const g = new THREE.Group();
        const clone = tplTerranBS.clone(true);
        clone.rotation.set(0, Math.PI, 0);
        clone.scale.setScalar(cfg.scale);
        g.add(clone);
        g.position.copy(cfg.pos);
        fleetContainer.add(g);
        terranBattleships.push({
          group: g,
          basePos: cfg.pos.clone(),
          phase: cfg.phase,
          isVanguard: cfg.isVanguard,
        });
      });
    }

    // 3. 6 Disciplined 4-Ship V-Wedge Tactical Fighter Squadrons (3 Alien Wings vs 3 Terran Wings!)
    const wingOffsets = [
      new THREE.Vector3(0.0, 0.0, 0.0),      // Squadron Leader
      new THREE.Vector3(-0.65, 0.12, -0.62), // Left Wingman
      new THREE.Vector3(0.65, 0.12, -0.62),  // Right Wingman
      new THREE.Vector3(1.25, 0.22, -1.20),  // Outer Slot
    ];

    for (let sq = 0; sq < 6; sq++) {
      const isTerran = sq >= 3;
      const tpl = isTerran ? tplTerranFighter : tplAlienFighter;
      if (!tpl) continue;

      const sqGroup = new THREE.Group();
      wingOffsets.forEach((off) => {
        const unit = tpl.clone(true);
        unit.rotation.set(0, -Math.PI * 0.5, 0); // local +Z forward for lookAt()
        unit.scale.setScalar(0.78);
        unit.position.copy(off);
        sqGroup.add(unit);
      });
      fleetContainer.add(sqGroup);

      const idx = sq % 3;
      squadrons.push({
        group: sqGroup,
        isTerran,
        phase: idx * 2.1 + (isTerran ? 1.05 : 0.0),
        centerX: 11.8 + (idx - 1) * 2.4,
        rx: 5.8 + idx * 1.2,
        ry: 1.6 + idx * 0.55,
        rz: 3.4 + idx * 1.1,
        speed: (0.48 + idx * 0.08) * (isTerran ? -1 : 1),
        yBias: (idx - 1) * 1.65,
      });
    }
  }

  // ===========================================================================
  // 4. Clean, Weighty Capital-Ship Salvos & Localized Hull Impact Flashes!
  // ===========================================================================
  const combatVfxGroup = new THREE.Group();
  root.add(combatVfxGroup);

  // 4 Heavy Pulsed Capital Railgun / Plasma Lance Beams (crisp, surgical, impactful!)
  const heavyBeams = [];
  const hBeamGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.0, 8, 1, true);
  hBeamGeo.rotateX(Math.PI * 0.5);
  hBeamGeo.translate(0, 0, 0.5);

  for (let b = 0; b < 4; b++) {
    const isTerran = b >= 2;
    const mat = new THREE.MeshBasicMaterial({
      color: isTerran ? 0x7beaff : 0xffcc52,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const hitSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: isTerran ? 0x7beaff : 0xffbe44,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const mesh = new THREE.Mesh(hBeamGeo, mat);
    combatVfxGroup.add(mesh);
    combatVfxGroup.add(hitSprite);
    heavyBeams.push({ mesh, mat, hitSprite, isTerran, period: 2.8 + b * 0.65, offset: b * 0.95 });
  }

  // 24 Subtle Squadron Interceptor Bolt Tracers (disciplined short bursts, NOT full-screen noise!)
  const BOLT_COUNT = 24;
  const boltPosArr = new Float32Array(BOLT_COUNT * 6);
  const boltColArr = new Float32Array(BOLT_COUNT * 6);
  const boltState = [];

  for (let i = 0; i < BOLT_COUNT; i++) {
    const isTerran = i >= 12;
    const col = isTerran ? new THREE.Color(0x6ae4ff) : new THREE.Color(0xffc248);
    boltColArr[i * 6 + 0] = col.r;
    boltColArr[i * 6 + 1] = col.g;
    boltColArr[i * 6 + 2] = col.b;
    boltColArr[i * 6 + 3] = 1.0;
    boltColArr[i * 6 + 4] = 1.0;
    boltColArr[i * 6 + 5] = 1.0;

    boltState.push({
      sqIdx: i % 6,
      tOffset: (i / BOLT_COUNT) * 1.8,
      speed: 24.0,
      len: 0.55,
    });
  }
  const boltGeo = new THREE.BufferGeometry();
  boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPosArr, 3));
  boltGeo.setAttribute('color', new THREE.BufferAttribute(boltColArr, 3));
  combatVfxGroup.add(
    new THREE.LineSegments(
      boltGeo,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );

  const tmpP0 = new THREE.Vector3();
  const tmpP1 = new THREE.Vector3();
  const tmpFwd = new THREE.Vector3();
  const dummyMat = new THREE.Matrix4();
  const dummyPos = new THREE.Vector3();
  const dummyQuat = new THREE.Quaternion();
  const dummyScale = new THREE.Vector3();
  let pewTimer = 0;

  function evalSquadronPos(sq, t, outVec) {
    const a = t * sq.speed + sq.phase;
    outVec.set(
      sq.centerX + Math.cos(a) * sq.rx,
      sq.yBias + Math.sin(a * 2.0) * sq.ry,
      Math.sin(a) * sq.rz
    );
  }

  function setVisible(v) {
    root.visible = v;
  }

  function update(dt, elapsed, battleState) {
    if (!root.visible) return;

    const { beamHitIntensity, planetFracture, planetShattered, shatterElapsed } = battleState;

    // 1. Update Planet Aethelgard vs. Volumetric Core Detonation
    if (!planetShattered) {
      planetGroup.visible = true;
      shatterGroup.visible = false;

      planetMat.uniforms.uTime.value = elapsed;
      planetMat.uniforms.uBeamHit.value = beamHitIntensity;
      planetMat.uniforms.uFracture.value = planetFracture;
      atmoMat.uniforms.uFracture.value = planetFracture;
      pRingMat.uniforms.uFracture.value = planetFracture;

      if (beamHitIntensity > 0.02 || planetFracture > 0.08) {
        impactFlare.visible = true;
        const fScale = 2.6 + beamHitIntensity * 4.2 + planetFracture * 2.4 + Math.sin(elapsed * 40) * 0.35;
        impactFlare.scale.set(fScale, fScale, 1.0);
        impactFlare.material.opacity = Math.min(0.9, beamHitIntensity * 0.85 + planetFracture * 0.35);
        const tremor = pow3(planetFracture) * 0.14;
        planetGroup.position.set(
          PLANET_CENTER.x + (Math.random() - 0.5) * tremor,
          PLANET_CENTER.y + (Math.random() - 0.5) * tremor,
          PLANET_CENTER.z
        );
      } else {
        impactFlare.visible = false;
        planetGroup.position.copy(PLANET_CENTER);
      }
    } else {
      planetGroup.visible = false;
      shatterGroup.visible = true;

      const st = shatterElapsed;
      const prog = Math.min(1.0, st / 5.2);

      // Volumetric filament blast wave expanding majestically
      wavePlaneMat.uniforms.uProgress.value = prog;
      wavePlaneMat.uniforms.uTime.value = elapsed;
      const waveRadius = PLANET_RADIUS * 0.9 + Math.pow(prog, 0.62) * 36.0;
      blastWaveDisc.scale.set(waveRadius, waveRadius, 1.0);

      // Core supernova collapse glow
      const flash = Math.max(0.0, 1.0 - st / 3.4);
      coreDetonationSprite.scale.setScalar(14.0 + st * 6.5);
      coreDetonationSprite.material.opacity = Math.pow(flash, 1.4) * 0.88;

      // 220 Multi-scale dark basalt-lava boulders decelerating smoothly in vacuum
      shardMat.emissiveIntensity = Math.max(0.65, 2.2 - st * 0.25);
      const driftTime = Math.pow(st, 0.72);
      for (let i = 0; i < DEBRIS_COUNT; i++) {
        const dm = debrisMeta[i];
        dummyPos.copy(dm.dir).multiplyScalar(dm.startR + dm.speed * driftTime);
        dummyQuat.setFromAxisAngle(dm.rotAxis, st * dm.rotSpeed);
        dummyScale.setScalar(dm.scale);
        dummyMat.compose(dummyPos, dummyQuat, dummyScale);
        debrisInstanced.setMatrixAt(i, dummyMat);
      }
      debrisInstanced.instanceMatrix.needsUpdate = true;

      // 1,600 Incandescent Molten Core Embers
      const eArr = emberGeo.attributes.position.array;
      emberMat.opacity = Math.max(0.18, 0.92 - prog * 0.65);
      for (let i = 0; i < EMBER_COUNT; i++) {
        const ed = emberDirs[i];
        const r = ed.r0 + ed.spd * driftTime;
        eArr[i * 3 + 0] = ed.dir.x * r;
        eArr[i * 3 + 1] = ed.dir.y * r;
        eArr[i * 3 + 2] = ed.dir.z * r;
      }
      emberGeo.attributes.position.needsUpdate = true;
    }

    // 2. Capital Warships Subtle Weighty Drift
    const blastBuffet = planetShattered ? Math.max(0, 1.0 - shatterElapsed * 0.4) * 0.28 : 0.0;
    alienCruisers.forEach((c) => {
      c.group.position.set(
        c.basePos.x + Math.sin(elapsed * 0.7 + c.phase) * 0.16,
        c.basePos.y + Math.sin(elapsed * 1.1 + c.phase) * 0.12,
        c.basePos.z
      );
      c.group.rotation.z = Math.sin(elapsed * 0.85 + c.phase) * 0.022;
    });

    terranBattleships.forEach((bs) => {
      bs.group.position.set(
        bs.basePos.x + blastBuffet * 1.1,
        bs.basePos.y + Math.sin(elapsed * 0.95 + bs.phase) * 0.12,
        bs.basePos.z
      );
      bs.group.rotation.z = Math.sin(elapsed * 0.8 + bs.phase) * 0.02 - blastBuffet * 0.08;
    });

    // 3. 6 Disciplined 4-Ship Tactical V-Squadrons banking in unison!
    squadrons.forEach((sq) => {
      evalSquadronPos(sq, elapsed, tmpP0);
      evalSquadronPos(sq, elapsed + 0.06, tmpP1);
      sq.group.position.copy(tmpP0);
      sq.group.lookAt(tmpP1);
      sq.group.rotateZ(Math.sin(elapsed * 1.6 + sq.phase) * 0.48);
    });

    // 4. Squadron Leader Precision Bolt Tracers (emanating directly from actual V-squadrons!)
    if (squadrons.length === 6) {
      const bArr = boltGeo.attributes.position.array;
      for (let i = 0; i < BOLT_COUNT; i++) {
        const b = boltState[i];
        const sq = squadrons[b.sqIdx];
        const cyc = ((elapsed * 1.35 + b.tOffset) % 1.0);
        evalSquadronPos(sq, elapsed - 0.05, tmpP0);
        evalSquadronPos(sq, elapsed + 0.05, tmpP1);
        tmpFwd.subVectors(tmpP1, tmpP0).normalize();
        const travel = cyc * 9.5;
        const bx = tmpP0.x + tmpFwd.x * travel;
        const by = tmpP0.y + tmpFwd.y * travel + ((i % 3) - 1) * 0.18;
        const bz = tmpP0.z + tmpFwd.z * travel + ((i % 2) - 0.5) * 0.35;
        bArr[i * 6 + 0] = bx;
        bArr[i * 6 + 1] = by;
        bArr[i * 6 + 2] = bz;
        bArr[i * 6 + 3] = bx + tmpFwd.x * b.len;
        bArr[i * 6 + 4] = by + tmpFwd.y * b.len;
        bArr[i * 6 + 5] = bz + tmpFwd.z * b.len;
      }
      boltGeo.attributes.position.needsUpdate = true;
    }

    pewTimer -= dt;
    if (pewTimer <= 0) {
      pewTimer = 0.55 + Math.random() * 0.75;
      soundSys.playSkirmishPew(Math.random() < 0.5);
    }

    // 5. Crisp Capital-Ship Broadside Railgun & Plasma Lance Salvos + Localized Hull Impact Flashes!
    if (alienCruisers.length > 0 && terranBattleships.length > 0) {
      heavyBeams.forEach((hb, idx) => {
        const cyc = ((elapsed + hb.offset) % hb.period) / hb.period;
        if (cyc < 0.22) {
          const pulse = Math.sin((cyc / 0.22) * Math.PI);
          hb.mesh.visible = true;
          hb.hitSprite.visible = true;
          hb.mat.opacity = pulse * 0.9;

          if (hb.isTerran) {
            const src = terranBattleships[idx % terranBattleships.length];
            const dst = idx === 2 ? null : alienCruisers[idx % alienCruisers.length];
            tmpP0.copy(src.group.position).add(new THREE.Vector3(-2.6, 0.45, 0));
            if (dst) {
              tmpP1.copy(dst.group.position).add(new THREE.Vector3(0.8, 0.1, 0));
            } else {
              tmpP1.set(3.4, 0.55, 0.5);
            }
          } else {
            const src = alienCruisers[idx % alienCruisers.length];
            const dst = terranBattleships[(idx + 1) % terranBattleships.length];
            tmpP0.copy(src.group.position).add(new THREE.Vector3(2.4, 0, 0));
            tmpP1.copy(dst.group.position).add(new THREE.Vector3(-1.4, 0.2, 0.2));
          }

          const dist = tmpP0.distanceTo(tmpP1);
          hb.mesh.position.copy(tmpP0);
          hb.mesh.lookAt(tmpP1);
          hb.mesh.scale.set(1.0, 1.0, dist);

          hb.hitSprite.position.copy(tmpP1);
          const hSc = 0.65 + pulse * 1.15;
          hb.hitSprite.scale.set(hSc, hSc, 1.0);
          hb.hitSprite.material.opacity = pulse * 0.85;
        } else {
          hb.mesh.visible = false;
          hb.hitSprite.visible = false;
        }
      });
    }
  }

  return {
    bindFleetTemplates,
    setVisible,
    update,
  };
}

function pow3(x) {
  return x * x * x;
}
