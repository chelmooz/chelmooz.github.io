/**
 * js/core/repoData.js — Données de secours vérifiées (API GitHub, 2026-12-08).
 * 7 dépôts publics. Le "7e dépôt" du blueprint = maieutik.
 */
export const FALLBACK_REPOS = [
  { name: "maieutik", lang: "Rust", stars: 0, forks: 0, updated: "2026-11-08", desc: "Moteur de connaissance local-first en Rust : RAG hybride (HNSW + BM25), MCP, garde-fous Laya.", topics: ["egui", "local-first", "mcp", "note-taking", "ollama", "onnx", "rag", "rust"] },
  { name: "agentic-os", lang: "HTML", stars: 0, forks: 0, updated: "2026-11-05", desc: "Expérimentation d'Agentic OS sur Omarchy.", topics: ["agentic", "omarchy", "os"] },
  { name: "Projet-JARVIS", lang: "Python", stars: 1, forks: 0, updated: "2026-11-05", desc: "Projet de développement agentique et de diagnostic.", topics: ["agents", "diagnostic", "python"] },
  { name: "AMD-BC-250-at-his-Best", lang: "Shell", stars: 6, forks: 2, updated: "2026-10-29", desc: "Toolkit unifié pour débloquer et overclocker l'AMD BC-250 (cœurs CPU, CU GPU, tuning SMU) — orchestre les outils communautaires derrière un script unique.", topics: ["amd", "bc-250", "overclock", "linux", "shell"] },
  { name: "RAG-Harvard-IT-teacher", lang: "Python", stars: 1, forks: 0, updated: "2026-10-06", desc: "RAG à base locale de datasets métiers AIS / DevOps / TSSR — BDD locale tournant sur AMD BC-250 (carte de mining).", topics: ["rag", "ais", "devops", "tssr", "local"] },
  { name: "tuteur-socratique", lang: "HTML", stars: 0, forks: 0, updated: "2026-09-20", desc: "Tuteur interactif pour apprendre l'AI Engineering.", topics: ["ai-engineering", "education", "socratic"] },
  { name: "rag-multi-agent-cluster", lang: "Python", stars: 0, forks: 0, updated: "2026-08-04", desc: "Architecture de cluster RAG multi-agents.", topics: ["rag", "multi-agent", "cluster"] },
];

export const LANG_COLOR = { Rust: "#f74c00", Python: "#3572A5", Shell: "#89e051", HTML: "#e34c26", JavaScript: "#f1e05a" };

export function repoColor(repo) {
  return LANG_COLOR[repo?.lang] || "#7c6cff";
}
