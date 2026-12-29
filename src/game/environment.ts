import * as THREE from 'three';

/**
 * Builds a small procedural dusk environment and pre-filters it with PMREM.
 * The resulting texture is assigned to `scene.environment`, giving PBR
 * materials (metals, clearcoat, future GLTF assets) coherent warm/cool
 * reflections without bundling an HDRI file. Returns null if PMREM fails so
 * the game can keep rendering with analytic lights only.
 */
export function createDuskEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture | null {
  let pmrem: THREE.PMREMGenerator | null = null;
  try {
    pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();

    const domeGeometry = new THREE.SphereGeometry(24, 32, 16);
    const domeMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#3d5f86') },
        horizonColor: { value: new THREE.Color('#e6a36a') },
        bottomColor: { value: new THREE.Color('#1c252a') },
      },
      vertexShader: `
        varying vec3 vDirection;
        void main() {
          vDirection = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 bottomColor;
        varying vec3 vDirection;
        void main() {
          float h = normalize(vDirection).y;
          vec3 sky = mix(horizonColor, topColor, smoothstep(0.0, 0.75, max(h, 0.0)));
          vec3 ground = mix(horizonColor * 0.42, bottomColor, smoothstep(0.0, -0.6, min(h, 0.0)));
          gl_FragColor = vec4(mix(ground, sky, step(0.0, h)), 1.0);
        }
      `,
    });
    const dome = new THREE.Mesh(domeGeometry, domeMaterial);
    envScene.add(dome);

    // Bright warm sun lobe and a softer cool sky fill for specular highlights.
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 20, 12),
      new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(7.5, 4.2, 1.9) }),
    );
    sun.position.set(-8, 5.4, -16);
    envScene.add(sun);

    const fill = new THREE.Mesh(
      new THREE.SphereGeometry(4.5, 16, 10),
      new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.55, 0.95, 1.35) }),
    );
    fill.position.set(12, 9, 10);
    envScene.add(fill);

    const target = pmrem.fromScene(envScene, 0.035, 0.1, 80);
    domeGeometry.dispose();
    domeMaterial.dispose();
    sun.geometry.dispose();
    (sun.material as THREE.Material).dispose();
    fill.geometry.dispose();
    (fill.material as THREE.Material).dispose();
    pmrem.dispose();
    return target.texture;
  } catch {
    pmrem?.dispose();
    return null;
  }
}