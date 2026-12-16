// ─── Scene Setup ───────────────────────────────────────────────────────────
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x1a4a65, 0.0008);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = false;
renderer.toneMapping = THREE.LinearToneMapping;
renderer.toneMappingExposure = 1.0;
document.getElementById('canvas-container').appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 8000);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ─── Lighting ──────────────────────────────────────────────────────────────
const ambientLight = new THREE.AmbientLight(0x2a5a7a, 0.6);
scene.add(ambientLight);

const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.4);
sunLight.position.set(100, 120, -50);
sunLight.castShadow = true;

scene.add(sunLight);

// Rim light from low sun angle
const rimLight = new THREE.DirectionalLight(0x4488aa, 0.4);
rimLight.position.set(-80, 20, 60);
scene.add(rimLight);

// ─── Sky ───────────────────────────────────────────────────────────────────
const skyGeo = new THREE.SphereGeometry(3500, 32, 16);
const skyMat = new THREE.ShaderMaterial({
  uniforms: {
    topColor: { value: new THREE.Color(0x1a4a70) },
    bottomColor: { value: new THREE.Color(0x3a7aa0) },
    offset: { value: 20 },
    exponent: { value: 0.5 }
  },
  vertexShader: `
    precision mediump float;
    varying vec3 vWorldPosition;
    void main() {
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldPosition = worldPos.xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    precision mediump float;
    uniform vec3 topColor;
    uniform vec3 bottomColor;
    uniform float offset;
    uniform float exponent;
    varying vec3 vWorldPosition;
    void main() {
      float h = normalize(vWorldPosition + offset).y;
      gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
    }
  `,
  side: THREE.BackSide
});
const skyMesh = new THREE.Mesh(skyGeo, skyMat);
scene.add(skyMesh);

// ─── Ocean ─────────────────────────────────────────────────────────────────
const OCEAN_SIZE = 7000;
const oceanGeo = new THREE.PlaneGeometry(OCEAN_SIZE, OCEAN_SIZE, 80, 80);
const oceanMat = new THREE.ShaderMaterial({
  uniforms: {
    time: { value: 0 },
    deepColor: { value: new THREE.Color(0x0a2a40) },
    shallowColor: { value: new THREE.Color(0x1a5a80) },
    foamColor: { value: new THREE.Color(0x8ab8d4) },
    sunDirection: { value: new THREE.Vector3(0.5, 0.7, -0.3).normalize() },
  },
  vertexShader: `
    precision mediump float;
    uniform float time;
    varying vec3 vPosition;
    varying vec3 vNormal;
    varying float vWaveHeight;

    float wave(vec2 p, vec2 dir, float freq, float amp, float speed, float phase) {
      float d = dot(p, normalize(dir));
      return amp * sin(d * freq + time * speed + phase);
    }

    void main() {
      vPosition = position;
      vec2 p = position.xy;
      float h = 0.0;
      h += wave(p, vec2(1.0, 0.8), 0.06, 0.5, 1.2, 0.0);
      h += wave(p, vec2(-0.5, 1.0), 0.10, 0.3, 0.9, 1.4);
      h += wave(p, vec2(0.3, -0.7), 0.15, 0.18, 1.5, 2.7);
      h += wave(p, vec2(-0.9, 0.2), 0.22, 0.10, 2.0, 0.8);
      h += wave(p, vec2(0.7, 0.5), 0.35, 0.05, 2.8, 4.2);
      vWaveHeight = h;

      // Recalculate normal from wave derivatives
      float eps = 0.1;
      float hx = wave(p + vec2(eps,0.0), vec2(1.0,0.8), 0.06,0.5,1.2,0.0)
               + wave(p + vec2(eps,0.0), vec2(-0.5,1.0), 0.10,0.3,0.9,1.4)
               + wave(p + vec2(eps,0.0), vec2(0.3,-0.7), 0.15,0.18,1.5,2.7);
      float hy = wave(p + vec2(0.0,eps), vec2(1.0,0.8), 0.06,0.5,1.2,0.0)
               + wave(p + vec2(0.0,eps), vec2(-0.5,1.0), 0.10,0.3,0.9,1.4)
               + wave(p + vec2(0.0,eps), vec2(0.3,-0.7), 0.15,0.18,1.5,2.7);
      vNormal = normalize(vec3(h - hx, eps, h - hy));

      vec3 newPos = vec3(position.x, position.y, h);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(newPos, 1.0);
    }
  `,
  fragmentShader: `
    precision mediump float;
    uniform vec3 deepColor;
    uniform vec3 shallowColor;
    uniform vec3 foamColor;
    uniform vec3 sunDirection;
    varying vec3 vPosition;
    varying vec3 vNormal;
    varying float vWaveHeight;

    void main() {
      vec3 norm = normalize(vNormal);
      float fresnel = pow(1.0 - max(dot(norm, vec3(0,1,0)), 0.0), 3.0);
      vec3 waterColor = mix(deepColor, shallowColor, fresnel * 0.6);

      // Specular
      vec3 viewDir = normalize(vec3(0,1,0));
      vec3 halfDir = normalize(sunDirection + viewDir);
      float spec = pow(max(dot(norm, halfDir), 0.0), 64.0);
      waterColor += vec3(0.8, 0.9, 1.0) * spec * 0.6;

      // Foam on wave crests
      float foam = smoothstep(0.6, 0.9, vWaveHeight);
      waterColor = mix(waterColor, foamColor * 0.6, foam * 0.3);

      gl_FragColor = vec4(waterColor, 1.0);
    }
  `
});
const ocean = new THREE.Mesh(oceanGeo, oceanMat);
ocean.rotation.x = -Math.PI / 2;
scene.add(ocean);

let landMode = 'natural'; // 'cliffs', 'natural', or 'topo'
let paused = false;
// True while a start-up panel (splash, mode pick, vessel or spawn picker) is up.
// The loop only renders then; toasts, story, lurkers and the clock hold off.
// Cleared by selectLocation() when the voyage actually starts (card pr98oiio8).
let menuOpen = true;

