const BUNDLED_ASSETS = import.meta.glob('../assets/images/*.{jpg,jpeg,png,webp,svg}', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

const ASSET_BY_FILENAME: Record<string, string> = {};
for (const [key, value] of Object.entries(BUNDLED_ASSETS)) {
  const filename = key.split('/').pop();
  if (filename) {
    ASSET_BY_FILENAME[filename] = value;
  }
}

export function resolveAssetSrc(src: string | undefined, fallback = ''): string {
  const raw = (src || fallback || '').trim();
  if (!raw) return '';
  if (raw.startsWith('https://') || raw.startsWith('http://') || raw.startsWith('data:')) {
    return raw;
  }
  const filename = raw.split('/').pop();
  if (filename && ASSET_BY_FILENAME[filename]) {
    return ASSET_BY_FILENAME[filename];
  }
  return raw;
}
