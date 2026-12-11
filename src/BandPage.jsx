// /band — story, members (when verified), timeline of verifiable milestones.
import React from 'react';
import Timeline from './components/Timeline.jsx';
import PageHero from './PageHero.jsx';
import usePageMeta from './hooks/usePageMeta';
import { members } from './data/bandFacts';

export default function BandPage() {
  usePageMeta({
    title: 'Band',
    description: 'The story of Vanylla Godzylla, a Delaware rock band forged in Main Street bars and basement shows: releases, show history and booking.',
    image: '/band.webp',
    canonicalPath: '/band',
  });

  return (
    <div className="min-h-screen bg-black font-sans text-white">
      <PageHero
        image="/band.webp"
        mobileImage="/mobilebandhero.webp"
        imageAlt="Vanylla Godzylla on stage"
        title="About Us"
        subtitle={<span className="text-purple-300 text-2xl italic tracking-wide drop-shadow-[0_0_25px_rgba(0,255,0,0.3)]">shh...</span>}
        height="tall"
        cta={{ label: 'Book us / EPK', to: '/booking' }}
        secondaryCta={{ label: 'Listen', to: '/music' }}
        gradientClass="bg-gradient-to-b from-transparent via-black/30 to-black"
        imageClass="object-center brightness-50"
        titleFont="font-sans font-extrabold tracking-normal"
      />

      <div className="relative z-10 px-6 pb-24 pt-12">
        <section aria-labelledby="story-heading" className="mx-auto mb-20 max-w-4xl">
          <h2 id="story-heading" className="mb-6 text-center text-4xl md:text-5xl font-bold text-purple-300 drop-shadow">
            Tales Of the Beast
          </h2>
          {/* OWNER-VERIFY: tagline/identity is inconsistent across the site ("THE rock band from University of
              Delaware" here, "Delaware rock band" in meta, "UD's #1 party rock band" in the EPK). Pick one. */}
          <p className="mb-4 text-lg leading-relaxed text-purple-100">
            Vanylla Godzylla is THE rock band from University of Delaware. Formed in the stomach of Main Street (El Diablo) and refined in the heart (Deer Park Tavern), we&rsquo;ve cut our teeth playing sweaty, chaotic basement shows and raucous backyard parties, where the ceiling would sweat almost as much as the crowd. Now, we&rsquo;re working to earn a reputation as one of the hardest-hitting bands to come out of the region.
          </p>
          <p className="text-lg leading-relaxed text-purple-100">
            Our story is packed with wild gigs, weird stories, and moments that shaped us. Below is a glimpse into our journey.
          </p>
        </section>

        {members.length > 0 && (
          <section aria-labelledby="members-heading" className="mx-auto mb-20 max-w-5xl">
            <h3 id="members-heading" className="mb-8 text-center text-3xl md:text-4xl font-semibold text-green-400 drop-shadow">
              The Beast, Up Close
            </h3>
            <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {members.map((m) => (
                <li key={m.name} className="rounded-xl border border-purple-800 bg-gray-900/70 p-5 text-center">
                  <p className="text-xl font-extrabold text-white">{m.name}</p>
                  {m.role && <p className="text-purple-200">{m.role}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="timeline-heading" className="mx-auto max-w-6xl">
          <h3 id="timeline-heading" className="mb-8 text-center text-3xl md:text-4xl font-semibold text-green-400 drop-shadow">
            Where We&rsquo;ve Been
          </h3>
          <Timeline />
        </section>
      </div>
    </div>
  );
}
