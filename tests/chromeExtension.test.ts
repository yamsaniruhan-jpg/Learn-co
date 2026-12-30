import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');
const extDir = path.join(root, 'chrome-extension');

function loadShared() {
  const code = fs.readFileSync(path.join(extDir, 'shared.js'), 'utf8');
  const ctx: { window?: Record<string, unknown>; URL: typeof URL; Date: typeof Date } = {
    window: {},
    URL,
    Date,
  };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return (ctx.window as any).LearnCoShared;
}

describe('LearnCo Chrome Web Store extension package', () => {
  it('has a valid Manifest V3 configuration with required assets and crisp PNG icons', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(extDir, 'manifest.json'), 'utf8'));
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.name.length).toBeGreaterThan(0);
    expect(manifest.name.length).toBeLessThanOrEqual(75);
    expect(manifest.description.length).toBeGreaterThan(0);
    expect(manifest.description.length).toBeLessThanOrEqual(132);
    expect(manifest.permissions).not.toContain('<all_urls>');
    expect(manifest.host_permissions).toBeUndefined();

    const files = [
      manifest.background.service_worker,
      manifest.action.default_popup,
      manifest.side_panel.default_path,
      manifest.options_ui.page,
      ...Object.values(manifest.icons),
      ...Object.values(manifest.action.default_icon),
    ] as string[];

    for (const rel of files) {
      expect(fs.existsSync(path.join(extDir, rel))).toBe(true);
    }

    for (const [sizeStr, rel] of Object.entries(manifest.icons) as [string, string][]) {
      const size = Number(sizeStr);
      const buf = fs.readFileSync(path.join(extDir, rel));
      expect(buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
      expect(buf.readUInt32BE(16)).toBe(size);
      expect(buf.readUInt32BE(20)).toBe(size);
    }
  });

  it('uses MV3 CSP-safe HTML and JS without inline handlers, eval, or innerHTML', () => {
    for (const file of fs.readdirSync(extDir)) {
      const full = path.join(extDir, file);
      if (file.endsWith('.html')) {
        const html = fs.readFileSync(full, 'utf8');
        expect(html).not.toMatch(/\son[a-z]+\s*=/i);
        expect(html).not.toMatch(/<script(?![^>]*\bsrc=)/i);
      }
      if (file.endsWith('.js')) {
        const js = fs.readFileSync(full, 'utf8');
        expect(js).not.toMatch(/\beval\s*\(/);
        expect(js).not.toMatch(/\bnew\s+Function\s*\(/);
        expect(js).not.toMatch(/\.innerHTML\s*=/);
      }
    }
  });

  it('validates base URLs safely and maps all workspace launchers to LearnCo hash routes', () => {
    const shared = loadShared();
    expect(shared.validateBaseUrl('https://learn.example.com/').ok).toBe(true);
    expect(shared.validateBaseUrl('https://learn.example.com/').url).toBe('https://learn.example.com');
    expect(shared.validateBaseUrl('http://localhost:3000').ok).toBe(true);
    expect(shared.validateBaseUrl('javascript:alert(1)').ok).toBe(false);
    expect(shared.validateBaseUrl('http://insecure.example.com').ok).toBe(false);

    expect(shared.sanitizeExternalUrl('javascript:alert(1)')).toBe('');
    expect(shared.sanitizeExternalUrl('https://example.com/article')).toBe('https://example.com/article');

    expect(shared.WORKSPACE_LINKS.length).toBe(9);
    const hashes = shared.WORKSPACE_LINKS.map((l: { hash: string }) => l.hash);
    expect(hashes).toEqual(
      expect.arrayContaining([
        '#dashboard',
        '#practice',
        '#ai-tools/teacher',
        '#ami/live',
        '#achievers/arena',
        '#planner',
        '#create',
        '#profile/mistakes',
        '#user-guide',
      ]),
    );
    expect(shared.buildWorkspaceUrl('https://learn.example.com', '#ami/live')).toBe(
      'https://learn.example.com/#ami/live',
    );
    expect(shared.formatCountdown(1500)).toBe('25:00');
  });

  it('ships a hosted extension privacy policy page in public/', () => {
    const privacyPath = path.join(root, 'public', 'extension-privacy.html');
    expect(fs.existsSync(privacyPath)).toBe(true);
    const html = fs.readFileSync(privacyPath, 'utf8');
    expect(html).toContain('LearnCo AI Study Companion');
    expect(html).toContain('chrome.storage.local');
  });
});
