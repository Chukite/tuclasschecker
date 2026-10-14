/** A GPU particle scene. Time only advances while the hero is visible and playing. */
export type LaunchRenderer = {
  pause: (paused: boolean) => void;
  replay: () => void;
  dispose: () => void;
};

const ASSEMBLY_DURATION = 3;

const VERTEX_SHADER = `
precision highp float;
attribute vec3 a_start;
attribute vec3 a_end;
attribute vec4 a_seed;
attribute float a_kind;
attribute float a_size;
attribute vec3 a_color;
uniform float u_time;
uniform float u_scroll;
uniform float u_scale;
uniform vec2 u_resolution;
uniform vec2 u_rotation;
uniform float u_pixelRatio;
uniform float u_reducedMotion;
varying vec3 v_color;
varying float v_alpha;

const float TAU = 6.28318530718;

void main() {
  float time = u_time;
  float assembled = smoothstep(0.15, ${ASSEMBLY_DURATION.toFixed(1)}, time);
  float expansion = smoothstep(0.02, 0.95, u_scroll);
  float flow = time * (0.036 + a_seed.w * 0.024);
  float along = fract(a_seed.x + flow);
  vec3 tangent = normalize(a_end - a_start);
  vec3 normal = vec3(-tangent.y, tangent.x, 0.0);
  float twist = a_seed.z * TAU + time * (0.38 + a_seed.w * 0.2);
  float thickness = 0.083 * sqrt(a_seed.y);
  vec3 mark = mix(a_start, a_end, along);
  mark += normal * cos(twist) * thickness;
  mark.z += sin(twist) * thickness * 1.5;
  mark.z += sin(along * TAU * 2.0 + time * 0.6) * 0.025;

  // Multiple spiral arms sweep through depth before gathering into the TU mark.
  float arm = floor(a_seed.x * 4.0) * TAU / 4.0;
  float radius = 0.12 + pow(a_seed.y, 0.65) * 1.85;
  float angle = arm + radius * 3.1 + a_seed.z * 0.55;
  angle += time * (0.2 + (1.0 - a_seed.y) * 0.13);
  vec3 galaxy = vec3(cos(angle) * radius, sin(angle) * radius, (a_seed.w - 0.5) * 0.48);
  galaxy.z += sin(angle * 2.0) * radius * 0.14;
  vec3 position = mix(galaxy, mark, assembled * (1.0 - expansion));
  float alpha = 0.7 + a_seed.w * 0.6;
  float lightWave = 0.5 + 0.5 * sin(along * TAU - time * 1.7);
  alpha *= 0.8 + pow(lightWave, 8.0) * 1.3;

  if (a_kind > 0.5 && a_kind < 1.5) {
    // A separate stream keeps orbiting after the opening has finished.
    float orbitRadius = 0.65 + a_seed.y * 0.95;
    float orbitAngle = floor(a_seed.x * 3.0) * TAU / 3.0;
    orbitAngle += orbitRadius * 3.1 + a_seed.z * 0.35 + time * 0.23;
    vec3 orbit = vec3(cos(orbitAngle) * orbitRadius, sin(orbitAngle) * orbitRadius * 0.44,
      sin(orbitAngle) * orbitRadius * 0.48 + (a_seed.w - 0.5) * 0.11);
    position = mix(galaxy, orbit, assembled * (1.0 - expansion));
    alpha *= 0.45 + expansion * 0.3;
  }

  float mobile = step(u_resolution.x, 700.0);
  float turnY = -0.22 + sin(time * 0.17) * 0.28 + u_rotation.x;
  float turnX = 0.12 + sin(time * 0.13) * 0.13 + u_rotation.y;
  turnY += (1.0 - assembled) * 0.9 + expansion * 0.5;
  turnX += (1.0 - assembled) * 0.7 + expansion * 0.25;

  if (a_kind > 1.5) {
    // Near and far stars have different parallax and drift speeds.
    position = vec3((a_seed.x - 0.5) * 7.0, (a_seed.y - 0.5) * 4.7,
      (a_seed.z - 0.5) * 2.5);
    position.x += sin(time * 0.025 + a_seed.w * TAU) * 0.12;
    alpha = 0.13 + a_seed.w * 0.4;
  } else {
    position *= 1.0 + expansion * 0.65;
  }

  vec3 rotated = vec3(position.x * cos(turnY) + position.z * sin(turnY), position.y,
    -position.x * sin(turnY) + position.z * cos(turnY));
  rotated = vec3(rotated.x, rotated.y * cos(turnX) - rotated.z * sin(turnX),
    rotated.y * sin(turnX) + rotated.z * cos(turnX));
  float perspective = 3.5 / max(1.0, 3.5 + rotated.z);
  vec2 screen = rotated.xy * u_scale * perspective;
  screen.y += u_resolution.y * mix(0.03, 0.01, mobile);
  gl_Position = vec4(screen / u_resolution * 2.0, 0.0, 1.0);

  float pulse = 0.8 + sin(time * 1.3 + a_seed.z * TAU) * 0.2;
  float reveal = mix(smoothstep(0.0, 0.35, time), 1.0, u_reducedMotion);
  v_alpha = alpha * pulse * reveal;
  v_color = a_color;
  float pointScale = mix(0.7, 1.0, smoothstep(150.0, 350.0, u_scale));
  gl_PointSize = clamp(a_size * perspective * 8.0 * pointScale * u_pixelRatio, 2.0, 48.0);
}
`;

const FRAGMENT_SHADER = `
precision mediump float;
varying vec3 v_color;
varying float v_alpha;
void main() {
  float radius = length(gl_PointCoord - 0.5) * 2.0;
  if (radius > 1.0) discard;
  float core = exp(-radius * radius * 65.0);
  float halo = exp(-radius * radius * 5.0) * 0.075;
  float light = (core + halo) * (1.0 - smoothstep(0.7, 1.0, radius)) * v_alpha;
  gl_FragColor = vec4(v_color * light, light);
}
`;

const MAX_PARTICLES = 36000;
const STRIDE = 15;

function particleData() {
  let seed = 67;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  // The four strokes of the app's TU navigation mark, weighted by their length.
  const strokes = [
    [-0.67, 0.48, 0.67, 0.48],
    [0, 0.4, 0, -0.55],
    [-0.335, 0.28, -0.335, -0.27],
    [0.335, 0.28, 0.335, -0.27],
  ];
  const colors = [[1, 0.9, 0.79], [1, 0.4, 0.46], [1, 0.68, 0.3], [0.58, 0.76, 1]];
  const data = new Float32Array(MAX_PARTICLES * STRIDE);
  for (let index = 0; index < MAX_PARTICLES; index += 1) {
    const selection = random();
    const stroke = strokes[selection < 0.4 ? 0 : selection < 0.68 ? 1 : selection < 0.84 ? 2 : 3];
    const kind = index % 20 === 0 ? 2 : index % 5 === 0 ? 1 : 0;
    const tint = random();
    const color = colors[tint < 0.65 ? 0 : tint < 0.82 ? 1 : tint < 0.92 ? 2 : 3];
    data.set([
      stroke[0], stroke[1], 0, stroke[2], stroke[3], 0,
      random(), random(), random(), random(), kind,
      0.32 + random() ** 4 * (kind === 2 ? 2.8 : 1.8), ...color,
    ], index * STRIDE);
  }
  return data;
}

export function createLaunchRenderer(
  canvas: HTMLCanvasElement,
  hero: HTMLElement,
  sequence: HTMLElement,
  reducedMotion: boolean,
  onContextLost: () => void,
): LaunchRenderer | null {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return null;

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    gl.deleteShader(shader);
    return null;
  };
  const vertex = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  if (!vertex || !fragment || !program || !buffer) {
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    if (program) gl.deleteProgram(program);
    if (buffer) gl.deleteBuffer(buffer);
    return null;
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    gl.deleteBuffer(buffer);
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, particleData(), gl.STATIC_DRAW);
  const attributes: [string, number, number][] = [
    ["a_start", 3, 0], ["a_end", 3, 3], ["a_seed", 4, 6],
    ["a_kind", 1, 10], ["a_size", 1, 11], ["a_color", 3, 12],
  ];
  for (const [name, size, offset] of attributes) {
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, STRIDE * 4, offset * 4);
  }
  const uniforms = Object.fromEntries(
    ["time", "scroll", "scale", "resolution", "rotation", "pixelRatio", "reducedMotion"]
      .map((name) => [name, gl.getUniformLocation(program, `u_${name}`)]),
  );
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.clearColor(0, 0, 0, 0);

  let width = 1;
  let height = 1;
  let ratio = 1;
  let scale = 1;
  let particleCount = MAX_PARTICLES;
  let frame = 0;
  let elapsed = reducedMotion ? 10 : 0;
  let lastTime = 0;
  let paused = false;
  let visible = true;
  let disposed = false;
  let contextLost = false;
  let scrollProgress = 0;
  let rotationX = 0;
  let rotationY = 0;
  let targetX = 0;
  let targetY = 0;
  let dragging = false;
  let dragX = 0;
  let dragY = 0;

  const updateScroll = () => {
    const bounds = sequence.getBoundingClientRect();
    const top = parseFloat(getComputedStyle(hero).top) || 0;
    const travel = Math.max(1, bounds.height - height);
    scrollProgress = reducedMotion || contextLost ? 0 : Math.max(0, Math.min(1, (top - bounds.top) / travel));
    hero.style.setProperty("--launch-progress", String(scrollProgress));
    hero.dataset.expanded = scrollProgress > 0.3 ? "true" : "false";
  };

  const draw = (now: number) => {
    frame = 0;
    if (disposed || contextLost || !visible || document.hidden) {
      lastTime = 0;
      return;
    }
    if (!paused && !reducedMotion) {
      elapsed += lastTime ? Math.min((now - lastTime) / 1000, 0.5) : 0;
      rotationX += (targetX - rotationX) * 0.055;
      rotationY += (targetY - rotationY) * 0.055;
    }
    lastTime = now;
    const state = reducedMotion ? "reduced" : paused ? "paused" : "running";
    const phase = scrollProgress > 0.1 ? "expanding" : elapsed < ASSEMBLY_DURATION ? "gathering" : "formed";
    if (canvas.dataset.animationState !== state) canvas.dataset.animationState = state;
    if (canvas.dataset.phase !== phase) canvas.dataset.phase = phase;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uniforms.time, elapsed);
    gl.uniform1f(uniforms.scroll, scrollProgress);
    gl.uniform1f(uniforms.scale, scale);
    gl.uniform2f(uniforms.resolution, width, height);
    gl.uniform2f(uniforms.rotation, rotationX, rotationY);
    gl.uniform1f(uniforms.pixelRatio, ratio);
    gl.uniform1f(uniforms.reducedMotion, reducedMotion ? 1 : 0);
    gl.drawArrays(gl.POINTS, 0, particleCount);
    if (!paused && !reducedMotion) frame = requestAnimationFrame(draw);
  };
  const requestDraw = () => {
    if (!frame && visible && !document.hidden && !disposed && !contextLost) frame = requestAnimationFrame(draw);
  };
  const resize = () => {
    const bounds = hero.getBoundingClientRect();
    width = Math.max(1, bounds.width);
    height = Math.max(1, bounds.height);
    const mobile = width < 700;
    scale = mobile ? Math.min(width * 0.62, height * 0.43) : Math.min(width * 0.29, height * 0.55);
    // Keep particle density consistent when the sculpture is smaller, especially in landscape.
    particleCount = Math.min(mobile ? MAX_PARTICLES / 2 : MAX_PARTICLES,
      Math.max(8000, Math.round(scale * scale * (mobile ? 0.29 : 0.2))));
    canvas.dataset.particles = String(particleCount);
    ratio = Math.min(window.devicePixelRatio || 1, width < 700 ? 1.5 : 1.25);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    updateScroll();
    requestDraw();
  };
  const suspend = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
    if (!visible || document.hidden) canvas.dataset.animationState = "suspended";
    else requestDraw();
  };
  const scroll = () => {
    updateScroll();
    requestDraw();
  };
  const move = (event: PointerEvent) => {
    if (reducedMotion || paused || event.pointerType === "touch" && !dragging) return;
    if (dragging) {
      targetX = Math.max(-0.8, Math.min(0.8, targetX + (event.clientX - dragX) * 0.004));
      targetY = Math.max(-0.45, Math.min(0.45, targetY + (event.clientY - dragY) * 0.004));
      dragX = event.clientX;
      dragY = event.clientY;
    } else {
      const bounds = hero.getBoundingClientRect();
      targetX = ((event.clientX - bounds.left) / width - 0.5) * 0.45;
      targetY = ((event.clientY - bounds.top) / height - 0.5) * 0.25;
    }
  };
  const down = (event: PointerEvent) => {
    if (reducedMotion || paused || event.button !== 0) return;
    dragging = true;
    dragX = event.clientX;
    dragY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
  };
  const release = () => { dragging = false; };
  const leave = () => {
    if (dragging) return;
    targetX = 0;
    targetY = 0;
  };
  const keydown = (event: KeyboardEvent) => {
    if (reducedMotion || paused) return;
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12],
    };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    targetX = Math.max(-0.8, Math.min(0.8, targetX + direction[0]));
    targetY = Math.max(-0.45, Math.min(0.45, targetY + direction[1]));
  };
  const lost = (event: Event) => {
    event.preventDefault();
    contextLost = true;
    suspend();
    canvas.dataset.animationState = "fallback";
    onContextLost();
  };
  const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
  const intersectionObserver = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    suspend();
  });
  resizeObserver?.observe(hero);
  intersectionObserver?.observe(hero);
  window.addEventListener("resize", resize);
  window.addEventListener("scroll", scroll, { passive: true });
  document.addEventListener("visibilitychange", suspend);
  hero.addEventListener("pointermove", move);
  hero.addEventListener("pointerleave", leave);
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("lostpointercapture", release);
  canvas.addEventListener("keydown", keydown);
  canvas.addEventListener("webglcontextlost", lost);
  resize();

  return {
    pause(value) {
      paused = value;
      hero.dataset.motion = value ? "paused" : "playing";
      suspend();
    },
    replay() {
      elapsed = 0;
      targetX = targetY = rotationX = rotationY = 0;
      paused = false;
      hero.dataset.motion = "playing";
      suspend();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", scroll);
      document.removeEventListener("visibilitychange", suspend);
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointerup", release);
      canvas.removeEventListener("pointercancel", release);
      canvas.removeEventListener("lostpointercapture", release);
      canvas.removeEventListener("keydown", keydown);
      canvas.removeEventListener("webglcontextlost", lost);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
