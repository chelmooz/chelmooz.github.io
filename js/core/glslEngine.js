/**
 * js/core/glslEngine.js — Fond WebGL « nebula fbm » audio-réactif, 5 thèmes, mode Éco, fallback CSS.
 * Aucune dépendance : uniformes uTime/uRes/uBass/uGlow/uSpeed/uTurb/uA/uB/uC.
 * Si WebGL est indisponible, bascule proprement sur un dégradé CSS animé.
 */
const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

const FRAG = [
  "precision highp float;",
  "uniform float uTime;uniform vec2 uRes;uniform float uBass;uniform float uGlow;uniform float uSpeed;uniform float uTurb;",
  "uniform vec3 uA;uniform vec3 uB;uniform vec3 uC;",
  "float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}",
  "float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);float a=hash(i),b=hash(i+vec2(1,0)),c=hash(i+vec2(0,1)),d=hash(i+vec2(1,1));return mix(mix(a,b,u.x),mix(c,d,u.x),u.y);}",
  "float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.02+vec2(1.7,9.2);a*=.5;}return v;}",
  "void main(){",
  " vec2 uv=(gl_FragCoord.xy-.5*uRes)/min(uRes.x,uRes.y);",
  " float t=uTime*.06*uSpeed;",
  " float e=.55+uBass*1.5;",
  " vec2 q=vec2(fbm(uv*2.+t),fbm(uv*2.-t+3.1));",
  " vec2 w=uv+(q-.5)*(.55*uTurb+uBass*.8);",
  " float n=fbm(w*3.+vec2(t*1.5,-t));",
  " float g=smoothstep(.2,.9,n)*e;",
  " vec3 col=mix(uC,uA,g);",
  " col=mix(col,uB,smoothstep(.55,1.,n)*(.4+uBass*.6));",
  " float vig=smoothstep(1.3,.2,length(uv));",
  " col*=vig;col+=uB*uBass*uGlow*.3*vig;col+=uA*uGlow*.06;",
  " gl_FragColor=vec4(col,1.);}",
].join("\n");

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rgbStr = (v) => "rgb(" + v.map((x) => Math.round(x * 255)).join(",") + ")";

export function createGlsl(options = {}) {
  const canvas = options.canvas;
  const themes = options.themes || {};
  const getTheme = options.getTheme || (() => "nebula");
  const getSettings = options.getSettings || (() => ({}));
  const getEnergy = options.getEnergy || (() => 0);
  const bus = options.bus;

  let gl = null;
  let prog = null;
  let uni = {};
  let mode = "css";
  let raf = null;
  let last = 0;
  let bass = 0;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      gl.deleteShader(s);
      return null;
    }
    return s;
  };

  function applyCssTheme() {
    const th = themes[getTheme()] || themes.nebula;
    if (!th) return;
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty("--glsl-a", rgbStr(th.a));
    rootStyle.setProperty("--glsl-b", rgbStr(th.b));
    rootStyle.setProperty("--glsl-c", rgbStr(th.c));
  }

  function fallback() {
    mode = "css";
    try {
      document.body.classList.add("glsl-fallback");
    } catch {
      /* noop */
    }
    applyCssTheme();
  }

  function resize() {
    if (!canvas) return;
    const eco = getSettings().perf === "eco";
    const dpr = Math.min((typeof window !== "undefined" && window.devicePixelRatio) || 1, eco ? 1 : 2);
    const sc = eco ? 0.5 : 1;
    const w = Math.max(1, Math.floor((window.innerWidth || 1) * dpr * sc));
    const h = Math.max(1, Math.floor((window.innerHeight || 1) * dpr * sc));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (gl) gl.viewport(0, 0, w, h);
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    const eco = getSettings().perf === "eco";
    const interval = eco ? 1000 / 30 : 1000 / 60;
    if (now - last < interval - 1) return;
    last = now;
    const target = getEnergy();
    bass = lerp(bass, target > 0 ? target : 0.12 + 0.08 * Math.sin(now / 1400), 0.08);
    if (mode === "webgl" && gl) {
      const S = getSettings();
      const th = themes[getTheme()] || themes.nebula;
      gl.uniform1f(uni.uTime, now / 1000);
      gl.uniform2f(uni.uRes, canvas.width, canvas.height);
      gl.uniform1f(uni.uBass, bass);
      gl.uniform1f(uni.uGlow, S.glow ?? 0.6);
      gl.uniform1f(uni.uSpeed, S.speed ?? 1);
      gl.uniform1f(uni.uTurb, S.turb ?? 1);
      gl.uniform3f(uni.uA, th.a[0], th.a[1], th.a[2]);
      gl.uniform3f(uni.uB, th.b[0], th.b[1], th.b[2]);
      gl.uniform3f(uni.uC, th.c[0], th.c[1], th.c[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    if (bus) bus.emit("glsl:frame", { bass, now });
  }

  function init() {
    if (!canvas) return false;
    try {
      gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance" }) || canvas.getContext("experimental-webgl");
    } catch {
      gl = null;
    }
    if (!gl) {
      fallback();
      return false;
    }
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) {
      fallback();
      return false;
    }
    prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      fallback();
      return false;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    ["uTime", "uRes", "uBass", "uGlow", "uSpeed", "uTurb", "uA", "uB", "uC"].forEach((n) => (uni[n] = gl.getUniformLocation(prog, n)));
    mode = "webgl";
    try {
      document.body.classList.remove("glsl-fallback");
    } catch {
      /* noop */
    }
    resize();
    raf = requestAnimationFrame(loop);
    applyCssTheme();
    return true;
  }

  return {
    init,
    resize,
    applyCssTheme,
    get mode() {
      return mode;
    },
    stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = null;
    },
  };
}
