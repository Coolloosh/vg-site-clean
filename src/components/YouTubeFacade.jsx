import React, { useState } from 'react';

/**
 * Click-to-load YouTube player. Shows the video thumbnail and a play button; the real
 * iframe (youtube-nocookie.com, autoplay) is only created after the visitor clicks.
 * Saves ~1 MB of player JS per embed and keeps YouTube as host (views still count).
 *
 * <YouTubeFacade id="VIDEO_ID" title="Song name (live at …)" className="rounded-xl" />
 * Never render it inside a hidden container; render nothing instead.
 */
export default function YouTubeFacade({ id, title = 'YouTube video', className = '', start }) {
  const [active, setActive] = useState(false);
  if (!id) return null;

  const params = new URLSearchParams({ autoplay: '1', rel: '0', modestbranding: '1' });
  if (start) params.set('start', String(start));

  return (
    <div className={`relative w-full aspect-video overflow-hidden bg-black ${className}`}>
      {active ? (
        <iframe
          className="absolute inset-0 w-full h-full"
          src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?${params}`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : (
        <button
          type="button"
          onClick={() => setActive(true)}
          className="group absolute inset-0 w-full h-full focus:outline-none focus-visible:ring-4 focus-visible:ring-green-400"
          aria-label={`Play video: ${title}`}
        >
          <img
            src={`https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`}
            alt=""
            loading="lazy"
            decoding="async"
            width="480"
            height="360"
            className="absolute inset-0 w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
          />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex items-center justify-center w-16 h-11 md:w-20 md:h-14 rounded-2xl bg-red-600/90 group-hover:bg-red-600 shadow-lg transition-colors">
              <svg viewBox="0 0 24 24" className="w-7 h-7 md:w-9 md:h-9 text-white" fill="currentColor" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
