import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const rootDir = path.resolve(import.meta.dirname, '..');
const extDir = path.join(rootDir, 'chrome-extension');
const outDir = path.join(rootDir, 'dist-extension');

function assert(cond, message) {
  if (!cond) {
    throw new Error(`[package-extension] ${message}`);
  }
}

const manifestPath = path.join(extDir, 'manifest.json');
assert(fs.existsSync(manifestPath), 'Missing chrome-extension/manifest.json');

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
assert(manifest.manifest_version === 3, 'manifest_version must be 3');
assert(typeof manifest.name === 'string' && manifest.name.length > 0 && manifest.name.length <= 75, 'name must be 1..75 chars');
assert(typeof manifest.version === 'string' && /^\d+(\.\d+){1,3}$/.test(manifest.version), 'version must be valid Chrome version string');
assert(typeof manifest.description === 'string' && manifest.description.length > 0 && manifest.description.length <= 132, 'description must be 1..132 chars');

const requiredFiles = [
  manifest.background?.service_worker,
  manifest.action?.default_popup,
  manifest.side_panel?.default_path,
  manifest.options_ui?.page,
  ...Object.values(manifest.icons || {}),
  ...Object.values(manifest.action?.default_icon || {}),
].filter(Boolean);

for (const rel of requiredFiles) {
  const full = path.join(extDir, rel);
  assert(fs.existsSync(full), `Referenced file missing: chrome-extension/${rel}`);
}

// Verify 128x128 icon PNG header
const icon128 = path.join(extDir, manifest.icons['128']);
const buf = fs.readFileSync(icon128);
assert(buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), '128px icon must be a valid PNG');
assert(buf.readUInt32BE(16) === 128 && buf.readUInt32BE(20) === 128, '128px icon must be exactly 128x128');

fs.mkdirSync(outDir, { recursive: true });
const zipName = `learnco-chrome-extension-v${manifest.version}.zip`;
const zipPath = path.join(outDir, zipName);
if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);

// Use Python stdlib zipfile so packaging does not depend on system zip binary.
const pyScript = `
import os, sys, zipfile
src, dst = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as zf:
    for root, _, files in os.walk(src):
        for name in sorted(files):
            if name.startswith('.') or name.endswith('.map'):
                continue
            full = os.path.join(root, name)
            arc = os.path.relpath(full, src).replace(os.sep, '/')
            zf.write(full, arc)
`;

execFileSync('python3', ['-c', pyScript, extDir, zipPath], { stdio: 'inherit' });

const stat = fs.statSync(zipPath);
console.log(`Built Chrome Web Store package: dist-extension/${zipName} (${stat.size} bytes)`);
