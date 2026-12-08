/**
 * js/core/vfs.js — Système de fichiers virtuel partagé (Documents + Terminal).
 * Chemins normalisés : `~` = racine, `..` ne remonte jamais au-dessus de la racine,
 * octets nuls supprimés. Aucune méthode ne lève d'exception sur un chemin invalide.
 */
export function normalizePath(input) {
  let s = String(input == null ? "~" : input).replace(/\0/g, "").trim();
  if (s.startsWith("~")) s = s.slice(1);
  const stack = [];
  for (const seg of s.split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      stack.pop();
      continue;
    }
    stack.push(seg);
  }
  return "~" + (stack.length ? "/" + stack.join("/") : "");
}

function dir(name) {
  return { type: "dir", name, children: {} };
}
function file(name, content, meta) {
  const node = { type: "file", name, content };
  if (meta && typeof meta === "object") node.meta = meta;
  return node;
}

const README = "# chelmooz — Web-OS\n\nPortfolio interactif : **Cybersécurité → Développement Agentique → AI Engineering**.\n\n- GitHub : https://github.com/chelmooz\n- Projets : `~/Documents/projets/`\n- Images : `~/Pictures/`\n\n> Ingénierie IA locale, pipelines RAG, systèmes multi-agents, optimisation matérielle & systèmes Linux.\n\n## Commandes\n\nTape `help` dans le Terminal pour explorer le système.\n";

export function createVFS(repos = []) {
  const root = dir("~");
  const documents = dir("Documents");
  const projets = dir("projets");
  const pictures = dir("Pictures");
  root.children.Documents = documents;
  documents.children.projets = projets;
  documents.children["CV_Michel_Husson.pdf"] = file(
    "CV_Michel_Husson.pdf",
    "CV Michel Husson — document PDF.\nTéléchargement : assets/CV_Michel_Husson_nov_26.pdf",
    { kind: "pdf", url: "assets/CV_Michel_Husson_nov_26.pdf" }
  );
  root.children.Pictures = pictures;
  root.children["readme.md"] = file("readme.md", README);

  ["nebula-cover", "jarvis-cover", "bc250-cover", "rag-cover", "agent-cover", "socratic-cover"].forEach((n, i) => {
    pictures.children[n + ".png"] = file(n + ".png", "[image:" + i + "]");
  });

  function buildFromRepos(list) {
    const source = Array.isArray(list) ? list : repos;
    projets.children = {};
    for (const r of source) {
      const topics = Array.isArray(r.topics) ? r.topics.join(", ") : "";
      const url = r.url || `https://github.com/chelmooz/${r.name}`;
      projets.children[r.name + ".md"] = file(
        r.name + ".md",
        "# " + r.name + "\n\n> " + (r.desc || "") + "\n\n- Langage : " + (r.lang || "—") + "\n- ★ " + (r.stars || 0) + " · Forks " + (r.forks || 0) + "\n- Dépôt : " + url + "\n- Mis à jour : " + (r.updated || "—") + "\n- Topics : " + topics + "\n"
      );
    }
  }
  buildFromRepos(repos);

  function resolve(path) {
    const n = normalizePath(path);
    if (n === "~") return root;
    let node = root;
    for (const seg of n.slice(2).split("/")) {
      if (!node || node.type !== "dir") return null;
      node = node.children[seg];
      if (!node) return null;
    }
    return node;
  }

  function list(path) {
    const node = resolve(path);
    if (!node || node.type !== "dir") return [];
    return Object.values(node.children).sort((a, b) =>
      a.type === b.type ? a.name.localeCompare(b.name) : a.type === "dir" ? -1 : 1
    );
  }

  function read(path) {
    const node = resolve(path);
    return node && node.type === "file" ? node.content : null;
  }

  return {
    root,
    normalize: normalizePath,
    norm: normalizePath,
    resolve,
    list,
    read,
    exists(path) {
      return resolve(path) != null;
    },
    buildFromRepos,
  };
}
