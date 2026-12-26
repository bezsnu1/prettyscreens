/** The same centered cover crop is used on both sides of the comparison. */
export const COMPARE_FORMATS = [
  { id: 'phone', label: 'Phone', width: 9, height: 16 },
  { id: 'desktop', label: 'Desktop', width: 16, height: 9 },
  { id: 'ultrawide', label: 'Ultrawide', width: 21, height: 9 },
  { id: 'dual', label: 'Dual', width: 32, height: 9 },
  { id: 'triple', label: 'Triple', width: 48, height: 9 },
] as const;

export type CompareFormat = (typeof COMPARE_FORMATS)[number];
type Candidate = { slug: string; width: number; height: number };

export function retainedPercent(image: Pick<Candidate, 'width' | 'height'>, format: CompareFormat) {
  const relative = (image.width * format.height) / (image.height * format.width);
  if (!Number.isFinite(relative) || relative <= 0) return 0;
  return Math.round(100 * Math.min(relative, 1 / relative));
}

export function closestFormat(image: Candidate) {
  return COMPARE_FORMATS.reduce((a, b) => retainedPercent(image, b) > retainedPercent(image, a) ? b : a);
}

// Resolve links from the public index only. No local folders or history are serialized.
export function resolveComparison<T extends Candidate>(items: readonly T[], hash: string) {
  const args = new URLSearchParams(hash.replace(/^#/, ''));
  const [left, right] = (args.get('compare') || '').split(',', 2);
  const a = items.find((item) => item.slug === left) ?? items[0];
  if (!a) return null;
  const format = COMPARE_FORMATS.find((format) => format.id === args.get('screen')) ?? closestFormat(a);
  const others = items.filter((item) => item.slug !== a.slug);
  const b = others.find((item) => item.slug === right)
    ?? others.find((item) => closestFormat(item).id === format.id)
    ?? others[0];
  if (!b) return null;
  const value = Number(args.get('split') || 50);
  const split = Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value))) : 50;
  return { a, b, format, split, open: Boolean(left && left === a.slug) };
}

export type PreviewTone = 'off' | 'light' | 'dark';

export function previewTone(hash: string): PreviewTone {
  const tone = new URLSearchParams(hash.replace(/^#/, '')).get('preview');
  return tone === 'light' || tone === 'dark' ? tone : 'off';
}

export function comparisonHash(a: Candidate, b: Candidate, format: CompareFormat, split: number, tone: PreviewTone = 'off') {
  const params = new URLSearchParams({ compare: a.slug + ',' + b.slug, screen: format.id, split: String(split) });
  if (tone !== 'off') params.set('preview', tone);
  return '#' + params;
}
