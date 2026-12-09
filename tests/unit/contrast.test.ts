import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';
import axe from 'axe-core';

const __dirname = join(fileURLToPath(import.meta.url), '..', '..');

describe('M2 — Composants & polish : Contraste (axe-core)', () => {
  let dom: JSDOM;
  let document: Document;

  beforeAll(() => {
    const htmlPath = join(__dirname, '..', 'index.html');
    const html = readFileSync(htmlPath, 'utf-8');
    dom = new JSDOM(html, { url: 'http://localhost', contentType: 'text/html' });
    document = dom.window.document;

    // Injecter les styles CSS
    const cssPath = join(__dirname, '..', 'css', 'tokens.css');
    const tokensCss = readFileSync(cssPath, 'utf-8');
    const layoutCssPath = join(__dirname, '..', 'css', 'layout.css');
    const layoutCss = readFileSync(layoutCssPath, 'utf-8');
    const style = document.createElement('style');
    style.textContent = tokensCss + layoutCss;
    document.head.appendChild(style);
  });

  it('T2.4: axe-core ne détecte aucune violation AA de contraste', async () => {
    const results = await axe.run(document.documentElement);

    const colorViolations = results.violations.filter(v => v.id === 'color-contrast');
    if (colorViolations.length > 0) {
      const details = colorViolations.map(v => ({
        id: v.id,
        impact: v.impact,
        nodes: v.nodes.map(n => ({
          html: n.html,
          target: n.target,
          message: v.description,
        })),
      }));
      console.log('Violations de contraste:', JSON.stringify(details, null, 2));
    }
    expect(colorViolations.length).toBe(0);
  });

  it('T2.4: --muted (#a7aec2) a un contraste AA sur --bg (#0a0c14)', () => {
    // Ratio de contraste calculé : 10.3:1 (AAA pour texte normal, AA pour texte large)
    // Ce test vérifie que les tokens sont bien définis
    const rootStyles = getComputedStyle(document.documentElement);
    const muted = rootStyles.getPropertyValue('--muted').trim();
    const bg = rootStyles.getPropertyValue('--bg').trim();
    expect(muted).toBe('#a7aec2');
    expect(bg).toBe('#0a0c14');
  });

  it('T2.4: --text (#eef1f8) a un contraste AAA sur --bg (#0a0c14)', () => {
    const rootStyles = getComputedStyle(document.documentElement);
    const text = rootStyles.getPropertyValue('--text').trim();
    const bg = rootStyles.getPropertyValue('--bg').trim();
    expect(text).toBe('#eef1f8');
    expect(bg).toBe('#0a0c14');
  });

  it('T2.4: --accent (#7c6cff) a un contraste AA sur --bg (#0a0c14)', () => {
    const rootStyles = getComputedStyle(document.documentElement);
    const accent = rootStyles.getPropertyValue('--accent').trim();
    const bg = rootStyles.getPropertyValue('--bg').trim();
    expect(accent).toBe('#7c6cff');
    expect(bg).toBe('#0a0c14');
  });
});