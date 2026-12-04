import { Engine, THREE, damp, studioEnvironment } from "./core/engine";
import { PlanarReflection } from "./core/reflector";
import { createGlobe } from "./globe";
import { phaseIndex } from "./lib/phases";

const BACKGROUND = 0x050608;
const FLOOR_Y = -2.35;

async function loadLandMask(url = "/world/land-mask.png") {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
}

function buildDust() {
  const count = 700;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 14;
    positions[i * 3 + 1] = Math.random() * 6 - 1.4;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 14;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0x9b8f7a,
    size: 0.015,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

export function mountSignalRoom({ canvas, root, quality, onReady, onError, onSelectLead }) {
  const engine = new Engine({
    canvas,
    fov: 38,
    near: 0.1,
    far: 60,
    dpr: quality.dpr,
    background: BACKGROUND,
    shadows: quality.shadows,
    post: {
      ao: quality.ao ? { aoRadius: 0.9, intensity: 2.4, distanceFalloff: 0.8 } : false,
      bloom: { intensity: 0.75, luminanceThreshold: 0.55, luminanceSmoothing: 0.3, radius: 0.8 },
      vignette: { offset: 0.25, darkness: 0.8 },
      noise: 0.06,
      ca: 0.0006,
      tone: "agx",
    },
  });

  const { scene, camera, renderer } = engine;
  scene.fog = new THREE.FogExp2(BACKGROUND, 0.045);
  scene.environment = studioEnvironment(renderer, {
    top: 0x1a1a22,
    bottom: 0x050506,
    panels: [
      { pos: [4, 5, 5], size: [7, 3], intensity: 7, color: 0xfff0d8 },
      { pos: [-6, 2, -3], size: [3, 6], intensity: 3, color: 0xd8e2ff },
      { pos: [2, -1, 6], size: [6, 2], intensity: 1.2, color: 0x8c7a5e },
    ],
  });
  scene.environmentIntensity = 0.22;

  const key = new THREE.SpotLight(0xffe6c4, 38, 30, 0.55, 0.7, 1.4);
  key.position.set(4, 5, 5);
  key.target.position.set(0.4, 0, 0);
  key.castShadow = quality.shadows;
  if (quality.shadows) {
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.04;
  }
  scene.add(key, key.target);

  const rim = new THREE.SpotLight(0xffb066, 30, 24, 0.7, 0.8, 1.5);
  rim.position.set(-4, 2.4, -4.5);
  rim.target.position.set(0.4, 0.1, 0);
  scene.add(rim, rim.target);

  const fill = new THREE.DirectionalLight(0x7d8cff, 0.32);
  fill.position.set(3, 1.5, -4);
  scene.add(fill);

  scene.add(new THREE.HemisphereLight(0x222733, 0x050505, 0.35));

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x020304,
    roughness: 0.18,
    metalness: 0.1,
    envMapIntensity: 0.35,
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(24, 80), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR_Y;
  floor.receiveShadow = true;
  scene.add(floor);

  let reflection = null;
  if (quality.reflection) {
    reflection = new PlanarReflection(renderer, {
      resolution: 0.5,
      point: new THREE.Vector3(0, FLOOR_Y, 0),
    });
    reflection.hidden.push(floor);
    reflection.patch(floorMat, { strength: 1.4, distort: 0.01, lodScale: 6, lodBias: 0.4, f0: 0.1 });
    engine.onResize((w, h, dpr) => reflection.setSize(w, h, dpr));
  }

  const dust = buildDust();
  scene.add(dust);

  camera.position.set(0.2, 0.35, 6);
  camera.lookAt(0.2, 0.1, 0);

  const debug = {
    ready: false,
    rotation: 0,
    phase: 0,
    fps: 0,
    paused: false,
    setProgress: (p) => setProgress(p),
    setPaused: (v) => setPaused(v),
  };
  window.__sr = debug;

  const scroll = { target: 0, value: 0, max: 1 };
  const state = { paused: false, destroyed: false, globe: null };

  function readScroll() {
    // Only update scroll.max; keep scroll.target/value set by setProgress intact
    scroll.max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  }

  function setProgress(p) {
    const next = Math.min(1, Math.max(0, p));
    scroll.target = next;
    scroll.value = next;
    debug.phase = phaseIndex(next);
    root.dataset.phase = String(debug.phase);
    if (state.globe) state.globe.setScan(next * 360);
    engine.render(0);
  }

  function setPaused(value) {
    state.paused = value;
    engine.paused = value;
    debug.paused = value;
  }

  const onScroll = () => readScroll();
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  readScroll();

  engine.onTick((dt, t) => {
    if (!state.globe) return;
    state.globe.tick(dt, t);
    state.globe.group.rotation.y += dt * 0.035;
    debug.rotation = state.globe.group.rotation.y;
    debug.fps = window.__fps ?? 0;

    scroll.value += (scroll.target - scroll.value) * (1 - Math.exp(-5 * dt));
    const phase = phaseIndex(scroll.value);
    if (phase !== debug.phase) {
      debug.phase = phase;
      root.dataset.phase = String(phase);
      debug.phase = phase;
    }

    // Gentle idle camera drift; the scroll timeline takes over in Task 5.
    const drift = Math.sin(t * 0.18) * 0.06;
    if (!state.manualCamera) {
      camera.position.z = 6 + drift;
      camera.lookAt(0.2, 0.1, 0);
    }

    dust.rotation.y = t * 0.006;
    if (reflection) reflection.update(scene, camera);
  });

  loadLandMask()
    .then((mask) => {
      if (state.destroyed) return;
      const globe = createGlobe({ renderer, scene, mask, quality, mobile: innerWidth < 768 });
      state.globe = globe;
      globe.setScan(18);
      renderer.compile(scene, camera);
      engine.render(0);
      engine.start();
      debug.ready = true;
      root.dataset.ready = "true";
      onReady?.();
    })
    .catch((error) => {
      console.error("Signal Room failed to load its land mask", error);
      onError?.(error);
    });

  const onResize = () => {
    readScroll();
    engine.resize();
  };
  addEventListener("resize", onResize);

  return {
    destroy() {
      state.destroyed = true;
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      removeEventListener("resize", onResize);
      state.globe?.dispose();
      reflection?.rt?.dispose();
      scene.traverse((obj) => {
        obj.geometry?.dispose?.();
        const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
        for (const mat of mats) {
          mat.map?.dispose?.();
          mat.dispose?.();
        }
      });
      engine.destroy();
      if (window.__sr === debug) delete window.__sr;
    },
    setProgress,
    setPaused,
    get rotation() {
      return debug.rotation;
    },
    get phase() {
      return debug.phase;
    },
  };
}
