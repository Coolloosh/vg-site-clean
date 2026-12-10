// showsData.js
//
// LEGACY list (2025). Shows are now managed in Google Calendar and read through
// src/data/useShows.js, which merges this list into the archive (src/data/legacyShows.js)
// and splits upcoming vs. past by date at runtime. Do not add new shows here.
//
// `upcomingShows` is kept with its old shape so pages that still import it keep working
// until they switch to useShows(). Posters are file names inside /public/showposters/.
export const upcomingShows = [
  {
    // OWNER-VERIFY: the Swim House poster (swim.webp) reads "4/12 2PM", but this entry says May 10, 2025.
    // The street address was removed from the notes (it looks like a private residence).
    slug: "Swim-House-5-10",
    date: "May 10, 2025",
    location: "Swim House",
    city: "Newark, DE",
    notes: "3-5pm",
    poster: "swim.webp",
    ticketNote: "$5 tickets at door"
  },
  {
    slug: "Union-Fire-House",
    date: "May 10, 2025",
    location: "Union Firehouse",
    city: "Mount Holly, NJ",
    notes: "9PM Set Time, 18 Washington St",
    poster: "union.webp",
    ticketNote: "$15 tickets at door"
  },
  {
    slug: "dp-5-14",
    date: "May 14, 2025",
    location: "Deer Park BOTB",
    city: "Newark, DE",
    notes: "21+",
    poster: "dpbotb.webp",
    ticketNote: "Free Entry"
  },
  {
    // OWNER-VERIFY: this entry was a copy of Swim House (same slug, notes, poster and ticket note).
    // Only the date, venue and city were different, so those are kept; everything else was removed.
    // Add the real time / poster / ticket info (or delete this entry if the show didn't happen).
    slug: "lettys-6-27",
    date: "June 27, 2025",
    location: "Letty's",
    city: "Newark, DE"
  }
];
