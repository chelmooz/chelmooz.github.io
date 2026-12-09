import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { JSDOM } from 'jsdom';

const __dirname = join(fileURLToPath(import.meta.url), '..', '..');

describe('M2 — Composants & polish : JSON-LD Person', () => {
  let dom: JSDOM;
  let document: Document;

  beforeAll(() => {
    const htmlPath = join(__dirname, '..', 'index.html');
    const html = readFileSync(htmlPath, 'utf-8');
    dom = new JSDOM(html, { url: 'http://localhost', contentType: 'text/html' });
    document = dom.window.document;
  });

  it('T2.6: le script JSON-LD Person existe', () => {
    const script = document.querySelector('#jsonld-person');
    expect(script).not.toBeNull();
    expect(script?.getAttribute('type')).toBe('application/ld+json');
  });

  it('T2.6: le JSON-LD est un JSON valide et parse correctement', () => {
    const script = document.querySelector('#jsonld-person');
    expect(script).not.toBeNull();

    let jsonld: any;
    expect(() => {
      jsonld = JSON.parse(script!.textContent || '');
    }).not.toThrow();

    expect(jsonld).toBeDefined();
    expect(typeof jsonld).toBe('object');
  });

  it('T2.6: le JSON-LD a le type Person et les champs requis', () => {
    const script = document.querySelector('#jsonld-person');
    const jsonld = JSON.parse(script!.textContent || '');

    expect(jsonld['@context']).toBe('https://schema.org');
    expect(jsonld['@type']).toBe('Person');
    expect(jsonld.name).toBe('Michel Husson');
    expect(jsonld.jobTitle).toBe('AI Engineering & Local AI Infrastructure');
    expect(jsonld.url).toBe('https://chelmooz.github.io/');
    expect(jsonld.sameAs).toContain('https://github.com/chelmooz');
    expect(jsonld.email).toBe('mailto:chelmooz@gmail.com');
    expect(Array.isArray(jsonld.knowsAbout)).toBe(true);
    expect(jsonld.knowsAbout.length).toBeGreaterThan(0);
  });
});