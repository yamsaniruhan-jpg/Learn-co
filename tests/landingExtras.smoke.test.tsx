import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import React from 'react';
import LandingSite from '../src/components/site/LandingSite';

describe('Landing site reference-inspired additions', () => {
  it('renders all new sections with expected content', () => {
    const html = renderToString(
      React.createElement(LandingSite, {
        authSlot: React.createElement('div', null, 'auth portal'),
        pwaInstallSlot: null,
        onOpenAuth: () => {},
        onExploreGuest: () => {},
        isDarkMode: false,
        onToggleTheme: () => {},
      })
    );

    // Hero headline
    expect(html).toContain('Turn any material into notes, quizzes');
    // Trust bar
    expect(html).toContain('trust-bar');
    expect(html).toContain('Trusted by learners');
    // Sources showcase
    expect(html).toContain('id="sources"');
    expect(html).toContain('Bring your own material');
    expect(html).toContain('One source, every study format');
    // Feature showcase deep dives
    expect(html).toContain('id="features"');
    expect(html).toContain('A personal tutor that');
    expect(html).toContain('Know exactly what comes next');
    expect(html).toContain('Practice real conversations');
    expect(html).toContain('Study hard, play harder');
    // Impact band
    expect(html).toContain('Proven results');
    expect(html).toContain('grade gains');
    // Testimonials
    expect(html).toContain('Loved by learners');
    // FAQ
    expect(html).toContain('id="faq"');
    expect(html).toContain('Frequently asked questions');
    // App badges
    expect(html).toContain('App Store');
    expect(html).toContain('Google Play');
  });
});
