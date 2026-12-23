// Camera, lights, table shadow, adaptive quality, drag, visibility and disposal
// for a stage. It knows nothing about what is on the stage.
//
// A page may have several stages but only ever one WebGL context: they share a
// renderer, and its canvas moves to the stage being looked at. The others keep a
// still of their last frame.
import {
  CustomBlending, DirectionalLight, Group, MaxEquation, OneFactor, HemisphereLight, Mesh, MeshBasicMaterial, OrthographicCamera, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { VIEW, type Framing } from './formation.ts';

// How far a visitor can walk around the table from the resting view.
const YAW = 0.38;
const PITCH = 0.16;
/** Average frame time, in milliseconds, above which quality steps down. */
const SLOW = 24;
/** The same on a display that only offers thirty frames a second. */
const SLOW_CAPPED = 43;
/** Unbroken fast frames needed before quality steps back up. */
const RECOVER = 180;
const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

export interface StageOptions {
  /** The focusable element that holds the canvas and receives keys and pointers. */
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
  /** The first live frame is on screen. */
  shown(): void;
  /** The canvas is about to leave: the last chance to set what stays behind as a picture. */
  parting?(): void;
  /** Where the camera looks from, in radians. */
  view?: { azimuth: number; elevation: number };
  /** The soft shadow on the table, a tight one close to its object, or none. */
  shadow?: 'table' | 'close' | 'none';
  /** A manual stage never takes the canvas by itself: see `take` and `give`. */
  claim?: 'auto' | 'manual';
  /** A sideways drag turns up to `limit` radians and returns in `back` seconds. */
  swing?: { limit: number; back: number };
}

interface Member {
  host: HTMLElement;
  ratio: number;
  enabled: boolean;
  manual: boolean;
  take(): void;
  release(): void;
  lost(): void;
}

// The one renderer and what is known about this device.
let renderer: WebGLRenderer | null = null;
const members = new Set<Member>();
let owner: Member | null = null;
let preferred: Member | null = null;
let level = 0;
let reversals = 0;
let slow = SLOW;
let probed = 0;

function share() {
  if (renderer) return renderer;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const made = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  made.outputColorSpace = SRGBColorSpace;
  made.setClearColor(0x000000, 0);
  made.shadowMap.enabled = true;
  made.shadowMap.type = PCFShadowMap;
  // Shadows are redrawn only when things move; orbiting the camera costs nothing.
  made.shadowMap.autoUpdate = false;
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    if (renderer !== made) return;
    for (const member of [...members]) member.lost();
  });
  renderer = made;
  return made;
}

/** Give the canvas to the stage that is being looked at. */
function elect() {
  const seen = [...members].filter((member) => member.enabled && !member.manual && member.ratio >= 0.15);
  // A stage that was handed the canvas keeps it while it can be seen, unless
  // the visitor turns to another.
  if (owner?.manual && owner.ratio >= 0.15 && !(preferred && seen.includes(preferred))) return;
  let next = seen.sort((a, b) => b.ratio - a.ratio)[0] ?? null;
  if (preferred && seen.includes(preferred)) next = preferred;
  else if (owner && seen.includes(owner) && next!.ratio < owner.ratio + 0.25) next = owner;
  if (!next || next === owner) return;
  owner?.release();
  owner = next;
  next.take();
}

export function createStage(options: StageOptions) {
  const { host, swing } = options;
  const rest = options.view ?? VIEW;
  const manual = options.claim === 'manual';
  const renderer = share();
  const canvas = renderer.domElement;

  const scene = new Scene();
  const camera = new PerspectiveCamera(VIEW.fov, 1, 1, 120);
  // Held pieces are on layer 1: drawn and lit, but not flattened onto the table.
  camera.layers.enable(1);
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

  const kind = options.shadow ?? 'table';
  const contact = kind === 'none' ? noShadow() : createTableShadow(renderer, scene, key.position, kind);

  const view = { x: 0, y: 1, z: 0, distance: 24 };
  let goal: Framing = { ...view };
  const aim = new Vector3();
  let yaw = 0, pitch = 0, spinY = 0, spinX = 0, wantY = 0, wantX = 0;
  let dragging: { x: number; y: number; from: number; turning: boolean; far: number; id: number } | null = null;
  let frame = 0, last = 0, disposed = false, stale = true, fresh = true;
  let ghost: HTMLCanvasElement | null = null;
  let average = 16, timed = 0, spentTotal = 0, fast = 0, probing = 0;

  /** Pixel ratio and shadow map size after `steps` steps down, and how many there are. */
  function quality(steps: number) {
    let ratio = Math.min(window.devicePixelRatio, options.pixelRatio), shadow = options.shadowSize, taken = 0;
    while (taken < steps) {
      // Fewer pixels first, then a smaller shadow map.
      if (ratio > 1) ratio = Math.max(1, ratio - 0.5);
      else if (shadow > 256) shadow /= 2;
      else break;
      taken++;
    }
    return { ratio, shadow, taken };
  }

  function size() {
    const width = host.clientWidth, height = host.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (owner !== member) return;
    renderer.setSize(width, height, false);
    invalidate();
  }

  /** Resizing clears the canvas, so a draw has to follow in the same task. */
  function sharpen(ratio: number) {
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    host.dataset.ratio = String(ratio);
  }

  function applyQuality() {
    const { ratio, shadow } = quality(level);
    sharpen(ratio);
    if (key.shadow.mapSize.x !== shadow) {
      key.shadow.mapSize.set(shadow, shadow);
      key.shadow.map?.dispose();
      key.shadow.map = null;
      stale = true;
    }
    host.dataset.quality = String(level);
  }

  /** Watch a few empty frames to learn how often this display offers one. */
  function probe() {
    const times: number[] = [];
    const watch = (now: number) => {
      times.push(now);
      if (times.length < 8) { probing = requestAnimationFrame(watch); return; }
      probing = 0;
      const gaps = times.slice(1).map((time, i) => time - times[i]!).sort((a, b) => a - b);
      slow = gaps[1]! >= 30 && gaps[1]! <= 36 ? SLOW_CAPPED : SLOW;
      probed = performance.now();
      invalidate();
    };
    probing = requestAnimationFrame(watch);
  }

  function judge(spent: number) {
    average += (spent - average) * 0.1;
    spentTotal += spent;
    timed++;
    fast = average < slow * 0.8 ? fast + 1 : 0;
    // Judge after some twenty frames, or sooner when each one is very slow.
    const down = (timed > 20 || (timed >= 5 && spentTotal > 1200)) && average > slow && quality(level + 1).taken > level;
    // Stepping back up asks for longer each time it has had to be undone.
    const up = !down && level > 0 && fast > RECOVER * (1 + reversals);
    if (!down && !up) return;
    if (down && host.dataset.recovered !== undefined) reversals++;
    if (up) host.dataset.recovered = '';
    level += down ? 1 : -1;
    average = 16;
    timed = spentTotal = fast = 0;
    applyQuality();
    renderer.setSize(host.clientWidth, host.clientHeight, false);
  }

  function draw() {
    renderer.getDrawingBufferSize(contact.seen);
    renderer.render(scene, camera);
  }

  /** A copy of the picture now on screen, to fade out over the next one. */
  function snapshot() {
    if (owner !== member || fresh) return null;
    draw();
    const copy = document.createElement('canvas');
    copy.setAttribute('aria-hidden', 'true');
    copy.width = canvas.width;
    copy.height = canvas.height;
    copy.getContext('2d')!.drawImage(canvas, 0, 0);
    return copy;
  }

  const loop = (now: number) => {
    frame = 0;
    // Only unbroken motion is timed; a long gap is a hidden tab, not a slow device.
    const spent = last ? now - last : 0;
    if (spent > 0 && spent < 1000) judge(spent);
    // Animation keeps to the clock: a slow device drops frames, it does not slow down.
    const dt = last ? Math.min(0.25, spent / 1000) : 1 / 60;
    last = now;
    if (swing) {
      if (!dragging) wantY = 0;
    } else if (!dragging) {
      // Inertia after a drag, held inside the limits so it never shows a bad angle.
      wantY = clamp(wantY + spinY * dt, YAW);
      wantX = clamp(wantX + spinX * dt, PITCH);
      const decay = Math.exp(-4 * dt);
      spinY *= decay;
      spinX *= decay;
    }
    // A swing is home, to within a hundredth, after `back` seconds.
    const ease = options.still ? 1 : 1 - Math.exp((swing && !dragging ? -4.6 / swing.back : -14) * dt);
    yaw += (wantY - yaw) * ease;
    pitch += (wantX - pitch) * ease;
    let framing = 0;
    const follow = options.still ? 1 : 1 - Math.exp(-5 * dt);
    for (const part of ['x', 'y', 'z', 'distance'] as const) {
      view[part] += (goal[part] - view[part]) * follow;
      framing += Math.abs(goal[part] - view[part]);
    }
    const moving = options.update(performance.now() / 1000, dt);
    // Dragging walks the camera round the table.
    const azimuth = rest.azimuth - yaw, elevation = rest.elevation + pitch;
    camera.position.set(
      view.x + Math.sin(azimuth) * Math.cos(elevation) * view.distance,
      view.y + Math.sin(elevation) * view.distance,
      view.z + Math.cos(azimuth) * Math.cos(elevation) * view.distance,
    );
    camera.lookAt(aim.set(view.x, view.y, view.z));
    const turning = framing > 0.003 || Math.abs(wantY - yaw) + Math.abs(wantX - pitch) > 0.0005 || Math.abs(spinY) + Math.abs(spinX) > 0.01;
    if (moving || stale) {
      contact.render();
      renderer.shadowMap.needsUpdate = true;
      stale = false;
    }
    // Motion gets the pixels this device can keep up with; the picture that
    // stays gets all of them. Judging never sees its cost, as `last` restarts.
    const still = !moving && !turning;
    sharpen(quality(still ? 0 : level).ratio);
    draw();
    if (fresh) {
      fresh = false;
      ghost?.remove();
      ghost = null;
      options.shown();
    }
    host.dataset.yaw = yaw.toFixed(2);
    host.dataset.frames = String(Number(host.dataset.frames ?? 0) + 1);
    if (moving || turning) invalidate();
    else { last = 0; host.dataset.idle = 'true'; }
  };

  function invalidate() {
    if (disposed || frame || probing || owner !== member || member.ratio < 0.15 || document.hidden) return;
    delete host.dataset.idle;
    frame = requestAnimationFrame(loop);
  }

  const member: Member = {
    host,
    ratio: 0,
    enabled: true,
    manual,
    take() {
      host.append(canvas);
      host.dataset.live = '';
      delete host.dataset.idle;
      applyQuality();
      size();
      stale = fresh = true;
      last = 0;
      // Not on every handover: the wait would show.
      if (probed && performance.now() - probed < 30000) invalidate();
      else probe();
    },
    release() {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(probing);
      frame = probing = 0;
      delete host.dataset.live;
      // Keep the last frame where it was, copied in the same task it is drawn.
      if (!fresh && member.enabled) {
        if (options.parting) {
          options.parting();
          renderer.shadowMap.needsUpdate = true;
        }
        draw();
        ghost ??= document.createElement('canvas');
        ghost.setAttribute('aria-hidden', 'true');
        ghost.width = canvas.width;
        ghost.height = canvas.height;
        ghost.getContext('2d')!.drawImage(canvas, 0, 0);
        host.append(ghost);
      }
      canvas.remove();
    },
    lost: () => options.lost(),
  };
  members.add(member);

  const resize = new ResizeObserver(size);
  resize.observe(host);
  const watch = new IntersectionObserver((entries) => {
    // Several reports can arrive together, oldest first: the last one is true.
    const entry = entries[entries.length - 1];
    member.ratio = entry?.isIntersecting ? entry.intersectionRatio : 0;
    if (member.ratio < 0.15 && preferred === member) preferred = null;
    last = 0;
    elect();
    invalidate();
  }, { threshold: [0, 0.15, 0.4, 0.65, 0.9] });
  watch.observe(host);

  const abort = new AbortController();
  const signal = abort.signal;
  const at = (event: PointerEvent) => {
    const box = host.getBoundingClientRect();
    return { x: ((event.clientX - box.left) / box.width) * 2 - 1, y: 1 - ((event.clientY - box.top) / box.height) * 2 };
  };
  const on = <K extends keyof HTMLElementEventMap>(type: K, listen: (event: HTMLElementEventMap[K]) => void) =>
    host.addEventListener(type, (event) => { if (member.enabled) listen(event); }, { signal });
  const claim = () => { preferred = member; elect(); };
  on('focusin', claim);
  on('pointerenter', claim);

  on('pointerdown', (event) => {
    claim();
    if (event.button) return;
    dragging = { x: event.clientX, y: event.clientY, from: event.clientX, turning: !swing, far: 0, id: event.pointerId };
    spinY = spinX = 0;
    host.setPointerCapture(event.pointerId);
    host.dataset.dragging = '';
    options.touched();
  });
  let movedAt = 0;
  on('pointermove', (event) => {
    if (dragging?.id === event.pointerId) {
      const dx = event.clientX - dragging.x, dy = event.clientY - dragging.y;
      const span = Math.max(1, host.clientWidth);
      const turnY = (dx / span) * 2.2, turnX = swing || event.pointerType === 'touch' ? 0 : (dy / span) * 1.2;
      // A swinging stage leaves small movements to the press.
      dragging.turning ||= Math.abs(event.clientX - dragging.from) >= 8;
      if (dragging.turning) {
        wantY = clamp(wantY + turnY, swing?.limit ?? YAW);
        wantX = clamp(wantX + turnX, PITCH);
      }
      const seconds = Math.max(0.008, (event.timeStamp - movedAt) / 1000);
      if (!options.still && !swing) { spinY = clamp(turnY / seconds, 2); spinX = clamp(turnX / seconds, 1); }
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
    if (event.type === 'pointerup' && (swing ? !dragging.turning : dragging.far < 6)) options.click(at(event));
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
    if (swing || !turn || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    wantY = clamp(wantY + turn[0], YAW);
    wantX = clamp(wantX + turn[1], PITCH);
    options.touched();
    invalidate();
  });
  document.addEventListener('visibilitychange', () => { last = 0; probed = 0; invalidate(); }, { signal });

  function dispose() {
    if (disposed) return;
    disposed = true;
    member.enabled = false;
    if (owner === member) { member.release(); owner = null; }
    if (preferred === member) preferred = null;
    members.delete(member);
    ghost?.remove();
    abort.abort();
    resize.disconnect();
    watch.disconnect();
    contact.dispose();
    key.shadow.dispose();
    if (members.size) elect();
    else {
      renderer.dispose();
      renderer.forceContextLoss();
      forget(renderer);
    }
  }

  /** A stage that has nothing to show hands the canvas back. */
  function enable(on: boolean) {
    if (member.enabled === on) return;
    member.enabled = on;
    if (!on) {
      if (owner === member) { member.release(); owner = null; }
      ghost?.remove();
      ghost = null;
    }
    elect();
  }

  const seen = () => owner === member && member.ratio >= 0.15 && !document.hidden;
  /** Move the camera so that an arrangement fills the frame. */
  const aimAt = (next: Framing, instant = false) => {
    goal = next;
    if (instant) Object.assign(view, next);
    stale = true;
    invalidate();
  };
  /** Hand this stage the canvas. */
  function take() {
    if (disposed || !member.enabled || owner === member) return;
    preferred = null;
    owner?.release();
    owner = member;
    member.take();
  }
  /** Give the canvas up; the last frame stays behind as a picture. */
  function give() {
    if (owner !== member) return;
    member.release();
    owner = null;
    elect();
  }

  return { renderer, scene, camera, group, key, invalidate, seen, claim, aimAt, snapshot, enable, take, give, dispose };
}

function forget(old: WebGLRenderer) {
  if (renderer === old) renderer = null;
}

function noShadow() {
  return { seen: new Vector2(), render() {}, dispose() {} };
}

/**
 * The table's shadow. Seen from below, each card is flattened onto the table
 * along the key light, darker the closer it rests, then blurred so that no edge
 * is hard. A `close` shadow stays by its object.
 */
function createTableShadow(renderer: WebGLRenderer, scene: Scene, light: Vector3, kind: 'table' | 'close') {
  const close = kind === 'close';
  const size = close ? 10 : 20;
  const lean = close ? 0.27 : 1;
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
    uniforms: { slant: { value: [(light.x / light.y) * lean, (light.z / light.y) * lean] } },
    vertexShader: `
      uniform vec2 slant;
      varying float vNear;
      varying float vHigh;
      void main() {
        #ifdef USE_INSTANCING
          vec4 at = modelMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 at = modelMatrix * vec4(position, 1.0);
        #endif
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
  // The shadow dies away far out on the table, so it is never cut off. The table
  // shadow dies away close to the sides of the picture too.
  const seen = new Vector2();
  const [from, to] = close ? ['4.0', '5.0'] : ['4.2', '7.0'];
  const sides = close ? '' : `
  vec2 inside = min(gl_FragCoord.xy, uSeen - gl_FragCoord.xy) / uSeen;
  gl_FragColor.a *= smoothstep(0.004, 0.1, inside.x) * smoothstep(0.004, 0.1, inside.y);`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSeen = { value: seen };
    shader.vertexShader = `varying vec2 vTable;\n${shader.vertexShader}`.replace('#include <fog_vertex>', '#include <fog_vertex>\n  vTable = position.xy;');
    shader.fragmentShader = `uniform vec2 uSeen;\nvarying vec2 vTable;\n${shader.fragmentShader}`
      .replace('#include <fog_fragment>', `#include <fog_fragment>\n  gl_FragColor.a *= 1.0 - smoothstep(${from}, ${to}, length(vTable));${sides}`);
  };
  material.customProgramCacheKey = () => `shadow ${kind}`;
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
    seen,
    render() {
      floor.visible = false;
      scene.overrideMaterial = flatten;
      renderer.setRenderTarget(targets[0]);
      renderer.clear();
      renderer.render(scene, eye);
      scene.overrideMaterial = null;
      for (const spread of close ? [0.7, 0.35] : [1.5, 0.8]) {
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
