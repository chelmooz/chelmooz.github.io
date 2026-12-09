import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';

const __dirname = join(fileURLToPath(import.meta.url), '..', '..');

describe('M2 — Composants & polish : ProjectCard hover', () => {
  let dom: JSDOM;
  let document: Document;

  beforeAll(() => {
    const htmlPath = join(__dirname, '..', 'index.html');
    const html = readFileSync(htmlPath, 'utf-8');
    dom = new JSDOM(html, { url: 'http://localhost', contentType: 'text/html' });
    document = dom.window.document;
  });

  it('T2.1: .project-card a un sélecteur :hover dans le CSS', () => {
    const cssPath = join(__dirname, '..', 'css', 'layout.css');
    const cssText = readFileSync(cssPath, 'utf-8');
    expect(cssText).toContain('.project-card:hover');
  });

  it('T2.1: .project-card:hover a transform translateY(-2px)', () => {
    const cssPath = join(__dirname, '..', 'css', 'layout.css');
    const cssText = readFileSync(cssPath, 'utf-8');
    expect(cssText).toContain('.project-card:hover');
    expect(cssText).toContain('translateY(-2px)');
  });

  it('T2.1: .project-card:hover a border-color var(--accent)', () => {
    const cssPath = join(__dirname, '..', 'css', 'layout.css');
    const cssText = readFileSync(cssPath, 'utf-8');
    expect(cssText).toContain('border-color: var(--accent)');
  });
});