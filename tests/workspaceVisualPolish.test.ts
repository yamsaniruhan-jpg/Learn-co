import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const workspaceCss = readFileSync('src/styles/workspace.css', 'utf8');
const dashboardCss = readFileSync('src/styles/dashboard.css', 'utf8');

describe('premium workspace visual polish', () => {
  it('keeps workspace navigation refinements theme-aware and keyboard-visible', () => {
    expect(workspaceCss).toContain('.rail-item[aria-current]');
    expect(workspaceCss).toContain('.search-launch:focus-visible');
    expect(workspaceCss).toContain('@media (prefers-reduced-motion: no-preference)');
    expect(workspaceCss).toContain('var(--brand-tint)');
  });

  it('provides responsive dashboard layouts and reduced-motion fallbacks', () => {
    expect(dashboardCss).toContain('@media (max-width: 900px)');
    expect(dashboardCss).toContain('@media (max-width: 640px)');
    expect(dashboardCss).toContain('@media (prefers-reduced-motion: reduce)');
    expect(dashboardCss).toContain('.metric-strip { grid-template-columns: repeat(2');
  });
});
