import * as THREE from 'three';
import { WATER_LEVEL } from './config';
import { createRng } from '../core/math';
import type { DayNightSample } from './timeOfDay';

export interface SkySystem {
  sky: THREE.Mesh;
  sun: THREE.DirectionalLight;
  hemisphere: THREE.HemisphereLight;
  rim: THREE.DirectionalLight;
  water: THREE.Mesh;
  wetlandWater: THREE.Mesh;
  motes: THREE.Points;
  update(
    time: number,
    camera: THREE.Camera,
    focus: THREE.Vector3,
    gateAwake: number,
    sample: DayNightSample,
  ): void;
}

export const SUN_DIRECTION = new THREE.Vector3(-0.42, 0.24, -0.88).normalize();

export function createSkyAndAtmosphere(scene: THREE.Scene): SkySystem {
  scene.fog = new THREE.FogExp2(0xc99067, 0.0058);

  const skyUniforms = {
    time: { value: 0 },
    sunDirection: { value: SUN_DIRECTION.clone() },
    topColor: { value: new THREE.Color('#17324a') },
    horizonColor: { value: new THREE.Color('#efa56b') },
    groundColor: { value: new THREE.Color('#b86d4e') },
    sunColor: { value: new THREE.Color('#ffd8a3') },
    cloudShadowColor: { value: new THREE.Color('#3d4057') },
    cloudLitColor: { value: new THREE.Color('#ffab73') },
    starIntensity: { value: 0 },
  };

  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform vec3 sunDirection;
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 groundColor;
      uniform vec3 sunColor;
      uniform vec3 cloudShadowColor;
      uniform vec3 cloudLitColor;
      uniform float starIntensity;
      varying vec3 vDirection;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 345.45));
        p += dot(p, p + 34.345);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float total = 0.0;
        float amplitude = 0.55;
        for (int i = 0; i < 4; i++) {
          total += vnoise(p) * amplitude;
          p = p * 2.03 + vec2(17.1, 9.2);
          amplitude *= 0.5;
        }
        return total;
      }

      void main() {
        vec3 dir = normalize(vDirection);
        float elevation = clamp(dir.y, -0.2, 1.0);
        float skyMix = smoothstep(-0.02, 0.7, elevation);
        vec3 color = mix(horizonColor, topColor, pow(skyMix, 0.68));

        vec3 sunDir = normalize(sunDirection);
        float sunDot = max(dot(dir, sunDir), 0.0);
        color += sunColor * pow(sunDot, 340.0) * 5.0;
        color += sunColor * pow(sunDot, 16.0) * 0.42;
        color += sunColor * pow(sunDot, 3.0) * 0.07;

        vec2 cloudUv = dir.xz / (max(dir.y, 0.045) + 0.19);
        cloudUv *= 0.9;
        cloudUv += vec2(time * 0.006, time * 0.0025);
        float cloudA = fbm(cloudUv * 1.65);
        float cloudB = fbm(cloudUv * 3.1 + vec2(7.1, -3.4));
        float cloudField = cloudA + cloudB * 0.42;
        float cloudMask = smoothstep(0.58, 0.96, cloudField) * smoothstep(0.015, 0.16, dir.y);
        float cloudLight = smoothstep(0.28, 0.95, cloudField);
        vec3 shadowCloud = cloudShadowColor;
        vec3 litCloud = cloudLitColor;
        vec3 cloudColor = mix(shadowCloud, litCloud, clamp(cloudLight * 0.78 + pow(sunDot, 2.0) * 0.42, 0.0, 1.0));
        color = mix(color, cloudColor, cloudMask * 0.62);

        float horizonHaze = exp(-max(dir.y, 0.0) * 8.5);
        color = mix(color, mix(horizonColor, vec3(1.0, 0.83, 0.65), 0.38), horizonHaze * 0.42);

        if (starIntensity > 0.002 && dir.y > 0.015) {
          vec2 starUv = dir.xz / (dir.y + 0.32) * 46.0;
          vec2 cell = floor(starUv);
          float seed = hash21(cell);
          vec2 offset = fract(starUv) - 0.5;
          float spark = smoothstep(0.84, 0.995, seed) * smoothstep(0.28, 0.02, length(offset));
          float twinkle = 0.72 + 0.28 * sin(time * 1.7 + seed * 63.0);
          float horizonFade = smoothstep(0.015, 0.22, dir.y);
          color += vec3(0.82, 0.9, 1.0) * spark * twinkle * horizonFade * starIntensity * 1.9;
        }

        if (dir.y < 0.0) {
          color = mix(horizonColor, groundColor, smoothstep(0.0, -0.2, dir.y));
        }

        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });

  const sky = new THREE.Mesh(new THREE.SphereGeometry(320, 48, 32), skyMaterial);
  sky.renderOrder = -20;
  sky.frustumCulled = false;
  scene.add(sky);

  const hemisphere = new THREE.HemisphereLight(0x9ec7df, 0x4b392b, 1.45);
  scene.add(hemisphere);

  const sun = new THREE.DirectionalLight(0xffcf9c, 3.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 190;
  sun.shadow.camera.left = -44;
  sun.shadow.camera.right = 44;
  sun.shadow.camera.top = 44;
  sun.shadow.camera.bottom = -44;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  scene.add(sun.target);

  const rim = new THREE.DirectionalLight(0x76aede, 0.85);
  rim.position.set(38, 28, 48);
  scene.add(rim);

  const waterGeometry = new THREE.PlaneGeometry(38, 36, 1, 1);
  waterGeometry.rotateX(-Math.PI / 2);
  const waterUniforms = {
    time: { value: 0 },
    deepColor: { value: new THREE.Color('#0b363c') },
    shallowColor: { value: new THREE.Color('#3f8b86') },
    skyColor: { value: new THREE.Color('#f2b07b') },
    sunDirection: { value: SUN_DIRECTION.clone() },
    wetlandMode: { value: 0 },
  };
  const waterFragmentShader = /* glsl */ `
      uniform float time;
      uniform vec3 deepColor;
      uniform vec3 shallowColor;
      uniform vec3 skyColor;
      uniform vec3 sunDirection;
      uniform float wetlandMode;
      varying vec3 vWorldPosition;

      void main() {
        vec2 p = vWorldPosition.xz;
        float waveA = sin(p.x * 0.55 + time * 0.75) * 0.5;
        float waveB = sin(p.y * 0.42 - time * 0.58 + p.x * 0.12) * 0.5;
        float waveC = sin((p.x + p.y) * 0.27 + time * 0.32) * 0.5;
        vec3 normal = normalize(vec3((waveA + waveC * 0.4) * 0.045, 1.0, (waveB - waveC * 0.3) * 0.045));
        vec3 viewDir = normalize(cameraPosition - vWorldPosition);
        float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 2.7);
        vec3 sunDir = normalize(sunDirection);
        vec3 reflected = reflect(-viewDir, normal);
        float glint = pow(max(dot(reflected, sunDir), 0.0), 110.0);

        float radial = distance(p, vec2(-38.0, -16.0));
        float edgeNoise = sin(atan(p.y + 16.0, p.x + 38.0) * 7.0 + time * 0.1) * 0.9;
        float poolAlpha = smoothstep(18.2 + edgeNoise, 12.5 + edgeNoise, radial);
        // Wetland plane: feather the outer edge; terrain depth-testing shapes
        // the actual shorelines where terrain rises above WATER_LEVEL.
        float wetlandEdge =
          smoothstep(54.0, 46.0, abs(p.x)) *
          smoothstep(36.0, 28.0, abs(p.y - 92.0));
        float alpha = mix(poolAlpha, wetlandEdge * 0.92, wetlandMode);

        vec3 color = mix(deepColor, shallowColor, 0.28 + fresnel * 0.5);
        color = mix(color, skyColor, fresnel * 0.58);
        color += vec3(1.0, 0.78, 0.52) * glint * 2.3;
        color += vec3(0.11, 0.2, 0.18) * (waveA + waveB) * 0.12;

        gl_FragColor = vec4(color, alpha * (0.78 + fresnel * 0.18));
      }
    `;
  const waterMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: waterUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPosition;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorldPosition = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: waterFragmentShader,
  });
  const water = new THREE.Mesh(waterGeometry, waterMaterial);
  water.position.set(-38, WATER_LEVEL, -16);
  water.renderOrder = 3;
  water.name = 'mirror-pool-water';
  scene.add(water);

  // Southern wetland water shares the exact same wave/color uniforms; terrain
  // depth-testing exposes only the shallow/deep basins carved below WATER_LEVEL.
  const wetlandWaterGeometry = new THREE.PlaneGeometry(108, 72, 1, 1);
  wetlandWaterGeometry.rotateX(-Math.PI / 2);
  const wetlandWaterMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: {
      time: waterUniforms.time,
      deepColor: waterUniforms.deepColor,
      shallowColor: waterUniforms.shallowColor,
      skyColor: waterUniforms.skyColor,
      sunDirection: waterUniforms.sunDirection,
      wetlandMode: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPosition;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorldPosition = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: waterFragmentShader,
  });
  const wetlandWater = new THREE.Mesh(wetlandWaterGeometry, wetlandWaterMaterial);
  wetlandWater.position.set(0, WATER_LEVEL, 92);
  wetlandWater.renderOrder = 3;
  wetlandWater.name = 'sunken-wetland-water';
  scene.add(wetlandWater);

  const moteCount = 260;
  const rng = createRng(99184);
  const positions = new Float32Array(moteCount * 3);
  const seeds = new Float32Array(moteCount);
  const sizes = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i += 1) {
    const angle = rng() * Math.PI * 2;
    const radius = Math.sqrt(rng()) * 58;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = 1.1 + rng() * 6.9;
    positions[i * 3 + 2] = Math.sin(angle) * radius;
    seeds[i] = rng();
    sizes[i] = 0.55 + rng() * 1.1;
  }
  const moteGeometry = new THREE.BufferGeometry();
  moteGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  moteGeometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  moteGeometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  const moteUniforms = {
    time: { value: 0 },
    pixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.75) },
    tint: { value: new THREE.Color('#ffdcae') },
    intensity: { value: 1 },
  };
  const moteMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: moteUniforms,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aSize;
      uniform float time;
      uniform float pixelRatio;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float phase = aSeed * 6.2831;
        p.x += sin(time * 0.22 + phase) * 1.3;
        p.y += sin(time * 0.35 + phase * 2.1) * 0.55;
        p.z += cos(time * 0.19 + phase * 1.7) * 1.1;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * pixelRatio * (170.0 / max(-mvPosition.z, 1.0)), 1.0, 7.0);
        vAlpha = 0.42 + 0.32 * sin(time * 0.8 + phase * 5.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 tint;
      uniform float intensity;
      varying float vAlpha;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        float glow = smoothstep(0.5, 0.03, d);
        gl_FragColor = vec4(tint * (0.75 + glow * 0.7), glow * vAlpha * intensity);
      }
    `,
  });
  const motes = new THREE.Points(moteGeometry, moteMaterial);
  motes.frustumCulled = false;
  scene.add(motes);

  const sunDirectionScratch = new THREE.Vector3();

  return {
    sky,
    sun,
    hemisphere,
    rim,
    water,
    wetlandWater,
    motes,
    update(time, camera, focus, gateAwake, sample) {
      skyUniforms.time.value = time;
      waterUniforms.time.value = time;
      moteUniforms.time.value = time;
      sky.position.copy(camera.position);

      skyUniforms.topColor.value.setHex(sample.topColor);
      skyUniforms.horizonColor.value.setHex(sample.horizonColor);
      skyUniforms.groundColor.value.setHex(sample.groundColor);
      skyUniforms.sunColor.value.setHex(sample.sunColor);
      skyUniforms.cloudShadowColor.value.setHex(sample.cloudShadowColor);
      skyUniforms.cloudLitColor.value.setHex(sample.cloudLitColor);
      skyUniforms.starIntensity.value = sample.starIntensity * (1 - gateAwake * 0.08);

      sunDirectionScratch
        .set(sample.sunDirectionX, sample.sunDirectionY, sample.sunDirectionZ)
        .normalize();
      skyUniforms.sunDirection.value.copy(sunDirectionScratch);
      waterUniforms.sunDirection.value.copy(sunDirectionScratch);

      sun.target.position.set(focus.x, Math.max(2, focus.y), focus.z);
      sun.position.copy(sun.target.position).addScaledVector(sunDirectionScratch, 88);
      sun.target.updateMatrixWorld();

      const warmth = gateAwake * 0.12;
      sun.intensity = sample.sunIntensity + gateAwake * 0.35;
      sun.color.setHex(sample.sunColor);
      hemisphere.intensity = sample.hemiIntensity + warmth * 0.45;
      hemisphere.color.setHex(sample.hemiSkyColor);
      hemisphere.groundColor.setHex(sample.hemiGroundColor);
      rim.color.setHex(sample.rimColor);
      rim.intensity = sample.rimIntensity + gateAwake * 0.1;

      const fog = scene.fog as THREE.FogExp2;
      fog.color.setHex(sample.fogColor);
      fog.density = sample.fogDensity;

      waterUniforms.deepColor.value.setHex(sample.waterDeepColor);
      waterUniforms.shallowColor.value.setHex(sample.waterShallowColor);
      waterUniforms.skyColor.value.setHex(sample.waterSkyColor);

      moteUniforms.tint.value.setHex(sample.moteTint);
      moteUniforms.intensity.value = sample.moteIntensity * (1 + gateAwake * 0.25);
    },
  };
}