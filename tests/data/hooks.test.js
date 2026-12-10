import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { useShows, getStaticShows } from '../../src/data/useShows.js';
import { useReleases, getStaticReleases } from '../../src/data/useReleases.js';

// Server render = first client render: legacy/static data must be there immediately (no empty flash).
describe('hooks first render (no window, no fetch yet)', () => {
  it('useShows returns the legacy archive immediately', () => {
    let seen;
    const C = () => { seen = useShows(); return null; };
    renderToString(React.createElement(C));
    expect(seen.all.length).toBe(getStaticShows().all.length);
    expect(seen.past.length).toBeGreaterThan(0);
    expect(seen.loading).toBe(true);
    expect(seen.error).toBeNull();
    expect(seen.source).toBe('legacy');
    expect(seen.bySlug('swim').slug).toBe('swim');
  });

  it('useReleases returns the static catalog immediately', () => {
    let seen;
    const C = () => { seen = useReleases(); return null; };
    renderToString(React.createElement(C));
    expect(seen.releases.length).toBe(getStaticReleases().releases.length);
    expect(seen.latest.slug).toBe('beautiful-tragedy-saboteur');
    expect(seen.bySlug('nothing-left').title).toBe('Nothing Left');
    expect(seen.source).toBe('static');
  });
});
