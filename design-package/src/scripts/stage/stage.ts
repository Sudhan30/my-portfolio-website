// Renderer, camera, lights, contact shadow, drag, visibility and disposal for one
// canvas. It knows nothing about what is on the stage.
import {
  DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, OrthographicCamera, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, ShadowMaterial, SRGBColorSpace, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { VIEW, type Framing } from './formation.ts';

// How far a visitor can walk around the table from the resting view.
const YAW = 0.38;
const PITCH = 0.16;
const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

export interface StageOptions {
  canvas: HTMLCanvasElement;
  /** The focusable element that receives keys and pointers. */
  host: HTMLElement;
  pixelRatio: number;
  shadowSize: number;
  still: boolean;
  /** Advance the contents. */
  update(now: number, dt: number): boolean;
  pointer(at: { x: number; y: number } | null): void;
  click(at: { x: number; y: number }): void;
  touched(): void;
  lost(): void;
}

export function createStage(options: StageOptions) {
  const { canvas, host } = options;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, options.pixelRatio));
  renderer.setClearColor(0x000000, 0);

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // Shadows are redrawn only when the cards move; orbiting the camera costs nothing.
  renderer.shadowMap.autoUpdate = false;

  const scene = new Scene();
  const camera = new PerspectiveCamera(VIEW.fov, 1, 1, 120);
  const group = new Group();
  scene.add(group);
  scene.add(new HemisphereLight(0xffffff, 0xaeb5c6, 1.55));
  const key = new DirectionalLight(0xfff3e2, 1.6);
  key.position.set(-6, 16, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(options.shadowSize, options.shadowSize);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 6, far: 34 });
  key.shadow.radius = 5;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  scene.add(key);
  const fill = new DirectionalLight(0xeef2ff, 0.8);
  fill.position.set(6, 5, 9);
  scene.add(fill);

  // An unseen table that only shows what falls on it.
  const shade = new ShadowMaterial({ color: 0x1a2a4a, opacity: 0.13, depthWrite: false });
  dieAway(shade);
  const table = new Mesh(new PlaneGeometry(60, 60), shade);
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  scene.add(table);
  const contact = createContactShadow(renderer, scene, table);

  const view = { x: 0, y: 1, z: 0, distance: 24 };
  let goal: Framing = { ...view };
  const aim = new Vector3();
  let yaw = 0, pitch = 0, spinY = 0, spinX = 0, wantY = 0, wantX = 0;
  let dragging: { x: number; y: number; far: number; id: number } | null = null;
  let frame = 0, last = 0, visible = false, disposed = false, stale = true;

  const loop = (now: number) => {
    frame = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    if (!dragging) {
      // Inertia after a drag, held inside the limits so it never shows a bad angle.
      wantY = clamp(wantY + spinY * dt, YAW);
      wantX = clamp(wantX + spinX * dt, PITCH);
      const decay = Math.exp(-4 * dt);
      spinY *= decay;
      spinX *= decay;
    }
    const ease = options.still ? 1 : 1 - Math.exp(-14 * dt);
    yaw += (wantY - yaw) * ease;
    pitch += (wantX - pitch) * ease;
    let framing = 0;
    const follow = options.still ? 1 : 1 - Math.exp(-5 * dt);
    for (const part of ['x', 'y', 'z', 'distance'] as const) {
      view[part] += (goal[part] - view[part]) * follow;
      framing += Math.abs(goal[part] - view[part]);
    }
    // Dragging walks the camera round the table.
    const azimuth = VIEW.azimuth - yaw, elevation = VIEW.elevation + pitch;
    camera.position.set(
      view.x + Math.sin(azimuth) * Math.cos(elevation) * view.distance,
      view.y + Math.sin(elevation) * view.distance,
      view.z + Math.cos(azimuth) * Math.cos(elevation) * view.distance,
    );
    camera.lookAt(aim.set(view.x, view.y, view.z));
    const turning = framing > 0.003 || Math.abs(wantY - yaw) + Math.abs(wantX - pitch) > 0.0005 || Math.abs(spinY) + Math.abs(spinX) > 0.01;
    const moving = options.update(now / 1000, dt);
    if (moving || stale) {
      contact.render();
      renderer.shadowMap.needsUpdate = true;
      stale = false;
    }
    renderer.render(scene, camera);
    host.dataset.yaw = yaw.toFixed(2);
    host.dataset.frames = String(Number(host.dataset.frames ?? 0) + 1);
    if (moving || turning) invalidate();
    else { last = 0; host.dataset.idle = 'true'; }
  };

  function invalidate() {
    if (disposed || frame || !visible || document.hidden) return;
    delete host.dataset.idle;
    frame = requestAnimationFrame(loop);
  }

  const resize = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    invalidate();
  });
  resize.observe(canvas);
  const watch = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    last = 0;
    invalidate();
  }, { threshold: 0.15 });
  watch.observe(host);

  const abort = new AbortController();
  const signal = abort.signal;
  const at = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    return { x: ((event.clientX - box.left) / box.width) * 2 - 1, y: 1 - ((event.clientY - box.top) / box.height) * 2 };
  };
  const on = <K extends keyof HTMLElementEventMap>(type: K, listen: (event: HTMLElementEventMap[K]) => void) =>
    host.addEventListener(type, listen, { signal });

  on('pointerdown', (event) => {
    if (event.button) return;
    dragging = { x: event.clientX, y: event.clientY, far: 0, id: event.pointerId };
    spinY = spinX = 0;
    host.setPointerCapture(event.pointerId);
    host.dataset.dragging = '';
    options.touched();
  });
  let movedAt = 0;
  on('pointermove', (event) => {
    if (dragging?.id === event.pointerId) {
      const dx = event.clientX - dragging.x, dy = event.clientY - dragging.y;
      const span = Math.max(1, canvas.clientWidth);
      const turnY = (dx / span) * 2.2, turnX = event.pointerType === 'touch' ? 0 : (dy / span) * 1.2;
      wantY = clamp(wantY + turnY, YAW);
      wantX = clamp(wantX + turnX, PITCH);
      const seconds = Math.max(0.008, (event.timeStamp - movedAt) / 1000);
      if (!options.still) { spinY = clamp(turnY / seconds, 2); spinX = clamp(turnX / seconds, 1); }
      dragging.x = event.clientX;
      dragging.y = event.clientY;
      dragging.far += Math.abs(dx) + Math.abs(dy);
      movedAt = event.timeStamp;
      options.pointer(null);
    } else if (event.pointerType !== 'touch') options.pointer(at(event));
    invalidate();
  });
  const release = (event: PointerEvent) => {
    if (dragging?.id !== event.pointerId) return;
    if (event.type === 'pointerup' && dragging.far < 6) options.click(at(event));
    if (event.timeStamp - movedAt > 80) spinY = spinX = 0;
    dragging = null;
    delete host.dataset.dragging;
    invalidate();
  };
  on('pointerup', release);
  on('pointercancel', release);
  on('pointerleave', () => { options.pointer(null); invalidate(); });
  on('keydown', (event) => {
    const step: Record<string, [number, number]> = { ArrowLeft: [-0.14, 0], ArrowRight: [0.14, 0], ArrowUp: [0, -0.07], ArrowDown: [0, 0.07] };
    const turn = step[event.key];
    if (!turn || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    wantY = clamp(wantY + turn[0], YAW);
    wantX = clamp(wantX + turn[1], PITCH);
    options.touched();
    invalidate();
  });
  document.addEventListener('visibilitychange', () => { last = 0; invalidate(); }, { signal });
  canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); options.lost(); }, { signal });

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    abort.abort();
    resize.disconnect();
    watch.disconnect();
    contact.dispose();
    table.geometry.dispose();
    table.material.dispose();
    key.shadow.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }

  const seen = () => visible && !document.hidden;
  /** Move the camera so that an arrangement fills the frame. */
  const aimAt = (next: Framing, instant = false) => {
    goal = next;
    if (instant) Object.assign(view, next);
    stale = true;
    invalidate();
  };
  return { renderer, scene, camera, group, invalidate, seen, aimAt, dispose };
}

/** Shadows die away towards the edges, so the canvas never cuts one off. */
function dieAway(material: ShadowMaterial | MeshBasicMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying vec2 vTable;\n${shader.vertexShader}`.replace('#include <fog_vertex>', '#include <fog_vertex>\n  vTable = position.xy;');
    shader.fragmentShader = `varying vec2 vTable;\n${shader.fragmentShader}`.replace('#include <fog_fragment>', '#include <fog_fragment>\n  gl_FragColor.a *= 1.0 - smoothstep(3.2, 6.0, length(vTable));');
  };
}

/** The soft darkening where cards rest on the table: seen from below, then blurred. */
function createContactShadow(renderer: WebGLRenderer, scene: Scene, table: Mesh) {
  const size = { x: 18, z: 18, high: 1.6 };
  const targets = [new WebGLRenderTarget(256, 256), new WebGLRenderTarget(256, 256)] as const;
  const eye = new OrthographicCamera(-size.x / 2, size.x / 2, size.z / 2, -size.z / 2, 0, size.high);
  eye.position.y = -0.01;
  eye.rotation.x = Math.PI / 2;
  eye.updateMatrixWorld();
  const height = new ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying float vNear;
      void main() {
        vec4 at = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vNear = clamp(1.0 + at.z / ${size.high.toFixed(1)}, 0.0, 1.0);
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      varying float vNear;
      void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 0.75 * vNear * vNear); }`,
  });
  const blur = new ShaderMaterial({
    uniforms: { map: { value: null }, step: { value: [0, 0] } },
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform sampler2D map; uniform vec2 step; varying vec2 vUv;
      void main() {
        float sum = 0.0, total = 0.0;
        for (int i = -8; i <= 8; i++) {
          float w = exp(-float(i * i) / 28.0);
          sum += texture2D(map, vUv + step * float(i)).a * w;
          total += w;
        }
        gl_FragColor = vec4(0.0, 0.0, 0.0, sum / total);
      }`,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), blur);
  quad.frustumCulled = false;
  const flat = new Scene();
  flat.add(quad);
  const material = new MeshBasicMaterial({ map: targets[0].texture, transparent: true, depthWrite: false, color: 0x1a2a4a, opacity: 0.42 });
  dieAway(material);
  const floor = new Mesh(new PlaneGeometry(size.x, size.z), material);
  floor.rotation.x = -Math.PI / 2;
  floor.scale.y = -1;
  floor.position.y = 0.004;
  material.side = 2;
  scene.add(floor);

  const pass = (from: number, to: number, x: number, y: number) => {
    blur.uniforms.map!.value = targets[from]!.texture;
    blur.uniforms.step!.value = [x / 256, y / 256];
    renderer.setRenderTarget(targets[to]!);
    renderer.render(flat, eye);
  };

  return {
    render() {
      floor.visible = table.visible = false;
      scene.overrideMaterial = height;
      renderer.setRenderTarget(targets[0]);
      renderer.clear();
      renderer.render(scene, eye);
      scene.overrideMaterial = null;
      for (const spread of [1.6, 0.8]) {
        pass(0, 1, spread, 0);
        pass(1, 0, 0, spread);
      }
      renderer.setRenderTarget(null);
      floor.visible = table.visible = true;
    },
    dispose() {
      targets.forEach((target) => target.dispose());
      for (const item of [height, blur, material, quad.geometry, floor.geometry]) item.dispose();
    },
  };
}
