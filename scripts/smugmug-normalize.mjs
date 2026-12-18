// Shape of the SmugMug data saved in src/data/smugmug/<slug>.json.
// The site never shows a photo larger than X4 (2048 pixels on the long side), even where a
// SmugMug gallery allows bigger, so the full-size originals stay on SmugMug.
export const SIZES = { S: 'ImageSizeSmall', M: 'ImageSizeMedium', L: 'ImageSizeLarge', XL: 'ImageSizeXLarge',
  X2: 'ImageSizeX2Large', X3: 'ImageSizeX3Large', X4: 'ImageSizeX4Large' };

export function normalizeImage(img, sd, md) {
  const m = md || {};
  const sizes = {};
  for (const [k, name] of Object.entries(SIZES)) {
    const s = sd && sd[name];
    if (s && s.Url) sizes[k] = [s.Url, s.Width, s.Height];
  }
  // Photo number from the file name: "Trip-123.jpg" or Lightroom's "Trip (123 of 341).jpg".
  const num = /(\d+)\.[a-z0-9]+$/i.exec(img.FileName || '') || /\((\d+) of \d+\)\.[a-z0-9]+$/i.exec(img.FileName || '');
  const model = String(m.Model || '');
  return {
    key: img.ImageKey, file: img.FileName || '', n: num ? +num[1] : null,
    title: img.Title || '', caption: (img.Caption || '').replace(/^(Story\s+)?\d{1,3}\s+[—–-]\s+/, ''),
    keywords: img.KeywordArray || [], webUri: img.WebUri,
    w: img.OriginalWidth, h: img.OriginalHeight,
    exif: {
      make: m.Make || '', model, lens: m.Lens || '',
      focal: m.FocalLength ? m.FocalLength.replace(/\.0 mm$/, 'mm').replace(/ mm$/, 'mm') : '',
      aperture: m.Aperture ? `f/${m.Aperture}` : '', shutter: m.Exposure ? `${m.Exposure}s` : '',
      iso: m.ISO ? `ISO ${m.ISO}` : '', taken: m.DateTimeCreated || '',
    },
    lat: +img.Latitude || null, lng: +img.Longitude || null, sizes,
  };
}

export function normalizeAlbum(a, images) {
  return { key: a.AlbumKey, urlName: a.UrlName, title: a.Title || a.Name, description: a.Description || '',
    webUri: a.WebUri, updated: a.ImagesLastUpdated || '', images };
}

export const isPhoto = (img) => !img.Hidden && !img.IsVideo && !/\.(mp4|mov|m4v|avi)$/i.test(img.FileName || '');
