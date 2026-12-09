import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = join(fileURLToPath(import.meta.url), '..', '..');
const profilePath = join(__dirname, '..', 'data', 'profile.json');
const profile = JSON.parse(readFileSync(profilePath, 'utf-8'));

describe('M4 — Recette : Contenu FR (source: profile.json)', () => {
  it('T4.3: le nom "Michel Husson" est correct', () => {
    expect(profile.name).toBe('Michel Husson');
    expect(profile.name).not.toContain('Hussion');
    expect(profile.name).not.toContain('Housson');
  });

  it('T4.3: le rôle contient "AI Engineering" et "Local AI Infrastructure"', () => {
    expect(profile.role).toContain('AI Engineering');
    expect(profile.role).toContain('Local AI Infrastructure');
  });

  it('T4.3: les accents français sont corrects dans bio et expériences', () => {
    const bioText = profile.bio.join(' ');
    expect(bioText).toContain('orienté');
    expect(bioText).toContain('systèmes');
    expect(bioText).toContain('autonomes');
    expect(bioText).toContain('architecture');
    expect(bioText).toContain('Ports-Adaptateurs');

    // Vérifier que les descriptions d'expériences contiennent des accents français corrects
    const allExpText = profile.experiences.map(e => e.description).join(' ');
    expect(allExpText).toContain('Développement');
    expect(allExpText).toContain('agents'); // "agents" au lieu de "Agentique" dans les données
    expect(allExpText).toContain('cybersécurité');
    expect(allExpText).toContain('optimisation');
    expect(allExpText).toContain('matériel');
    expect(allExpText).toContain('architecture');
    expect(allExpText).toContain('infrastructure');
    expect(allExpText).toContain('automatisation');
  });

  it('T4.3: pas de fautes d\'orthographe courantes dans les données', () => {
    const allText = JSON.stringify(profile);
    expect(allText).not.toContain('acceuil');
    expect(allText).not.toContain('éxperience');
    expect(allText).not.toContain('projets phare');
    expect(allText).not.toContain('dépot');
  });

  it('T4.3: les 7 projets sont listés avec leurs noms corrects', () => {
    expect(profile.projects.length).toBe(7);
    const projectNames = profile.projects.map(p => p.name);
    expect(projectNames).toContain('maieutik');
    expect(projectNames).toContain('agentic-os');
    expect(projectNames).toContain('Projet-JARVIS');
    expect(projectNames).toContain('AMD-BC-250-at-his-Best');
    expect(projectNames).toContain('RAG-Harvard-IT-teacher');
    expect(projectNames).toContain('tuteur-socratique');
    expect(projectNames).toContain('rag-multi-agent-cluster');
  });

  it('T4.3: les 4 expériences sont présentes avec les bonnes entreprises', () => {
    expect(profile.experiences.length).toBe(4);
    const companies = profile.experiences.map(e => e.company);
    expect(companies).toContain('Freelance / Indépendant');
    expect(companies).toContain('Projets personnels & Open Source');
    expect(companies).toContain('AFPA');
    expect(companies).toContain('Befree');
  });

  it('T4.3: les 4 groupes de compétences sont présents', () => {
    const groups = Object.keys(profile.stack);
    expect(groups.length).toBe(4);
    expect(groups).toContain('AI & ML');
    expect(groups).toContain('Backend & Architecture');
    expect(groups).toContain('Infrastructure & Hardware');
    expect(groups).toContain('Frontend & Tools');
  });

  it('T4.3: les informations de contact sont correctes', () => {
    expect(profile.contact.email).toBe('chelmooz@gmail.com');
    expect(profile.location).toBe('Marseille, France');
    expect(profile.workMode).toContain('Télétravail');
    expect(profile.workMode).toContain('Présentiel');
    expect(profile.license).toBe('Permis B');
  });
});