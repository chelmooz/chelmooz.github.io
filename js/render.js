let profileCache: any = null;

async function loadProfile() {
  if (profileCache) return profileCache;
  const response = await fetch('/data/profile.json');
  profileCache = await response.json();
  return profileCache;
}

async function renderProjects() {
  const profile = await loadProfile();
  const grid = document.querySelector('[data-projects-grid]');
  if (!grid) return;

  grid.innerHTML = profile.projects.map(project => `
    <article class="project-card" data-project="${project.name}">
      <div class="project-card-header">
        <h3 class="project-title">${project.name}</h3>
        <a href="${project.url}" target="_blank" rel="noopener" class="project-link" aria-label="Voir ${project.name} sur GitHub">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/></svg>
        </a>
      </div>
      <p class="project-description">${project.description}</p>
      <div class="project-tags">
        ${project.tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
      </div>
      <div class="project-meta">
        <span class="project-language" style="--lang-color: ${getLanguageColor(project.language)}">${project.language}</span>
        <span class="project-stars" aria-label="${project.stars} étoiles">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
          ${project.stars}
        </span>
      </div>
    </article>
  `).join('');
}

function getLanguageColor(lang: string): string {
  const colors: Record<string, string> = {
    'Python': '#3776AB',
    'Rust': '#CE422B',
    'HTML': '#E34F26',
    'Shell': '#4EAA25',
    'TypeScript': '#3178C6',
    'JavaScript': '#F7DF1E',
  };
  return colors[lang] || '#7c6cff';
}

async function renderTimeline() {
  const profile = await loadProfile();
  const list = document.querySelector('[data-timeline-list]');
  if (!list) return;

  list.innerHTML = profile.experiences.map(exp => `
    <article class="timeline-entry">
      <time class="timeline-period" datetime="${exp.period.split(' — ')[0].replace('Présent', '2025')}">${exp.period}</time>
      <div class="timeline-content">
        <h3 class="timeline-title">${exp.title}</h3>
        <p class="timeline-company">${exp.company}</p>
        <p class="timeline-description">${exp.description}</p>
      </div>
    </article>
  `).join('');
}

async function renderStack() {
  const profile = await loadProfile();
  const groups = document.querySelector('[data-stack-groups]');
  if (!groups) return;

  groups.innerHTML = Object.entries(profile.stack).map(([groupName, skills]) => `
    <div class="skill-group">
      <h3 class="skill-group-title">${groupName}</h3>
      <div class="skill-chips">
        ${(skills as string[]).map(skill => `<span class="chip">${skill}</span>`).join('')}
      </div>
    </div>
  `).join('');
}

function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
      const targetId = this.getAttribute('href');
      if (targetId === '#') return;
      const target = document.querySelector(targetId);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  await renderProjects();
  await renderTimeline();
  await renderStack();
  initSmoothScroll();
  initOSToggle();
});

async function initOSToggle() {
  const btn = document.querySelector('[data-os-toggle]');
  if (!btn) return;

  const { initOS, closeOS } = await import('./main.js');

  btn.addEventListener('click', async () => {
    const osRoot = document.getElementById('os-root');
    if (!osRoot) return;

    // Vérifier la largeur d'écran pour mobile (< 760px)
    if (window.innerWidth < 760) {
      // Sur mobile, on pourrait proposer le terminal seul
      // Pour l'instant, on affiche un toast ou on ouvre en mode terminal
      await initOS();
      // Forcer l'ouverture du terminal seulement
      if (window.__OS__?.wm) {
        window.__OS__.wm.open('terminal');
      }
      return;
    }

    await initOS();

    // Respecter prefers-reduced-motion
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.documentElement.dataset.animations = 'reduced';
    }
  });

  // Écouter l'événement de fermeture depuis l'OS
  window.addEventListener('os:close', () => {
    // L'OS gère sa propre fermeture via __closeOS
  });
}