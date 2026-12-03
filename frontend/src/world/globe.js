import * as THREE from "three";
import { latLngToVector3, sampleLandPoints } from "./lib/geo";
import { CITY_PINS, SAMPLE_LEADS } from "./data";

export const GLOBE_RADIUS = 1.55;

const AMBER = 0xe9a94f;
const COPPER = 0xb26a3c;

function haloTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,226,170,1)");
  g.addColorStop(0.25, "rgba(233,169,79,.55)");
  g.addColorStop(1, "rgba(233,169,79,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function pointsMaterial(quality) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uScan: { value: 0 },
      uPixelRatio: { value: quality.dpr },
      uColor: { value: new THREE.Color(AMBER) },
      uHot: { value: new THREE.Color(0xfff1d2) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uScan;
      uniform float uPixelRatio;
      attribute float aRand;
      varying float vGlow;
      void main() {
        vec3 p = position;
        float lng = degrees(atan(p.x, p.z));
        float d = abs(mod(lng - uScan + 540.0, 360.0) - 180.0);
        float beam = smoothstep(5.0, 0.0, d);
        vGlow = 0.3 + 0.18 * sin(uTime * 1.3 + aRand * 20.0) + beam * 1.5;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (1.15 + beam * 2.2 + aRand * 0.9) * uPixelRatio * (13.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uHot;
      varying float vGlow;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.0, d);
        vec3 col = mix(uColor, uHot, clamp(vGlow - 0.35, 0.0, 1.0));
        gl_FragColor = vec4(col * (0.55 + vGlow * 0.7), a * 0.92);
      }
    `,
  });
}

function rimMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(0x8f6a3f) } },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.4);
        gl_FragColor = vec4(uColor * f, f * 0.42);
      }
    `,
  });
}

function buildPoints(mask, quality) {
  const geometry = new THREE.BufferGeometry();
  const positions = sampleLandPoints(mask, 1024, 512, quality.points, GLOBE_RADIUS * 1.003);
  const count = positions.length / 3;
  const rand = new Float32Array(count);
  for (let i = 0; i < count; i++) rand[i] = Math.random();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aRand", new THREE.BufferAttribute(rand, 1));
  const material = pointsMaterial(quality);
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

function buildRings() {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    color: COPPER,
    metalness: 0.92,
    roughness: 0.32,
    envMapIntensity: 0.9,
  });
  const rings = [
    { rotation: [0, 0, 0], radius: GLOBE_RADIUS * 1.04 },
    { rotation: [Math.PI / 2, 0, 0], radius: GLOBE_RADIUS * 1.07 },
    { rotation: [Math.PI / 2, 0, Math.PI / 3], radius: GLOBE_RADIUS * 1.1 },
  ];
  for (const r of rings) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(r.radius, 0.0045, 8, 220),
      material,
    );
    ring.rotation.set(...r.rotation);
    ring.castShadow = false;
    group.add(ring);
  }

  // Tick marks on the outer ring.
  const tickGeo = new THREE.BoxGeometry(0.006, 0.03, 0.006);
  const ticks = new THREE.InstancedMesh(tickGeo, material, 72);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    e.set(0, -a, 0);
    q.setFromEuler(e);
    m.compose(
      new THREE.Vector3(Math.sin(a) * GLOBE_RADIUS * 1.14, 0, Math.cos(a) * GLOBE_RADIUS * 1.14),
      q,
      new THREE.Vector3(1, 1, 1),
    );
    ticks.setMatrixAt(i, m);
  }
  ticks.instanceMatrix.needsUpdate = true;
  group.add(ticks);

  const axis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0028, 0.0028, GLOBE_RADIUS * 2.3, 8),
    material,
  );
  group.add(axis);
  return group;
}

function buildPins(halo) {
  const group = new THREE.Group();
  const pins = [];
  const leadByCity = new Map(SAMPLE_LEADS.map((l) => [l.id, l]));
  const matched = new Map([
    ["Barcelona", "eixample"],
    ["Lisbon", "lumen"],
    ["Lagos", "atlas"],
    ["Mexico City", "norte"],
    ["Mumbai", "harbor"],
  ]);
  const pinGeo = new THREE.SphereGeometry(0.011, 10, 10);
  const pinMat = new THREE.MeshBasicMaterial({ color: AMBER });
  const haloMat = new THREE.SpriteMaterial({
    map: halo,
    color: 0xffd79a,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  CITY_PINS.forEach((city, index) => {
    const p = latLngToVector3(city.lat, city.lng, GLOBE_RADIUS * 1.012);
    const pin = new THREE.Mesh(pinGeo, pinMat);
    pin.position.set(p.x, p.y, p.z);
    pin.userData.city = city.name;
    const leadId = matched.get(city.name);
    if (leadId) {
      const lead = leadByCity.get(leadId);
      pin.userData.leadId = leadId;
      pin.userData.leadName = lead?.name;
      pin.userData.state = lead?.websiteState;
      pin.scale.setScalar(1.55);
    }
    const sprite = new THREE.Sprite(haloMat);
    sprite.position.copy(pin.position);
    sprite.scale.setScalar(index % 7 === 0 ? 0.13 : 0.075);
    pin.userData.halo = sprite;
    group.add(pin, sprite);
    pins.push(pin);
  });
  return { group, pins, haloMat };
}

export function createGlobe({ renderer, scene, mask, quality, mobile = false }) {
  const group = new THREE.Group();
  group.position.set(mobile ? 0 : 0.78, mobile ? 0.35 : 0.1, 0);
  scene.add(group);

  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(GLOBE_RADIUS, 72, 72),
    new THREE.MeshPhysicalMaterial({
      color: 0x07080b,
      roughness: 0.26,
      metalness: 0.12,
      clearcoat: 0.85,
      clearcoatRoughness: 0.4,
      envMapIntensity: 0.7,
    }),
  );
  sphere.receiveShadow = true;
  group.add(sphere);

  const points = buildPoints(mask, quality);
  group.add(points);

  const rim = new THREE.Mesh(
    new THREE.SphereGeometry(GLOBE_RADIUS * 1.012, 48, 48),
    rimMaterial(),
  );
  group.add(rim);

  const rings = buildRings();
  group.add(rings);

  const halo = haloTexture();
  const { group: pinGroup, pins, haloMat } = buildPins(halo);
  group.add(pinGroup);

  const scanPivot = new THREE.Group();
  const meridian = new THREE.Mesh(
    new THREE.TorusGeometry(GLOBE_RADIUS * 1.02, 0.0065, 8, 220),
    new THREE.MeshBasicMaterial({
      color: 0xffd79a,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  scanPivot.add(meridian);
  group.add(scanPivot);

  const state = { scan: 0, time: 0 };

  return {
    group,
    pins,
    setScan(lng) {
      state.scan = lng;
      scanPivot.rotation.y = (lng * Math.PI) / 180;
      points.material.uniforms.uScan.value = lng;
    },
    tick(dt, t) {
      state.time = t;
      points.material.uniforms.uTime.value = t;
      pins.forEach((pin, i) => {
        const sprite = pin.userData.halo;
        if (sprite) {
          const pulse = 1 + Math.sin(t * 1.6 + i * 0.7) * 0.12;
          sprite.scale.setScalar((i % 7 === 0 ? 0.13 : 0.075) * pulse);
        }
      });
      meridian.material.opacity = 0.42 + Math.sin(t * 2.2) * 0.1;
    },
    dispose() {
      group.traverse((obj) => {
        obj.geometry?.dispose?.();
        const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
        for (const mat of mats) {
          mat.map?.dispose?.();
          mat.dispose?.();
        }
      });
      halo.dispose();
      haloMat.dispose();
      scene.remove(group);
      void renderer;
      void state;
    },
  };
}
