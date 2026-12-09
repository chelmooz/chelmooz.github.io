import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = join(fileURLToPath(import.meta.url), '..', '..');

describe('M0 — Socle : profile.json', () => {
  let profile: any;

  beforeAll(() => {
    const jsonPath = join(__dirname, '..', 'data', 'profile.json');
    const jsonText = readFileSync(jsonPath, 'utf-8');
    profile = JSON.parse(jsonText);
  });

  it('T0.4: profile.json est du JSON valide', () => {
    expect(profile).toBeDefined();
    expect(typeof profile).toBe('object');
  });

  it('T0.4: contient les champs obligatoires du profil', () => {
    expect(profile.name).toBe('Michel Husson');
    expect(profile.role).toBe('AI Engineering & Local AI Infrastructure');
    expect(profile.location).toBe('Marseille, France');
    expect(profile.availability).toBe('Disponible · ouvert aux opportunités');
    expect(profile.workMode).toBe('Télétravail / Présentiel');
    expect(profile.license).toBe('Permis B');
  });

  it('T0.4: metrics contient tests (number), experience (string), repos (number)', () => {
    expect(typeof profile.metrics.tests).toBe('number');
    expect(profile.metrics.tests).toBe(830);
    expect(typeof profile.metrics.experience).toBe('string');
    expect(profile.metrics.experience).toBe('58→87');
    expect(typeof profile.metrics.repos).toBe('number');
    expect(profile.metrics.repos).toBe(7);
  });

  it('T0.4: bio est un tableau de 2 phrases', () => {
    expect(Array.isArray(profile.bio)).toBe(true);
    expect(profile.bio.length).toBe(2);
    expect(typeof profile.bio[0]).toBe('string');
    expect(typeof profile.bio[1]).toBe('string');
  });

  it('T0.4: projects contient 7 projets avec champs requis', () => {
    expect(Array.isArray(profile.projects)).toBe(true);
    expect(profile.projects.length).toBe(7);
    for (const project of profile.projects) {
      expect(project.name).toBeDefined();
      expect(project.description).toBeDefined();
      expect(project.language).toBeDefined();
      expect(typeof project.stars).toBe('number');
      expect(project.url).toBeDefined();
      expect(project.url).toMatch(/^https:\/\/github\.com\//);
      expect(Array.isArray(project.tags)).toBe(true);
    }
  });

  it('T0.4: experiences contient 4 entrées avec période, titre, company, description', () => {
    expect(Array.isArray(profile.experiences)).toBe(true);
    expect(profile.experiences.length).toBe(4);
    for (const exp of profile.experiences) {
      expect(exp.period).toBeDefined();
      expect(exp.title).toBeDefined();
      expect(exp.company).toBeDefined();
      expect(exp.description).toBeDefined();
    }
    // Vérifier les 4 expériences attendues
    const companies = profile.experiences.map((e: any) => e.company);
    expect(companies).toContain('Freelance / Indépendant');
    expect(companies).toContain('Projets personnels & Open Source');
    expect(companies).toContain('AFPA');
    expect(companies).toContain('Befree');
  });

  it('T0.4: stack contient 4 groupes de compétences', () => {
    expect(profile.stack).toBeDefined();
    const groups = Object.keys(profile.stack);
    expect(groups.length).toBe(4);
    expect(groups).toContain('AI & ML');
    expect(groups).toContain('Backend & Architecture');
    expect(groups).toContain('Infrastructure & Hardware');
    expect(groups).toContain('Frontend & Tools');
    for (const group of groups) {
      expect(Array.isArray(profile.stack[group])).toBe(true);
      expect(profile.stack[group].length).toBeGreaterThan(0);
    }
  });

  it('T0.4: contact contient email, github, cv, website', () => {
    expect(profile.contact.email).toBe('chelmooz@gmail.com');
    expect(profile.contact.github).toBe('https://github.com/chelmooz');
    expect(profile.contact.cv).toBe('assets/CV_Michel_Husson_nov_26.pdf');
    expect(profile.contact.website).toBe('https://chelmooz.github.io/');
  });
});