// Explicit slug table: keeps every existing /music/<id> URL working when releases come from Spotify.
// Lookup order in releasesModel.js: Spotify ID → normalized title → slugify(title).
// Add a line here if Spotify ever renames a song that already has a page.

// Spotify TRACK id → legacy song page id (src/musicData.js `id`). IDs checked 2026-12-10.
export const trackSlugOverrides = {
  '0fIvbdXBA3g2xlSPWlSJw5': 'nothing-left',
  '0I6N2xDrVjGIrKGr9wLST5': 'two-weeks',
  '0k409Atjrca50Z3Xh1yqjM': 'flies',
  '1SM23CcbZiPr9cLLuAIp5G': 'naive',
  '3NIZkTgcbwptZqnA308HYh': 'temple',
  '7BuAjUubEWjLHx1BseA6gu': 'vultures',
  '2jVaqY1aG3MfcU9rHK96Ti': 'cocaine',
  '54efmELdOMhPsiwzobib46': 'inferno',
  '5zCpNXjqO0pq06SFwqBwJv': 'beast',
  '7KIr2oyJw3TLnvokbcwgdg': 'godcomplex',
  '6zrr0PA7eQfirXAYKQR2qP': 'air-raid',
  '3w9lUzpN7624leB4x2wC24': 'virginia',
};

// Normalized title (see normalizeTitle) → legacy song page id.
export const titleSlugOverrides = {
  'nothing left': 'nothing-left',
  'two weeks past': 'two-weeks',
  'flies of desire': 'flies',
  'so naive': 'naive',
  'all of your life': 'temple',
  'circling vultures': 'vultures',
  'cocaine': 'cocaine', // Spotify: "(Like It's) Cocaine"
  'my own inferno': 'inferno',
  'til i come down': 'beast',
  'god complex': 'godcomplex',
  'air raid': 'air-raid',
  'virginia': 'virginia',
};

// Spotify ALBUM/SINGLE id → release slug (only needed when slugify(title) isn't wanted).
export const releaseSlugOverrides = {
  '2138PDwIbHrWitAecJMAz3': 'where-the-angels-burn',
};
