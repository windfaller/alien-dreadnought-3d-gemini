/**
 * Cosmic Environment, Rightward Warp Starfield, Captive Solar Corona &
 * Cataclysmic Rightward (+X) Stellar Super-Cannon VFX System
 */

import * as THREE from 'three';

export function createCosmicVFXSystem(scene, meta) {
  // ---------------------------------------------------------------------------
  // 1. Deep Cosmic Nebula Dome (Matches reference image's crimson/amber/teal nebula!)
  // ---------------------------------------------------------------------------
  const nebulaGeo = new THREE.SphereGeometry(380, 48, 32);
  const nebulaMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uScrollX: { value: 0 },
      uFlash: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uScrollX;
      uniform float uFlash;
      varying vec3 vWorldDir;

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
          p = p * 2.03 + vec3(0.17, -0.11, 0.23);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        // Subtle rightward flight parallax scroll across cosmic nebula clouds
        vec3 samplePos = d * 3.2 + vec3(uScrollX * 0.045, uTime * 0.008, 0.0);
        float n1 = fbm(samplePos);
        float n2 = fbm(samplePos * 1.85 + vec3(2.4, -1.7, 3.1));
        float ridge = smoothstep(0.32, 0.85, n1 * 0.65 + n2 * 0.45);
        float band = exp(-abs(d.y * 1.65 - d.x * 0.32) * 2.4);

        vec3 deepVoid = vec3(0.004, 0.006, 0.014);
        vec3 crimsonDust = vec3(0.12, 0.028, 0.062) * smoothstep(0.40, 0.84, n1) * (0.45 + 0.55 * band);
        vec3 tealGas = vec3(0.018, 0.075, 0.115) * smoothstep(0.44, 0.88, n2) * (0.4 + 0.6 * band);
        vec3 goldCoreMist = vec3(0.14, 0.075, 0.02) * pow(ridge, 2.6) * band;

        vec3 col = deepVoid + crimsonDust + tealGas + goldCoreMist;
        col += vec3(0.18, 0.12, 0.04) * uFlash;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const nebulaMesh = new THREE.Mesh(nebulaGeo, nebulaMat);
  scene.add(nebulaMesh);

  // ---------------------------------------------------------------------------
  // 2. Streaming Rightward Flight Starfield & Warp Streaks (Stars stream +X -> -X!)
  // ---------------------------------------------------------------------------
  const STAR_COUNT = 2200;
  const starPositions = new Float32Array(STAR_COUNT * 3);
  const starColors = new Float32Array(STAR_COUNT * 3);
  const starSpeeds = new Float32Array(STAR_COUNT);

  const palette = [
    new THREE.Color('#fff5e0'),
    new THREE.Color('#ffd08a'),
    new THREE.Color('#a6d4ff'),
    new THREE.Color('#ffffff'),
    new THREE.Color('#ff9d76'),
  ];

  for (let i = 0; i < STAR_COUNT; i++) {
    // Spread across wide cosmic tunnel excluding tight center around ship
    starPositions[i * 3 + 0] = (Math.random() - 0.5) * 150;
    const rad = 7.5 + Math.pow(Math.random(), 0.7) * 65;
    const ang = Math.random() * Math.PI * 2;
    starPositions[i * 3 + 1] = Math.sin(ang) * rad * 0.75;
    starPositions[i * 3 + 2] = Math.cos(ang) * rad - 8.0;

    const c = palette[i % palette.length];
    const bright = 0.55 + Math.random() * 0.75;
    starColors[i * 3 + 0] = c.r * bright;
    starColors[i * 3 + 1] = c.g * bright;
    starColors[i * 3 + 2] = c.b * bright;
    starSpeeds[i] = 0.35 + Math.random() * 1.45;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));

  const starMat = new THREE.PointsMaterial({
    size: 0.22,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  scene.add(starPoints);

  // Foreground high-speed horizontal warp-streak lines (emphasizes rightward velocity!)
  const STREAK_COUNT = 160;
  const streakGeo = new THREE.BufferGeometry();
  const streakPos = new Float32Array(STREAK_COUNT * 6); // 2 vertices per line segment
  const streakData = [];
  for (let i = 0; i < STREAK_COUNT; i++) {
    const x = (Math.random() - 0.5) * 90;
    const ang = Math.random() * Math.PI * 2;
    const r = 4.6 + Math.random() * 24;
    const y = Math.sin(ang) * r * 0.7;
    const z = Math.cos(ang) * r;
    const spd = 14 + Math.random() * 26;
    streakData.push({ x, y, z, spd, len: 1.0 + Math.random() * 2.2 });
  }
  streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
  const streakMat = new THREE.LineBasicMaterial({
    color: 0xffdf9e,
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const streakLines = new THREE.LineSegments(streakGeo, streakMat);
  scene.add(streakLines);

  // ---------------------------------------------------------------------------
  // 3. Volumetric Captive Miniature Sun Corona & Siphon Energy Arcs at (0,0,0)
  // ---------------------------------------------------------------------------
  const coronaGroup = new THREE.Group();
  scene.add(coronaGroup);

  const coronaGeo = new THREE.SphereGeometry(0.86, 36, 36);
  const coronaMat = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uCharge: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCharge;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        float ndv = max(0.0, dot(vNormal, vViewDir));
        float halo = pow(ndv, 2.6) * (0.42 + uCharge * 0.55);
        float turb = sin(vLocalPos.x * 11.0 + uTime * 3.8) * cos(vLocalPos.y * 13.0 - uTime * 3.1) * 0.14;
        float alpha = clamp(halo + turb * ndv, 0.0, 1.0);
        vec3 col = mix(vec3(1.0, 0.48, 0.06), vec3(1.0, 0.92, 0.68), pow(ndv, 2.0) + uCharge * 0.3);
        gl_FragColor = vec4(col * (0.95 + uCharge * 1.1), alpha * 0.52);
      }
    `,
  });
  const coronaShell = new THREE.Mesh(coronaGeo, coronaMat);
  coronaGroup.add(coronaShell);

  // Outer warm solar corona haze (kept controlled so spinning Golden Dyson Rings read crisply!)
  const hazeCanvas = document.createElement('canvas');
  hazeCanvas.width = 256;
  hazeCanvas.height = 256;
  const hctx = hazeCanvas.getContext('2d');
  const grad = hctx.createRadialGradient(128, 128, 6, 128, 128, 126);
  grad.addColorStop(0.0, 'rgba(255, 244, 200, 0.85)');
  grad.addColorStop(0.22, 'rgba(255, 176, 56, 0.45)');
  grad.addColorStop(0.55, 'rgba(255, 96, 18, 0.12)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  hctx.fillStyle = grad;
  hctx.fillRect(0, 0, 256, 256);
  const hazeTex = new THREE.CanvasTexture(hazeCanvas);

  const solarSpriteMat = new THREE.SpriteMaterial({
    map: hazeTex,
    color: 0xffc458,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const solarSprite = new THREE.Sprite(solarSpriteMat);
  solarSprite.scale.set(2.4, 2.4, 1.0);
  coronaGroup.add(solarSprite);

  // ---------------------------------------------------------------------------
  // 4. Stern Ion Thruster Plume Cones (Sleek amber-cobalt jets framing tentacles!)
  // ---------------------------------------------------------------------------
  const thrusterGroup = new THREE.Group();
  scene.add(thrusterGroup);

  const nozzleCoords = [[0, 0]];
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI * 2) / 6;
    nozzleCoords.push([Math.cos(a) * 0.54, Math.sin(a) * 0.54]);
  }

  const plumeMeshes = [];
  const plumeConeGeo = new THREE.ConeGeometry(0.13, 1.75, 14, 1, true);
  plumeConeGeo.rotateZ(Math.PI * 0.5);
  plumeConeGeo.translate(-0.88, 0, 0);

  const plumeMat = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uThrust: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uThrust;
      varying vec2 vUv;
      void main() {
        float fade = pow(1.0 - vUv.y, 2.2);
        float flicker = 0.88 + 0.12 * sin(uTime * 38.0 + vUv.y * 16.0);
        vec3 coreCol = mix(vec3(1.0, 0.38, 0.05), vec3(0.35, 0.76, 1.0), pow(1.0 - vUv.y, 3.4) * 0.48);
        gl_FragColor = vec4(coreCol * (0.72 * uThrust * flicker), fade * 0.36 * clamp(uThrust, 0.15, 1.3));
      }
    `,
  });

  nozzleCoords.forEach(([nz, ny], idx) => {
    const pm = new THREE.Mesh(plumeConeGeo, plumeMat);
    pm.position.set(-3.16, ny, -nz);
    const sc = idx === 0 ? 1.35 : 0.85;
    pm.scale.set(sc, sc, sc);
    thrusterGroup.add(pm);
    plumeMeshes.push({ mesh: pm, baseScale: sc });
  });

  // ---------------------------------------------------------------------------
  // 5. Rightward (+X ->) Cataclysmic Stellar Super-Cannon Hyper-Beam & Shockwaves!
  // ---------------------------------------------------------------------------
  const weaponGroup = new THREE.Group();
  scene.add(weaponGroup);

  // 5a. Siphon plasma bridge from Captive Sun (0,0,0) -> Cannon Breech -> Muzzle (+6.95,0,0)
  const siphonGeo = new THREE.CylinderGeometry(0.11, 0.34, 6.95, 20, 1, true);
  siphonGeo.rotateZ(-Math.PI * 0.5);
  siphonGeo.translate(3.475, 0, 0);
  const siphonMat = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        float pulse = 0.65 + 0.35 * sin(vUv.y * 28.0 - uTime * 26.0);
        vec3 col = mix(vec3(1.0, 0.65, 0.12), vec3(1.0, 0.98, 0.85), pulse);
        gl_FragColor = vec4(col * 2.8 * uIntensity, uIntensity * 0.9);
      }
    `,
  });
  const siphonMesh = new THREE.Mesh(siphonGeo, siphonMat);
  siphonMesh.visible = false;
  weaponGroup.add(siphonMesh);

  // 5b. Muzzle Focal Charge Sphere at (+6.88, 0, 0)
  const muzzleOrbSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: hazeTex,
      color: 0xfff0b8,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  muzzleOrbSprite.position.set(6.88, 0, 0);
  weaponGroup.add(muzzleOrbSprite);

  // 5c. Main Rightward Stellar Hyper-Beam (X = +6.85 -> +96.85 strictly RIGHT!)
  const BEAM_LEN = 90.0;
  const coreBeamGeo = new THREE.CylinderGeometry(0.24, 0.18, BEAM_LEN, 24, 1, true);
  coreBeamGeo.rotateZ(-Math.PI * 0.5);
  coreBeamGeo.translate(BEAM_LEN * 0.5, 0, 0);

  const outerBeamGeo = new THREE.CylinderGeometry(0.72, 0.44, BEAM_LEN, 28, 1, true);
  outerBeamGeo.rotateZ(-Math.PI * 0.5);
  outerBeamGeo.translate(BEAM_LEN * 0.5, 0, 0);

  const beamShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uPower: { value: 0 },
      uIsCore: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPower;
      uniform float uIsCore;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        float edge = pow(abs(dot(vNormal, vViewDir)), uIsCore > 0.5 ? 0.65 : 1.55);
        float wave1 = 0.72 + 0.28 * sin(vUv.y * 55.0 - uTime * 42.0);
        float wave2 = 0.80 + 0.20 * cos(vUv.x * 18.0 + vUv.y * 32.0 - uTime * 34.0);
        float endFade = smoothstep(1.0, 0.86, vUv.y);
        vec3 col = uIsCore > 0.5
          ? vec3(1.0, 0.97, 0.86) * 4.2
          : mix(vec3(1.0, 0.45, 0.06), vec3(1.0, 0.82, 0.28), wave1) * 2.4;
        float alpha = edge * wave1 * wave2 * endFade * uPower;
        gl_FragColor = vec4(col * uPower, clamp(alpha, 0.0, 1.0));
      }
    `,
  });

  const coreBeamMesh = new THREE.Mesh(coreBeamGeo, beamShaderMat);
  const outerBeamMat = beamShaderMat.clone();
  outerBeamMat.uniforms = {
    uTime: { value: 0 },
    uPower: { value: 0 },
    uIsCore: { value: 0.0 },
  };
  const outerBeamMesh = new THREE.Mesh(outerBeamGeo, outerBeamMat);
  coreBeamMesh.visible = false;
  outerBeamMesh.visible = false;
  weaponGroup.add(coreBeamMesh);
  weaponGroup.add(outerBeamMesh);

  // 5d. Concentric Golden Shockwave Rings in YZ plane at Muzzle (matches Panel 3 of Storyboard!)
  const shockRings = [];
  const ringGeo = new THREE.RingGeometry(0.78, 1.0, 48);
  ringGeo.rotateY(Math.PI * 0.5); // Orient in YZ plane facing +X!
  for (let r = 0; r < 4; r++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: r % 2 === 0 ? 0xffd269 : 0xfff4d2,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rMesh = new THREE.Mesh(ringGeo, rMat);
    rMesh.position.set(6.9 + r * 0.35, 0, 0);
    rMesh.visible = false;
    weaponGroup.add(rMesh);
    shockRings.push(rMesh);
  }

  // 5e. Blue-White Plasma Arc Lightning crackling across split cannon jaws!
  const ARC_COUNT = 8;
  const arcSegments = 12;
  const arcLines = [];
  for (let a = 0; a < ARC_COUNT; a++) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((arcSegments + 1) * 3), 3));
    const m = new THREE.LineBasicMaterial({
      color: a % 2 === 0 ? 0x9ce6ff : 0xffe596,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const line = new THREE.Line(g, m);
    line.visible = false;
    weaponGroup.add(line);
    arcLines.push(line);
  }

  let scrollAccum = 0;

  // ---------------------------------------------------------------------------
  // Per-Frame Update
  // ---------------------------------------------------------------------------
  function update(dt, elapsed, vfxState) {
    const { flightSpeed, chargeRatio, beamPower, beamElapsed, recoilOffset } = vfxState;

    scrollAccum += dt * flightSpeed;
    nebulaMat.uniforms.uTime.value = elapsed;
    nebulaMat.uniforms.uScrollX.value = scrollAccum;
    nebulaMat.uniforms.uFlash.value = beamPower * 0.03;

    // 1. Stream starfield strictly from Right (+X) to Left (-X) -> Ship flies RIGHT!
    const posArr = starGeo.attributes.position.array;
    const starStep = dt * (8.5 * flightSpeed + beamPower * 6.0);
    for (let i = 0; i < STAR_COUNT; i++) {
      let x = posArr[i * 3 + 0] - starStep * starSpeeds[i];
      if (x < -75) x += 150;
      posArr[i * 3 + 0] = x;
    }
    starGeo.attributes.position.needsUpdate = true;

    // Update foreground warp streaks
    const sArr = streakGeo.attributes.position.array;
    const streakScale = Math.max(0.15, flightSpeed);
    streakMat.opacity = Math.min(0.62, 0.12 + flightSpeed * 0.22);
    for (let i = 0; i < STREAK_COUNT; i++) {
      const sd = streakData[i];
      sd.x -= dt * sd.spd * streakScale;
      if (sd.x < -45) sd.x += 90;
      const len = sd.len * streakScale;
      sArr[i * 6 + 0] = sd.x;
      sArr[i * 6 + 1] = sd.y;
      sArr[i * 6 + 2] = sd.z;
      sArr[i * 6 + 3] = sd.x + len;
      sArr[i * 6 + 4] = sd.y;
      sArr[i * 6 + 5] = sd.z;
    }
    streakGeo.attributes.position.needsUpdate = true;

    // 2. Captive Sun Corona pulse + charge surge
    const activeEnergy = Math.max(chargeRatio, beamPower);
    coronaMat.uniforms.uTime.value = elapsed;
    coronaMat.uniforms.uCharge.value = activeEnergy;
    const sunPulse = 1.0 + Math.sin(elapsed * 5.2) * 0.025 + activeEnergy * 0.14;
    coronaShell.scale.setScalar(sunPulse);
    solarSprite.scale.setScalar(2.45 + activeEnergy * 2.1 + Math.sin(elapsed * 7.5) * 0.08);

    // 3. Stern Ion Thrusters (stretch with flightSpeed + flare on recoil!)
    const thrustPower = 0.45 + flightSpeed * 0.58 + beamPower * 0.45;
    plumeMat.uniforms.uTime.value = elapsed;
    plumeMat.uniforms.uThrust.value = thrustPower;
    plumeMeshes.forEach(({ mesh, baseScale }, idx) => {
      const lenStretch = baseScale * (0.65 + flightSpeed * 0.72 + Math.sin(elapsed * 28 + idx) * 0.08);
      mesh.scale.set(lenStretch, baseScale, baseScale);
    });

    // 4. Siphon Beam & Muzzle Singularity Orb
    const muzzleX = 6.85 - recoilOffset * 0.58;
    if (activeEnergy > 0.02) {
      siphonMesh.visible = true;
      siphonMat.uniforms.uTime.value = elapsed;
      siphonMat.uniforms.uIntensity.value = activeEnergy;

      muzzleOrbSprite.visible = true;
      muzzleOrbSprite.position.x = muzzleX;
      const orbScale = 0.65 + chargeRatio * 1.35 + beamPower * 1.75 + Math.sin(elapsed * 35) * 0.14;
      muzzleOrbSprite.scale.set(orbScale, orbScale, 1.0);
      muzzleOrbSprite.material.opacity = Math.min(0.92, activeEnergy * 0.95);
    } else {
      siphonMesh.visible = false;
      muzzleOrbSprite.visible = false;
    }

    // 5. Rightward Stellar Hyper-Beam + Concentric Shockwave Rings + Arc Lightning!
    const targetBeamLen = vfxState.beamLength || BEAM_LEN;
    const lenScale = targetBeamLen / BEAM_LEN;
    if (beamPower > 0.01) {
      coreBeamMesh.visible = true;
      outerBeamMesh.visible = true;
      coreBeamMesh.position.x = muzzleX;
      outerBeamMesh.position.x = muzzleX;

      beamShaderMat.uniforms.uTime.value = elapsed;
      beamShaderMat.uniforms.uPower.value = beamPower;
      outerBeamMat.uniforms.uTime.value = elapsed;
      outerBeamMat.uniforms.uPower.value = beamPower;

      const radialPulse = 0.88 + 0.18 * Math.sin(elapsed * 45.0);
      coreBeamMesh.scale.set(lenScale, beamPower * radialPulse, beamPower * radialPulse);
      outerBeamMesh.scale.set(lenScale, beamPower * (1.05 + 0.15 * Math.cos(elapsed * 32.0)), beamPower * 1.08);

      shockRings.forEach((rMesh, idx) => {
        rMesh.visible = true;
        const cycle = (beamElapsed * 1.65 + idx * 0.25) % 1.0;
        const ringScale = 0.55 + cycle * 4.2;
        rMesh.scale.set(ringScale, ringScale, 1.0);
        rMesh.position.x = muzzleX + cycle * 1.6;
        rMesh.material.opacity = (1.0 - cycle) * 0.85 * beamPower;
      });
    } else {
      coreBeamMesh.visible = false;
      outerBeamMesh.visible = false;
      shockRings.forEach((rMesh) => {
        rMesh.visible = false;
      });
    }

    // Crackling blue-white plasma lightning between split upper/lower cannon jaws
    if (activeEnergy > 0.15) {
      arcLines.forEach((line, idx) => {
        line.visible = true;
        line.material.opacity = Math.min(0.95, activeEnergy * (0.65 + Math.random() * 0.35));
        const arr = line.geometry.attributes.position.array;
        const baseX = 2.6 + (idx / ARC_COUNT) * 4.1 - recoilOffset * 0.45;
        const halfGap = 0.38 + activeEnergy * 0.22;
        for (let s = 0; s <= arcSegments; s++) {
          const t = s / arcSegments;
          const jitter = s === 0 || s === arcSegments ? 0.0 : (Math.random() - 0.5) * 0.26;
          arr[s * 3 + 0] = baseX + (Math.random() - 0.5) * 0.22;
          arr[s * 3 + 1] = -halfGap + t * (halfGap * 2.0) + jitter * 0.4;
          arr[s * 3 + 2] = (idx % 2 === 0 ? 1 : -1) * 0.28 + jitter;
        }
        line.geometry.attributes.position.needsUpdate = true;
      });
    } else {
      arcLines.forEach((line) => {
        line.visible = false;
      });
    }
  }

  return { update };
}
