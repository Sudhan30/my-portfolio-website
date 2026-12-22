// Renderer, camera, lights, table shadow, adaptive quality, drag, visibility and disposal for one
// canvas. It knows nothing about what is on the stage.
import {
  CustomBlending, DirectionalLight, Group, MaxEquation, OneFactor, HemisphereLight, Mesh, MeshBasicMaterial, OrthographicCamera, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, SRGBColorSpace, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { VIEW, type Framing } from './formation.ts';

// How far a visitor can walk around the table from the resting view.
const YAW = 0.38;
const PITCH = 0.16;
/** Average frame time, in milliseconds, above which quality steps down. */
const SLOW = 24;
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
  let ratio = Math.min(window.devicePixelRatio, options.pixelRatio);
  renderer.setPixelRatio(ratio);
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

  const contact = createTableShadow(renderer, scene, key.position);

  const view = { x: 0, y: 1, z: 0, distance: 24 };
  let goal: Framing = { ...view };
  const aim = new Vector3();
  let yaw = 0, pitch = 0, spinY = 0, spinX = 0, wantY = 0, wantX = 0;
  let dragging: { x: number; y: number; far: number; id: number } | null = null;
  let frame = 0, last = 0, visible = false, disposed = false, stale = true;

  let average = 16, timed = 0, spentTotal = 0, level = 0;
  host.dataset.quality = '0';
  host.dataset.ratio = String(ratio);

  /** One step cheaper: fewer pixels first, then a smaller shadow map. */
  function easeOff() {
    if (ratio > 1) {
      ratio = Math.max(1, ratio - 0.5);
      renderer.setPixelRatio(ratio);
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    } else if (key.shadow.mapSize.x > 256) {
      key.shadow.mapSize.multiplyScalar(0.5);
      key.shadow.map?.dispose();
      key.shadow.map = null;
      stale = true;
    } else return;
    host.dataset.quality = String(++level);
    host.dataset.ratio = String(ratio);
  }

  const loop = (now: number) => {
    frame = 0;
    // Only unbroken motion is timed; a long gap is a hidden tab, not a slow device.
    const spent = last ? now - last : 0;
    if (spent > 0 && spent < 1000) {
      average += (spent - average) * 0.1;
      spentTotal += spent;
      // Judge after some twenty frames, or sooner when each one is very slow.
      if ((++timed > 20 || (timed >= 5 && spentTotal > 1200)) && average > SLOW) {
        easeOff();
        average = 16;
        timed = spentTotal = 0;
      }
    }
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

/**
 * The table's shadow. Seen from below, each card is flattened onto the table
 * along the key light, darker the closer it rests, then blurred so that no edge
 * is hard.
 */
function createTableShadow(renderer: WebGLRenderer, scene: Scene, light: Vector3) {
  const size = 20;
  const targets = [new WebGLRenderTarget(256, 256), new WebGLRenderTarget(256, 256)] as const;
  const eye = new OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 0, 1);
  eye.position.y = -0.5;
  eye.rotation.x = Math.PI / 2;
  eye.updateMatrixWorld();
  const flatten = new ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    // The darkest card wins, so a deck is no blacker than one card.
    blending: CustomBlending,
    blendEquation: MaxEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    uniforms: { slant: { value: [light.x / light.y, light.z / light.y] } },
    vertexShader: `
      uniform vec2 slant;
      varying float vNear;
      varying float vHigh;
      void main() {
        vec4 at = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vNear = clamp(1.0 - at.y / 1.6, 0.0, 1.0);
        vHigh = clamp(1.0 - at.y / 11.0, 0.0, 1.0);
        at.xz -= slant * at.y;
        at.y = 0.0;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: `
      varying float vNear;
      varying float vHigh;
      void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 0.26 * vHigh + 0.6 * vNear * vNear); }`,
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
  const pad = new Scene();
  pad.add(quad);
  const material = new MeshBasicMaterial({ map: targets[0].texture, transparent: true, depthWrite: false, color: 0x1a2a4a, opacity: 0.45, side: 2 });
  // The shadow dies away towards the edges, so the canvas never cuts it off.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying vec2 vTable;\n${shader.vertexShader}`.replace('#include <fog_vertex>', '#include <fog_vertex>\n  vTable = position.xy;');
    shader.fragmentShader = `varying vec2 vTable;\n${shader.fragmentShader}`.replace('#include <fog_fragment>', '#include <fog_fragment>\n  gl_FragColor.a *= 1.0 - smoothstep(4.2, 7.0, length(vTable));');
  };
  const floor = new Mesh(new PlaneGeometry(size, size), material);
  floor.rotation.x = -Math.PI / 2;
  floor.scale.y = -1;
  floor.position.y = 0.004;
  scene.add(floor);

  const pass = (from: number, to: number, x: number, y: number) => {
    blur.uniforms.map!.value = targets[from]!.texture;
    blur.uniforms.step!.value = [x / 256, y / 256];
    renderer.setRenderTarget(targets[to]!);
    renderer.render(pad, eye);
  };

  return {
    render() {
      floor.visible = false;
      scene.overrideMaterial = flatten;
      renderer.setRenderTarget(targets[0]);
      renderer.clear();
      renderer.render(scene, eye);
      scene.overrideMaterial = null;
      for (const spread of [1.5, 0.8]) {
        pass(0, 1, spread, 0);
        pass(1, 0, 0, spread);
      }
      renderer.setRenderTarget(null);
      floor.visible = true;
    },
    dispose() {
      targets.forEach((target) => target.dispose());
      for (const item of [flatten, blur, material, quad.geometry, floor.geometry]) item.dispose();
    },
  };
}
