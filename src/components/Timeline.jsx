// Band timeline: ONLY verifiable milestones.
// - releases from useReleases() (Spotify / src/musicData.js)
// - show-archive stats from useShows() (Google Calendar / legacy archive)
// - hand-written, owner-verified entries from src/data/bandFacts.js
// The old placeholder timeline (fake videos, view counts, tours) was removed.
import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import useReleases from '../data/useReleases';
import useShows from '../data/useShows';
import { milestones as factMilestones, formatReleaseDate, RELEASE_TYPE_LABEL } from '../data/bandFacts';

function releaseMilestone(r) {
  const type = RELEASE_TYPE_LABEL[r.type] || 'Release';
  const single = r.type === 'single';
  return {
    key: `release:${r.slug}`,
    date: r.releaseDate,
    kind: type,
    title: single ? `“${r.title}” released` : `${r.title}`,
    desc: single
      ? 'Single, streaming on Spotify.'
      : `${type}${r.tracks?.length ? `, ${r.tracks.length} original songs` : ''}.`,
    to: `/music/${single ? (r.tracks?.[0]?.slug || r.slug) : r.slug}`,
  };
}

export default function Timeline() {
  const { releases } = useReleases();
  const { past } = useShows();

  const items = useMemo(() => {
    const list = [
      ...releases.filter((r) => r.releaseDate).map(releaseMilestone),
      ...factMilestones.filter((m) => m && m.date && m.title).map((m, i) => ({
        key: `fact:${i}`, date: m.date, kind: 'Milestone', title: m.title, desc: m.desc, to: m.link,
      })),
    ];
    return list.sort((a, b) => (a.date < b.date ? 1 : -1)); // newest first
  }, [releases]);

  const showStats = useMemo(() => {
    const dated = past.map((s) => String(s.date || '').slice(0, 4)).filter((y) => /^\d{4}$/.test(y));
    if (!dated.length) return null;
    const years = [...new Set(dated)].sort();
    return { count: past.length, years: years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : years[0] };
  }, [past]);

  if (!items.length && !showStats) return null;

  return (
    <div>
      {showStats && (
        <p className="mb-10 text-center text-lg text-purple-100">
          <Link to="/past-shows" className="font-extrabold text-green-400 hover:underline">{showStats.count} shows</Link>
          {' '}in the archive ({showStats.years}).
        </p>
      )}
      <ol className="relative mx-auto max-w-3xl border-l-2 border-purple-700 pl-6 sm:pl-8">
        {items.map((m) => (
          <li key={m.key} className="relative mb-8 last:mb-0">
            <span className="absolute -left-[33px] sm:-left-[41px] top-1.5 h-4 w-4 rounded-full border-2 border-green-400 bg-black shadow-[0_0_12px_rgba(34,197,94,0.6)]" aria-hidden="true" />
            <div className="rounded-xl border border-purple-800 bg-gray-900/70 p-4 transition md:hover:border-green-400 md:hover:bg-purple-950/60">
              <p className="text-sm font-bold uppercase tracking-widest text-green-400">
                <time dateTime={m.date}>{formatReleaseDate(m.date)}</time>
                <span className="text-purple-300"> · {m.kind}</span>
              </p>
              <h4 className="mt-1 text-lg font-extrabold text-white">
                {m.to ? <Link to={m.to} className="hover:text-green-300 hover:underline">{m.title}</Link> : m.title}
              </h4>
              {m.desc && <p className="mt-1 text-sm text-gray-200">{m.desc}</p>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
