/**
 * Two-Faction Cosmic Fleet Battle & Planet-Buster ("兩軍大戰・滅星劇場") Engine
 *
 * Orchestrates:
 * 1. Alien Escort Bio-Cruisers (x2) + Alien Mantis Swarm Fighters (x36) advancing Right (+X ->)
 * 2. Terran Coalition Aegis-Titan Battleships (x3) + Valkyrie Interceptors (x36) defending Left (<- -X)
 * 3. Capital-ship heavy railgun/plasma beam exchanges, shield impact domes, 110 dogfight tracers & flak explosions
 * 4. Prime Planet "Aethelgard" (艾歐拉母星) at X=+41.0:
 *    - Lush oceans, continents, clouds, night city lights & atmospheric Rayleigh halo
 *    - Stellar Super-Cannon impact crater, spiderwebbing GLSL tectonic magma fractures
 *    - Full Planetary Shatter Detonation: equatorial supernova shockwave rings + 160 3D molten crust asteroids!
 */

import * as THREE from 'three';

export const PLANET_CENTER = new THREE.Vector3(41.0, 0.0, -1.6);
export const PLANET_RADIUS = 9.0;

export function createBattleTheatre(scene, matLib, soundSys) {
  const root = new THREE.Group();
  root.name = 'GRP_BattleTheatre';
  scene.add(root);

  // Soft radial glow sprite texture (shared for flak bursts, impact flares & core flash)
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 128;
  glowCanvas.height = 128;
  const gctx = glowCanvas.getContext('2d');
  const radG = gctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  radG.addColorStop(0.0, 'rgba(255,255,245,1.0)');
  radG.addColorStop(0.28, 'rgba(255,195,85,0.78)');
  radG.addColorStop(0.65, 'rgba(255,88,20,0.22)');
  radG.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  gctx.fillStyle = radG;
  gctx.fillRect(0, 0, 128, 128);
  const glowTex = new THREE.CanvasTexture(glowCanvas);

  // ===========================================================================
  // 1. Prime Planet "Aethelgard" (GLSL Continents/Clouds + Tectonic Magma Cracks!)
  // ===========================================================================
  const planetGroup = new THREE.Group();
  planetGroup.position.copy(PLANET_CENTER);
  root.add(planetGroup);

  const planetGeo = new THREE.SphereGeometry(PLANET_RADIUS, 64, 48);
  const planetMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBeamHit: { value: 0 },   // 0..1 intensity of active super-cannon bore at (-1,0,0)
      uFracture: { value: 0 },  // 0..1 global tectonic magma crust cracking
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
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
        // Bulge tectonic plates slightly outward right before planetary detonation!
        float fault = hash(floor(vPosLocal * 7.0));
        vec3 displaced = position + normal * (uFracture * uFracture * fault * 0.55);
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
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = p * 2.04 + vec3(0.13, -0.17, 0.21);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        // Rotate planet surface slowly around Y
        float rot = uTime * 0.045;
        mat2 rm = mat2(cos(rot), -sin(rot), sin(rot), cos(rot));
        vec3 sp = vPosLocal;
        sp.xz = rm * sp.xz;

        // Continents, oceans & polar ice caps
        float cont = fbm(sp * 2.6 + vec3(1.2, 0.4, -0.8));
        float detail = fbm(sp * 8.5);
        float landMask = smoothstep(0.47, 0.53, cont + detail * 0.12);
        float polar = smoothstep(0.72, 0.90, abs(vPosLocal.y) + detail * 0.08);

        vec3 oceanDeep = vec3(0.02, 0.11, 0.28);
        vec3 oceanShallow = vec3(0.05, 0.28, 0.48);
        vec3 oceanCol = mix(oceanDeep, oceanShallow, smoothstep(0.32, 0.48, cont));

        vec3 forest = vec3(0.08, 0.27, 0.14);
        vec3 highland = vec3(0.34, 0.29, 0.20);
        vec3 landCol = mix(forest, highland, smoothstep(0.52, 0.76, cont + detail * 0.2));

        vec3 basePlanet = mix(oceanCol, landCol, landMask);
        basePlanet = mix(basePlanet, vec3(0.88, 0.93, 0.98), polar);

        // Swirling cloud layer
        vec3 cp = sp;
        cp.xz = mat2(cos(uTime * 0.025), -sin(uTime * 0.025), sin(uTime * 0.025), cos(uTime * 0.025)) * cp.xz;
        float clouds = smoothstep(0.52, 0.78, fbm(cp * 3.8 + vec3(4.1, -2.0, 1.5)));
        basePlanet = mix(basePlanet, vec3(0.92, 0.95, 1.0), clouds * 0.58 * (1.0 - uFracture * 0.8));

        // Directional starlight from left-front (-X/+Z where captive sun & stars shine!)
        vec3 lightDir = normalize(vec3(-0.82, 0.28, 0.50));
        float ndl = max(0.0, dot(vNormalLocal, lightDir));
        vec3 litCol = basePlanet * (0.10 + 0.95 * ndl);

        // Specular ocean glint
        float spec = pow(max(0.0, dot(reflect(-lightDir, vNormalLocal), vec3(0.0, 0.0, 1.0))), 24.0);
        litCol += vec3(0.35, 0.55, 0.80) * spec * (1.0 - landMask) * (1.0 - clouds) * ndl;

        // Subtle golden civilization city-lights on dark side!
        float nightMask = smoothstep(0.18, -0.15, dot(vNormalLocal, lightDir));
        float cityNoise = smoothstep(0.66, 0.74, detail) * landMask * (1.0 - polar);
        litCol += vec3(1.0, 0.76, 0.34) * cityNoise * nightMask * 0.55;

        // =====================================================================
        // STELLAR SUPER-CANNON IMPACT CRATER & TECTONIC MAGMA FRACTURES ("滅星"!)
        // =====================================================================
        // Impact point faces the dreadnought on the left: local normal ~ (-0.98, 0.0, 0.18)
        vec3 impactDir = normalize(vec3(-0.98, 0.0, 0.18));
        float distToImpact = acos(clamp(dot(vPosLocal, impactDir), -1.0, 1.0)); // 0 .. PI radians

        // Active beam bore spot & expanding thermal shockwavefront
        float boreSpot = exp(-distToImpact * 6.5) * uBeamHit;
        float waveFront = uFracture * 3.25; // sweeps 0 -> PI across whole planet!
        float reachedMask = smoothstep(waveFront + 0.25, waveFront - 0.15, distToImpact);

        // Ridge-noise tectonic magma fault lines!
        float nFault1 = abs(noise(sp * 6.5) - 0.5) * 2.0;
        float nFault2 = abs(noise(sp * 15.0 + 3.1) - 0.5) * 2.0;
        float crackWidth = 0.045 + uFracture * 0.085;
        float crack = smoothstep(crackWidth, 0.0, nFault1 * 0.74 + nFault2 * 0.26) * reachedMask * smoothstep(0.02, 0.16, uFracture);

        // Deep dark scorched basalt crust around magma cracks for intense lava contrast!
        litCol = mix(litCol, vec3(0.022, 0.015, 0.014), reachedMask * smoothstep(0.05, 0.65, uFracture) * 0.88);

        vec3 magmaCol = mix(vec3(0.95, 0.16, 0.01), vec3(1.0, 0.82, 0.32), pow(crack, 1.8));
        litCol += magmaCol * crack * (1.8 + uFracture * 1.9);

        // Focused bore crater at beam impact + final 0.15s supercritical core flash!
        float tightBore = exp(-distToImpact * 9.5) * uBeamHit;
        litCol += vec3(1.0, 0.80, 0.42) * tightBore * 2.6;
        float coreCritical = pow(uFracture, 11.0);
        litCol += vec3(1.0, 0.72, 0.30) * coreCritical * 2.2;

        // Atmospheric Fresnel rim
        float fres = pow(1.0 - max(0.0, dot(vNormalView, vViewDir)), 3.2);
        vec3 atmoCol = mix(vec3(0.24, 0.62, 1.0), vec3(1.0, 0.30, 0.05), uFracture);
        litCol += atmoCol * fres * 0.62;

        gl_FragColor = vec4(litCol, 1.0);
      }
    `,
  });
  const planetMesh = new THREE.Mesh(planetGeo, planetMat);
  planetGroup.add(planetMesh);

  // Outer Rayleigh Atmosphere Glow Shell
  const atmoGeo = new THREE.SphereGeometry(PLANET_RADIUS * 1.08, 48, 32);
  const atmoMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    uniforms: {
      uFracture: { value: 0 },
    },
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
        float rim = pow(max(0.0, dot(-vNormal, vViewDir)), 2.4);
        vec3 col = mix(vec3(0.22, 0.62, 1.0), vec3(1.0, 0.38, 0.08), uFracture);
        gl_FragColor = vec4(col * (0.85 + uFracture * 0.8), rim * 0.62);
      }
    `,
  });
  const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
  planetGroup.add(atmoMesh);

  // Majestic Tilted Planetary Orbital Ring
  const pRingGeo = new THREE.RingGeometry(PLANET_RADIUS * 1.28, PLANET_RADIUS * 1.72, 64);
  const pRingMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: { uFracture: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFracture;
      varying vec2 vUv;
      void main() {
        // Radial bands on RingGeometry
        float r = length(vUv - 0.5) * 2.0;
        float bands = 0.55 + 0.45 * sin(r * 48.0);
        vec3 col = mix(vec3(0.55, 0.74, 0.96), vec3(1.0, 0.52, 0.18), uFracture);
        gl_FragColor = vec4(col * bands, 0.28 * bands);
      }
    `,
  });
  const pRingMesh = new THREE.Mesh(pRingGeo, pRingMat);
  pRingMesh.rotation.set(Math.PI * 0.42, 0.22, -0.18);
  planetGroup.add(pRingMesh);

  // Impact Flare Sprite right on Planet Aethelgard's western surface (X = -PLANET_RADIUS)
  const impactFlare = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffe494,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  impactFlare.position.set(-PLANET_RADIUS * 0.96, 0.0, 1.4);
  planetGroup.add(impactFlare);

  // ===========================================================================
  // 2. Planetary Shatter Detonation ("滅星大爆炸": Debris + Supernova Shockwave!)
  // ===========================================================================
  const shatterGroup = new THREE.Group();
  shatterGroup.position.copy(PLANET_CENTER);
  shatterGroup.visible = false;
  root.add(shatterGroup);

  // 160 3D Molten Crust Asteroid Chunks (InstancedMesh)
  const DEBRIS_COUNT = 160;
  const shardGeo = new THREE.DodecahedronGeometry(0.65, 1);
  // Roughen shard vertices slightly for jagged planetary crust boulders
  const sp = shardGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const vx = sp.getX(i);
    const vy = sp.getY(i);
    const vz = sp.getZ(i);
    const s = 0.78 + 0.38 * Math.abs(Math.sin(vx * 9.1 + vy * 5.7 + vz * 7.3));
    sp.setXYZ(i, vx * s, vy * s * 0.78, vz * s);
  }
  shardGeo.computeVertexNormals();

  // Procedural Dark Basalt + Glowing Magma Vein Texture for 3D Asteroid Boulders!
  const rockAlbC = document.createElement('canvas');
  rockAlbC.width = 256;
  rockAlbC.height = 256;
  const raCtx = rockAlbC.getContext('2d');
  raCtx.fillStyle = '#1d1816';
  raCtx.fillRect(0, 0, 256, 256);

  const rockEmiC = document.createElement('canvas');
  rockEmiC.width = 256;
  rockEmiC.height = 256;
  const reCtx = rockEmiC.getContext('2d');
  reCtx.fillStyle = '#000000';
  reCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 90; i++) {
    const rx = (i * 73) % 256;
    const ry = (i * 137) % 256;
    const rr = 8 + (i % 22);
    raCtx.fillStyle = i % 2 === 0 ? '#2b2420' : '#141110';
    raCtx.beginPath();
    raCtx.arc(rx, ry, rr, 0, Math.PI * 2);
    raCtx.fill();
  }
  // Glowing molten magma veins across dark basalt rock!
  reCtx.lineCap = 'round';
  for (let v = 0; v < 26; v++) {
    let vx = (v * 59) % 256;
    let vy = (v * 97) % 256;
    reCtx.strokeStyle = v % 3 === 0 ? '#ffb038' : '#ff4508';
    reCtx.lineWidth = v % 4 === 0 ? 3.0 : 1.6;
    reCtx.beginPath();
    reCtx.moveTo(vx, vy);
    for (let s = 0; s < 5; s++) {
      vx += ((v * 17 + s * 31) % 44) - 22;
      vy += ((v * 23 + s * 19) % 44) - 22;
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
    roughness: 0.82,
    metalness: 0.18,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: rockEmiTex,
    emissiveIntensity: 1.85,
  });
  const debrisInstanced = new THREE.InstancedMesh(shardGeo, shardMat, DEBRIS_COUNT);
  debrisInstanced.frustumCulled = false;
  shatterGroup.add(debrisInstanced);

  const debrisMeta = [];
  for (let i = 0; i < DEBRIS_COUNT; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const dir = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi) * 0.78,
      Math.sin(phi) * Math.sin(theta)
    ).normalize();
    debrisMeta.push({
      dir,
      startR: 1.8 + Math.random() * (PLANET_RADIUS * 0.72),
      speed: 5.5 + Math.random() * 16.5,
      scale: 0.35 + Math.random() * 0.95,
      rotAxis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
      rotSpeed: 1.0 + Math.random() * 3.5,
    });
  }

  // Supernova Core Flash + Twin Equatorial Shockwave Rings
  const coreDetonationSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffd27d,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  shatterGroup.add(coreDetonationSprite);

  const planetShockRings = [];
  const pShockGeo = new THREE.RingGeometry(0.91, 1.0, 64);
  for (let i = 0; i < 2; i++) {
    const m = new THREE.MeshBasicMaterial({
      color: i === 0 ? 0xffdf88 : 0xff6e24,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rMesh = new THREE.Mesh(pShockGeo, m);
    rMesh.rotation.set(i === 0 ? Math.PI * 0.44 : Math.PI * 0.18, i === 0 ? 0.18 : 0.42, 0.15);
    shatterGroup.add(rMesh);
    planetShockRings.push(rMesh);
  }

  // ===========================================================================
  // 3. Two-Faction Capital Ships & 72 Dogfighting Fighters
  // ===========================================================================
  const fleetContainer = new THREE.Group();
  root.add(fleetContainer);

  const alienCruisers = [];
  const terranBattleships = [];
  const fighters = [];

  // Sleek Fresnel Rim Energy Shield for Capital Ships (never obscures hull details!)
  const shieldGeo = new THREE.IcosahedronGeometry(1.0, 2);
  function makeFresnelShieldMat(hexCol) {
    return new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
      uniforms: {
        uColor: { value: new THREE.Color(hexCol) },
        uOpacity: { value: 0.0 },
      },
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
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float rim = pow(1.0 - max(0.0, dot(vNormal, vViewDir)), 2.8);
          gl_FragColor = vec4(uColor * 1.6, rim * uOpacity);
        }
      `,
    });
  }

  function bindFleetTemplates(gltfScene) {
    matLib.applyToScene(gltfScene);

    const tplAlienCruiser = gltfScene.getObjectByName('SHP_Alien_Cruiser');
    const tplAlienFighter = gltfScene.getObjectByName('SHP_Alien_Fighter');
    const tplTerranBS = gltfScene.getObjectByName('SHP_Terran_Battleship');
    const tplTerranFighter = gltfScene.getObjectByName('SHP_Terran_Fighter');

    // 1. Spawn 2 Alien Escort Bio-Cruisers
    if (tplAlienCruiser) {
      const cruiserCoords = [
        { pos: new THREE.Vector3(-1.5, 3.65, -3.4), scale: 1.15, phase: 0.0 },
        { pos: new THREE.Vector3(-0.6, -3.45, 3.1), scale: 1.10, phase: 2.1 },
      ];
      cruiserCoords.forEach((cfg) => {
        const g = new THREE.Group();
        const clone = tplAlienCruiser.clone(true);
        clone.position.set(0, 0, 0);
        clone.rotation.set(0, 0, 0);
        clone.scale.setScalar(cfg.scale);
        g.add(clone);

        const shMat = makeFresnelShieldMat(0xffc44d);
        const sh = new THREE.Mesh(shieldGeo, shMat);
        sh.scale.set(2.8, 1.7, 1.3);
        g.add(sh);

        g.position.copy(cfg.pos);
        fleetContainer.add(g);
        alienCruisers.push({ group: g, basePos: cfg.pos.clone(), phase: cfg.phase, shieldMat: shMat });
      });
    }

    // 2. Spawn 3 Terran Coalition Aegis-Titan Battleships
    if (tplTerranBS) {
      const bsCoords = [
        { pos: new THREE.Vector3(23.2, 1.45, 1.55), scale: 1.18, phase: 0.4, isVanguard: true },
        { pos: new THREE.Vector3(26.4, 3.25, -3.5), scale: 1.15, phase: 1.9, isVanguard: false },
        { pos: new THREE.Vector3(25.6, -2.95, 2.8), scale: 1.15, phase: 3.4, isVanguard: false },
      ];
      bsCoords.forEach((cfg) => {
        const g = new THREE.Group();
        const clone = tplTerranBS.clone(true);
        clone.position.set(0, 0, 0);
        clone.rotation.set(0, Math.PI, 0);
        clone.scale.setScalar(cfg.scale);
        g.add(clone);

        const shMat = makeFresnelShieldMat(0x4ad8ff);
        const sh = new THREE.Mesh(shieldGeo, shMat);
        sh.scale.set(3.7, 1.4, 1.6);
        g.add(sh);

        g.position.copy(cfg.pos);
        fleetContainer.add(g);
        terranBattleships.push({
          group: g,
          basePos: cfg.pos.clone(),
          phase: cfg.phase,
          shieldMat: shMat,
          isVanguard: cfg.isVanguard,
        });
      });
    }

    // 3. Spawn 36 Alien Swarm Fighters + 36 Terran Valkyrie Interceptors (72 Dogfighters!)
    for (let side = 0; side < 2; side++) {
      const isTerran = side === 1;
      const tpl = isTerran ? tplTerranFighter : tplAlienFighter;
      if (!tpl) continue;

      for (let i = 0; i < 36; i++) {
        const holder = new THREE.Group();
        const fClone = tpl.clone(true);
        fClone.position.set(0, 0, 0);
        // Orient local +Z forward for THREE.Object3D.lookAt(): local +X rotated -90 deg around Y points to +Z!
        fClone.rotation.set(0, -Math.PI * 0.5, 0);
        fClone.scale.setScalar(0.85);
        holder.add(fClone);
        fleetContainer.add(holder);

        fighters.push({
          obj: holder,
          isTerran,
          phase: (i / 36) * Math.PI * 2 + (isTerran ? 0.55 : 0.0),
          centerX: 13.8 + ((i % 7) - 3) * 1.65,
          rx: 4.2 + (i % 5) * 1.45,
          ry: 1.5 + ((i * 3) % 5) * 0.85,
          rz: 2.2 + ((i * 7) % 6) * 1.05,
          speed: (0.72 + (i % 6) * 0.14) * (i % 2 === 0 ? 1 : -1),
          yOffset: (((i * 5) % 9) - 4) * 0.62,
          zOffset: (((i * 3) % 7) - 3) * 0.85,
        });
      }
    }
  }

  // ===========================================================================
  // 4. Capital Ship Heavy Beams, 110 Dogfight Laser Bolts & Flak Fireballs!
  // ===========================================================================
  const combatVfxGroup = new THREE.Group();
  root.add(combatVfxGroup);

  // 110 Dogfight Tracer Bolts (55 Golden Alien -> +X, 55 Cobalt Terran -> -X)
  const BOLT_COUNT = 110;
  const boltPosArr = new Float32Array(BOLT_COUNT * 6);
  const boltColArr = new Float32Array(BOLT_COUNT * 6);
  const boltState = [];

  for (let i = 0; i < BOLT_COUNT; i++) {
    const isTerran = i >= BOLT_COUNT / 2;
    const col = isTerran ? new THREE.Color(0x5ae2ff) : new THREE.Color(0xffbd38);
    boltColArr[i * 6 + 0] = col.r;
    boltColArr[i * 6 + 1] = col.g;
    boltColArr[i * 6 + 2] = col.b;
    boltColArr[i * 6 + 3] = 1.0;
    boltColArr[i * 6 + 4] = 1.0;
    boltColArr[i * 6 + 5] = 1.0;

    boltState.push({
      isTerran,
      x: 5.0 + Math.random() * 21.0,
      y: (Math.random() - 0.5) * 8.5,
      z: (Math.random() - 0.5) * 9.5,
      vx: (isTerran ? -1 : 1) * (22.0 + Math.random() * 16.0),
      vy: (Math.random() - 0.5) * 3.2,
      vz: (Math.random() - 0.5) * 3.2,
      len: 0.75 + Math.random() * 0.65,
    });
  }

  const boltGeo = new THREE.BufferGeometry();
  boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPosArr, 3));
  boltGeo.setAttribute('color', new THREE.BufferAttribute(boltColArr, 3));
  const boltLines = new THREE.LineSegments(
    boltGeo,
    new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  combatVfxGroup.add(boltLines);

  // Heavy Capital Ship Exchange Beams (5 pulsed beams between Cruisers & Terran Battleships!)
  const heavyBeams = [];
  const hBeamGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.0, 8, 1, true);
  hBeamGeo.rotateX(Math.PI * 0.5); // align length with +Z for lookAt()!
  hBeamGeo.translate(0, 0, 0.5);

  for (let b = 0; b < 5; b++) {
    const isTerran = b >= 2;
    const mat = new THREE.MeshBasicMaterial({
      color: isTerran ? 0x58e4ff : 0xffc642,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(hBeamGeo, mat);
    combatVfxGroup.add(mesh);
    heavyBeams.push({ mesh, mat, isTerran, period: 2.1 + b * 0.43, offset: b * 0.75 });
  }

  // 24 Pooled Flak & Fighter Hit Explosion Sprites
  const FLAK_COUNT = 24;
  const flakSprites = [];
  for (let f = 0; f < FLAK_COUNT; f++) {
    const spMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: f % 3 === 0 ? 0x7ae8ff : 0xffa638,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const spr = new THREE.Sprite(spMat);
    combatVfxGroup.add(spr);
    flakSprites.push({
      spr,
      age: Math.random() * 1.4,
      life: 0.55 + Math.random() * 0.5,
      pos: new THREE.Vector3(8 + Math.random() * 16, (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 8),
      maxScale: 0.9 + Math.random() * 1.5,
    });
  }

  // Temp helpers for zero-GC 60fps loop
  const tmpP0 = new THREE.Vector3();
  const tmpP1 = new THREE.Vector3();
  const dummyMat = new THREE.Matrix4();
  const dummyPos = new THREE.Vector3();
  const dummyQuat = new THREE.Quaternion();
  const dummyScale = new THREE.Vector3();
  let pewTimer = 0;

  // ===========================================================================
  // 5. Per-Frame Battle & Planet-Buster Update
  // ===========================================================================
  function setVisible(v) {
    root.visible = v;
  }

  function evalFighterPos(f, t, outVec) {
    const a = t * f.speed + f.phase;
    outVec.set(
      f.centerX + Math.cos(a) * f.rx,
      f.yOffset + Math.sin(a * 2.0) * f.ry,
      f.zOffset + Math.sin(a) * f.rz
    );
  }

  function update(dt, elapsed, battleState) {
    if (!root.visible) return;

    const {
      beamHitIntensity, // 0..1 active stellar beam striking planet
      planetFracture,   // 0..1 tectonic magma fissures spreading
      planetShattered,  // boolean: true once planet detonates!
      shatterElapsed,   // seconds since planet shattered
    } = battleState;

    // 1. Update Prime Planet Aethelgard vs. Shattered Asteroid Debris Field!
    if (!planetShattered) {
      planetGroup.visible = true;
      shatterGroup.visible = false;

      planetMat.uniforms.uTime.value = elapsed;
      planetMat.uniforms.uBeamHit.value = beamHitIntensity;
      planetMat.uniforms.uFracture.value = planetFracture;
      atmoMat.uniforms.uFracture.value = planetFracture;
      pRingMat.uniforms.uFracture.value = planetFracture;

      if (beamHitIntensity > 0.02 || planetFracture > 0.1) {
        impactFlare.visible = true;
        const fScale = 3.2 + beamHitIntensity * 5.8 + planetFracture * 3.5 + Math.sin(elapsed * 42) * 0.5;
        impactFlare.scale.set(fScale, fScale, 1.0);
        impactFlare.material.opacity = Math.min(0.95, beamHitIntensity * 0.9 + planetFracture * 0.5);
        // Violent planetary seismic tremor right before shattering!
        const tremor = planetFracture * planetFracture * 0.18;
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
      // PLANET SHATTERED ("滅星終章"!)
      planetGroup.visible = false;
      shatterGroup.visible = true;

      const st = shatterElapsed;
      // Blinding supernova flash fading gracefully into glowing molten asteroid field
      const flash = Math.max(0.0, 1.0 - st / 2.6);
      coreDetonationSprite.scale.setScalar(12.0 + st * 9.5);
      coreDetonationSprite.material.opacity = flash * 0.92;

      planetShockRings.forEach((rm, idx) => {
        const prog = Math.min(1.0, st / (3.2 + idx * 0.9));
        const rad = PLANET_RADIUS * 0.8 + prog * 38.0;
        rm.scale.set(rad, rad, 1.0);
        rm.material.opacity = (1.0 - prog) * 0.88;
      });

      // Update 160 tumbling molten planetary crust boulders!
      shardMat.emissiveIntensity = Math.max(0.55, 2.6 - st * 0.35);
      for (let i = 0; i < DEBRIS_COUNT; i++) {
        const dm = debrisMeta[i];
        const dist = dm.startR + dm.speed * Math.pow(st, 0.82);
        dummyPos.copy(dm.dir).multiplyScalar(dist);
        dummyQuat.setFromAxisAngle(dm.rotAxis, st * dm.rotSpeed);
        dummyScale.setScalar(dm.scale);
        dummyMat.compose(dummyPos, dummyQuat, dummyScale);
        debrisInstanced.setMatrixAt(i, dummyMat);
      }
      debrisInstanced.instanceMatrix.needsUpdate = true;
    }

    // 2. Animate Alien Escort Cruisers & Terran Battleships (hover + shockwave buffeting!)
    const blastBuffet = planetShattered ? Math.max(0, 1.0 - shatterElapsed * 0.45) * 0.35 : 0.0;

    alienCruisers.forEach((c) => {
      c.group.position.set(
        c.basePos.x + Math.sin(elapsed * 0.9 + c.phase) * 0.22,
        c.basePos.y + Math.sin(elapsed * 1.4 + c.phase) * 0.16,
        c.basePos.z
      );
      c.group.rotation.z = Math.sin(elapsed * 1.1 + c.phase) * 0.03;
      c.shieldMat.uniforms.uOpacity.value *= Math.max(0, 1 - dt * 5.0);
    });

    terranBattleships.forEach((bs) => {
      const hitJitter = bs.isVanguard && beamHitIntensity > 0.1 ? (Math.random() - 0.5) * 0.14 : 0.0;
      bs.group.position.set(
        bs.basePos.x + blastBuffet * 1.4 + hitJitter,
        bs.basePos.y + Math.sin(elapsed * 1.2 + bs.phase) * 0.15 + hitJitter,
        bs.basePos.z
      );
      bs.group.rotation.z = Math.sin(elapsed * 0.95 + bs.phase) * 0.025 - blastBuffet * 0.12;
      if (bs.isVanguard && beamHitIntensity > 0.1) {
        bs.shieldMat.uniforms.uOpacity.value = 0.55 + Math.random() * 0.35;
      } else {
        bs.shieldMat.uniforms.uOpacity.value *= Math.max(0, 1 - dt * 4.5);
      }
    });

    // 3. Animate 72 Dogfighting Fighters along smooth 3D pursuit curves!
    for (let i = 0; i < fighters.length; i++) {
      const f = fighters[i];
      evalFighterPos(f, elapsed, tmpP0);
      evalFighterPos(f, elapsed + 0.05, tmpP1);
      f.obj.position.copy(tmpP0);
      f.obj.lookAt(tmpP1);
      f.obj.rotateZ(Math.sin(elapsed * 2.5 + f.phase) * 0.55);
    }

    // 4. Update 110 Dogfight Tracer Bolts
    const bArr = boltGeo.attributes.position.array;
    for (let i = 0; i < BOLT_COUNT; i++) {
      const b = boltState[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (b.x > 27.5 || b.x < 1.5) {
        b.x = b.isTerran ? 24.0 + Math.random() * 3.0 : 2.5 + Math.random() * 4.0;
        b.y = (Math.random() - 0.5) * 7.5;
        b.z = (Math.random() - 0.5) * 8.5;
      }
      const dirSign = b.isTerran ? 1 : -1;
      bArr[i * 6 + 0] = b.x;
      bArr[i * 6 + 1] = b.y;
      bArr[i * 6 + 2] = b.z;
      bArr[i * 6 + 3] = b.x + dirSign * b.len;
      bArr[i * 6 + 4] = b.y;
      bArr[i * 6 + 5] = b.z;
    }
    boltGeo.attributes.position.needsUpdate = true;

    // Occasional subtle skirmish laser sound when audio is enabled
    pewTimer -= dt;
    if (pewTimer <= 0) {
      pewTimer = 0.35 + Math.random() * 0.55;
      soundSys.playSkirmishPew(Math.random() < 0.5);
    }

    // 5. Heavy Capital-Ship Broadside Railgun & Plasma Beam Salvos!
    if (alienCruisers.length > 0 && terranBattleships.length > 0) {
      heavyBeams.forEach((hb, idx) => {
        const cyc = ((elapsed + hb.offset) % hb.period) / hb.period;
        if (cyc < 0.26) {
          const pulse = Math.sin((cyc / 0.26) * Math.PI);
          hb.mesh.visible = true;
          hb.mat.opacity = pulse * 0.85;

          if (hb.isTerran) {
            const src = terranBattleships[idx % terranBattleships.length];
            const dst = idx === 2 ? null : alienCruisers[idx % alienCruisers.length];
            tmpP0.copy(src.group.position).add(new THREE.Vector3(-2.4, 0.3, 0));
            if (dst) {
              tmpP1.copy(dst.group.position);
              dst.shieldMat.uniforms.uOpacity.value = Math.max(dst.shieldMat.uniforms.uOpacity.value, pulse * 0.55);
            } else {
              tmpP1.set(3.2, 0.6, 0.4);
            }
          } else {
            const src = alienCruisers[idx % alienCruisers.length];
            const dst = terranBattleships[(idx + 1) % terranBattleships.length];
            tmpP0.copy(src.group.position).add(new THREE.Vector3(2.1, 0, 0));
            tmpP1.copy(dst.group.position);
            dst.shieldMat.uniforms.uOpacity.value = Math.max(dst.shieldMat.uniforms.uOpacity.value, pulse * 0.55);
          }

          const dist = tmpP0.distanceTo(tmpP1);
          hb.mesh.position.copy(tmpP0);
          hb.mesh.lookAt(tmpP1);
          hb.mesh.scale.set(1.0, 1.0, dist);
        } else {
          hb.mesh.visible = false;
        }
      });
    }

    // 6. Flak & Dogfight Spark Explosions
    flakSprites.forEach((fl) => {
      fl.age += dt;
      if (fl.age >= fl.life) {
        fl.age = 0;
        fl.life = 0.45 + Math.random() * 0.55;
        fl.pos.set(6.5 + Math.random() * 18.5, (Math.random() - 0.5) * 7.2, (Math.random() - 0.5) * 8.0);
      }
      const p = fl.age / fl.life;
      const sc = fl.maxScale * Math.sin(p * Math.PI);
      fl.spr.position.copy(fl.pos);
      fl.spr.scale.set(sc, sc, 1.0);
      fl.spr.material.opacity = (1.0 - p) * 0.85;
    });
  }

  return {
    bindFleetTemplates,
    setVisible,
    update,
  };
}
