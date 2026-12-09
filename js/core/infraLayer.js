/**
 * js/core/infraLayer.js — Couche three.js : schéma d'infra animé (hub, nœuds, liens, flux).
 * Se superpose à #bg-canvas (fond transparent). Couleurs = thème courant, pulsation = bass.
 * Contrat : createInfraLayer(opts) → { init, resize, stop, destroy, mode }.
 * Pilotage du rendu par l'événement bus "glsl:frame" (évite un second rAF).
 */
import {
  WebGLRenderer, Scene, OrthographicCamera, Group, Mesh, LineSegments, Line, Points, Sprite,
  BoxGeometry, EdgesGeometry, TorusGeometry, BufferGeometry, Float32BufferAttribute,
  MeshBasicMaterial, LineBasicMaterial, PointsMaterial, SpriteMaterial,
  CanvasTexture, QuadraticBezierCurve3, Vector3, Color, AdditiveBlending, DoubleSide, SRGBColorSpace,
} from "../vendor/three.min.js";

const VIEW_H = 20;
const PARTICLES_PER_LINK = 6;
const TOP_PX = 52;
const BOTTOM_PX = 96;
const BBOX_W = 35;
const BBOX_H = 15.8;
const BBOX_CX = 0;
const BBOX_CY = -1.6;
const FADE = 0.6;

const CLUSTERS = [
  { id: "agents", label: "AGENTS", sub: "MCP · OpenCode", at: [-8.5, 0.4], nodes: [["Claude", -14.5, 5.8], ["OpenCode", -15, 0.4], ["Ollama", -14.5, -5]] },
  { id: "api", label: "API", sub: "REST · FastAPI", at: [8.5, 0.4], nodes: [["RAG", 14.5, 5.8], ["Open WebUI", 15, 0.4], ["Maieutik", 14.5, -5]] },
  { id: "infra", label: "INFRA LOCALE", sub: "bare-metal", at: [0, -5.6], nodes: [["Proxmox", -6.5, -9], ["BC-250", 0, -9], ["Xeon + RTX", 6.5, -9]] },
];

export function computeLayout({ w, h, rightPx }) {
  const u = VIEW_H / h;
  const freeW = (w - rightPx) * u;
  const freeH = (h - TOP_PX - BOTTOM_PX) * u;
  const scale = Math.min(1, freeW / BBOX_W, freeH / BBOX_H);
  const x = -(rightPx / 2) * u - BBOX_CX * scale;
  const y = ((BOTTOM_PX - TOP_PX) / 2) * u - BBOX_CY * scale;
  return { scale, x, y };
}

function pillTexture(text, sub, accent) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = sub ? 128 : 96;
  const g = c.getContext("2d");
  g.fillStyle = "rgba(14,16,22,.55)";
  g.strokeStyle = accent;
  g.lineWidth = 3;
  g.beginPath(); g.roundRect(4, 4, c.width - 8, c.height - 8, 28); g.fill(); g.stroke();
  g.fillStyle = "#f3f0e6";
  g.textAlign = "center";
  g.font = "600 " + (sub ? 44 : 40) + "px system-ui, sans-serif";
  g.fillText(text, c.width / 2, sub ? 56 : 60);
  if (sub) { g.fillStyle = "#9a9a8f"; g.font = "28px ui-monospace, monospace"; g.fillText(sub, c.width / 2, 98); }
  const tex = new CanvasTexture(c);
  tex.anisotropy = 4;
  tex.colorSpace = SRGBColorSpace;
  return { tex, ratio: c.width / c.height };
}

export function createInfraLayer({ canvas, themes = {}, getTheme = () => "nebula", getSettings = () => ({}), bus } = {}) {
  let renderer = null, scene = null, camera = null, raf = null, last = 0, bass = 0, mode = "off";
  let energy = 0, themeKey = null, mx = 0, my = 0;
  const disposables = [];
  const links = [];
  const tint = { a: new Color(), b: new Color() };
  let hub, ring, satellites = [];
  let offGlslFrame = null;

  const track = (o) => (disposables.push(o), o);

  function addLabel(group, text, sub, x, y, h, accent) {
    const { tex, ratio } = pillTexture(text, sub, accent);
    const spr = new Sprite(track(new SpriteMaterial({ map: tex, transparent: true, depthTest: false, opacity: 0.75 })));
    spr.scale.set(h * ratio, h, 1);
    spr.position.set(x, y, 0);
    spr.renderOrder = 2;
    group.add(spr);
    track(tex);
    return spr;
  }

  function addLink(group, from, to, bend) {
    const mid = new Vector3((from.x + to.x) / 2, (from.y + to.y) / 2 + bend, 0);
    const curve = new QuadraticBezierCurve3(from, mid, to);
    const geo = track(new BufferGeometry().setFromPoints(curve.getPoints(48)));
    const line = new Line(geo, track(new LineBasicMaterial({ transparent: true, opacity: 0.55 * FADE })));
    const pos = new Float32Array(PARTICLES_PER_LINK * 3);
    const pgeo = track(new BufferGeometry());
    pgeo.setAttribute("position", new Float32BufferAttribute(pos, 3));
    const pts = new Points(pgeo, track(new PointsMaterial({ size: 5, sizeAttenuation: false, transparent: true, opacity: FADE, blending: AdditiveBlending, depthWrite: false })));
    group.add(line, pts);
    links.push({ curve, pgeo, offset: Math.random(), speed: 0.08 + Math.random() * 0.06, line, pts });
  }

  function build() {
    scene = new Scene();
    camera = new OrthographicCamera(-1, 1, 1, -1, -50, 50);
    camera.position.z = 10;
    const world = new Group();
    scene.add(world);

    hub = new Group();
    const cube = new Mesh(track(new BoxGeometry(3, 3, 3)), track(new MeshBasicMaterial({ transparent: true, opacity: 0.18 * FADE })));
    const edges = new LineSegments(track(new EdgesGeometry(cube.geometry)), track(new LineBasicMaterial()));
    hub.add(cube, edges);
    ring = new Group();
    ring.add(new Mesh(track(new TorusGeometry(3.8, 0.02, 6, 96)), track(new MeshBasicMaterial({ transparent: true, opacity: 0.4 * FADE, side: DoubleSide }))));
    for (let i = 0; i < 8; i++) {
      const s = new Mesh(track(new BoxGeometry(0.55, 0.55, 0.55)), track(new MeshBasicMaterial({ transparent: true, opacity: 0.8 * FADE })));
      s.userData.angle = (i / 8) * Math.PI * 2;
      satellites.push(s);
      ring.add(s);
    }
    world.add(hub, ring);
    hub.position.set(0, 0.4, 0); ring.position.copy(hub.position);
    ring.rotation.x = 1.0;

    addLabel(world, "chelmooz.os", "AI Engineering · Local AI", 0, 3.2, 1.2, "#d0ed57");

    for (const cl of CLUSTERS) {
      const [cx, cy] = cl.at;
      addLabel(world, cl.label, cl.sub, cx, cy, 1.5, "#d0ed57");
      addLink(world, hub.position, new Vector3(cx, cy, 0), cx === 0 ? 0 : 1.2);
      for (const [name, nx, ny] of cl.nodes) {
        addLabel(world, name, null, nx, ny, 0.95, "#8a8a7a");
        addLink(world, new Vector3(cx, cy, 0), new Vector3(nx * 0.92, ny, 0), 0.8);
      }
    }
    scene.userData.world = world;
  }

  function applyTheme() {
    const key = getTheme();
    if (key === themeKey) return;
    themeKey = key;
    const th = themes[key] || themes.nebula || { a: [0.8, 0.9, 0.3], b: [0.4, 0.9, 0.9] };
    tint.a.setRGB(...th.a, SRGBColorSpace); tint.b.setRGB(...th.b, SRGBColorSpace);
    tint.a.lerp(new Color(1, 1, 1), 0.35); tint.b.lerp(new Color(1, 1, 1), 0.2);
    hub.children[1].material.color.copy(tint.a);
    hub.children[0].material.color.copy(tint.a);
    ring.children[0].material.color.copy(tint.b);
    satellites.forEach((s) => s.material.color.copy(tint.b));
    links.forEach((l) => { l.line.material.color.copy(tint.a); l.pts.material.color.copy(tint.b); });
  }

  function resize() {
    if (!renderer || !canvas) return;
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, getSettings().perf === "eco" ? 1 : 2));
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.left = (-VIEW_H * aspect) / 2; camera.right = (VIEW_H * aspect) / 2;
    camera.top = VIEW_H / 2; camera.bottom = -VIEW_H / 2;
    camera.updateProjectionMatrix();

    const widgetsEl = document.getElementById("widgets");
    const rightPx = (widgetsEl && getComputedStyle(widgetsEl).display !== "none") ? 268 : 0;
    const { scale, x, y } = computeLayout({ w, h, rightPx });
    const world = scene.userData.world;
    world.scale.setScalar(scale);
    world.position.set(x, y, 0);
  }

  function renderFrame(data) {
    const now = data?.now ?? performance.now();
    const eco = getSettings().perf === "eco";
    if (document.hidden || now - last < (eco ? 1000 / 30 : 1000 / 60) - 1) return;
    last = now;
    const t = now / 1000;
    energy = data?.bass ?? energy;
    bass += (energy - bass) * 0.1;
    applyTheme();

    hub.rotation.y = t * 0.35; hub.rotation.x = Math.sin(t * 0.4) * 0.3;
    hub.scale.setScalar(1 + bass * 0.35 + Math.sin(t * 1.6) * 0.02);
    ring.rotation.z = t * 0.2;
    satellites.forEach((s) => {
      const a = s.userData.angle + t * 0.5;
      s.position.set(Math.cos(a) * 3.8, Math.sin(a) * 3.8, 0);
      s.rotation.set(t, t * 0.7, 0);
    });
    for (const l of links) {
      const pos = l.pgeo.attributes.position;
      for (let i = 0; i < PARTICLES_PER_LINK; i++) {
        const u = (l.offset + i / PARTICLES_PER_LINK + t * (l.speed + bass * 0.2)) % 1;
        const p = l.curve.getPoint(u);
        pos.setXYZ(i, p.x, p.y, 0.1);
      }
      pos.needsUpdate = true;
    }
    const world = scene.userData.world;
    world.rotation.y += (mx * 0.08 - world.rotation.y) * 0.04;
    world.rotation.x += (-my * 0.05 - world.rotation.x) * 0.04;
    renderer.render(scene, camera);
  }

  const onMove = (e) => { mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5; };
  const onResize = () => resize();

  function init() {
    if (!canvas) return false;
    try {
      renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      mode = "off";
      canvas.style.display = "none";
      return false;
    }
    if (getSettings().animations === "reduced") {
      renderer.setClearColor(0x000000, 0);
      build();
      resize();
      applyTheme();
      renderer.render(scene, camera);
      mode = "webgl";
      return true;
    }
    renderer.setClearColor(0x000000, 0);
    build();
    resize();
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onMove, { passive: true });
    if (bus?.on) {
      offGlslFrame = bus.on("glsl:frame", renderFrame);
    }
    mode = "webgl";
    return true;
  }

  function stop() {
    // no-op: driven by glsl:frame
  }

  function destroy() {
    stop();
    window.removeEventListener("resize", onResize);
    window.removeEventListener("pointermove", onMove);
    if (offGlslFrame) { offGlslFrame(); offGlslFrame = null; }
    disposables.forEach((d) => d.dispose?.());
    renderer?.dispose();
    renderer = null; mode = "off";
  }

  return { init, resize, stop, destroy, get mode() { return mode; } };
}