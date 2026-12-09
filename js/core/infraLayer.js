/**
 * js/core/infraLayer.js — Couche Three.js : schéma d'infra animé (hub, nœuds, liens, flux).
 * Se superpose à #bg-canvas (fond transparent). Couleurs = thème courant, pulsation = bass.
 * Contrat : createInfraLayer(opts) → { init, resize, stop, destroy, mode }.
 */
import {
  WebGLRenderer, Scene, OrthographicCamera, Group, Mesh, LineSegments, Line, Points, Sprite,
  BoxGeometry, EdgesGeometry, TorusGeometry, BufferGeometry, Float32BufferAttribute,
  MeshBasicMaterial, LineBasicMaterial, PointsMaterial, SpriteMaterial,
  CanvasTexture, QuadraticBezierCurve3, Vector3, Color, AdditiveBlending, DoubleSide, SRGBColorSpace,
} from "../vendor/three.min.js";

const VIEW_H = 20; // Hauteur du monde visible (unités) ; la largeur s'ajuste au ratio
const TOP_PX = 52;
const BOTTOM_PX = 96;
const BBOX_W = 35;
const BBOX_H = 15.8;
const BBOX_CX = 0;
const BBOX_CY = -1.6;
const SIZE = 0.9;
const FADE = 0.48;

const PARTICLES_PER_LINK = 6;

// Fonts système (pas de webfonts chargées)
const MONO = "ui-monospace, 'Cascadia Mono', 'Segoe UI Mono', Menlo, Consolas, monospace";
const SANS = "system-ui, 'Segoe UI', sans-serif";

// Couleurs fixes par grappe définies selon l'identité visuelle de l'image
const COLORS = {
  agents: "#49ff82", // Vert émeraude
  api: "#00f5ff",    // Cyan électrique
  infra: "#ff9f1a"   // Orange ambré
};

// Topologie originale inchangée
const CLUSTERS = [
  {
    id: "agents",
    label: "AGENTS",
    sub: "MCP · OpenCode",
    color: COLORS.agents,
    at: [-8.5, 0.4],
    anchor: new Vector3(-1.9, 0.4, 0),
    nodes: [
      { name: "Claude", pos: [-14.5, 5.8], icon: "spark", role: "agent MCP" },
      { name: "OpenCode", pos: [-15, 0.4], icon: "code", role: "agent de code" },
      { name: "Ollama", pos: [-14.5, -5], icon: "llama", role: "LLM local" }
    ]
  },
  {
    id: "api",
    label: "API",
    sub: "REST · FastAPI",
    color: COLORS.api,
    at: [8.5, 0.4],
    anchor: new Vector3(1.9, 0.4, 0),
    nodes: [
      { name: "RAG", pos: [14.5, 5.8], icon: "search", role: "recherche vectorielle" },
      { name: "Open WebUI", pos: [15, 0.4], icon: "ui", role: "interface de chat" },
      { name: "Maieutik", pos: [14.5, -5], icon: "nodes", role: "code Rust via LLM" }
    ]
  },
  {
    id: "infra",
    label: "INFRA LOCALE",
    sub: "bare-metal",
    color: COLORS.infra,
    at: [0, -5.6],
    anchor: new Vector3(0, -1.3, 0),
    nodes: [
      { name: "Proxmox", pos: [-6.5, -9], icon: "rack", role: "hyperviseur" },
      { name: "BC-250", pos: [0, -9], icon: "storage", role: "AMD · bare-metal" },
      { name: "Xeon + RTX", pos: [6.5, -9], icon: "cpu", role: "calcul GPU" }
    ]
  }
];

const NODE_LINK_PULL = 0.92;

// Helper roundRect avec fallback (Safari < 16)
function rr(g, x, y, w, h, r) {
  g.beginPath();
  if (typeof g.roundRect === "function") { g.roundRect(x, y, w, h, r); return; }
  const rad = Math.min(r, w / 2, h / 2);
  g.moveTo(x + rad, y);
  g.arcTo(x + w, y, x + w, y + h, rad);
  g.arcTo(x + w, y + h, x, y + h, rad);
  g.arcTo(x, y + h, x, y, rad);
  g.arcTo(x, y, x + w, y, rad);
  g.closePath();
}

// Fonction pour dessiner les icônes vectorielles en Canvas 2D pur (sans police d'icônes)
export function drawIcon(g, type, x, y, size, color) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = 2.2;
  g.lineCap = "round";
  g.lineJoin = "round";

  if (type === "spark") {
    // Claude : étoile d'IA stylisée
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? size : size * 0.45;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
      g.stroke();
    }
  } else if (type === "code") {
    // OpenCode : balises de code < >
    const h = size * 0.7;
    g.beginPath();
    g.moveTo(x - 3, y - h); g.lineTo(x - size, y); g.lineTo(x - 3, y + h);
    g.moveTo(x + 3, y - h); g.lineTo(x + size, y); g.lineTo(x + 3, y + h);
    g.stroke();
  } else if (type === "llama") {
    // Ollama : tête stylisée d'animal / lama géométrique
    g.beginPath();
    g.moveTo(x - 5, y + 4); g.lineTo(x - 5, y - 1); g.lineTo(x - 7, y - 7);
    g.lineTo(x - 4, y - 7); g.lineTo(x - 2, y - 2); g.lineTo(x + 2, y - 2);
    g.lineTo(x + 5, y - 7); g.lineTo(x + 7, y - 7); g.lineTo(x + 5, y - 1);
    g.lineTo(x + 5, y + 4); g.closePath();
    g.stroke();
    g.beginPath();
    g.arc(x, y + 1, 1.5, 0, Math.PI * 2);
    g.fillStyle = color;
    g.fill();
  } else if (type === "search") {
    // RAG : loupe de recherche
    g.beginPath();
    g.arc(x - 2, y - 2, size * 0.55, 0, Math.PI * 2);
    g.moveTo(x + 1.5, y + 1.5);
    g.lineTo(x + size * 0.9, y + size * 0.9);
    g.stroke();
  } else if (type === "ui") {
    // Open WebUI : fenêtre d'interface
    rr(g, x - size, y - size * 0.8, size * 2, size * 1.6, 2);
    g.stroke();
    g.beginPath();
    g.moveTo(x - size, y - size * 0.2);
    g.lineTo(x + size, y - size * 0.2);
    g.moveTo(x - size * 0.4, y + size * 0.3);
    g.lineTo(x + size * 0.4, y + size * 0.3);
    g.stroke();
  } else if (type === "nodes") {
    // Maieutik : graphe de nœuds interconnectés
    const r = 2.5;
    const pts = [[x - 6, y + 4], [x + 5, y + 3], [x - 1, y - 5], [x + 4, y - 4]];
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]); g.lineTo(pts[2][0], pts[2][1]);
    g.moveTo(pts[1][0], pts[1][1]); g.lineTo(pts[2][0], pts[2][1]);
    g.moveTo(pts[0][0], pts[0][1]); g.lineTo(pts[1][0], pts[1][1]);
    g.moveTo(pts[2][0], pts[2][1]); g.lineTo(pts[3][0], pts[3][1]);
    g.stroke();
    pts.forEach(p => {
      g.beginPath(); g.arc(p[0], p[1], r, 0, Math.PI * 2);
      g.fillStyle = "#0c101a"; g.fill(); g.stroke();
    });
  } else if (type === "rack") {
    // Proxmox : serveur rack empilé
    const w = size * 1.1, h = 3.5;
    for (let i = -1; i <= 1; i++) {
      const cy = y + i * 4.5;
      rr(g, x - w, cy - h / 2, w * 2, h, 1.5); g.stroke();
      g.beginPath(); g.arc(x - w + 3, cy, 1, 0, Math.PI * 2); g.fillStyle = color; g.fill();
    }
  } else if (type === "storage") {
    // BC-250 : disques / base de données
    const rx = size * 1.0, ry = 2.2;
    for (let i = -1; i <= 1; i++) {
      const cy = y + i * 4;
      g.beginPath();
      g.ellipse(x, cy, rx, ry, 0, 0, Math.PI * 2);
      g.stroke();
      if (i < 1) {
        g.beginPath();
        g.ellipse(x, cy, rx, ry, 0, 0, Math.PI);
        g.lineTo(x - rx, cy + 4);
        g.ellipse(x, cy + 4, rx, ry, 0, Math.PI, 0, true);
        g.lineTo(x + rx, cy);
        g.stroke();
      }
    }
  } else if (type === "cpu") {
    // Xeon + RTX : puce électronique
    const s = size * 0.9;
    rr(g, x - s, y - s, s * 2, s * 2, 2); g.stroke();
    rr(g, x - s * 0.5, y - s * 0.5, s, s, 1); g.stroke();
    const pins = [-s, -s * 0.4, 0, s * 0.4, s];
    pins.forEach(p => {
      g.beginPath(); g.moveTo(x + p, y - s); g.lineTo(x + p, y - s - 2); g.stroke();
      g.beginPath(); g.moveTo(x + p, y + s); g.lineTo(x + p, y + s + 2); g.stroke();
      g.beginPath(); g.moveTo(x - s, y + p); g.lineTo(x - s - 2, y + p); g.stroke();
      g.beginPath(); g.moveTo(x + s, y + p); g.lineTo(x + s + 2, y + p); g.stroke();
    });
  }
  g.restore();
}

// Générateur de textures Canvas pour les étiquettes avec icônes vectorielles
function pillTexture(text, sub, accentColor, iconType, isCluster = false, role = null) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = isCluster ? 112 : 92;
  const g = c.getContext("2d");

  // Fond translucide
  g.fillStyle = "rgba(10, 16, 26, 0.44)";
  g.strokeStyle = accentColor;
  g.lineWidth = isCluster ? 2.5 : 2.0;

  rr(g, 4, 4, c.width - 8, c.height - 8, isCluster ? 12 : 10);
  g.fill();
  g.stroke();

  // Accentuation lumineuse au coin supérieur gauche
  const gradHighlight = g.createLinearGradient(0, 0, c.width, 0);
  gradHighlight.addColorStop(0, accentColor);
  gradHighlight.addColorStop(0.35, "rgba(255, 255, 255, 0.15)");
  gradHighlight.addColorStop(1, "rgba(255, 255, 255, 0.02)");
  g.strokeStyle = gradHighlight;
  g.lineWidth = 1.2;
  g.stroke();

  // Dessin de l'icône
  let textX = 36;
  if (iconType) {
    drawIcon(g, iconType, 42, c.height / 2, 14, accentColor);
    textX = 76;
  }

  // Textes
  g.fillStyle = "#ffffff";
  g.textAlign = "left";
  g.textBaseline = "middle";

  if (isCluster) {
    g.font = "bold 26px " + MONO;
    g.letterSpacing = "1px";
    g.fillText(text, textX, 36);
    g.fillStyle = "#94a3b8";
    g.font = "18px " + MONO;
    g.fillText(sub, textX, 72);
  } else if (sub) {
    // Cas étiquette centrale
    g.font = "bold 24px " + MONO;
    g.fillText(text, textX, 30);
    g.fillStyle = "#94a3b8";
    g.font = "18px " + MONO;
    g.fillText(sub, textX, 60);
  } else {
    // Nœud standard
    g.font = "bold 26px " + SANS;
    g.fillText(text, textX, 30);
    g.fillStyle = "#94a3b8";
    g.font = "18px " + MONO;
    g.fillText(role || "", textX, 58);
  }

  const tex = new CanvasTexture(c);
  tex.anisotropy = 4;
  tex.colorSpace = SRGBColorSpace;
  return { tex, ratio: c.width / c.height };
}

// Générateur de texture de halo lumineux (blanc pur, teinté par thème via material.color)
function createGlowTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.55)");
  grad.addColorStop(0.6, "rgba(255,255,255,0.12)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

// Construction géométrique de l'icosaèdre à la main (12 sommets, 20 faces)
function createIcosahedronWireframe() {
  const t = (1 + Math.sqrt(5)) / 2;
  const rawVertices = [
    -1,  t,  0,   1,  t,  0,  -1, -t,  0,   1, -t,  0,
     0, -1,  t,   0,  1,  t,   0, -1, -t,   0,  1, -t,
     t,  0, -1,   t,  0,  1,  -t,  0, -1,  -t,  0,  1
  ];
  const length = Math.sqrt(1 + t * t);
  const vertices = rawVertices.map(coord => coord / length);

  const indices = [
    0, 11, 5,  0, 5, 1,   0, 1, 7,   0, 7, 10,  0, 10, 11,
    1, 5, 9,   5, 11, 4,  11, 10, 2, 10, 7, 6,   7, 1, 8,
    3, 9, 4,   3, 4, 2,   3, 2, 6,   3, 6, 8,   3, 8, 9,
    4, 9, 5,   2, 4, 11,  6, 2, 10,  8, 6, 7,   9, 8, 1
  ];

  const geom = new BufferGeometry();
  geom.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geom.setIndex(indices);

  const edges = new EdgesGeometry(geom);
  geom.dispose();
  return edges;
}

export function computeLayout({ w, h }) {
  const W = Math.max(1, w || 1), H = Math.max(1, h || 1);
  const u = VIEW_H / H;
  const freeW = W * u;
  const freeH = Math.max(0, H - TOP_PX - BOTTOM_PX) * u;
  const scale = Math.max(0.05, Math.min(1, freeW / BBOX_W, freeH / BBOX_H) * SIZE);
  return { scale, x: -BBOX_CX * scale, y: ((BOTTOM_PX - TOP_PX) / 2) * u - BBOX_CY * scale };
}

export function createInfraLayer({ canvas, themes = {}, getTheme = () => "nebula", getSettings = () => ({}), bus } = {}) {
  let renderer = null;
  let scene = null;
  let camera = null;
  let unsubscribeBus = null;
  let lastTime = 0;
  let bass = 0;
  let currentBass = 0;
  let mode = "off";
  let themeKey = null;
  let mx = 0;
  let my = 0;
  let hasRenderedReduced = false;
  let lastT = null;
  let frames = 0;
  let unsubscribeSettings = null;

  const disposables = [];
  const track = (o) => { if (o) disposables.push(o); return o; };

  const WHITE = new Color(1, 1, 1);
  const tint = { a: new Color(), b: new Color() };
  let worldGroup, coreGroup, coreWire, coreInner, glowSprite;
  let glowTex = null;
  let orbitalRings = [];
  let links = [];
  let gridLines;

  function buildGrid() {
    const gridGeo = track(new BufferGeometry());
    const gridPos = [];
    const step = 2.0;
    const gridW = 42;
    const gridH = 22;

    for (let x = -gridW / 2; x <= gridW / 2; x += step) {
      gridPos.push(x, -gridH / 2, -1, x, gridH / 2, -1);
    }
    for (let y = -gridH / 2; y <= gridH / 2; y += step) {
      gridPos.push(-gridW / 2, y, -1, gridW / 2, y, -1);
    }

    gridGeo.setAttribute("position", new Float32BufferAttribute(gridPos, 3));
    const gridMat = track(new LineBasicMaterial({
      transparent: true,
      opacity: 0.04,
      blending: AdditiveBlending,
      depthWrite: false
    }));
    gridLines = new LineSegments(gridGeo, gridMat);
    gridLines.renderOrder = 0;
    scene.add(gridLines);
  }

  function addLabel(group, text, sub, x, y, h, accentColor, iconType, isCluster = false, role = null) {
    const { tex, ratio } = pillTexture(text, sub, accentColor, iconType, isCluster, role);
    const mat = track(new SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
      opacity: 0.6
    }));
    const spr = new Sprite(mat);
    spr.scale.set(h * ratio, h, 1);
    spr.position.set(x, y, 0.2);
    spr.renderOrder = 2;
    group.add(spr);
    track(tex);
    return spr;
  }

  function addSLink(group, from, to, bend, clusterColor) {
    const mid = new Vector3(
      (from.x + to.x) / 2,
      (from.y + to.y) / 2 + bend,
      0
    );
    const curve = track(new QuadraticBezierCurve3(from, mid, to));
    const points = curve.getPoints(48);

    const geo = track(new BufferGeometry().setFromPoints(points));
    const lineMat = track(new LineBasicMaterial({
      color: new Color(clusterColor),
      transparent: true,
      opacity: 0.55 * FADE,
      blending: AdditiveBlending,
      depthWrite: false
    }));
    const line = new Line(geo, lineMat);
    group.add(line);

    // Particules de flux
    const pos = new Float32Array(PARTICLES_PER_LINK * 3);
    const pgeo = track(new BufferGeometry());
    pgeo.setAttribute("position", new Float32BufferAttribute(pos, 3));

    const pMat = track(new PointsMaterial({
      color: new Color(clusterColor),
      map: glowTex,
      size: 5,
      sizeAttenuation: false,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      opacity: FADE
    }));

    const pts = new Points(pgeo, pMat);
    group.add(pts);

    links.push({
      curve,
      pgeo,
      offset: Math.random(),
      speed: 0.07 + Math.random() * 0.05,
      line,
      pts
    });
  }

  function build() {
    scene = new Scene();
    links = []; orbitalRings = [];
    camera = new OrthographicCamera(-1, 1, 1, -1, -50, 50);
    camera.position.z = 10;

    worldGroup = new Group();
    scene.add(worldGroup);

    // Grille d'arrière-plan discrète
    buildGrid();

    // Halo d'arrière-plan central (bloom radial)
    glowTex = track(createGlowTexture());
    const glowMat = track(new SpriteMaterial({
      map: glowTex,
      transparent: true,
      blending: AdditiveBlending,
      opacity: 0.38 * FADE,
      depthWrite: false
    }));
    glowSprite = new Sprite(glowMat);
    glowSprite.position.set(0, 0.4, -0.2);
    glowSprite.scale.set(7.5, 7.5, 1);
    glowSprite.renderOrder = 1;
    worldGroup.add(glowSprite);

    // Cœur central en (0, 0.4, 0)
    coreGroup = new Group();
    coreGroup.position.set(0, 0.4, 0);
    worldGroup.add(coreGroup);

    // 1. Icosaèdre wireframe externe
    const wireGeom = track(createIcosahedronWireframe());
    const wireMat = track(new LineBasicMaterial({
      transparent: true,
      opacity: 0.72 * FADE,
      blending: AdditiveBlending
      // linewidth: 1.5 (ignoré par WebGL, conservé pour documentation)
    }));
    coreWire = new LineSegments(wireGeom, wireMat);
    coreWire.scale.setScalar(1.2);
    coreGroup.add(coreWire);

    // 2. Noyau interne vert / transparent
    const innerGeom = track(new BoxGeometry(0.7, 0.7, 0.7)); // Volume interne
    const innerMat = track(new MeshBasicMaterial({
      color: new Color(COLORS.agents),
      transparent: true,
      opacity: 0.16 * FADE,
      blending: AdditiveBlending,
      wireframe: false
    }));
    coreInner = new Mesh(innerGeom, innerMat);
    coreGroup.add(coreInner);

    // 3. Anneaux orbitaux inclinés (cyan, vert, orange)
    const ringsData = [
      { radius: 2.1, color: COLORS.api, rotX: 1.0, rotY: 0.3, speed: 0.25 },
      { radius: 2.4, color: COLORS.agents, rotX: -0.6, rotY: -0.4, speed: -0.20 },
      { radius: 2.7, color: COLORS.infra, rotX: 0.3, rotY: 0.8, speed: 0.35 }
    ];

    ringsData.forEach((rConf, index) => {
      const rGroup = new Group();
      rGroup.rotation.x = rConf.rotX;
      rGroup.rotation.y = rConf.rotY;
      coreGroup.add(rGroup);

      const ringGeom = track(new TorusGeometry(rConf.radius, 0.022, 6, 96));
      const ringMat = track(new MeshBasicMaterial({
        color: new Color(rConf.color),
        transparent: true,
        opacity: 0.45 * FADE,
        side: DoubleSide,
        depthWrite: false,
        blending: AdditiveBlending
      }));
      const torus = new Mesh(ringGeom, ringMat);
      rGroup.add(torus);

      // Satellites lumineux sur l'anneau
      const satellitesCount = 3 + index;
      const sats = [];
      for (let i = 0; i < satellitesCount; i++) {
        const satGeom = track(new BoxGeometry(0.24, 0.24, 0.24));
        const satMat = track(new MeshBasicMaterial({
          color: new Color(rConf.color),
          transparent: true,
          opacity: 0.85 * FADE,
          blending: AdditiveBlending
        }));
        const sat = new Mesh(satGeom, satMat);
        rGroup.add(sat);
        sats.push({ mesh: sat, baseAngle: (i / satellitesCount) * Math.PI * 2, radius: rConf.radius });
      }

      orbitalRings.push({
        group: rGroup,
        speed: rConf.speed,
        satellites: sats
      });
    });

    // 4. Liens et étiquettes par grappe
    CLUSTERS.forEach(cl => {
      const [cx, cy] = cl.at;

      // Étiquette de grappe
      addLabel(worldGroup, cl.label, cl.sub, cx, cy, 1.45, cl.color, null, true);

      // Lien de la grappe vers le point d'ancrage du hub
      const clusterBend = cl.id === "infra" ? 0 : 0.8;
      addSLink(worldGroup, cl.anchor, new Vector3(cx, cy, 0), clusterBend, cl.color);

      // Liens et étiquettes des nœuds
      cl.nodes.forEach(node => {
        const [nx, ny] = node.pos;
        addLabel(worldGroup, node.name, null, nx, ny, 0.95, cl.color, node.icon, false, node.role);
        const bend = cl.id === "infra" ? 0.3 : 0.5;
        addSLink(worldGroup, new Vector3(cx, cy, 0), new Vector3(nx * NODE_LINK_PULL, ny, 0), bend, cl.color);
      });
    });

    // Étiquette centrale "chelmooz.os / AI Engineering · Local AI"
    addLabel(worldGroup, "chelmooz.os", "AI Engineering · Local AI", 0, 3.2, 1.25, "#ffffff", "spark", false);
  }

  function applyTheme() {
    const key = getTheme();
    if (key === themeKey) return;
    themeKey = key;

    const th = themes[key] || themes.nebula || { a: [0.0, 0.96, 1.0], b: [0.28, 1.0, 0.5] };
    tint.a.setRGB(...th.a, SRGBColorSpace);
    tint.b.setRGB(...th.b, SRGBColorSpace);

    // Garde-fou de lisibilité
    tint.a.lerp(WHITE, 0.35);
    tint.b.lerp(WHITE, 0.20);

    // Teinte la grille, le cœur et le halo
    if (gridLines) {
      gridLines.material.color.copy(tint.b);
    }
    if (coreWire) {
      coreWire.material.color.copy(tint.a);
    }
    if (glowSprite) {
      glowSprite.material.color.copy(tint.a);
    }
  }

  function resize() {
    if (!renderer || !canvas) return;
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;

    const isEco = getSettings().perf === "eco";
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isEco ? 1 : 2));
    renderer.setSize(w, h, false);

    const aspect = w / h;
    camera.left = (-VIEW_H * aspect) / 2;
    camera.right = (VIEW_H * aspect) / 2;
    camera.top = VIEW_H / 2;
    camera.bottom = -VIEW_H / 2;
    camera.updateProjectionMatrix();

    const layout = computeLayout({ w, h });
    worldGroup.scale.setScalar(layout.scale);
    worldGroup.position.set(layout.x, layout.y, 0);

    // Ajuster la taille des particules selon l'échelle (clamp 2..6 px)
    const particleSize = Math.min(6, Math.max(2, 5 * layout.scale));
    links.forEach(l => { if (l.pts?.material) l.pts.material.size = particleSize; });

    if (getSettings().animations === "reduced") {
      hasRenderedReduced = false;
      renderStatic();
    }
  }

  function renderStatic() {
    frames++;
    if (renderer && scene) {
      applyTheme();
      renderer.render(scene, camera);
    }
  }

  function renderFrame(now) {
    if (!renderer || !scene) return;
    const t = now / 1000;
    const dt = lastT === null ? 0 : Math.min(0.05, Math.max(0, t - lastT));
    lastT = t;
    frames++;
    currentBass += (bass - currentBass) * 0.12;

    applyTheme();

    // 1. Animation et pulsation du cœur central
    const coreScale = 1 + currentBass * 0.24 + Math.sin(t * 1.8) * 0.02;
    coreGroup.scale.setScalar(coreScale);
    coreWire.rotation.y = t * 0.32;
    coreWire.rotation.x = t * 0.18;
    coreInner.rotation.z = -t * 0.25;

    // 2. Animation des anneaux orbitaux et de leurs satellites
    // Rotation de base = temps absolu (frame-rate independent), modulation bass = dt
    orbitalRings.forEach(r => {
      const baseRotation = t * r.speed * 0.9;
      const bassModulation = r.speed * 0.9 * currentBass * 0.5 * dt;
      r.group.rotation.z = baseRotation + bassModulation;

      r.satellites.forEach(sat => {
        const angle = sat.baseAngle + t * r.speed * 0.45 * (1 + currentBass * 0.5);
        sat.mesh.position.set(Math.cos(angle) * sat.radius, Math.sin(angle) * sat.radius, 0);
        sat.mesh.rotation.set(t * 1.5, t * 1.1, 0);
      });
    });

    // 3. Animation des particules de flux le long des courbes
    links.forEach(l => {
      const posAttr = l.pgeo.attributes.position;
      const pos = posAttr.array;
      const speedFactor = l.speed + currentBass * 0.14;

      for (let i = 0; i < PARTICLES_PER_LINK; i++) {
        const u = (l.offset + i / PARTICLES_PER_LINK + t * speedFactor) % 1;
        const p = l.curve.getPoint(u);
        pos[i * 3] = p.x;
        pos[i * 3 + 1] = p.y;
        pos[i * 3 + 2] = 0.05;
      }
      posAttr.needsUpdate = true;
    });

    // 4. Parallaxe du curseur (rotation amortie)
    worldGroup.rotation.y += (mx * 0.04 - worldGroup.rotation.y) * 0.04;
    worldGroup.rotation.x += (-my * 0.025 - worldGroup.rotation.x) * 0.04;

    renderer.render(scene, camera);
  }

  const onPointerMove = (e) => {
    mx = e.clientX / window.innerWidth - 0.5;
    my = e.clientY / window.innerHeight - 0.5;
  };

  const onWindowResize = () => resize();

  function init() {
    if (!canvas) return false;
    if (renderer) return true;
    try {
      renderer = new WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "low-power"
      });
    } catch {
      mode = "off";
      canvas.style.display = "none";
      return false;
    }

    renderer.setClearColor(0x000000, 0);
    build();
    resize();
    canvas.style.display = "";
    renderStatic();

    window.addEventListener("resize", onWindowResize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    if (bus?.on) {
      unsubscribeBus = bus.on("glsl:frame", (d) => {
        const b = Number(d?.bass);
        bass = Number.isFinite(b) ? Math.min(1, Math.max(0, b)) : 0;
        const now = Number.isFinite(d?.now) ? d.now : performance.now();

        const S = getSettings();
        const isReduced = S.animations === "reduced";
        const isEco = S.perf === "eco";

        if (isReduced) {
          if (!hasRenderedReduced || getTheme() !== themeKey) {
            renderStatic();
            hasRenderedReduced = true;
          }
          return;
        }

        const interval = isEco ? 1000 / 30 : 1000 / 60;
        if (now - lastTime < interval - 1) return;
        lastTime = now;

        if (!document.hidden) {
          renderFrame(now);
        }
      });

      unsubscribeSettings = bus.on("settings", ({ key } = {}) => {
        if (key === "perf") resize();
        if (key === "animations") {
          hasRenderedReduced = false;
          if (getSettings().animations === "reduced") renderStatic();
        }
        if (key === "theme" && getSettings().animations === "reduced") renderStatic();
      });
    }

    mode = "webgl";
    return true;
  }

  function stop() {
    // No-op exigé par le contrat
  }

  function destroy() {
    if (unsubscribeBus) {
      unsubscribeBus();
      unsubscribeBus = null;
    }
    if (unsubscribeSettings) {
      unsubscribeSettings();
      unsubscribeSettings = null;
    }
    window.removeEventListener("resize", onWindowResize);
    window.removeEventListener("pointermove", onPointerMove);

    disposables.forEach(d => {
      if (typeof d.dispose === "function") d.dispose();
    });
    disposables.length = 0;

    if (scene) {
      scene.clear();
      scene = null;
    }
    camera = null;
    worldGroup = coreGroup = coreWire = coreInner = glowSprite = gridLines = null;
    links = [];
    orbitalRings = [];
    glowTex = null;

    themeKey = null;
    hasRenderedReduced = false;
    lastTime = 0;
    lastT = null;
    bass = 0;
    currentBass = 0;

    if (renderer) {
      renderer.dispose();
      renderer = null;
    }
    mode = "off";
  }

  return {
    init,
    resize,
    stop,
    destroy,
    get mode() { return mode; },
    get stats() {
      return {
        mode,
        frames,
        themeKey,
        bass: currentBass,
        links: links.length,
        rings: orbitalRings.length,
        ringAngle: orbitalRings[0]?.group.rotation.z ?? 0,
        gridColor: gridLines?.material.color.getHexString() ?? null,
        disposables: disposables.length
      };
    }
  };
}