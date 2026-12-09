import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';

const __dirname = join(fileURLToPath(import.meta.url), '..', '..');

describe('M2 — Composants & polish : Navigation clavier', () => {
  let dom: JSDOM;
  let document: Document;

  beforeAll(() => {
    const htmlPath = join(__dirname, '..', 'index.html');
    const html = readFileSync(htmlPath, 'utf-8');
    dom = new JSDOM(html, { url: 'http://localhost', contentType: 'text/html' });
    document = dom.window.document;
  });

  it('T2.3: la page a un skip-link pour l\'accessibilité', () => {
    const skipLink = document.querySelector('.skip-link');
    expect(skipLink).not.toBeNull();
    expect(skipLink?.getAttribute('href')).toBe('#main');
    expect(skipLink?.textContent).toContain('Aller au contenu principal');
  });

  it('T2.3: tous les liens et boutons sont focusables (pas de tabindex=-1)', () => {
    const focusableElements = document.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])');
    expect(focusableElements.length).toBeGreaterThan(0);

    for (const el of focusableElements) {
      const tabindex = el.getAttribute('tabindex');
      expect(tabindex).not.toBe('-1');
    }
  });

  it('T2.3: les styles de focus visible existent dans le CSS', () => {
    const cssPath = join(__dirname, '..', 'css', 'layout.css');
    const cssText = readFileSync(cssPath, 'utf-8');
    // Vérifier qu'il y a des styles :focus ou :focus-visible
    expect(cssText).toMatch(/:focus/);
  });

  it('T2.3: l\'ordre DOM est logique (hero -> projects -> timeline -> stack -> footer)', () => {
    const hero = document.querySelector('[data-hero]');
    const projects = document.querySelector('[data-projects]');
    const timeline = document.querySelector('[data-timeline]');
    const stack = document.querySelector('[data-stack]');
    const footer = document.querySelector('[data-footer]');

    expect(hero).not.toBeNull();
    expect(projects).not.toBeNull();
    expect(timeline).not.toBeNull();
    expect(stack).not.toBeNull();
    expect(footer).not.toBeNull();

    // Vérifier l'ordre dans le DOM
    const allElements = Array.from(document.querySelectorAll('[data-hero], [data-projects], [data-timeline], [data-stack], [data-footer]'));
    const heroIndex = allElements.indexOf(hero!);
    const projectsIndex = allElements.indexOf(projects!);
    const timelineIndex = allElements.indexOf(timeline!);
    const stackIndex = allElements.indexOf(stack!);
    const footerIndex = allElements.indexOf(footer!);

    expect(heroIndex).toBeLessThan(projectsIndex);
    expect(projectsIndex).toBeLessThan(timelineIndex);
    expect(timelineIndex).toBeLessThan(stackIndex);
    expect(stackIndex).toBeLessThan(footerIndex);
  });
});