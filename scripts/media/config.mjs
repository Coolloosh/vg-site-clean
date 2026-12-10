// Shared media-pipeline settings. Encode settings measured in audit/02 §8b
// (sharp/libvips: WebP q78, AVIF q55 — ~-92% bytes vs originals at 640 w).

export const QUALITY = Object.freeze({ webp: 78, avif: 55, jpeg: 80, lqip: 40 });

/** Output formats, in <picture> preference order. */
export const FORMATS = Object.freeze(['avif', 'webp']);

/** Widths for Drive-published photos (media:publish). Never upscaled. */
export const PUBLISH_WIDTHS = Object.freeze([640, 1280, 1920, 2560]);

/** Widths for site-chrome images (optimize-images). Never upscaled. */
export const SITE_WIDTHS = Object.freeze([320, 640, 960, 1280, 1920]);

/** Logo is rendered at 72–80 CSS px; 96/160/240 covers 1x–3x DPR. */
export const LOGO_WIDTHS = Object.freeze([96, 160, 240]);

/** LQIP placeholder width (px). Must stay ≤ 24 to keep data URIs tiny. */
export const LQIP_WIDTH = 16;

export const CACHE = Object.freeze({
  immutable: 31536000, // derivatives: content-addressed keys
  manifest: 60, // index / albums / audio (max-age=60, swr at the CDN)
});

export const VERSIONS_TO_KEEP = 10;
export const PURGE_GRACE_DAYS = 7;

export const AUDIO = Object.freeze({ codec: 'aac', bitrate: '160k', ext: 'm4a' });

export const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.tif', '.tiff', '.heic', '.heif', '.avif']);
export const HEIC_EXTS = new Set(['.heic', '.heif']);
export const RAW_EXTS = new Set(['.nef', '.cr2', '.cr3', '.arw', '.dng', '.raf', '.orf', '.rw2']);
export const AUDIO_EXTS = new Set(['.wav', '.aif', '.aiff', '.flac', '.mp3', '.m4a', '.aac']);
/** Google Drive for desktop placeholder / shortcut files (never real media). */
export const DRIVE_PLACEHOLDER_EXTS = new Set([
  '.gdoc', '.gsheet', '.gslides', '.gdraw', '.gform', '.gmap', '.gsite', '.gjam', '.gtable',
  '.gscript', '.gshortcut', '.glink', '.lnk', '.url', '.webloc',
]);
export const SIDECAR_NAMES = new Set(['captions.txt', 'album.json']);

export const MANIFEST_KEYS = Object.freeze({
  index: 'manifests/index.json',
  audio: 'manifests/audio.json',
  state: 'manifests/_state.json',
  album: (slug) => `manifests/albums/${slug}.json`,
  version: (id) => `manifests/versions/${id}.json`,
});

export const mediaKey = (md5, width, ext) => `media/${md5}/${width}.${ext}`;
export const audioKey = (md5) => `audio/${md5}.${AUDIO.ext}`;
