export const DIMENSION_PRESETS = Object.freeze([
  { id: 'uhd', label: '4K UHD', width: 3840, height: 2160 },
  { id: 'fhd', label: 'Full HD', width: 1920, height: 1080 },
  { id: 'hd', label: 'HD', width: 1280, height: 720 },
  { id: 'social', label: 'Social card', width: 1200, height: 630 },
  { id: 'square', label: 'Square', width: 1080, height: 1080 },
  { id: 'story', label: 'Story', width: 1080, height: 1920 },
  { id: 'thumb', label: 'Thumbnail', width: 400, height: 400 },
  { id: 'icon', label: 'Icon', width: 256, height: 256 },
]);

export const PERCENT_PRESETS = Object.freeze([75, 50, 25]);

export const QUALITY_PRESETS = Object.freeze([
  { id: 'small', label: 'Smaller', value: 60 },
  { id: 'balanced', label: 'Balanced', value: 80 },
  { id: 'high', label: 'High', value: 92 },
]);

export const DEFAULT_QUALITY = 80;
export const MAX_UPSCALE_PERCENT = 400;
