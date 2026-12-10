// Single source of truth for the band's social / streaming profiles.
// Edit here and every nav, footer and menu picks it up.
// Order = display order.
export const SOCIAL_LINKS = [
  { id: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/vanylla.godzylla/' },
  { id: 'tiktok', label: 'TikTok', url: 'https://www.tiktok.com/@vanyllagodzylla' },
  // The old @vanyllagodzylla1282 handle returns 404.
  { id: 'youtube', label: 'YouTube', url: 'https://www.youtube.com/@VanyllaGodzylla' },
  { id: 'spotify', label: 'Spotify', url: 'https://open.spotify.com/artist/12x1KFm8qY060D9wyrjyqo' },
  { id: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/people/Vanylla-Godzylla/61569538812755/' },
];

export const SOCIAL = Object.fromEntries(SOCIAL_LINKS.map((s) => [s.id, s.url]));

export const SITE_URL = 'https://www.vanyllagodzylla.com';
export const SITE_NAME = 'Vanylla Godzylla';
export const COVERS_URL = 'https://www.vgcovers.com';
