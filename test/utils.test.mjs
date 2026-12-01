import test from 'node:test';
import assert from 'node:assert/strict';
import { slugify } from '../scripts/lib.mjs';

// Pure helper mirrors matching src/lib/utils.ts
const titleCase = (s) => s.replace(/(^|[-\s])\w/g, (m) => m.toUpperCase()).replace(/-/g, ' ');
const getResolutionTier = (width, height) => {
  const longEdge = Math.max(width, height);
  if (longEdge >= 3840) return '4K';
  if (longEdge >= 2560) return '2K';
  if (longEdge >= 1920) return 'HD';
  return null;
};

test('slugify normalizes diacritics, spaces, and punctuation', () => {
  assert.equal(slugify('Misty Nordic Alpine Lake!'), 'misty-nordic-alpine-lake');
  assert.equal(slugify('Café Résumé Naïve 4K'), 'cafe-resume-naive-4k');
  assert.equal(slugify('  --Hello___World--  '), 'hello-world');
});

test('titleCase formats slugs and lowercase phrases', () => {
  assert.equal(titleCase('dark-minimal'), 'Dark Minimal');
  assert.equal(titleCase('nature'), 'Nature');
  assert.equal(titleCase('deep space'), 'Deep Space');
});

test('getResolutionTier classifies landscape and portrait dimensions accurately', () => {
  assert.equal(getResolutionTier(3840, 2160), '4K');
  assert.equal(getResolutionTier(2560, 1440), '2K');
  assert.equal(getResolutionTier(1440, 2560), '2K');
  assert.equal(getResolutionTier(1920, 1080), 'HD');
  assert.equal(getResolutionTier(1080, 1920), 'HD');
  assert.equal(getResolutionTier(1408, 768), null);
});

test('studio-engine escapes XSS payloads, allowlists blend modes, caps layers, and clamps dimensions', async () => {
  const { renderStudioSvg, createLayer } = await import('../src/lib/studio-engine.ts');
  const evilText = createLayer('text', {
    text: '<script>alert(1)</script>"&',
    // @ts-expect-error testing untrusted runtime input
    blend: 'normal;background:url(javascript:alert(1))',
  });
  const manyLayers = Array.from({ length: 35 }, (_, i) =>
    i === 0 ? evilText : createLayer('stars', { id: `s-${i}` }),
  );

  const svg = renderStudioSvg({
    width: 999999,
    height: -50,
    bg: 'red;expression(alert(1))',
    layers: manyLayers,
  });

  // Escaped XSS payload in text layer
  assert.ok(!svg.includes('<script>alert(1)</script>'), 'raw <script> must not appear in SVG');
  assert.ok(svg.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), 'text payload must be XML-escaped');

  // Malicious blend mode rejected
  assert.ok(!svg.includes('javascript:alert'), 'malicious blend value must be stripped');

  // Dimensions clamped to 120..5120
  assert.ok(svg.includes('width="5120"'), 'width must be clamped to max 5120');
  assert.ok(svg.includes('height="120"'), 'height must be clamped to min 120');

  // Layer count capped at 20
  const layerMatches = svg.match(/id="layer-\d+"/g) || [];
  assert.equal(layerMatches.length, 20, 'rendered layers must be capped at 20');
});
