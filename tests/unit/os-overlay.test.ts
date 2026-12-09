import { describe, it, expect, beforeAll, vi } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';

const __dirname = join(fileURLToPath(import.meta.url), '..', '..');

describe('M3 — Mode OS en overlay', () => {
  let dom: JSDOM;
  let document: Document;

  beforeAll(() => {
    const htmlPath = join(__dirname, '..', 'index.html');
    const html = readFileSync(htmlPath, 'utf-8');
    dom = new JSDOM(html, { url: 'http://localhost', contentType: 'text/html' });
    document = dom.window.document;
  });

  it('T3.1: un bouton "Mode OS" existe dans le footer', () => {
    const btn = document.querySelector('[data-os-toggle]');
    expect(btn).not.toBeNull();
    expect(btn?.textContent).toContain('Mode OS');
    expect(btn?.tagName).toBe('BUTTON');
    expect(btn?.getAttribute('type')).toBe('button');
  });

  it('T3.2: #os-root est masqué par défaut (hidden)', () => {
    const osRoot = document.querySelector('#os-root');
    expect(osRoot).not.toBeNull();
    expect(osRoot?.hasAttribute('hidden')).toBe(true);
  });

  it('T3.2: #os-root a role="dialog" et aria-modal="true"', () => {
    const osRoot = document.querySelector('#os-root');
    expect(osRoot?.getAttribute('role')).toBe('dialog');
    expect(osRoot?.getAttribute('aria-modal')).toBe('true');
    expect(osRoot?.getAttribute('aria-label')).toBe('Mode OS');
  });

  it('T3.3: main.js n\'initialise pas l\'OS au chargement (pas d\'auto-init)', () => {
    const mainJsPath = join(__dirname, '..', 'js', 'main.js');
    const mainJs = readFileSync(mainJsPath, 'utf-8');
    // Le main.js ne doit pas appeler d'initialisation OS automatique
    // Il doit seulement exposer une fonction d'init paresseuse
    expect(mainJs).not.toContain('wm.open(');
    expect(mainJs).not.toContain('glsl.init(');
    expect(mainJs).not.toContain('new WindowManager');
    expect(mainJs).not.toContain('new GlslEngine');
    expect(mainJs).toContain('export async function initOS');
    expect(mainJs).toContain('export function closeOS');
  });

  it('T3.3: render.js importe initOS dynamiquement', () => {
    const renderJsPath = join(__dirname, '..', 'js', 'render.js');
    const renderJs = readFileSync(renderJsPath, 'utf-8');
    expect(renderJs).toContain('import');
    expect(renderJs).toContain('initOS');
    expect(renderJs).toContain('./main.js');
  });

  it('T3.4: render.js gère le cas mobile (< 760px)', () => {
    const renderJsPath = join(__dirname, '..', 'js', 'render.js');
    const renderJs = readFileSync(renderJsPath, 'utf-8');
    expect(renderJs).toContain('innerWidth < 760');
  });

  it('T3.5: render.js respecte prefers-reduced-motion', () => {
    const renderJsPath = join(__dirname, '..', 'js', 'render.js');
    const renderJs = readFileSync(renderJsPath, 'utf-8');
    expect(renderJs).toContain('prefers-reduced-motion');
    expect(renderJs).toContain('animations');
  });

  it('T3.6: le payload JS initial ne contient pas les modules OS', () => {
    // Vérifier que main.js n'importe pas les modules lourds au niveau top-level
    const mainJsPath = join(__dirname, '..', 'js', 'main.js');
    const mainJs = readFileSync(mainJsPath, 'utf-8');
    // Les imports dynamiques sont à l'intérieur de initOS()
    const lines = mainJs.split('\n');
    const topLevelImports = lines.filter(l => l.trim().startsWith('import ') && !l.includes('await import'));
    // Seuls les exports et constants devraient être au top-level
    expect(topLevelImports.length).toBe(0);
  });
});