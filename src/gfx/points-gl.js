// Native-resolution point renderer (WebGL2). The CPU simulates the swarm; this draws the dots inside
// one kaleidoscope wedge as exact device-pixel squares, folded per instance (odd folds mirrored) and
// repeated for each nested copy. Copies meet by per-channel max, so the brightest dot wins and
// nothing is resampled or blurred. One shared canvas, shown only while a look uses it.

const VS = `#version 300 es
precision highp float;
in float aPx;           // field units (-0.5..0.5), already inside the wedge
in float aPy;
in vec4 aCol;
uniform float uSlice;   // 2*pi / folds
uniform vec2 uCenter;   // device px, y down
uniform float uS;       // field width in device px * copy scale
uniform float uRot;     // copy rotation
uniform vec2 uRes;      // device px
uniform float uDot;     // dot size in device px
out vec3 vCol;
void main() {
  vec2 f = vec2(aPx, aPy);
  int i = gl_InstanceID;
  vec2 g = (i % 2 == 1) ? vec2(f.x, -f.y) : f;
  float a = uSlice * float(i) + uRot;
  float c = cos(a);
  float s = sin(a);
  vec2 p = uCenter + vec2(g.x * c - g.y * s, g.x * s + g.y * c) * uS;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
  gl_PointSize = max(1.0, uDot);
  vCol = aCol.rgb;
}`;

const FS = `#version 300 es
precision mediump float;
in vec3 vCol;
uniform float uGain;
out vec4 o;
void main() {
  o = vec4(vCol * uGain, 1.0);
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
  return sh;
}

function create(after) {
  const canvas = document.createElement("canvas");
  canvas.className = "stage stage-gl";
  canvas.setAttribute("aria-hidden", "true");
  // preserveDrawingBuffer keeps the last frame readable (frame checks, screenshots)
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error("WebGL2 unavailable");
  after.insertAdjacentElement("afterend", canvas);

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
  ["aPx", "aPy", "aCol"].forEach((name, k) => gl.bindAttribLocation(prog, k, name));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  const u = {};
  for (const name of ["uSlice", "uCenter", "uS", "uRot", "uRes", "uDot", "uGain"]) u[name] = gl.getUniformLocation(prog, name);

  const vao = gl.createVertexArray();
  const bufs = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()];
  let capacity = 0;
  let W = 0;
  let H = 0;

  function resize(w, h) {
    if (w === W && h === H) return;
    W = canvas.width = w;
    H = canvas.height = h;
  }

  // px, py: Float32Array field positions; col32: Uint32Array RGBA per point
  function upload(px, py, col32, n) {
    gl.bindVertexArray(vao);
    if (n > capacity) {
      capacity = n;
      const layout = [
        [1, gl.FLOAT, false],
        [1, gl.FLOAT, false],
        [4, gl.UNSIGNED_BYTE, true],
      ];
      layout.forEach(([size, type, norm], k) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, bufs[k]);
        gl.bufferData(gl.ARRAY_BUFFER, n * 4, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(k);
        gl.vertexAttribPointer(k, size, type, norm, 0, 0);
      });
    }
    [px, py, col32].forEach((data, k) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, bufs[k]);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n);
    });
  }

  // f: { n, folds, fieldPx, dot(copy) -> device px, copies: [{ scale, rot, alpha }] }
  function render(f) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    gl.useProgram(prog);
    gl.uniform1f(u.uSlice, (Math.PI * 2) / f.folds);
    gl.uniform2f(u.uCenter, W / 2, H / 2);
    gl.uniform2f(u.uRes, W, H);
    gl.bindVertexArray(vao);
    for (const cp of f.copies) {
      if (cp.alpha <= 0.002) continue;
      gl.uniform1f(u.uS, f.fieldPx * cp.scale);
      gl.uniform1f(u.uRot, cp.rot);
      gl.uniform1f(u.uDot, f.dot(cp));
      gl.uniform1f(u.uGain, Math.min(1, cp.alpha));
      gl.drawArraysInstanced(gl.POINTS, 0, f.n, f.folds);
    }
    gl.disable(gl.BLEND);
  }

  return {
    canvas,
    resize,
    upload,
    render,
    show(on) {
      canvas.hidden = !on;
    },
  };
}

let shared;
export function pointsGL(stage) {
  if (shared === undefined) {
    try {
      shared = create(stage);
    } catch (error) {
      console.warn("XYLON: WebGL2 unavailable", error);
      shared = null;
    }
  }
  return shared;
}
