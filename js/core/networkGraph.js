/**
 * js/core/networkGraph.js — Moteur réseau pur pour NetBypass (100% sans DOM).
 * Immutabilité des niveaux (LEVELS), BFS déterministe, rotation 90°, TTL, solveur de référence.
 */

// --- Types de nœuds ---
const NODE_TYPES = {
  SOURCE: 'source',
  ROUTER: 'router',
  SWITCH: 'switch',
  FIREWALL: 'firewall',
  TIMED: 'timed',
  TARGET: 'target',
};

// --- Directions / Ports ---
const DIRS = { N: 0, E: 1, S: 2, W: 3 };
const DIR_KEYS = ['N', 'E', 'S', 'W'];
const DIR_VECTORS = {
  N: { dr: -1, dc: 0, opposite: 'S' },
  E: { dr: 0, dc: 1, opposite: 'W' },
  S: { dr: 1, dc: 0, opposite: 'N' },
  W: { dr: 0, dc: -1, opposite: 'E' },
};

// --- Types de jonction (forme) ---
const JUNCTION_TYPES = {
  I: ['N', 'S'],           // droite
  L: ['N', 'E'],           // coude
  T: ['N', 'E', 'S'],      // T
  X: ['N', 'E', 'S', 'W'], // croix
};

// --- États ACL ---
const ACL_STATES = { LOCKED: 'locked', PENDING: 'pending', UNLOCKED: 'unlocked' };

// --- États de jeu ---
const GAME_STATUS = { IDLE: 'idle', RUNNING: 'running', WON: 'won', LOST: 'lost', TIMEOUT: 'timeout' };

// --- Difficultés ---
const DIFFICULTIES = {
  1: { name: 'EASY', label: { fr: 'FACILE', en: 'EASY' } },
  2: { name: 'NORMAL', label: { fr: 'NORMAL', en: 'NORMAL' } },
  3: { name: 'HARD', label: { fr: 'DIFFICILE', en: 'HARD' } },
};

// --- Rotation des ports (90° horaire) ---
function rotatePorts(ports) {
  const rotated = [];
  for (const port of ports) {
    const idx = DIR_KEYS.indexOf(port);
    rotated.push(DIR_KEYS[(idx + 1) % 4]);
  }
  return rotated.sort();
}

// --- Vérification d'égalité de tableaux (ordre indifférent) ---
function arraysEqual(a, b) {
  if (a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

// --- Création d'un nœud ---
function createNode(id, type, row, col, junction = 'I', rotation = 0, acl = null, ttl = null) {
  const basePorts = JUNCTION_TYPES[junction] || JUNCTION_TYPES.I;
  let ports = [...basePorts];
  for (let i = 0; i < rotation; i++) {
    ports = rotatePorts(ports);
  }
  return {
    id,
    type,
    row,
    col,
    junction,
    rotation: rotation % 4,
    basePorts: [...basePorts],
    ports: [...ports],
    acl: acl ? { ...acl, state: ACL_STATES.LOCKED } : null,
    ttl: ttl ? { max: ttl, current: ttl, active: false } : null,
    powered: false,
    connections: [],
  };
}

// --- Clonage profond d'un nœud ---
function cloneNode(node) {
  return {
    ...node,
    ports: [...node.ports],
    basePorts: [...node.basePorts],
    connections: [...node.connections],
    acl: node.acl ? { ...node.acl } : null,
    ttl: node.ttl ? { ...node.ttl } : null,
  };
}

// --- Rotation d'un nœud (90° horaire) ---
function rotateNode(node) {
  const rotated = cloneNode(node);
  rotated.rotation = (rotated.rotation + 1) % 4;
  rotated.ports = rotatePorts(rotated.ports);
  return rotated;
}

// --- Vérification de connexion valide entre deux nœuds ---
function canConnect(nodeA, nodeB, dirFromAtoB) {
  const oppositeDir = DIR_VECTORS[dirFromAtoB].opposite;
  return nodeA.ports.includes(dirFromAtoB) && nodeB.ports.includes(oppositeDir);
}

// --- BFS pour propagation du signal ---
function evaluateGraph(nodes, gridSize) {
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  const powered = new Set();
  const connections = new Map();
  const queue = [];
  const visited = new Set();

  // Trouver la source
  const source = nodes.find(n => n.type === NODE_TYPES.SOURCE);
  if (!source) return { powered, connections };

  // Initialiser
  const sourceClone = nodeMap.get(source.id);
  sourceClone.powered = true;
  powered.add(source.id);
  queue.push(source.id);
  visited.add(source.id);

  while (queue.length > 0) {
    const currentId = queue.shift();
    const current = nodeMap.get(currentId);
    if (!current) continue;

    // Pour chaque port actif
    for (const port of current.ports) {
      const vec = DIR_VECTORS[port];
      const nr = current.row + vec.dr;
      const nc = current.col + vec.dc;

      // Vérifier limites
      if (nr < 0 || nr >= gridSize || nc < 0 || nc >= gridSize) continue;

      // Trouver nœud voisin
      const neighbor = nodes.find(n => n.row === nr && n.col === nc);
      if (!neighbor) continue;

      // Vérifier connexion bidirectionnelle
      if (!canConnect(current, neighbor, DIR_KEYS[DIR_KEYS.indexOf(port)])) continue;

      const neighborId = neighbor.id;

      // Vérifier Firewall/ACL
      if (neighbor.type === NODE_TYPES.FIREWALL && neighbor.acl) {
        if (neighbor.acl.state !== ACL_STATES.UNLOCKED) {
          continue; // bloqué par firewall
        }
      }

      // Enregistrer connexion
      if (!connections.has(current.id)) connections.set(current.id, []);
      if (!connections.has(neighborId)) connections.set(neighborId, []);
      if (!connections.get(current.id).includes(neighbor.id)) {
        connections.get(current.id).push(neighborId);
      }
      if (!connections.get(neighborId).includes(current.id)) {
        connections.get(neighborId).push(current.id);
      }

      // Alimenter le voisin
      if (!powered.has(neighborId)) {
        const neighborClone = nodeMap.get(neighborId); // on modifie via nodeMap
        // On ne modifie pas directement ici, on le fera après
        if (!powered.has(neighborId)) {
          queue.push(neighborId);
          powered.add(neighborId);
        }
      }
    }
  }

  // Construire le résultat
  const poweredNodes = new Set();
  for (const id of powered) {
    poweredNodes.add(id);
  }

  return { powered: poweredNodes, connections };
}

// --- Application de l'alimentation aux nœuds ---
function applyPower(nodes, poweredSet) {
  for (const node of nodes) {
    node.powered = poweredSet.has(node.id);
  }
}

// --- Vérification des conditions ACL ---
function checkACL(node, poweredNodes, allNodes) {
  if (!node.acl || node.acl.state === ACL_STATES.UNLOCKED) return true;

  // Vérifier si les conditions ACL sont satisfaites
  // Pour l'instant, on vérifie si les nœuds requis sont alimentés
  if (node.acl.requires) {
    return node.acl.requires.every(reqId => {
      const reqNode = allNodes.find(n => n.id === reqId);
      return reqNode && reqNode.powered;
    });
  }
  return false;
}

// --- Mise à jour des états ACL ---
function updateACLStates(nodes) {
  const poweredNodes = new Set(nodes.filter(n => n.powered).map(n => n.id));
  
  for (const node of nodes) {
    if (!node.acl || node.acl.state === ACL_STATES.UNLOCKED) continue;
    
    if (node.acl.state === ACL_STATES.LOCKED) {
      // Vérifier si les conditions sont remplies
      if (node.acl.requires) {
        const satisfied = node.acl.requires.every(reqId => poweredNodes.has(reqId));
        if (satisfied) {
          node.acl.state = ACL_STATES.UNLOCKED;
        }
      }
    }
  }
}

// --- Gestion TTL ---
function tickTimer(state, dtMs) {
  if (state.status !== 'running') return { timeout: false };
  
  for (const node of state.nodes) {
    if (node.ttl && node.ttl.active && node.ttl.current > 0) {
      node.ttl.current = Math.max(0, node.ttl.current - dtMs);
      if (node.ttl.current <= 0) {
        node.ttl.current = 0;
        node.ttl.active = false;
        return { timeout: true, nodeId: node.id };
      }
    }
  }
  return { timeout: false };
}

function activateTTL(nodes) {
  for (const node of nodes) {
    if (node.ttl) {
      node.ttl.current = node.ttl.max;
      node.ttl.active = true;
    }
  }
}

function settleGraph(nodes, gridSize) {
  let changed = true;
  for (let i = 0; i < nodes.length && changed; i++) {
    const result = evaluateGraph(nodes, gridSize);
    applyPower(nodes, result.powered);
    changed = updateACLStates(nodes);
  }
  return evaluateGraph(nodes, gridSize);
}

// --- Vérification de victoire ---
function checkWinCondition(state, level) {
  if (state.status !== 'running') return false;
  
  // Trouver la cible
  const target = state.nodes.find(n => n.type === NODE_TYPES.TARGET);
  if (!target || !target.powered) return false;
  
  // Vérifier les ports requis de la cible
  if (level.targetRequires) {
    for (const reqPort of level.targetRequires) {
      if (!target.ports.includes(reqPort)) return false;
    }
  }
  
  // Vérifier ACL si nécessaire
  if (level.aclRequires) {
    for (const req of level.aclRequires) {
      // vérifier que l'ACL est satisfaite
    }
  }
  
  return true;
}

// --- Génération d'un état de niveau ---
function createLevelState(level) {
  return {
    levelId: level.id,
    nodes: level.nodes.map(n => createNode(
      n.id, n.type, n.row, n.col, n.junction, n.rotation || 0, n.acl, n.ttl
    )),
    gridSize: level.gridSize,
    status: 'idle',
    moves: 0,
    startTime: null,
    elapsed: 0,
    timer: 0,
  };
}

// --- Vérification de connectivité bidirectionnelle ---
function checkBidirectionalConnection(nodeA, nodeB) {
  const dirAtoB = getDirection(nodeA, nodeB);
  const dirBtoA = getDirection(nodeB, nodeA);
  return canConnect(nodeA, nodeB, dirAtoB) && canConnect(nodeB, nodeA, dirBtoA);
}

// --- Obtenir la direction entre deux nœuds ---
function getDirection(nodeA, nodeB) {
  if (nodeB.row === nodeA.row - 1 && nodeB.col === nodeA.col) return 'N';
  if (nodeB.row === nodeA.row + 1 && nodeB.col === nodeA.col) return 'S';
  if (nodeB.col === nodeA.col + 1 && nodeB.row === nodeA.row) return 'E';
  if (nodeB.col === nodeA.col - 1 && nodeB.row === nodeA.row) return 'W';
  return null;
}

// --- Vérification de port incompatible ---
function hasIncompatiblePort(nodeA, nodeB) {
  const dir = getDirection(nodeA, nodeB);
  if (!dir) return false;
  const opp = DIR_VECTORS[dir].opposite;
  return nodeA.ports.includes(dir) !== nodeB.ports.includes(opp);
}

// --- Solveur de référence ---
function solveLevel(level, options = {}) {
  const { maxStates = 10000, maxDepth = 50 } = options;
  
  const initialState = createLevelState(level);
  const queue = [{ state: initialState, moves: [] }];
  const visited = new Set();
  let statesExplored = 0;
  
  function hashState(state) {
    return state.nodes.map(n => `${n.id}:${n.rotation}:${n.powered}`).join('|');
  }
  
  while (queue.length > 0 && statesExplored < maxStates) {
    const { state, moves } = queue.shift();
    const hash = hashState(state);
    
    if (visited.has(hash)) continue;
    visited.add(hash);
    statesExplored++;
    
    if (moves.length > maxDepth) continue;
    
    // Évaluer l'état courant
    const evalResult = evaluateGraph(state.nodes, state.gridSize);
    applyPower(state.nodes, evalResult.powered);
    updateACLStates(state.nodes);
    
    if (checkWinCondition({ ...initialState, nodes: initialState.nodes, status: 'running' }, level)) {
      return {
        solvable: true,
        solution: moves,
        rotationsRequired: moves.length,
        estimatedMoves: moves.length,
      };
    }
    
    if (moves.length >= maxDepth) continue;
    
    // Essayer toutes les rotations possibles
    for (const node of state.nodes) {
      if (node.type === NODE_TYPES.SOURCE || node.type === NODE_TYPES.TARGET) continue;
      
      const newState = JSON.parse(JSON.stringify(state));
      const nodeIdx = newState.nodes.findIndex(n => n.id === node.id);
      if (nodeIdx === -1) continue;
      
      newState.nodes[nodeIdx] = rotateNode(newState.nodes[nodeIdx]);
      newState.moves = state.moves + 1;
      
      queue.push({ state: newState, moves: [...moves, { nodeId: node.id, rotation: newState.nodes[nodeIdx].rotation }] });
    }
  }
  
  return {
    solvable: false,
    solution: null,
    rotationsRequired: 0,
    estimatedMoves: 0,
    limitReached: statesExplored >= 10000,
  };
}

// --- Niveaux prédéfinis ---
const LEVELS = [
  // Niveau 1 — LAN & DHCP
  {
    id: 1,
    name: { fr: 'LAN & DHCP', en: 'LAN & DHCP' },
    description: { fr: 'Relier la Passerelle au serveur DHCP en contournant une boucle (STP).', en: 'Connect Gateway to DHCP server bypassing a loop (STP).' },
    gridSize: 4,
    nodes: [
      createNode('gw', NODE_TYPES.SOURCE, 0, 0, 'T', 0), // Passerelle
      createNode('sw1', NODE_TYPES.SWITCH, 0, 1, 'X', 0),
      createNode('sw2', NODE_TYPES.SWITCH, 1, 1, 'X', 0),
      createNode('sw3', NODE_TYPES.SWITCH, 1, 0, 'T', 3),
      createNode('dhcp', NODE_TYPES.TARGET, 0, 3, 'I', 0, null, null, { requires: ['sw2'] }),
    ],
    gridSize: 4,
    targetRequires: ['E'], // cible attend connexion depuis l'Ouest
    aclRequires: [],
  },
  
  // Niveau 2 — Inter-VLAN & Firewall
  {
    id: 2,
    name: { fr: 'Inter-VLAN & Firewall', en: 'Inter-VLAN & Firewall' },
    description: { fr: 'Alimenter le Firewall (TCP 443 / SSH 22) pour déverrouiller l\'ACL, puis router vers le serveur applicatif.', en: 'Power the Firewall (TCP 443 / SSH 22) to unlock ACL, then route to app server.' },
    gridSize: 5,
    nodes: [
      createNode('gw', NODE_TYPES.SOURCE, 0, 0, 'T', 0),
      createNode('sw1', NODE_TYPES.SWITCH, 0, 1, 'X', 0),
      createNode('sw2', NODE_TYPES.SWITCH, 1, 1, 'X', 0),
      createNode('fw', NODE_TYPES.FIREWALL, 1, 2, 'T', 1, { 
        state: ACL_STATES.LOCKED, 
        requires: ['sw2'] 
      }),
      createNode('sw3', NODE_TYPES.SWITCH, 2, 2, 'X', 0),
      createNode('app', NODE_TYPES.TARGET, 3, 2, 'I', 0, null, null, { requires: ['fw'] }),
    ],
    gridSize: 5,
    targetRequires: ['N'],
    aclRequires: ['fw'],
  },
  
  // Niveau 3 — Crise Production (VPN & TTL)
  {
    id: 3,
    name: { fr: 'Crise Production (VPN & TTL)', en: 'Production Crisis (VPN & TTL)' },
    description: { fr: 'Traverser un nœud chronométré (TTL 15s) pour rétablir le tunnel VPN Site-à-Site avant expiration.', en: 'Cross a timed node (TTL 15s) to restore Site-to-Site VPN tunnel before expiration.' },
    gridSize: 5,
    nodes: [
      createNode('gw', NODE_TYPES.SOURCE, 0, 0, 'T', 0),
      createNode('sw1', NODE_TYPES.SWITCH, 0, 1, 'X', 0),
      createNode('sw2', NODE_TYPES.SWITCH, 1, 1, 'X', 0),
      createNode('fw', NODE_TYPES.FIREWALL, 1, 2, 'T', 1, { 
        state: ACL_STATES.LOCKED, 
        requires: ['sw2'] 
      }),
      createNode('timed', NODE_TYPES.TIMED, 2, 2, 'T', 0, null, 15000), // 15s TTL
      createNode('vpn', NODE_TYPES.TARGET, 3, 2, 'I', 0, null, null, { requires: ['timed'] }),
    ],
    gridSize: 5,
    targetRequires: ['N'],
    aclRequires: ['fw'],
    timeLimit: 15000,
  },
];

// --- Export ---
export {
  NODE_TYPES,
  DIRS,
  DIR_KEYS,
  DIR_VECTORS,
  JUNCTION_TYPES,
  ACL_STATES,
  GAME_STATUS,
  DIFFICULTIES,
  LEVELS,
  createNode,
  cloneNode,
  rotateNode,
  rotatePorts,
  canConnect,
  evaluateGraph,
  applyPower,
  updateACLStates,
  checkACL,
  tickTimer,
  checkWinCondition,
  createLevelState,
  checkBidirectionalConnection,
  getDirection,
  hasIncompatiblePort,
  solveLevel,
  activateTTL,
  settleGraph,
};