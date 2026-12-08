/**
 * js/core/githubLoader.js — Chargement des dépôts via l'API GitHub, avec fallback statique.
 * Le tableau `repos` est muté en place : les vues qui gardent la référence restent à jour.
 * `refresh()` peut être appelé via `window.__OS__.github.refresh` (testé par le Monkey).
 */
import { FALLBACK_REPOS } from "./repoData.js";

function clone(list) {
  return list.map((r) => ({ ...r, topics: Array.isArray(r.topics) ? [...r.topics] : [] }));
}

function normalizeApiRepo(api) {
  return {
    name: api.name,
    lang: api.language || "—",
    stars: api.stargazers_count || 0,
    forks: api.forks_count || 0,
    updated: String(api.pushed_at || api.updated_at || "").slice(0, 10),
    desc: api.description || "Dépôt public sans description.",
    topics: Array.isArray(api.topics) ? api.topics : [],
  };
}

export function createGithubLoader(options = {}) {
  const user = options.user || "chelmooz";
  const fetchImpl = options.fetchImpl || (typeof fetch !== "undefined" ? fetch.bind(globalThis) : null);
  const fallback = options.fallbackRepos || FALLBACK_REPOS;
  const repos = clone(fallback);
  for (const r of repos) r.url = `https://github.com/${user}/${r.name}`;

  let status = "fallback";
  let lastError = null;

  function apply(list) {
    repos.length = 0;
    for (const r of list) {
      const item = { ...r, topics: Array.isArray(r.topics) ? r.topics : [] };
      item.url = item.url || `https://github.com/${user}/${item.name}`;
      repos.push(item);
    }
  }

  async function load() {
    if (!fetchImpl) {
      status = "fallback";
      return { source: "fallback", repos };
    }
    try {
      const res = await fetchImpl(`https://api.github.com/users/${user}/repos?per_page=100&sort=updated`, {
        headers: { Accept: "application/vnd.github+json" },
      });
      if (!res || !res.ok) throw new Error(`HTTP ${res ? res.status : "?"}`);
      const data = await res.json();
      if (!Array.isArray(data) || data.length === 0) throw new Error("réponse vide");
      apply(data.map(normalizeApiRepo));
      status = "api";
      lastError = null;
      return { source: "api", repos };
    } catch (e) {
      lastError = e;
      status = "fallback";
      return { source: "fallback", repos, error: e };
    }
  }

  return {
    load,
    refresh: load,
    get repos() {
      return repos;
    },
    get status() {
      return status;
    },
    get lastError() {
      return lastError;
    },
  };
}
