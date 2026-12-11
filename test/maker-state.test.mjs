import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampCustomDim,
  clampZoom,
  createDefaultMakerState,
  filterMakerSources,
  MakerHistory,
  parseMakerState,
  sanitizeHex,
  serializeMakerHash,
} from '../src/lib/maker-state.ts';

test('clampCustomDim and clampZoom enforce safe bounds cleanly', () => {
  assert.equal(clampCustomDim(120, 1920), 480);
  assert.equal(clampCustomDim(99999, 1920), 5120);
  assert.equal(clampCustomDim('2560', 1920), 2560);
  assert.equal(clampCustomDim('not-a-number', 1440), 1440);

  assert.equal(clampZoom(50), 100);
  assert.equal(clampZoom(250), 200);
  assert.equal(clampZoom('145'), 145);
  assert.equal(sanitizeHex('E8C27A', '#ffffff'), '#e8c27a');
  assert.equal(sanitizeHex('javascript:alert(1)', '#ffffff'), '#ffffff');
});

test('serializeMakerHash and parseMakerState round-trip Maker 2.0 fields and preserve legacy links', () => {
  const validBgs = new Set(['lofoten-winter-peaks-emerald-aurora-fjord', 'g-night', 'black']);
  const isOk = (id) => validBgs.has(id);
  const base = createDefaultMakerState('lofoten-winter-peaks-emerald-aurora-fjord');

  const custom = {
    ...base,
    bg: 'custom',
    c1: '#112233',
    c2: '#445566',
    ang: 215,
    text: 'The obstacle is the way.',
    author: 'Marcus Aurelius',
    font: 'card',
    scale: 'l',
    pos: 'low',
    ink: '#e8c27a',
    dim: 40,
    blur: 6,
    grade: 'moody',
    vig: 35,
    grain: 18,
    zoom: 155,
    ox: 0.25,
    oy: -0.4,
    size: 'custom',
    cw: 3200,
    ch: 1800,
    fmt: 'webp',
  };

  const hash = serializeMakerHash(custom);
  const restored = parseMakerState('', `#${hash}`, base, isOk);
  assert.equal(restored.bg, 'custom');
  assert.equal(restored.c1, '#112233');
  assert.equal(restored.c2, '#445566');
  assert.equal(restored.ang, 215);
  assert.equal(restored.text, 'The obstacle is the way.');
  assert.equal(restored.author, 'Marcus Aurelius');
  assert.equal(restored.font, 'card');
  assert.equal(restored.scale, 'l');
  assert.equal(restored.pos, 'low');
  assert.equal(restored.ink, '#e8c27a');
  assert.equal(restored.dim, 40);
  assert.equal(restored.blur, 6);
  assert.equal(restored.grade, 'moody');
  assert.equal(restored.vig, 35);
  assert.equal(restored.grain, 18);
  assert.equal(restored.zoom, 155);
  assert.equal(restored.size, 'custom');
  assert.equal(restored.cw, 3200);
  assert.equal(restored.ch, 1800);
  assert.equal(restored.fmt, 'webp');
  assert.equal(restored.ox, 0.25);
  assert.equal(restored.oy, -0.4);

  // Legacy 1.0 hash links and untrusted out-of-range values
  const legacy = parseMakerState(
    '?remix=a878f0',
    '#t=Stay+curious.&bg=black&d=999&zm=900&s=3840x2160&gr=evil&fmt=exe&cw=99999&ch=10&o=4,-9',
    base,
    isOk,
  );
  assert.equal(legacy.text, 'Stay curious.');
  assert.equal(legacy.bg, 'black');
  assert.equal(legacy.remix, '#a878f0');
  assert.equal(legacy.dim, 80);
  assert.equal(legacy.zoom, 200);
  assert.equal(legacy.size, '3840x2160');
  assert.equal(legacy.grade, 'none');
  assert.equal(legacy.fmt, 'png');
  assert.equal(legacy.cw, 5120);
  assert.equal(legacy.ch, 480);
  assert.equal(legacy.ox, 1);
  assert.equal(legacy.oy, -1);

  // Private uploaded photos ("mine") never leak into shareable URL hashes
  const mineHash = serializeMakerHash({ ...base, bg: 'mine' });
  assert.ok(!mineHash.includes('bg=mine'));
});

test('filterMakerSources matches search queries and device/dark/nature chips accurately', () => {
  const catalog = [
    { slug: 'lofoten-aurora-4k', title: 'Lofoten Winter Aurora', o: 'landscape', cat: 'winter', k: 'aurora night snow', d: 1, n: 1 },
    { slug: 'minimal-linen-phone', title: 'Warm Linen Texture', o: 'portrait', cat: 'minimal', k: 'minimal light beige' },
    { slug: 'redwood-sunbeams-4k', title: 'Redwood Forest Sunbeams', o: 'landscape', cat: 'nature', k: 'forest trees green', n: 1 },
  ];

  assert.equal(filterMakerSources(catalog, '', 'all').length, 3);
  assert.deepEqual(
    filterMakerSources(catalog, '', 'phone').map((x) => x.slug),
    ['minimal-linen-phone'],
  );
  assert.deepEqual(
    filterMakerSources(catalog, '', 'dark').map((x) => x.slug),
    ['lofoten-aurora-4k'],
  );
  assert.deepEqual(
    filterMakerSources(catalog, 'forest trees', 'nature').map((x) => x.slug),
    ['redwood-sunbeams-4k'],
  );
  assert.equal(filterMakerSources(catalog, 'nonexistent', 'all').length, 0);
});

test('MakerHistory supports undo, redo, deduplication, and branching cleanly', () => {
  const h = new MakerHistory({ text: 'A', dim: 25 }, 5);
  assert.equal(h.canUndo(), false);
  assert.equal(h.canRedo(), false);

  h.push({ text: 'A', dim: 25 }); // duplicate ignored
  assert.equal(h.canUndo(), false);

  h.push({ text: 'B', dim: 30 });
  h.push({ text: 'C', dim: 40 });
  assert.equal(h.canUndo(), true);
  assert.deepEqual(h.undo(), { text: 'B', dim: 30 });
  assert.equal(h.canRedo(), true);
  assert.deepEqual(h.redo(), { text: 'C', dim: 40 });

  // Undo then push a new branch clears forward redo history
  h.undo();
  h.push({ text: 'D', dim: 10 });
  assert.equal(h.canRedo(), false);
  assert.deepEqual(h.undo(), { text: 'B', dim: 30 });
});
