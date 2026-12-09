/**
 * NetBypass — puzzle de routage réseau inspiré du Network Bypass de Watch Dogs 2.
 * API publique inchangée : createNetBypassApp(env), getNetBypassState().
 * Sections : constantes · niveaux · logique pure (graphe/flux) · état partagé · application.
 */

/* ═════════ CONSTANTES ═════════ */
const TICK_MS = 100;
const VPN_NEGOTIATION_MS = 1500;
const SVG_NS = "http://www.w3.org/2000/svg";
const VIEWBOX_W = 960;
const VIEWBOX_H = 470;
const TIMER_RING_RADIUS = 35;
const TIMER_RING_LENGTH = 2 * Math.PI * TIMER_RING_RADIUS;
const STUB_LENGTH = 26;
const DIR = { N: 1, E: 2, S: 4, W: 8 };
const ARM_VECTOR = { 1: [0, -1], 2: [1, 0], 4: [0, 1], 8: [-1, 0] };
const BASE_ACCESS = Object.freeze({ 10: true, 20: false, 30: false, 50: true });
const SYMBOLS = { SOURCE: "⌘", SWITCH: "▦", ROUTER: "◇", FIREWALL: "▣", TARGET: "▤" };
const STYLE_ID = "nb-puzzle-style";

/* ═════════ NIVEAUX ═════════
 * Nœud : [id, type, x, y, meta]. Les arêtes sont alignées sur les axes : la direction
 * de chaque arête définit la forme solution du nœud (END / L / I / T / X).
 * meta : vlan, vlans, acl, service, vpn, lock (multi-entrées), timer (secondes).
 */
const LEVELS = [
  {
    name: "RECONNAISSANCE LAN", mission: "Atteindre le serveur DHCP et récupérer un bail valide.",
    terms: "DHCP · VLAN 10 · Passerelle", ttl: 90, goal: 3,
    nodes: [
      ["LAPTOP", "SOURCE", 70, 190, { ip: "192.168.1.10", vlan: 10 }],
      ["SW-01", "SWITCH", 230, 190, { vlan: 10 }],
      ["RTR-GW", "ROUTER", 390, 190, { vlan: 10, gateway: true }],
      ["DHCP-01", "TARGET", 560, 190, { vlan: 10, service: "dhcp" }],
      ["FW-EDGE", "FIREWALL", 390, 330, { vlan: 10, acl: ["dhcp"] }],
      ["NAS-01", "TARGET", 560, 330, { vlan: 10, service: "nas" }],
    ],
    edges: [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5]],
    dhcpLease: { ip: "192.168.1.100", mask: "255.255.255.0", gw: "192.168.1.1", dns: "8.8.8.8", valid: true },
  },
  {
    name: "SEGMENTATION VLAN", mission: "Traverser le routeur inter-VLAN et atteindre le serveur applicatif.",
    terms: "802.1Q · VLAN 20 · ACL", ttl: 100, goal: 4,
    nodes: [
      ["LAPTOP", "SOURCE", 70, 250, { ip: "10.0.10.5", vlan: 10 }],
      ["SW-CORE", "SWITCH", 220, 250, { vlan: 10, timer: 12 }],
      ["RTR-L3", "ROUTER", 390, 250, { vlan: 10, gateway: true, vlans: [10, 20] }],
      ["FW-ACL", "FIREWALL", 390, 120, { vlan: 20, acl: ["http", "https"] }],
      ["APP-01", "TARGET", 560, 120, { vlan: 20, service: "app", ip: "10.0.20.10" }],
      ["DB-01", "TARGET", 560, 380, { vlan: 20, service: "db", ip: "10.0.20.20" }],
      ["SW-DB", "SWITCH", 390, 380, { vlan: 20 }],
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 6], [6, 5]],
    vlanConfig: { sourceVlan: 10, targetVlan: 20, allowedPorts: [80, 443] },
  },
  {
    name: "ZONE DMZ / VPN", mission: "Contourner le filtrage, établir le tunnel VPN et exfiltrer les données.",
    terms: "VPN · TTL · ACL · DMZ", ttl: 120, goal: 5,
    nodes: [
      ["FIELD-KIT", "SOURCE", 70, 250, { ip: "192.168.50.5", vlan: 50 }],
      ["AP-ROGUE", "SWITCH", 220, 250, { vlan: 50 }],
      ["VPN-GW", "ROUTER", 390, 250, { vlan: 50, gateway: true, vpn: true, vlans: [50, 30] }],
      ["FW-DMZ", "FIREWALL", 390, 120, { vlan: 30, acl: ["vpn", "ssh"] }],
      ["BASTION", "SWITCH", 560, 120, { vlan: 30, timer: 10 }],
      ["SRV-DATA", "TARGET", 720, 120, { vlan: 30, service: "data", ip: "10.10.30.10", lock: true }],
      ["IDS-SENSOR", "FIREWALL", 390, 380, { vlan: 30, acl: ["ids"] }],
      ["SW-MON", "SWITCH", 560, 380, { vlan: 30 }],
      ["RELAY-B", "SWITCH", 720, 380, { vlan: 30 }],
      ["RELAY-C", "SWITCH", 720, 250, { vlan: 30 }],
    ],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [6, 7], [7, 8], [8, 9], [9, 5]],
    vpnConfig: { tunnelEstablished: false, endpoints: ["FIELD-KIT", "VPN-GW"], key: "AES-256" },
  },
];

/* ═════════ LOGIQUE PURE (graphe / flux) ═════════ */
const rotateMask = (mask, turns) => {
  let m = mask;
  for (let i = 0; i < (turns & 3); i++) m = ((m << 1) | (m >> 3)) & 15;
  return m;
};
const bitCount = m => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1);
const opposite = d => ((d << 2) | (d >> 2)) & 15;
const edgeKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
const openMask = n => rotateMask(n.mask, n.rot);
const cidr = mask => mask.split(".").reduce((s, o) => s + (Number(o) >>> 0).toString(2).replace(/0/g, "").length, 0);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const mulberry32 = seed => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

function directionBetween(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? DIR.E : DIR.W;
  return dy > 0 ? DIR.S : DIR.N;
}

function shapeOf(mask) {
  const count = bitCount(mask);
  if (count === 1) return "END";
  if (count === 3) return "T";
  if (count === 4) return "X";
  return mask === 5 || mask === 10 ? "I" : "L";
}

function buildNodes(def) {
  const nodes = def.nodes.map(([id, type, x, y, meta], index) => ({ ...meta, id, type, x, y, index, rot: 0, mask: 0 }));
  def.edges.forEach(([a, b]) => {
    const d = directionBetween(nodes[a], nodes[b]);
    nodes[a].mask |= d;
    nodes[b].mask |= opposite(d);
  });
  nodes.forEach(n => { n.shape = shapeOf(n.mask); n.needs = n.lock ? bitCount(n.mask) : 0; });
  return nodes;
}

function buildAdjacency(count, edges) {
  const adj = Array.from({ length: count }, () => []);
  edges.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a); });
  return adj;
}

const unsolvedRotations = n => (n.shape === "X" ? [0] : n.shape === "I" ? [1, 3] : [1, 2, 3]);

function pickRotation(n, rnd, avoid = -1) {
  const all = unsolvedRotations(n);
  const pool = all.filter(r => r !== avoid);
  const list = pool.length ? pool : all;
  return list[Math.floor(rnd() * list.length)];
}

function crossingAllowed(from, to, access) {
  if (from.vlan === to.vlan) return true;
  const bridge = [from, to].find(n => n.type === "ROUTER" && n.vlans?.includes(from.vlan) && n.vlans.includes(to.vlan));
  if (!bridge) return false;
  return bridge === to || Boolean(access[to.vlan]);
}

/* Propage le flux depuis la source. Un pare-feu verrouillé reçoit mais n'émet pas ;
 * un nœud `lock` n'est alimenté que lorsque toutes ses entrées le sont ;
 * le tunnel VPN conditionne l'accès au VLAN 30. */
function propagate(nodes, adj, { unlocked, vpnActive }) {
  const access = { ...BASE_ACCESS, 30: Boolean(vpnActive) };
  const source = nodes.findIndex(n => n.type === "SOURCE");
  const reached = new Set([source]), flow = new Map(), fed = new Map(), queue = [source];
  while (queue.length) {
    const a = queue.shift(), from = nodes[a];
    if (from.type === "ROUTER") (from.vlans || []).forEach(v => { if (!(from.vpn && v === 30 && !vpnActive)) access[v] = true; });
    if (from.type === "FIREWALL" && !unlocked.has(a)) continue;
    for (const b of adj[a]) {
      const to = nodes[b], d = directionBetween(from, to);
      if (!(openMask(from) & d) || !(openMask(to) & opposite(d)) || !crossingAllowed(from, to, access)) continue;
      if (!flow.has(edgeKey(a, b))) flow.set(edgeKey(a, b), a);
      if (reached.has(b)) continue;
      if (to.lock) {
        const feeders = fed.get(b) || new Set();
        feeders.add(a);
        fed.set(b, feeders);
        if (feeders.size < to.needs) continue;
      }
      reached.add(b);
      queue.push(b);
    }
  }
  return { reached, flow, fed, access };
}

/* ═════════ ÉTAT PARTAGÉ (contrat public) ═════════ */
const state = { status: "idle", level: 1, moves: 0, ttlRemaining: null, score: 0, completedLevels: [], dhcpLease: null, vpnActive: false, vpnPhase: "inactive", vlanAccess: { ...BASE_ACCESS } };

export function getNetBypassState() {
  return { ...state, completedLevels: [...state.completedLevels], dhcpLease: state.dhcpLease ? { ...state.dhcpLease } : null, vlanAccess: { ...state.vlanAccess } };
}

/* ═════════ RENDU : STYLE & PRIMITIVES SVG ═════════ */
const CSS = `
#nb-network{touch-action:manipulation}
#nb-network .nb-conduit{stroke:#1e3a5f;stroke-width:2;stroke-dasharray:2 6;opacity:.55;pointer-events:none}
#nb-network .nb-arm{fill:none;stroke-width:5;stroke-linecap:round}
#nb-network .nb-arm.off{stroke:#475569}
#nb-network .nb-arm.stub{stroke:#334155;opacity:.7}
#nb-network .nb-arm.on{stroke:#38bdf8;filter:drop-shadow(0 0 4px #38bdf8)}
#nb-network .nb-node.locked .nb-arm.off,#nb-network .nb-node.locked .nb-arm.stub{stroke:#ef4444}
#nb-network .nb-flow{fill:none;stroke:#e0f2fe;stroke-width:2;stroke-linecap:round;stroke-dasharray:6 10;animation:nb-dash .7s linear infinite;pointer-events:none}
@keyframes nb-dash{to{stroke-dashoffset:-16}}
#nb-network .nb-node{cursor:pointer}
#nb-network .nb-node-ring{fill:none;stroke:#334155;stroke-width:2}
#nb-network .nb-node-core{fill:#0b1220;stroke:#475569;stroke-width:2}
#nb-network .nb-node.powered .nb-node-core,#nb-network .nb-node.powered .nb-node-ring{stroke:#38bdf8}
#nb-network .nb-node.locked .nb-node-core,#nb-network .nb-node.locked .nb-node-ring{stroke:#ef4444}
#nb-network .nb-node.timed .nb-node-ring{stroke:#ef4444;stroke-dasharray:4 4}
#nb-network .nb-node.goal .nb-node-core,#nb-network .nb-node.goal .nb-node-ring{stroke:#fb923c}
#nb-network .nb-node.selected .nb-node-core{fill:#12233f}
#nb-network .nb-node.focused .nb-node-ring{stroke:#fff;stroke-width:3}
#nb-network .nb-timer-ring{fill:none;stroke:#ef4444;stroke-width:4;stroke-linecap:round;pointer-events:none}
#nb-network .nb-symbol{fill:#cbd5e1;font-size:20px;pointer-events:none}
#nb-network .nb-label,#nb-network .nb-vlan,#nb-network .nb-lock,#nb-network .nb-goal,#nb-network .nb-vpn,#nb-network .nb-timer{font:11px monospace;paint-order:stroke;stroke:#0b1220;stroke-width:4px;pointer-events:none}
#nb-network .nb-label{fill:#94a3b8}
#nb-network .nb-vlan{fill:#475569;font-size:9px}
#nb-network .nb-lock,#nb-network .nb-timer{fill:#ef4444;font-weight:700}
#nb-network .nb-goal{fill:#fb923c;font-weight:700}
#nb-network .nb-vpn{fill:#38bdf8;font-weight:700}
#nb-network.nb-nethack{background:radial-gradient(circle at 50% 40%,#06204a,#020a1c 75%);filter:saturate(1.3) contrast(1.1)}
#nb-network.nb-nethack .nb-conduit{stroke:#1d4ed8;opacity:.9}
#nb-network.nb-nethack .nb-node-core{fill:#04122b}
#nb-network.nb-nethack .nb-label,#nb-network.nb-nethack .nb-vlan,#nb-network.nb-nethack .nb-symbol{opacity:.55}
#nb-network.nb-nethack .nb-arm.on{filter:drop-shadow(0 0 9px #38bdf8)}
.nb-overlay[hidden]{display:none}
.nb-notice{color:#ef4444;font-weight:700}
.nb-howto{display:block;margin-top:8px;opacity:.7}
.nb-acl button:disabled{opacity:.5;cursor:not-allowed}
`;

function injectStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

function svgEl(tag, attrs, parent, text) {
  const node = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  if (text !== undefined) node.textContent = text;
  parent?.appendChild(node);
  return node;
}

/* ═════════ APPLICATION ═════════ */
export function createNetBypassApp(env) {
  const { Audio, store } = env;
  let body = null, level = 0, nodes = [], adj = [], edges = [];
  let unlocked = new Set(), armed = new Map(), reached = new Set(), flow = new Map(), fed = new Map();
  let status = "idle", moves = 0, score = 0, ttlMs = 0, vpnMs = null;
  let selected = 0, focusedNode = 0, clockId = 0, keyHandler = null;
  let nethack = false, notice = "", attempt = 0, rnd = Math.random;

  const secondsLeft = () => Math.ceil(ttlMs / 1000);
  const sfx = name => Audio?.sfx?.(name);

  const api = {
    selectCell: idx => { if (status === "running" && idx >= 0 && idx < nodes.length) rotate(idx, 1); },
    pause: () => { if (status === "running") { status = "paused"; stopClock(); sync(); draw(); } },
    resume: () => { if (status === "paused") { status = "running"; startClock(); refresh(); } },
    getState: () => ({
      visited: [...reached], unlocked: [...unlocked], rotations: nodes.map(n => n.rot),
      status, level: level + 1, moves, ttlRemaining: secondsLeft(), score,
      completedLevels: [...state.completedLevels],
      dhcpLease: state.dhcpLease ? { ...state.dhcpLease } : null,
      vpnActive: state.vpnActive, vpnPhase: state.vpnPhase, vlanAccess: { ...state.vlanAccess },
    }),
  };

  /* ── Horloge unique : TTL, négociation VPN et nœuds temporisés avancent au même pas,
   *    donc la pause (arrêt de l'intervalle) les fige tous ensemble. */
  function startClock() { stopClock(); clockId = setInterval(tick, TICK_MS); }
  function stopClock() { clearInterval(clockId); clockId = 0; }

  function tick() {
    ttlMs -= TICK_MS;
    let changed = false;
    if (vpnMs !== null && (vpnMs -= TICK_MS) <= 0) {
      vpnMs = null; state.vpnActive = true; state.vpnPhase = "established";
      sfx("success"); changed = true;
    }
    armed.forEach((left, i) => {
      if (left - TICK_MS <= 0) { armed.delete(i); trip(i); changed = true; }
      else armed.set(i, left - TICK_MS);
    });
    if (ttlMs <= 0) { ttlMs = 0; finish(false); return; }
    if (changed) refresh(); else { sync(); paintClock(); }
  }

  /* ── Cycle de vie ── */
  function sync() {
    Object.assign(state, { status, level: level + 1, moves, ttlRemaining: secondsLeft(), score });
  }

  function scrambleNodes() {
    const goal = LEVELS[level].goal;
    const shuffle = () => nodes.forEach(n => { n.rot = n.type === "SOURCE" ? 0 : pickRotation(n, rnd); });
    shuffle();
    for (let guard = 0; guard < 8 && evaluateOnly().reached.has(goal); guard++) shuffle();
  }

  function evaluateOnly() { return propagate(nodes, adj, { unlocked, vpnActive: state.vpnActive }); }

  function reset() {
    stopClock();
    const def = LEVELS[level];
    nodes = buildNodes(def);
    adj = buildAdjacency(nodes.length, def.edges);
    edges = def.edges.map(e => [...e]);
    unlocked = new Set(); armed = new Map(); vpnMs = null; notice = "";
    Object.assign(state, { dhcpLease: null, vpnActive: false, vpnPhase: "inactive", vlanAccess: { ...BASE_ACCESS } });
    attempt++;
    rnd = mulberry32(level * 7919 + attempt * 104729 + 1);
    scrambleNodes();
    status = "idle"; moves = 0; score = 0; ttlMs = def.ttl * 1000; selected = 0; focusedNode = 0;
    evaluate();
    syncLevelUi();
    sync();
    draw();
  }

  function syncLevelUi() {
    if (!body) return;
    body.querySelector("#nb-level-select").value = String(level);
    body.querySelector("#nb-mission").textContent = LEVELS[level].name;
    body.querySelector("#nb-terms").textContent = LEVELS[level].terms;
  }

  function start() {
    if (status === "won" || status === "lost") reset();
    status = "running";
    startClock();
    refresh();
  }

  function finish(win) {
    stopClock(); armed.clear(); vpnMs = null;
    status = win ? "won" : "lost";
    if (win) {
      score = Math.max(100, secondsLeft() * 10 - moves * 5);
      if (!state.completedLevels.includes(level + 1)) state.completedLevels.push(level + 1);
      try { store.set("netbypassProgress", state.completedLevels); } catch {}
      try { store.set("netbypassBest", Math.max(Number(store.get("netbypassBest", 0)) || 0, score)); } catch {}
    }
    sfx(win ? "success" : "error");
    sync(); draw();
  }

  /* ── Évaluation du réseau ── */
  function evaluate() {
    const result = evaluateOnly();
    reached = result.reached; flow = result.flow; fed = result.fed;
    if (status === "running") state.vlanAccess = result.access;
  }

  function applyEffects() {
    const def = LEVELS[level];
    if (def.dhcpLease && !state.dhcpLease && nodes.some(n => n.service === "dhcp" && reached.has(n.index))) {
      state.dhcpLease = { ...def.dhcpLease };
    }
    if (state.vpnPhase === "inactive" && nodes.some(n => n.vpn && reached.has(n.index))) {
      state.vpnPhase = "negotiating";
      vpnMs = VPN_NEGOTIATION_MS;
    }
  }

  function refresh() {
    evaluate();
    if (status === "running") {
      applyEffects();
      if (reached.has(LEVELS[level].goal)) { finish(true); return; }
    }
    sync(); draw();
  }

  /* ── Actions joueur ── */
  function rotate(i, step) {
    const n = nodes[i];
    if (status !== "running" || !n) return;
    selected = i; focusedNode = i; notice = "";
    if (n.shape === "X") { draw(); return; }
    n.rot = (n.rot + step + 4) % 4;
    moves++;
    if (n.timer) armed.set(i, n.timer * 1000);
    sfx("click");
    refresh();
  }

  function trip(i) {
    const n = nodes[i];
    n.rot = pickRotation(n, rnd, n.rot);
    notice = `CIRCUIT RÉINITIALISÉ : ${n.id}`;
    sfx("error");
  }

  function injectAcl() {
    const n = nodes[selected];
    if (status !== "running" || !n || n.type !== "FIREWALL" || unlocked.has(selected) || !reached.has(selected)) return;
    unlocked.add(selected); moves++; notice = "";
    sfx("success");
    refresh();
  }

  function toggleNetHack() {
    nethack = !nethack;
    body?.querySelector("#nb-network")?.classList.toggle("nb-nethack", nethack);
    sfx("click");
  }

  function moveFocus(dx, dy) {
    const cur = nodes[focusedNode];
    let best = null, bestScore = Infinity;
    nodes.forEach(n => {
      if (n.index === focusedNode) return;
      const along = (n.x - cur.x) * dx + (n.y - cur.y) * dy;
      const lateral = Math.abs((n.x - cur.x) * dy - (n.y - cur.y) * dx);
      if (along <= 0 || lateral > along * 1.5) return;
      const score = along + lateral * 2;
      if (score < bestScore) { bestScore = score; best = n.index; }
    });
    if (best !== null) { focusedNode = best; selected = best; draw(); }
  }

  function handleKey(e) {
    if (!body || e.target?.tagName === "SELECT") return;
    const k = e.key;
    if (k === "v" || k === "V") { toggleNetHack(); return; }
    if (status === "idle" || status === "won" || status === "lost") return;
    if (k === "Escape") { e.preventDefault(); if (status === "running") api.pause(); else api.resume(); return; }
    if (status !== "running") return;
    const dirs = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    if (dirs[k]) { e.preventDefault(); moveFocus(...dirs[k]); return; }
    if (k === "Enter" || k === " ") { e.preventDefault(); rotate(focusedNode, e.shiftKey ? -1 : 1); return; }
    if (k === "a" || k === "A") { selected = focusedNode; injectAcl(); }
  }

  /* ── Rendu SVG ── */
  const ringOffset = i => TIMER_RING_LENGTH * (1 - armed.get(i) / (nodes[i].timer * 1000));

  function drawArms(g, n) {
    const mask = openMask(n);
    Object.values(DIR).forEach(d => {
      if (!(mask & d)) return;
      const [vx, vy] = ARM_VECTOR[d];
      const neighbor = adj[n.index].find(m => directionBetween(n, nodes[m]) === d);
      let length = STUB_LENGTH, cls = "nb-arm stub", outward = true, lit = false;
      if (neighbor !== undefined) {
        const m = nodes[neighbor], emitter = flow.get(edgeKey(n.index, neighbor));
        length = Math.hypot(m.x - n.x, m.y - n.y) / 2;
        lit = emitter !== undefined;
        outward = !lit || emitter === n.index;
        cls = lit ? "nb-arm on" : "nb-arm off";
      }
      const line = outward ? { x1: 0, y1: 0, x2: vx * length, y2: vy * length } : { x1: vx * length, y1: vy * length, x2: 0, y2: 0 };
      svgEl("line", { ...line, class: cls }, g);
      if (lit) svgEl("line", { ...line, class: "nb-flow" }, g);
    });
  }

  function nodeClasses(n) {
    const i = n.index, cls = ["nb-node", n.type.toLowerCase()];
    if (reached.has(i)) cls.push("powered");
    if (n.type === "FIREWALL" && !unlocked.has(i)) cls.push("locked");
    if (n.timer) cls.push("timed");
    if (i === LEVELS[level].goal) cls.push("goal");
    if (selected === i) cls.push("selected");
    if (focusedNode === i && status === "running") cls.push("focused");
    return cls.join(" ");
  }

  function drawNodeLabels(g, n) {
    const i = n.index, center = { "text-anchor": "middle" };
    svgEl("text", { y: 7, ...center, class: "nb-symbol" }, g, SYMBOLS[n.type]);
    svgEl("text", { y: 49, ...center, class: "nb-label" }, g, n.id);
    if (n.vlan) svgEl("text", { y: 75, ...center, class: "nb-vlan" }, g, "VLAN " + n.vlan);
    if (n.type === "FIREWALL" && !unlocked.has(i)) svgEl("text", { y: -37, ...center, class: "nb-lock" }, g, "LOCKED");
    if (i === LEVELS[level].goal) {
      const count = reached.has(i) ? n.needs : fed.get(i)?.size || 0;
      svgEl("text", { y: -39, ...center, class: "nb-goal" }, g, n.lock ? `OBJECTIF ${count}/${n.needs}` : "OBJECTIF");
    }
    if (n.vpn && state.vpnPhase !== "inactive") svgEl("text", { y: -55, ...center, class: "nb-vpn" }, g, state.vpnActive ? "VPN ✓" : "VPN …");
    if (n.timer) {
      const label = armed.has(i) ? `⏱ ${Math.ceil(armed.get(i) / 1000)}s` : `⏱ ${n.timer}s`;
      svgEl("text", { y: -37, ...center, class: "nb-timer", "data-timer": i }, g, label);
    }
  }

  function drawNode(svg, n) {
    const g = svgEl("g", { class: nodeClasses(n), transform: `translate(${n.x} ${n.y})`, role: "button", "aria-label": n.id, "data-i": n.index }, svg);
    drawArms(g, n);
    svgEl("circle", { r: 29, class: "nb-node-ring" }, g);
    svgEl("circle", { r: 23, class: "nb-node-core" }, g);
    if (armed.has(n.index)) {
      svgEl("circle", { r: TIMER_RING_RADIUS, class: "nb-timer-ring", transform: "rotate(-90)", "stroke-dasharray": TIMER_RING_LENGTH, "stroke-dashoffset": ringOffset(n.index), "data-ring": n.index }, g);
    }
    drawNodeLabels(g, n);
  }

  function draw() {
    if (!body) return;
    const svg = body.querySelector("#nb-network");
    svg.innerHTML = "";
    svg.classList.toggle("nb-nethack", nethack);
    edges.forEach(([a, b]) => svgEl("line", { x1: nodes[a].x, y1: nodes[a].y, x2: nodes[b].x, y2: nodes[b].y, class: "nb-conduit" }, svg));
    nodes.forEach(n => drawNode(svg, n));
    paintHud();
  }

  /* ── HUD ── */
  function vpnStatusHtml() {
    if (!LEVELS[level].vpnConfig) return "";
    const negotiating = state.vpnPhase === "negotiating";
    const text = negotiating ? "NÉGOCIATION..." : state.vpnActive ? "TUNNEL ÉTABLI" : "TUNNEL INACTIF";
    const cls = negotiating ? "negotiating" : state.vpnActive ? "active" : "";
    return `<div class="nb-vpn-status ${cls}"><b>VPN: ${text}</b></div>`;
  }

  function aclHtml(n) {
    if (!n || n.type !== "FIREWALL" || unlocked.has(selected)) return "";
    const live = reached.has(selected);
    const rule = esc((n.acl || []).join(", ").toUpperCase());
    return `<div class="nb-acl"><b>FIREWALL ${esc(n.id)} — ACL ACTIVE</b><p>Règle détectée : autoriser ${rule} depuis le VLAN d'administration.</p><button type="button" id="nb-unlock"${live ? "" : " disabled"}>${live ? "INJECTER LA RÈGLE ACL" : "SIGNAL ABSENT"}</button></div>`;
  }

  function dhcpHtml(lease) {
    if (!lease) return "";
    return `<div class="nb-dhcp"><b>BAIL DHCP OBTENU</b><p>IP: ${esc(lease.ip)}/${cidr(lease.mask)}<br>GW: ${esc(lease.gw)}<br>DNS: ${esc(lease.dns)}</p></div>`;
  }

  function noticeHtml() {
    if (!notice) return "";
    return `<div class="nb-notice">${esc(notice)}</div>`;
  }

  function vlanAccessHtml() {
    const vlans = Object.entries(state.vlanAccess).filter(([, ok]) => ok).map(([v]) => v).join(", ");
    return `<div class="nb-vlan-access"><b>VLAN ACCESSIBLES:</b> ${vlans}</div>`;
  }

  function buildActionPanel() {
    return [
      noticeHtml(),
      dhcpHtml(state.dhcpLease),
      vpnStatusHtml(),
      vlanAccessHtml(),
      aclHtml(nodes[selected]),
    ].filter(Boolean).join("");
  }

  function updateOverlay() {
    const overlay = body.querySelector("#nb-overlay"), def = LEVELS[level];
    const lastLevel = level >= LEVELS.length - 1;
    overlay.hidden = status === "running";
    overlay.querySelector("h3").textContent = { won: "ACCÈS OBTENU", lost: "SESSION EXPIRÉE", paused: "SESSION EN PAUSE" }[status] || "PROFILER // RÉSEAU CIBLE";
    overlay.querySelector("p").textContent = status === "won" ? "Objectif compromis. " + def.terms : status === "lost" ? "Le TTL de la session est arrivé à expiration." : status === "paused" ? "Flux gelé : TTL, tunnel VPN et minuteries suspendus." : def.mission;
    overlay.querySelector("button").textContent = { idle: "LANCER L'INTRUSION", paused: "REPRENDRE", lost: "REJOUER", won: lastLevel ? "REJOUER" : "OPÉRATION SUIVANTE" }[status];
  }

  function paintHud() {
    if (!body) return;
    const $ = s => body.querySelector(s);
    $("#nb-moves").textContent = String(moves);
    $("#nb-score").textContent = String(score);
    $("#nb-progress").textContent = `${reached.size} / ${nodes.length}`;
    paintClock();
    $("#nb-action").innerHTML = buildActionPanel();
    updateOverlay();
  }

  function paintClock() {
    if (!body) return;
    body.querySelector("#nb-time").textContent = secondsLeft() + "s";
    armed.forEach((left, i) => {
      body.querySelector(`[data-ring="${i}"]`)?.setAttribute("stroke-dashoffset", ringOffset(i));
      const label = body.querySelector(`[data-timer="${i}"]`);
      if (label) label.textContent = `⏱ ${Math.ceil(left / 1000)}s`;
    });
  }

  /* ── Montage ── */
  function bindInputs() {
    const svg = body.querySelector("#nb-network");
    const nodeIndex = e => { const g = e.target.closest?.("[data-i]"); return g ? Number(g.getAttribute("data-i")) : null; };
    svg.addEventListener("click", e => { const i = nodeIndex(e); if (i !== null) rotate(i, e.shiftKey ? -1 : 1); });
    svg.addEventListener("contextmenu", e => { e.preventDefault(); const i = nodeIndex(e); if (i !== null) rotate(i, -1); });
    body.querySelector("#nb-action").addEventListener("click", e => { if (e.target.closest?.("#nb-unlock")) injectAcl(); });
    body.querySelector("#nb-overlay button").addEventListener("click", onOverlayClick);
    body.querySelector("#nb-level-select").addEventListener("change", onLevelChange);
    keyHandler = handleKey;
    document.addEventListener("keydown", keyHandler);
  }

  function onOverlayClick() {
    if (status === "paused") { api.resume(); return; }
    if (status === "won" && level < LEVELS.length - 1) level++;
    if (status === "running") reset();
    start();
  }

  function onLevelChange(e) { level = Number(e.target.value) || 0; reset(); }

  function buildHtml() {
    return `<section class="nb-game">
      <header class="nb-header">
        <div class="nb-brand">ctOS <span>PROFILER</span><small>REMOTE NETWORK ACCESS // WATCHDOGS_PROTOCOL</small></div>
        <div class="nb-stats">
          <div class="nb-level-pick"><label>OPÉRATION</label><select id="nb-level-select" aria-label="Choisir le niveau"><option value="0">01 · LAN / DHCP</option><option value="1">02 · VLAN / ACL</option><option value="2">03 · DMZ / VPN</option></select></div>
          <div><label>SESSION TTL</label><b id="nb-time">90s</b></div>
          <div><label>ACTIONS</label><b id="nb-moves">0</b></div>
          <div><label>ALIMENTÉS</label><b id="nb-progress">1 / 6</b></div>
          <div><label>SCORE</label><b id="nb-score">0</b></div>
        </div>
      </header>
      <div class="nb-mission"><span>MISSION ACTIVE</span><b id="nb-mission">${esc(LEVELS[level].name)}</b><small id="nb-terms">${esc(LEVELS[level].terms)}</small></div>
      <div class="nb-map-wrap"><div class="nb-map-label">NETWORK TOPOLOGY / LIVE SIGNAL TRACE</div><svg id="nb-network" viewBox="0 0 ${VIEWBOX_W} ${VIEWBOX_H}" role="group" aria-label="Carte interactive du réseau"></svg><div class="nb-action" id="nb-action"></div><div class="nb-overlay" id="nb-overlay"><div><small>DEDSEC // ACCESS CONSOLE</small><h3>PROFILER // RÉSEAU CIBLE</h3><p>${esc(LEVELS[level].mission)}</p><small class="nb-howto">CLIC : PIVOTER · MAJ+CLIC / CLIC DROIT : SENS INVERSE · V : VUE NETHACK</small><button type="button">LANCER L'INTRUSION</button></div></div></div>
      <footer class="nb-footer"><span>FLÈCHES : NAVIGATION NŒUDS</span><span>ENTRÉE/ESPACE : PIVOTER (MAJ : INVERSE)</span><span>A : INJECTER ACL</span><span>V : VUE NETHACK</span><span>ESC : PAUSE</span></footer></section>`;
  }

  function render(el) {
    body = el;
    injectStyle();
    body.innerHTML = buildHtml();
    bindInputs();
    reset();
    return () => {
      stopClock();
      document.removeEventListener("keydown", keyHandler);
      body = null;
    };
  }

  return {
    icon: "netbypass", color: "linear-gradient(135deg,#06b6d4,#0891b2)", w: 850, h: 680, render,
    applyOptions: opts => { if (opts?.level) { level = Math.max(0, Math.min(LEVELS.length - 1, Number(opts.level) - 1)); if (body) reset(); } },
    api,
  };
}
