/**
 * Cinema-Grade Deep Space Environment, Captive Solar Corona &
 * Multi-Layer Helical Stellar Super-Cannon VFX System
 *
 * Clean, uncluttered Hollywood visual discipline:
 * - Zero noisy arcade white streak lines!
 * - Soft circular pinpoint astronomical starfield (3,200 stars, zero square pixel blocks)
 * - Deep high-contrast dark obsidian-indigo cosmic void with subtle galactic dust band
 * - Razor-sharp helical plasma hyper-beam + focused Mach muzzle cones & thin shockwave rings
 */

import * as THREE from 'three';

export function createCosmicVFXSystem(scene) {
  // Soft circular star sprite texture (eliminates ugly square PointsMaterial blocks!)
  const starDotC = document.createElement('canvas');
  starDotC.width = 64;
  starDotC.height = 64;
  const sCtx = starDotC.getContext('2d');
  const sGrad = sCtx.createRadialGradient(32, 32, 0, 32, 32, 30);
  sGrad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  sGrad.addColorStop(0.32, 'rgba(255,248,235,0.65)');
  sGrad.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 64, 64);
  const starDotTex = new THREE.CanvasTexture(starDotC);

  // ---------------------------------------------------------------------------
  // 1. Deep High-Contrast Cinema Cosmic Void & Subtle Galactic Dust Band
  // ---------------------------------------------------------------------------
  const nebulaGeo = new THREE.SphereGeometry(420, 48, 32);
  const nebulaMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uScrollX: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uScrollX;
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
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.03 + vec3(0.17, -0.11, 0.23);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        vec3 sp = d * 2.8 + vec3(uScrollX * 0.015, 0.0, 0.0);
        float n1 = fbm(sp);
        float n2 = fbm(sp * 1.9 + vec3(2.1, -1.4, 2.7));
        float galacticPlane = exp(-abs(d.y * 2.2 - d.x * 0.38) * 2.8);

        // 90% pure ultra-deep cinema space void for razor-sharp ship contrast!
        vec3 voidCol = vec3(0.0025, 0.004, 0.009);
        vec3 subtleWine = vec3(0.055, 0.014, 0.032) * smoothstep(0.45, 0.88, n1) * galacticPlane;
        vec3 subtleAbyssBlue = vec3(0.010, 0.038, 0.068) * smoothstep(0.48, 0.88, n2) * galacticPlane;
        vec3 dustCore = vec3(0.052, 0.030, 0.010) * pow(n1 * n2 * 1.4, 2.4) * galacticPlane;

        gl_FragColor = vec4(voidCol + subtleWine + subtleAbyssBlue + dustCore, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(nebulaGeo, nebulaMat));

  // ---------------------------------------------------------------------------
  // 2. Pinpoint Astronomical Starfield (Distant shell so stars never clip near camera!)
  // ---------------------------------------------------------------------------
  const STAR_COUNT = 3200;
  const starPositions = new Float32Array(STAR_COUNT * 3);
  const starColors = new Float32Array(STAR_COUNT * 3);
  const starSpeeds = new Float32Array(STAR_COUNT);

  const palette = [
    new THREE.Color('#fff6e5'),
    new THREE.Color('#ffd9a0'),
    new THREE.Color('#b4dcff'),
    new THREE.Color('#ffffff'),
  ];

  for (let i = 0; i < STAR_COUNT; i++) {
    // Keep stars in a wide outer shell (radius >= 45m) so NO star ever flies near camera as a big blob!
    const x = (Math.random() - 0.5) * 260;
    const rad = 42.0 + Math.random() * 135.0;
    const ang = Math.random() * Math.PI * 2;
    starPositions[i * 3 + 0] = x;
    starPositions[i * 3 + 1] = Math.sin(ang) * rad * 0.72;
    starPositions[i * 3 + 2] = Math.cos(ang) * rad - 16.0;

    const c = palette[i % palette.length];
    const b = 0.35 + Math.pow(Math.random(), 1.8) * 0.65;
    starColors[i * 3 + 0] = c.r * b;
    starColors[i * 3 + 1] = c.g * b;
    starColors[i * 3 + 2] = c.b * b;
    starSpeeds[i] = 0.25 + Math.random() * 0.75;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));

  const starMat = new THREE.PointsMaterial({
    size: 0.52,
    map: starDotTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  scene.add(new THREE.Points(starGeo, starMat));

  // ---------------------------------------------------------------------------
  // 3. Captive Miniature Sun Corona at (0,0,0) (Tight & Crisp)
  // ---------------------------------------------------------------------------
  const coronaGroup = new THREE.Group();
  scene.add(coronaGroup);

  const coronaGeo = new THREE.SphereGeometry(0.84, 36, 36);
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
        float halo = pow(ndv, 2.8) * (0.38 + uCharge * 0.5);
        float turb = sin(vLocalPos.x * 12.0 + uTime * 3.6) * cos(vLocalPos.y * 14.0 - uTime * 2.9) * 0.12;
        float alpha = clamp(halo + turb * ndv, 0.0, 1.0);
        vec3 col = mix(vec3(1.0, 0.45, 0.05), vec3(1.0, 0.92, 0.68), pow(ndv, 2.0) + uCharge * 0.3);
        gl_FragColor = vec4(col * (0.9 + uCharge * 0.9), alpha * 0.48);
      }
    `,
  });
  const coronaShell = new THREE.Mesh(coronaGeo, coronaMat);
  coronaGroup.add(coronaShell);

  const hazeCanvas = document.createElement('canvas');
  hazeCanvas.width = 256;
  hazeCanvas.height = 256;
  const hctx = hazeCanvas.getContext('2d');
  const grad = hctx.createRadialGradient(128, 128, 4, 128, 128, 126);
  grad.addColorStop(0.0, 'rgba(255, 246, 210, 0.85)');
  grad.addColorStop(0.20, 'rgba(255, 174, 52, 0.38)');
  grad.addColorStop(0.50, 'rgba(255, 92, 16, 0.09)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  hctx.fillStyle = grad;
  hctx.fillRect(0, 0, 256, 256);
  const hazeTex = new THREE.CanvasTexture(hazeCanvas);

  const solarSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: hazeTex,
      color: 0xffc458,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  solarSprite.scale.set(2.2, 2.2, 1.0);
  coronaGroup.add(solarSprite);

  // ---------------------------------------------------------------------------
  // 4. Stern Ion Thruster Plume Cones
  // ---------------------------------------------------------------------------
  const thrusterGroup = new THREE.Group();
  scene.add(thrusterGroup);

  const nozzleCoords = [[0, 0]];
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI * 2) / 6;
    nozzleCoords.push([Math.cos(a) * 0.54, Math.sin(a) * 0.54]);
  }

  const plumeMeshes = [];
  const plumeConeGeo = new THREE.ConeGeometry(0.11, 1.65, 14, 1, true);
  plumeConeGeo.rotateZ(Math.PI * 0.5);
  plumeConeGeo.translate(-0.82, 0, 0);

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
        float fade = pow(1.0 - vUv.y, 2.4);
        float flicker = 0.90 + 0.10 * sin(uTime * 36.0 + vUv.y * 16.0);
        vec3 coreCol = mix(vec3(1.0, 0.38, 0.05), vec3(0.38, 0.78, 1.0), pow(1.0 - vUv.y, 3.6) * 0.5);
        gl_FragColor = vec4(coreCol * (0.68 * uThrust * flicker), fade * 0.34 * clamp(uThrust, 0.15, 1.25));
      }
    `,
  });

  nozzleCoords.forEach(([nz, ny], idx) => {
    const pm = new THREE.Mesh(plumeConeGeo, plumeMat);
    pm.position.set(-3.16, ny, -nz);
    const sc = idx === 0 ? 1.28 : 0.80;
    pm.scale.set(sc, sc, sc);
    thrusterGroup.add(pm);
    plumeMeshes.push({ mesh: pm, baseScale: sc });
  });

  // ---------------------------------------------------------------------------
  // 5. Cinema Helical Stellar Super-Cannon Hyper-Beam & Thin Mach Shockwaves!
  // ---------------------------------------------------------------------------
  const weaponGroup = new THREE.Group();
  scene.add(weaponGroup);

  const siphonGeo = new THREE.CylinderGeometry(0.08, 0.28, 6.9, 20, 1, true);
  siphonGeo.rotateZ(-Math.PI * 0.5);
  siphonGeo.translate(3.45, 0, 0);
  const siphonMat = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uIntensity: { value: 0 } },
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
        float pulse = 0.70 + 0.30 * sin(vUv.y * 32.0 - uTime * 28.0);
        vec3 col = mix(vec3(1.0, 0.62, 0.10), vec3(1.0, 0.96, 0.82), pulse);
        gl_FragColor = vec4(col * 2.2 * uIntensity, uIntensity * 0.85);
      }
    `,
  });
  const siphonMesh = new THREE.Mesh(siphonGeo, siphonMat);
  siphonMesh.visible = false;
  weaponGroup.add(siphonMesh);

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

  const BEAM_LEN = 90.0;
  const coreBeamGeo = new THREE.CylinderGeometry(0.15, 0.13, BEAM_LEN, 24, 1, true);
  coreBeamGeo.rotateZ(-Math.PI * 0.5);
  coreBeamGeo.translate(BEAM_LEN * 0.5, 0, 0);

  const outerBeamGeo = new THREE.CylinderGeometry(0.46, 0.34, BEAM_LEN, 32, 1, true);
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
        float edge = pow(abs(dot(vNormal, vViewDir)), uIsCore > 0.5 ? 0.85 : 2.1);
        // Helical plasma threads spiraling tightly down the beam!
        float helix = 0.5 + 0.5 * sin(vUv.x * 25.132 + vUv.y * 90.0 - uTime * 48.0);
        float surge = 0.80 + 0.20 * sin(vUv.y * 45.0 - uTime * 38.0);
        vec3 col = uIsCore > 0.5
          ? vec3(1.0, 0.98, 0.90) * 3.8
          : mix(vec3(1.0, 0.38, 0.04), vec3(1.0, 0.84, 0.32), helix) * (1.5 + 0.8 * helix);
        float alpha = edge * surge * (uIsCore > 0.5 ? 1.0 : (0.55 + 0.45 * helix)) * uPower;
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

  // Razor-thin Mach Shockwave Rings at Muzzle (0.94..1.0 thin hairline rings, not thick cartoons!)
  const shockRings = [];
  const ringGeo = new THREE.RingGeometry(0.94, 1.0, 64);
  ringGeo.rotateY(Math.PI * 0.5);
  for (let r = 0; r < 3; r++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: r === 0 ? 0xfff3d1 : 0xffca62,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rMesh = new THREE.Mesh(ringGeo, rMat);
    rMesh.visible = false;
    weaponGroup.add(rMesh);
    shockRings.push(rMesh);
  }

  // Fine Plasma Arcs strictly inside the split cannon accelerator slot
  const ARC_COUNT = 6;
  const arcSegments = 10;
  const arcLines = [];
  for (let a = 0; a < ARC_COUNT; a++) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((arcSegments + 1) * 3), 3));
    const m = new THREE.LineBasicMaterial({
      color: a % 2 === 0 ? 0xa8ecff : 0xffe494,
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

  function update(dt, elapsed, vfxState) {
    const { flightSpeed, chargeRatio, beamPower, beamElapsed, recoilOffset } = vfxState;

    scrollAccum += dt * flightSpeed;
    nebulaMat.uniforms.uTime.value = elapsed;
    nebulaMat.uniforms.uScrollX.value = scrollAccum;

    // Gentle parallax drift of outer astronomical starfield (no cluttered streak lines!)
    const posArr = starGeo.attributes.position.array;
    const starStep = dt * (3.2 * flightSpeed);
    for (let i = 0; i < STAR_COUNT; i++) {
      let x = posArr[i * 3 + 0] - starStep * starSpeeds[i];
      if (x < -130) x += 260;
      posArr[i * 3 + 0] = x;
    }
    starGeo.attributes.position.needsUpdate = true;

    const activeEnergy = Math.max(chargeRatio, beamPower);
    coronaMat.uniforms.uTime.value = elapsed;
    coronaMat.uniforms.uCharge.value = activeEnergy;
    coronaShell.scale.setScalar(1.0 + Math.sin(elapsed * 5.0) * 0.02 + activeEnergy * 0.12);
    solarSprite.scale.setScalar(2.2 + activeEnergy * 1.6 + Math.sin(elapsed * 7.0) * 0.06);

    const thrustPower = 0.45 + flightSpeed * 0.52 + beamPower * 0.35;
    plumeMat.uniforms.uTime.value = elapsed;
    plumeMat.uniforms.uThrust.value = thrustPower;
    plumeMeshes.forEach(({ mesh, baseScale }, idx) => {
      const lenStretch = baseScale * (0.65 + flightSpeed * 0.65 + Math.sin(elapsed * 26 + idx) * 0.06);
      mesh.scale.set(lenStretch, baseScale, baseScale);
    });

    const muzzleX = 6.85 - recoilOffset * 0.58;
    if (activeEnergy > 0.02) {
      siphonMesh.visible = true;
      siphonMat.uniforms.uTime.value = elapsed;
      siphonMat.uniforms.uIntensity.value = activeEnergy;

      muzzleOrbSprite.visible = true;
      muzzleOrbSprite.position.x = muzzleX;
      const orbScale = 0.55 + chargeRatio * 1.15 + beamPower * 1.45 + Math.sin(elapsed * 35) * 0.1;
      muzzleOrbSprite.scale.set(orbScale, orbScale, 1.0);
      muzzleOrbSprite.material.opacity = Math.min(0.88, activeEnergy * 0.9);
    } else {
      siphonMesh.visible = false;
      muzzleOrbSprite.visible = false;
    }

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

      const radialPulse = 0.92 + 0.12 * Math.sin(elapsed * 48.0);
      coreBeamMesh.scale.set(lenScale, beamPower * radialPulse, beamPower * radialPulse);
      outerBeamMesh.scale.set(lenScale, beamPower * (1.02 + 0.10 * Math.cos(elapsed * 34.0)), beamPower * 1.02);

      shockRings.forEach((rMesh, idx) => {
        rMesh.visible = true;
        const cycle = (beamElapsed * 1.25 + idx * 0.33) % 1.0;
        const ringScale = 0.45 + Math.pow(cycle, 0.72) * 3.4;
        rMesh.scale.set(ringScale, ringScale, 1.0);
        rMesh.position.x = muzzleX + cycle * 1.1;
        rMesh.material.opacity = Math.pow(1.0 - cycle, 1.6) * 0.68 * beamPower;
      });
    } else {
      coreBeamMesh.visible = false;
      outerBeamMesh.visible = false;
      shockRings.forEach((rMesh) => {
        rMesh.visible = false;
      });
    }

    if (activeEnergy > 0.15) {
      arcLines.forEach((line, idx) => {
        line.visible = true;
        line.material.opacity = Math.min(0.85, activeEnergy * 0.75);
        const arr = line.geometry.attributes.position.array;
        const baseX = 2.6 + (idx / ARC_COUNT) * 4.0 - recoilOffset * 0.45;
        const halfGap = 0.36 + activeEnergy * 0.18;
        for (let s = 0; s <= arcSegments; s++) {
          const t = s / arcSegments;
          const jitter = s === 0 || s === arcSegments ? 0.0 : (Math.random() - 0.5) * 0.18;
          arr[s * 3 + 0] = baseX + (Math.random() - 0.5) * 0.15;
          arr[s * 3 + 1] = -halfGap + t * (halfGap * 2.0) + jitter * 0.3;
          arr[s * 3 + 2] = (idx % 2 === 0 ? 1 : -1) * 0.22 + jitter;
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
