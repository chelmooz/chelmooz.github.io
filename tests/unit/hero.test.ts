import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';

const __dirname = join(fileURLToPath(import.meta.url), '..', '..');

describe('M1 — Contenu statique : Hero', () => {
  let dom: JSDOM;
  let document: Document;

  beforeAll(() => {
    const htmlPath = join(__dirname, '..', 'index.html');
    const html = readFileSync(htmlPath, 'utf-8');
    dom = new JSDOM(html, { url: 'http://localhost', contentType: 'text/html' });
    document = dom.window.document;
  });

  it('T1.1: la page contient un h1 avec "Michel Husson"', () => {
    const h1 = document.querySelector('h1');
    expect(h1).not.toBeNull();
    expect(h1?.textContent).toContain('Michel Husson');
  });

  it('T1.1: le hero contient un pill "Disponible"', () => {
    const pill = document.querySelector('[data-availability]');
    expect(pill).not.toBeNull();
    expect(pill?.textContent).toContain('Disponible');
  });

  it('T1.1: le hero affiche le rôle', () => {
    const role = document.querySelector('[data-role]');
    expect(role).not.toBeNull();
    expect(role?.textContent).toContain('AI Engineering');
  });

  it('T1.1: le hero contient 3 métriques avec data-metric', () => {
    const metrics = document.querySelectorAll('[data-metric]');
    expect(metrics.length).toBe(3);
  });

  it('T1.1: les métriques sont 830+ tests, 58→87, 7 repos', () => {
    const metrics = document.querySelectorAll('[data-metric]');
    const texts = Array.from(metrics).map(m => m.textContent?.trim() || '');
    expect(texts.some(t => t.includes('830') && t.includes('test'))).toBe(true);
    expect(texts.some(t => t.includes('58') && t.includes('87'))).toBe(true);
    expect(texts.some(t => t.includes('7') && t.includes('repo'))).toBe(true);
  });

  it('T1.1: le hero contient une bio de 2 phrases (2 paragraphes)', () => {
    const bio = document.querySelector('[data-bio]');
    expect(bio).not.toBeNull();
    const paragraphs = bio?.querySelectorAll('p') || [];
    expect(paragraphs.length).toBe(2);
  });

  it('T1.1: le hero a 2 CTA : "Voir les projets" et "Télécharger le CV"', () => {
    const ctaProjects = document.querySelector('[data-cta="projects"]');
    const ctaCV = document.querySelector('[data-cta="cv"]');
    expect(ctaProjects).not.toBeNull();
    expect(ctaProjects?.textContent).toContain('Voir les projets');
    expect(ctaCV).not.toBeNull();
    expect(ctaCV?.textContent).toContain('Télécharger le CV');
  });
});