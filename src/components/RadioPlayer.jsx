// V.G. Radio — persistent album player, mounted once in Layout so playback survives navigation.
//
// - Streams the AAC encodes from src/media/audio.json (≈3–5 MB per song instead of 57–92 MB WAVs).
// - Nothing is downloaded until the visitor presses play (no <audio> exists before that; preload="none").
// - Other components start it with:  window.dispatchEvent(new CustomEvent('vg-radio', { detail: { action: 'play', slug } }))
//   (`slug` = a song page id like "nothing-left"; omit it to start the album from track 1).
//   The listener runs synchronously inside the click, so mobile Safari treats it as a user gesture.
//
// Titles are kept here (not read from useReleases) on purpose: this component is in the always-loaded
// Layout chunk, and useReleases pulls in all of src/musicData.js (lyrics + 125 covers).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import audioMap from '../media/audio.json';

export const RADIO_EVENT = 'vg-radio';

/** Start V.G. Radio from anywhere (call it inside a click handler). */
export function playRadio(slug) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(RADIO_EVENT, { detail: { action: 'play', slug } }));
}

const ALBUM_TITLE = 'Where The Angels Burn';

// Album order, titles as on Spotify. `slug` = the song page (/music/<slug>).
const RAW_TRACKS = [
  { n: 1, slug: 'nothing-left', title: 'Nothing Left' },
  { n: 2, slug: 'two-weeks', title: 'Two Weeks Past' },
  { n: 3, slug: 'flies', title: 'Flies Of Desire' },
  { n: 4, slug: 'naive', title: 'So Naive' },
  { n: 5, slug: 'temple', title: 'All Of Your Life' },
  { n: 6, slug: 'vultures', title: 'Circling Vultures' },
  { n: 7, slug: 'cocaine', title: "(Like It's) Cocaine" },
  { n: 8, slug: 'inferno', title: 'My Own Inferno' },
  { n: 9, slug: 'beast', title: 'Til I Come Down' },
  { n: 10, slug: 'godcomplex', title: 'God Complex' },
  { n: 11, slug: 'air-raid', title: 'Air Raid' },
  { n: 12, slug: 'virginia', title: 'Virginia' },
  // OWNER-VERIFY: should Version X be public? It is not on Spotify (it was in the old player too).
  { n: 13, slug: null, title: 'Flies of Desire (Version X)' },
];

// audio.json is keyed by the old WAV path (/songN.wav) → AAC encode under /audio/.
export const RADIO_TRACKS = RAW_TRACKS
  .map((t) => ({ ...t, file: `/song${t.n}.wav` }))
  .map((t) => ({ ...t, src: audioMap[t.file]?.src, duration: audioMap[t.file]?.duration || 0 }))
  .filter((t) => t.src);

function fmtTime(s) {
  if (!Number.isFinite(s) || s < 0) return '0:00';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}

const ICON = 'w-5 h-5';
const PlayIcon = () => <svg viewBox="0 0 24 24" className={ICON} fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>;
const PauseIcon = () => <svg viewBox="0 0 24 24" className={ICON} fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>;
const PrevIcon = () => <svg viewBox="0 0 24 24" className={ICON} fill="currentColor" aria-hidden="true"><path d="M6 6h2v12H6zM9.5 12 18 18V6z" /></svg>;
const NextIcon = () => <svg viewBox="0 0 24 24" className={ICON} fill="currentColor" aria-hidden="true"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z" /></svg>;
const RadioIcon = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="12" cy="12" r="2" /><path d="M16.24 7.76a6 6 0 0 1 0 8.49M7.76 16.24a6 6 0 0 1 0-8.49M19.07 4.93a10 10 0 0 1 0 14.14M4.93 19.07a10 10 0 0 1 0-14.14" />
  </svg>
);

const ROUND = 'inline-flex items-center justify-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-300';

export default function RadioPlayer() {
  const audioRef = useRef(null);
  const panelRef = useRef(null);
  const toggleRef = useRef(null);
  const [index, setIndex] = useState(0);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState(null);
  const indexRef = useRef(0);
  const loadRef = useRef(null);

  const track = RADIO_TRACKS[index] || RADIO_TRACKS[0];

  // Create the <audio> lazily, inside the first user gesture.
  const getAudio = useCallback(() => {
    if (audioRef.current) return audioRef.current;
    const a = new Audio();
    a.preload = 'none';
    a.addEventListener('play', () => setPlaying(true));
    a.addEventListener('pause', () => setPlaying(false));
    a.addEventListener('timeupdate', () => setTime(a.currentTime));
    a.addEventListener('loadedmetadata', () => setDuration(a.duration));
    a.addEventListener('error', () => { setPlaying(false); setError('Could not load this track.'); });
    a.addEventListener('ended', () => {
      const next = indexRef.current + 1;
      if (next < RADIO_TRACKS.length) loadRef.current?.(next);
      else setPlaying(false);
    });
    audioRef.current = a;
    return a;
  }, []);

  const loadAndPlay = useCallback((i) => {
    const n = ((i % RADIO_TRACKS.length) + RADIO_TRACKS.length) % RADIO_TRACKS.length;
    const t = RADIO_TRACKS[n];
    const a = getAudio();
    indexRef.current = n;
    setIndex(n);
    setStarted(true);
    setError(null);
    setTime(0);
    setDuration(t.duration);
    a.src = t.src;
    const p = a.play();
    if (p && typeof p.catch === 'function') p.catch(() => setPlaying(false));
  }, [getAudio]);
  useEffect(() => { loadRef.current = loadAndPlay; }, [loadAndPlay]);

  const togglePlay = () => {
    const a = audioRef.current;
    if (!a || !started) { loadAndPlay(indexRef.current); return; }
    if (a.paused) {
      const p = a.play();
      if (p && typeof p.catch === 'function') p.catch(() => setPlaying(false));
    } else a.pause();
  };

  const next = () => loadAndPlay(indexRef.current + 1);
  const prev = () => {
    const a = audioRef.current;
    if (a && started && a.currentTime > 3) { a.currentTime = 0; return; }
    loadAndPlay(indexRef.current - 1);
  };

  const seek = (e) => {
    const a = audioRef.current;
    const v = Number(e.target.value);
    if (a && started && Number.isFinite(v)) { a.currentTime = v; setTime(v); }
  };

  // Start from other components (home "Play the album", song pages).
  useEffect(() => {
    const onRadio = (e) => {
      const { action, slug } = e.detail || {};
      if (action !== 'play') return;
      const i = slug ? RADIO_TRACKS.findIndex((t) => t.slug === slug) : 0;
      loadAndPlay(i >= 0 ? i : 0);
      setExpanded(true);
    };
    window.addEventListener(RADIO_EVENT, onRadio);
    return () => window.removeEventListener(RADIO_EVENT, onRadio);
  }, [loadAndPlay]);

  // Lock-screen / headset controls.
  useEffect(() => {
    if (!started || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: track.title, artist: 'Vanylla Godzylla', album: ALBUM_TITLE });
      navigator.mediaSession.setActionHandler('nexttrack', () => loadAndPlay(indexRef.current + 1));
      navigator.mediaSession.setActionHandler('previoustrack', () => loadAndPlay(indexRef.current - 1));
    } catch { /* unsupported */ }
  }, [started, track, loadAndPlay]);

  useEffect(() => () => { audioRef.current?.pause(); }, []);

  const collapse = () => {
    setExpanded(false);
    requestAnimationFrame(() => toggleRef.current?.focus());
  };

  useEffect(() => {
    if (expanded) panelRef.current?.querySelector('[data-autofocus]')?.focus();
  }, [expanded]);

  const stop = () => {
    const a = audioRef.current;
    if (a) { a.pause(); a.currentTime = 0; }
    setTime(0);
    collapse();
  };

  if (!RADIO_TRACKS.length) return null;
  const total = duration || track.duration || 0;

  return (
    <div
      className="fixed right-3 sm:right-5 z-40 flex flex-col items-end gap-2 text-white"
      style={{ bottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
    >
      {expanded && (
        <section
          id="vg-radio-panel"
          ref={panelRef}
          aria-label="V.G. Radio player"
          onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); collapse(); } }}
          className="w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl border border-green-700 bg-gradient-to-br from-gray-950 via-black to-black shadow-[0_0_24px_rgba(34,197,94,0.3)] overflow-hidden"
        >
          <div className="flex items-start justify-between gap-3 px-4 pt-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-purple-300">V.G. Radio</p>
              <p className="truncate text-base font-extrabold uppercase tracking-wide text-green-400" aria-live="polite">
                {track.title}
              </p>
              <p className="truncate text-xs text-gray-300">
                {track.slug ? <Link to={`/music/${track.slug}`} className="underline-offset-2 hover:underline hover:text-green-300">{ALBUM_TITLE}</Link> : ALBUM_TITLE}
              </p>
            </div>
            <button
              type="button"
              onClick={stop}
              className={`${ROUND} h-8 w-8 shrink-0 text-purple-300 hover:text-red-400`}
              aria-label="Stop and close V.G. Radio"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>

          <div className="px-4 pt-3">
            <input
              type="range"
              min="0"
              max={Math.max(1, Math.floor(total))}
              step="1"
              value={Math.min(Math.floor(time), Math.floor(total) || 1)}
              onChange={seek}
              disabled={!started}
              aria-label={`Seek in ${track.title}`}
              aria-valuetext={`${fmtTime(time)} of ${fmtTime(total)}`}
              className="w-full accent-green-400 disabled:opacity-50"
            />
            <div className="flex justify-between text-[11px] tabular-nums text-gray-300">
              <span>{fmtTime(time)}</span>
              <span>{fmtTime(total)}</span>
            </div>
            {error && <p role="alert" className="mt-1 text-xs text-red-300">{error}</p>}
          </div>

          <div className="flex items-center justify-center gap-5 py-3">
            <button type="button" onClick={prev} className={`${ROUND} h-10 w-10 bg-purple-800 hover:bg-purple-600`} aria-label="Previous track">
              <PrevIcon />
            </button>
            <button
              type="button"
              data-autofocus
              onClick={togglePlay}
              className={`${ROUND} h-12 w-12 bg-green-500 text-black hover:bg-green-400 shadow-[0_0_18px_rgba(34,197,94,0.5)]`}
              aria-label={playing ? `Pause ${track.title}` : `Play ${track.title}`}
            >
              {playing ? <PauseIcon /> : <PlayIcon />}
            </button>
            <button type="button" onClick={next} className={`${ROUND} h-10 w-10 bg-purple-800 hover:bg-purple-600`} aria-label="Next track">
              <NextIcon />
            </button>
          </div>

          <details className="border-t border-green-800/60 group">
            <summary className="cursor-pointer select-none px-4 py-2 text-xs font-bold uppercase tracking-widest text-purple-300 hover:text-green-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-green-300">
              Track list ({RADIO_TRACKS.length})
            </summary>
            <ol className="max-h-56 overflow-y-auto pb-2">
              {RADIO_TRACKS.map((t, i) => (
                <li key={t.file}>
                  <button
                    type="button"
                    onClick={() => loadAndPlay(i)}
                    aria-current={i === index ? 'true' : undefined}
                    className={`flex w-full items-center gap-3 px-4 py-1.5 text-left text-sm hover:bg-purple-900/50 focus-visible:outline-none focus-visible:bg-purple-900/60 ${i === index ? 'text-green-400 font-bold' : 'text-gray-200'}`}
                  >
                    <span className="w-5 shrink-0 text-right text-xs tabular-nums text-gray-400">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate">{t.title}</span>
                    <span className="text-xs tabular-nums text-gray-400">{fmtTime(t.duration)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </details>
        </section>
      )}

      <div className="flex items-center gap-2">
        {started && !expanded && (
          <button
            type="button"
            onClick={togglePlay}
            className={`${ROUND} h-10 w-10 border border-green-700 bg-black/90 text-green-400 hover:text-green-300 shadow-[0_0_14px_rgba(34,197,94,0.35)]`}
            aria-label={playing ? `Pause ${track.title}` : `Play ${track.title}`}
          >
            {playing ? <PauseIcon /> : <PlayIcon />}
          </button>
        )}
        <button
          ref={toggleRef}
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-controls="vg-radio-panel"
          className="inline-flex h-10 max-w-[60vw] items-center gap-2 rounded-full border border-green-700 bg-black/90 px-4 text-xs font-bold uppercase tracking-widest text-purple-200 shadow-[0_0_14px_rgba(34,197,94,0.35)] backdrop-blur hover:text-green-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-300"
        >
          <span className={playing ? 'text-green-400 animate-pulse' : 'text-green-400'}><RadioIcon /></span>
          <span className="truncate">{playing && !expanded ? track.title : 'V.G. Radio'}</span>
          <span className="sr-only">{expanded ? ' (hide player)' : ' (show player)'}</span>
        </button>
      </div>
    </div>
  );
}
