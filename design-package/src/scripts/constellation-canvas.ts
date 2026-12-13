export interface ConstellationOptions {
  onTelemetry?: (text: string) => void;
}

export interface ConstellationHandle {
  destroy(): void;
}

const VERT_SRC = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision highp float;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_hover;
uniform vec2 u_click;
uniform float u_click_time;

// 2D Simplex-like hash & gradient noise
vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(dot(hash2(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0)),
        dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
    mix(dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)),
        dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.02;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution.xy;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

  // Cursor liquid refraction & radial shockwave
  vec2 mouseP = vec2((u_mouse.x - 0.5) * aspect, (1.0 - u_mouse.y) - 0.5);
  float mDist = length(p - mouseP);
  float mWarp = exp(-mDist * 3.2) * u_hover;
  p += normalize(p - mouseP + 0.0001) * (-mWarp * 0.14);

  if (u_click_time > 0.0 && u_click_time < 2.2) {
    vec2 clickP = vec2((u_click.x - 0.5) * aspect, (1.0 - u_click.y) - 0.5);
    float cDist = length(p - clickP);
    float waveFront = u_click_time * 0.95;
    float ring = exp(-pow((cDist - waveFront) * 14.0, 2.0)) * (1.0 - u_click_time / 2.2);
    p += normalize(p - clickP + 0.0001) * ring * 0.08;
  }

  float t = u_time * 0.16;

  // Domain-warped FBM liquid silk
  vec2 q = vec2(
    fbm(p * 1.45 + vec2(0.0, t)),
    fbm(p * 1.45 + vec2(5.2, -t * 0.8))
  );
  vec2 r = vec2(
    fbm(p * 1.9 + 2.2 * q + vec2(1.7, t * 0.7)),
    fbm(p * 1.9 + 2.2 * q + vec2(8.3, -t * 0.5))
  );
  float f = fbm(p * 1.6 + 2.4 * r);
  float ridge = smoothstep(-0.35, 0.65, f);

  // Luminous Studio Daylight palette
  vec3 pearl = vec3(0.973, 0.980, 0.988);       // #f8fafc
  vec3 iceAzure = vec3(0.859, 0.918, 0.996);    // #dbeafe
  vec3 sapphire = vec3(0.376, 0.647, 0.980);    // #60a5fa
  vec3 prismViolet = vec3(0.780, 0.824, 0.996); // #c7d2fe
  vec3 champagne = vec3(0.992, 0.902, 0.541);   // #fde68a

  vec3 col = mix(pearl, iceAzure, smoothstep(0.05, 0.55, ridge));
  col = mix(col, prismViolet, smoothstep(0.25, 0.8, length(q)) * 0.52);
  col = mix(col, sapphire, smoothstep(0.55, 0.98, ridge) * 0.48);

  // Warm champagne-gold caustic veins
  float caustic = exp(-abs(f - 0.18) * 11.0);
  col = mix(col, champagne, caustic * 0.42);

  // Specular cursor caustic highlight
  col += vec3(0.22, 0.48, 0.98) * mWarp * 0.18;
  col += vec3(0.99, 0.86, 0.45) * pow(mWarp, 2.0) * 0.14;

  // Keep left editorial zone airy & legible
  float leftScrim = smoothstep(0.55, 0.02, uv.x);
  col = mix(col, pearl, leftScrim * 0.42);

  gl_FragColor = vec4(col, 1.0);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function mount2DFallback(canvas: HTMLCanvasElement): ConstellationHandle {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { destroy() {} };

  const render = () => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.save();
    ctx.scale(dpr, dpr);
    const g = ctx.createLinearGradient(0, 0, rect.width, rect.height);
    g.addColorStop(0, '#f8fafc');
    g.addColorStop(0.5, '#dbeafe');
    g.addColorStop(0.82, '#c7d2fe');
    g.addColorStop(1, '#fde68a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, rect.width, rect.height);
    ctx.restore();
  };

  const ro = new ResizeObserver(render);
  ro.observe(canvas);
  render();
  return {
    destroy() {
      ro.disconnect();
    },
  };
}

export function mountConstellationCanvas(
  canvas: HTMLCanvasElement,
  _options: ConstellationOptions = {},
): ConstellationHandle {
  const gl =
    canvas.getContext('webgl', { antialias: true, alpha: false }) ??
    (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);

  if (!gl) {
    return mount2DFallback(canvas);
  }

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  if (!vs || !fs) {
    return mount2DFallback(canvas);
  }

  const program = gl.createProgram();
  if (!program) {
    return mount2DFallback(canvas);
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    return mount2DFallback(canvas);
  }

  gl.useProgram(program);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const posLoc = gl.getAttribLocation(program, 'a_pos');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(program, 'u_resolution');
  const uTime = gl.getUniformLocation(program, 'u_time');
  const uMouse = gl.getUniformLocation(program, 'u_mouse');
  const uHover = gl.getUniformLocation(program, 'u_hover');
  const uClick = gl.getUniformLocation(program, 'u_click');
  const uClickTime = gl.getUniformLocation(program, 'u_click_time');

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  let dead = false;
  let visible = true;
  let rafId = 0;
  let startMs = performance.now();
  let lastMs = startMs;

  let targetMx = 0.65;
  let targetMy = 0.45;
  let curMx = 0.65;
  let curMy = 0.45;
  let pointerActive = false;
  let hoverBlend = 0;
  let clickX = 0.5;
  let clickY = 0.5;
  let clickStartMs = -10000;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const renderFrame = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastMs) / 1000));
    lastMs = now;

    const ease = reducedMotion ? 1 : Math.min(1, dt * 6);
    curMx += (targetMx - curMx) * ease;
    curMy += (targetMy - curMy) * ease;
    hoverBlend += ((pointerActive ? 1 : 0) - hoverBlend) * ease;

    const elapsed = reducedMotion ? 2.4 : (now - startMs) / 1000;
    const clickAge = (now - clickStartMs) / 1000;

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, elapsed);
    gl.uniform2f(uMouse, curMx, curMy);
    gl.uniform1f(uHover, hoverBlend);
    gl.uniform2f(uClick, clickX, clickY);
    gl.uniform1f(uClickTime, clickAge);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  };

  const loop = (now: number) => {
    rafId = 0;
    if (dead || !visible) return;
    renderFrame(now);
    if (!reducedMotion) {
      rafId = requestAnimationFrame(loop);
    }
  };

  const startLoop = () => {
    if (dead || rafId || reducedMotion || !visible) return;
    lastMs = performance.now();
    rafId = requestAnimationFrame(loop);
  };

  const onPointerMove = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    targetMx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    targetMy = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    pointerActive = true;
    if (reducedMotion) renderFrame(performance.now());
  };

  const onPointerDown = (e: PointerEvent) => {
    if (reducedMotion) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    clickX = (e.clientX - rect.left) / rect.width;
    clickY = (e.clientY - rect.top) / rect.height;
    clickStartMs = performance.now();
  };

  const onPointerLeave = () => {
    pointerActive = false;
    if (reducedMotion) renderFrame(performance.now());
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerleave', onPointerLeave);

  const ro = new ResizeObserver(() => {
    resize();
    renderFrame(performance.now());
  });
  ro.observe(canvas);

  const io = new IntersectionObserver(
    (entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      if (visible) startLoop();
      else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    { threshold: 0.05 },
  );
  io.observe(canvas);

  resize();
  renderFrame(performance.now());
  startLoop();

  return {
    destroy() {
      if (dead) return;
      dead = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      gl.deleteBuffer(buf);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    },
  };
}
