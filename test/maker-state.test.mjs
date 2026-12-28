import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  clampCustomDim,
  clampZoom,
  createDefaultMakerState,
  filterMakerSources,
  hexLuma,
  inferMakerSizeForSource,
  isDarkInk,
  isSoftCrop,
  MakerHistory,
  parseMakerState,
  resolveMakerInitialTab,
  sanitizeHex,
  sanitizeSavedDesignThumb,
  sanitizeSavedMakerState,
  serializeMakerHash,
  sizeGroupForSize,
} from '../src/lib/maker-state.ts';
import { buildEditQuoteHref } from '../src/lib/motivation-sources.ts';

test('clampCustomDim and clampZoom enforce safe bounds cleanly', () => {
  assert.equal(clampCustomDim(120, 1920), 480);
  assert.equal(clampCustomDim(99999, 1920), 7680);
  assert.equal(clampCustomDim('5760', 1920), 5760);
  assert.equal(clampCustomDim('2560', 1920), 2560);
  assert.equal(clampCustomDim('not-a-number', 1440), 1440);

  assert.equal(clampZoom(50), 100);
  assert.equal(clampZoom(250), 200);
  assert.equal(clampZoom('145'), 145);
  assert.equal(sanitizeHex('E8C27A', '#ffffff'), '#e8c27a');
  assert.equal(sanitizeHex('javascript:alert(1)', '#ffffff'), '#ffffff');
});

test('serializeMakerHash and parseMakerState round-trip Maker 3.0 fields and preserve legacy links', () => {
  const validBgs = new Set(['lofoten-winter-peaks-emerald-aurora-fjord', 'g-night', 'black']);
  const isOk = (id) => validBgs.has(id);
  const base = createDefaultMakerState('lofoten-winter-peaks-emerald-aurora-fjord');

  const custom = {
    ...base,
    bg: 'custom',
    c1: '#112233',
    c2: '#445566',
    ang: 215,
    gtype: 'radial',
    text: 'The obstacle is the way.',
    author: 'Marcus Aurelius',
    font: 'italic',
    scale: 'xl',
    fsize: 148,
    pos: 'low',
    tx: 0.22,
    ty: 0.72,
    align: 'left',
    ink: '#3a7bd5',
    topacity: 84,
    tback: 'pill',
    twidth: 64,
    dim: 40,
    blur: 6,
    grade: 'matte',
    vig: 35,
    grain: 18,
    contrast: 118,
    sat: 82,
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
  assert.equal(restored.gtype, 'radial');
  assert.equal(restored.text, 'The obstacle is the way.');
  assert.equal(restored.author, 'Marcus Aurelius');
  assert.equal(restored.font, 'italic');
  assert.equal(restored.scale, 'xl');
  assert.equal(restored.fsize, 148);
  assert.equal(restored.pos, 'low');
  assert.equal(restored.tx, 0.22);
  assert.equal(restored.ty, 0.72);
  assert.equal(restored.align, 'left');
  assert.equal(restored.ink, '#3a7bd5');
  assert.equal(restored.topacity, 84);
  assert.equal(restored.tback, 'pill');
  assert.equal(restored.twidth, 64);
  assert.equal(restored.dim, 40);
  assert.equal(restored.blur, 6);
  assert.equal(restored.grade, 'matte');
  assert.equal(restored.vig, 35);
  assert.equal(restored.grain, 18);
  assert.equal(restored.contrast, 118);
  assert.equal(restored.sat, 82);
  assert.equal(restored.zoom, 155);
  assert.equal(restored.size, 'custom');
  assert.equal(restored.cw, 3200);
  assert.equal(restored.ch, 1800);
  assert.equal(restored.fmt, 'webp');
  assert.equal(restored.ox, 0.25);
  assert.equal(restored.oy, -0.4);

  // Legacy #p=top|middle|low links map cleanly to normalized tx/ty coordinates
  const legacyTop = parseMakerState('', '#t=Hello&p=top', base, isOk);
  assert.equal(legacyTop.pos, 'top');
  assert.equal(legacyTop.tx, 0.5);
  assert.equal(legacyTop.ty, 0.34);

  const legacyLow = parseMakerState('', '#t=Hello&p=low', base, isOk);
  assert.equal(legacyLow.pos, 'low');
  assert.equal(legacyLow.tx, 0.5);
  assert.equal(legacyLow.ty, 0.72);

  // Legacy 1.0 hash links and untrusted out-of-range values
  const legacy = parseMakerState(
    '?remix=a878f0',
    '#t=Stay+curious.&bg=black&d=999&zm=900&s=3840x2160&gr=evil&fmt=exe&cw=99999&ch=10&o=4,-9&tx=2&ty=-1&ct=999&sa=-5&op=5&tw=999',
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
  assert.equal(legacy.cw, 7680);
  assert.equal(legacy.ch, 480);
  assert.equal(legacy.ox, 1);
  assert.equal(legacy.oy, -1);
  assert.equal(legacy.tx, 0.92);
  assert.equal(legacy.ty, 0.12);
  assert.equal(legacy.contrast, 140);
  assert.equal(legacy.sat, 0);
  assert.equal(legacy.topacity, 30);
  assert.equal(legacy.twidth, 92);

  // Private uploaded photos ("mine") never leak into shareable URL hashes
  const mineHash = serializeMakerHash({ ...base, bg: 'mine' });
  assert.ok(!mineHash.includes('bg=mine'));
});

test('parseMakerState handles 1-click Edit Quote query parameters (author, tone, font, ink)', () => {
  const validBgs = new Set(['warm-linen-sunlit-plaster-shadows-phone', 'black']);
  const isOk = (id) => validBgs.has(id);
  const base = createDefaultMakerState('black');

  const lightQuote = parseMakerState(
    '?bg=warm-linen-sunlit-plaster-shadows-phone&text=Direction+over+speed.&author=Seneca&tone=light&font=mono',
    '',
    base,
    isOk,
  );
  assert.equal(lightQuote.bg, 'warm-linen-sunlit-plaster-shadows-phone');
  assert.equal(lightQuote.text, 'Direction over speed.');
  assert.equal(lightQuote.author, 'Seneca');
  assert.equal(lightQuote.ink, '#151515');
  assert.equal(lightQuote.dim, 8);
  assert.equal(lightQuote.tback, 'none');
  assert.equal(lightQuote.font, 'mono');

  const explicitInk = parseMakerState('?tone=light&ink=0071e3', '', base, isOk);
  assert.equal(explicitInk.ink, '#0071e3');

  const editHref = buildEditQuoteHref('morning-direction-over-speed-warm-plaster-quote-phone');
  assert.ok(editHref.startsWith('/motivation/create/#'));
  assert.ok(editHref.includes('bg=warm-linen-sunlit-plaster-shadows-phone'));
  assert.ok(editHref.includes('tone=light'));
  assert.equal(buildEditQuoteHref('unknown-slug'), '/motivation/create/');

  // Hash-based Edit Quote deep-link parses identically to legacy ?query links
  const hashQuote = parseMakerState('', editHref.slice(editHref.indexOf('#')), base, isOk);
  assert.equal(hashQuote.bg, 'warm-linen-sunlit-plaster-shadows-phone');
  assert.equal(hashQuote.ink, '#151515');
  assert.equal(hashQuote.dim, 8);
  assert.ok(hashQuote.text.length > 0);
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

test('inferMakerSizeForSource picks matching canvas presets for 48:9, 32:9, 21:9, portrait, and 4K sources', () => {
  assert.equal(
    inferMakerSizeForSource({ o: 'landscape', w: 5760, h: 1080 }, false),
    '5760x1080',
  );
  assert.equal(
    inferMakerSizeForSource({ o: 'landscape', w: 7680, h: 1440 }, false),
    '7680x1440',
  );
  assert.equal(
    inferMakerSizeForSource({ o: 'landscape', w: 5120, h: 1440 }, false),
    '5120x1440',
  );
  assert.equal(
    inferMakerSizeForSource({ o: 'landscape', w: 5120, h: 1440 }, true),
    '5120x1440',
  );
  assert.equal(
    inferMakerSizeForSource({ o: 'landscape', w: 3840, h: 1600 }, false),
    '3440x1440',
  );
  assert.equal(
    inferMakerSizeForSource({ o: 'portrait', w: 1440, h: 3120 }, false),
    '1290x2796',
  );
  assert.equal(
    inferMakerSizeForSource({ o: 'portrait', w: 1440, h: 3120 }, true),
    'auto',
  );
  assert.equal(
    inferMakerSizeForSource({ o: 'landscape', w: 3840, h: 2160 }, false),
    'auto',
  );
  assert.equal(
    inferMakerSizeForSource({ o: 'landscape', w: 3840, h: 2160 }, true),
    '3840x2160',
  );
  assert.equal(inferMakerSizeForSource(undefined, false), 'auto');

  const base = createDefaultMakerState('lofoten-winter-peaks-emerald-aurora-fjord');
  const dualSlug = 'steel-blue-fastback-wet-rooftop-parapet-mist-dual-32x9';
  const remixBg = parseMakerState(`?bg=${dualSlug}`, '', base, (id) => id === dualSlug);
  assert.equal(remixBg.bg, dualSlug);
  assert.equal(remixBg.remix, '');

  // Full HD, 2K QHD, and Triple 48:9 presets round-trip as presets (not custom)
  const fhd = parseMakerState('', '#s=1920x1080', base, () => true);
  const qhd = parseMakerState('', '#s=2560x1440', base, () => true);
  const triple1080 = parseMakerState('', '#s=5760x1080', base, () => true);
  const triple1440 = parseMakerState('', '#s=7680x1440', base, () => true);
  assert.equal(fhd.size, '1920x1080');
  assert.equal(qhd.size, '2560x1440');
  assert.equal(triple1080.size, '5760x1080');
  assert.equal(triple1440.size, '7680x1440');

  // Contextual start tabs and size groups
  assert.equal(resolveMakerInitialTab({ hasBgParam: false, hasTextParam: false, hasAuthorParam: false }), 'photo');
  assert.equal(resolveMakerInitialTab({ hasBgParam: true, hasTextParam: false, hasAuthorParam: false }), 'size');
  assert.equal(resolveMakerInitialTab({ hasBgParam: true, hasTextParam: true, hasAuthorParam: false }), 'text');
  assert.equal(resolveMakerInitialTab({ hasBgParam: false, hasTextParam: false, hasAuthorParam: false, isMotivationPage: true }), 'text');

  assert.equal(sizeGroupForSize('3440x1440', false), 'desktop');
  assert.equal(sizeGroupForSize('1920x1080', false), 'desktop');
  assert.equal(sizeGroupForSize('1290x2796', false), 'mobile');
  assert.equal(sizeGroupForSize('custom', false), 'custom');
  assert.equal(sizeGroupForSize('auto', true), 'mobile');

  // Soft-crop resolution warning threshold (> 1.2x effective scale)
  assert.equal(isSoftCrop(3840, 2160, 3840, 2160, 100), false);
  assert.equal(isSoftCrop(3840, 2160, 3840, 2160, 115), false);
  assert.equal(isSoftCrop(3840, 2160, 3840, 2160, 130), true);
  assert.equal(isSoftCrop(5120, 1440, 3840, 2160, 100), true);
});

test('sanitizeSavedMakerState preserves integer dim/vig/grain/blur ranges and rejects untrusted saved fields', () => {
  const validBgs = new Set(['lofoten-aurora-4k', 'g-night', 'black', 'custom', 'remix']);
  const isOk = (id) => validBgs.has(id);
  const base = createDefaultMakerState('lofoten-aurora-4k');

  // Regression: saved designs must preserve dim (0..80), vig (0..80), grain (0..60), blur (0..24) as percentages, NOT 0..1 floats
  const saved = sanitizeSavedMakerState(
    {
      bg: 'g-night',
      text: 'We suffer more often in imagination than in reality.',
      author: 'Seneca',
      font: 'italic',
      scale: 'l',
      fsize: 126,
      tx: 0.28,
      ty: 0.72,
      align: 'left',
      ink: '#E8C27A',
      topacity: 86,
      tback: 'pill',
      twidth: 64,
      dim: 42,
      blur: 9,
      grade: 'moody',
      vig: 38,
      grain: 24,
      contrast: 118,
      sat: 84,
      zoom: 140,
      ox: 0.35,
      oy: -0.25,
      c1: '#112233',
      c2: '#445566',
      ang: 210,
      gtype: 'radial',
      size: '5760x1080',
      cw: 3000,
      ch: 1500,
      fmt: 'webp',
      remix: '#a878f0',
    },
    base,
    isOk,
  );
  assert.equal(saved.bg, 'g-night');
  assert.equal(saved.dim, 42);
  assert.equal(saved.blur, 9);
  assert.equal(saved.vig, 38);
  assert.equal(saved.grain, 24);
  assert.equal(saved.contrast, 118);
  assert.equal(saved.sat, 84);
  assert.equal(saved.font, 'italic');
  assert.equal(saved.scale, 'l');
  assert.equal(saved.fsize, 126);
  assert.equal(saved.pos, 'low');
  assert.equal(saved.ink, '#e8c27a');
  assert.equal(saved.topacity, 86);
  assert.equal(saved.tback, 'pill');
  assert.equal(saved.twidth, 64);
  assert.equal(saved.grade, 'moody');
  assert.equal(saved.zoom, 140);
  assert.equal(saved.ox, 0.35);
  assert.equal(saved.oy, -0.25);
  assert.equal(saved.size, '5760x1080');
  assert.equal(saved.fmt, 'webp');
  assert.equal(saved.remix, '#a878f0');

  // Corrupted / malicious localStorage payloads are clamped and sanitized safely
  const hostile = sanitizeSavedMakerState(
    {
      bg: 'mine',
      text: 'x'.repeat(500),
      author: 'y'.repeat(120),
      font: 'comic-sans',
      scale: 'xxl',
      fsize: 999,
      tx: 9,
      ty: -5,
      align: 'justify',
      ink: 'javascript:alert(1)',
      topacity: -10,
      tback: 'glow',
      twidth: 999,
      dim: 999,
      blur: 99,
      grade: 'xss',
      vig: -5,
      grain: 999,
      contrast: 5,
      sat: 999,
      zoom: 10,
      ox: 5,
      oy: -9,
      c1: 'not-a-color',
      c2: 'red',
      ang: 720,
      gtype: 'conic',
      size: '3200x1800',
      fmt: 'exe',
      remix: 'bad',
    },
    base,
    isOk,
  );
  assert.equal(hostile.bg, 'lofoten-aurora-4k', 'Private "mine" bg must never be restored from saved designs');
  assert.equal(hostile.text.length, 160);
  assert.equal(hostile.author.length, 40);
  assert.equal(hostile.font, 'serif');
  assert.equal(hostile.scale, 'xl');
  assert.equal(hostile.fsize, 160);
  assert.equal(hostile.tx, 0.92);
  assert.equal(hostile.ty, 0.12);
  assert.equal(hostile.pos, 'top');
  assert.equal(hostile.align, 'center');
  assert.equal(hostile.ink, '#ffffff');
  assert.equal(hostile.topacity, 30);
  assert.equal(hostile.tback, 'shadow');
  assert.equal(hostile.twidth, 92);
  assert.equal(hostile.dim, 80);
  assert.equal(hostile.blur, 24);
  assert.equal(hostile.grade, 'none');
  assert.equal(hostile.vig, 0);
  assert.equal(hostile.grain, 60);
  assert.equal(hostile.contrast, 70);
  assert.equal(hostile.sat, 160);
  assert.equal(hostile.zoom, 100);
  assert.equal(hostile.ox, 1);
  assert.equal(hostile.oy, -1);
  assert.equal(hostile.c1, base.c1);
  assert.equal(hostile.c2, base.c2);
  assert.equal(hostile.ang, 360);
  assert.equal(hostile.gtype, 'linear');
  assert.equal(hostile.size, 'custom');
  assert.equal(hostile.cw, 3200);
  assert.equal(hostile.ch, 1800);
  assert.equal(hostile.fmt, 'png');
  assert.equal(hostile.remix, '');

  // Null / non-object input returns a clean copy of base
  assert.deepEqual(sanitizeSavedMakerState(null, base, isOk), base);
});

test('sanitizeSavedDesignThumb blocks XSS/SVG payloads and allows safe raster thumbnails', () => {
  const validJpg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';
  const validPng = 'data:image/png;base64,iVBORw0KGgo=';
  const validWebp = 'data:image/webp;base64,UklGRh4AAABXRUJQ';
  assert.equal(sanitizeSavedDesignThumb(validJpg), validJpg);
  assert.equal(sanitizeSavedDesignThumb(validPng), validPng);
  assert.equal(sanitizeSavedDesignThumb(validWebp), validWebp);
  assert.equal(sanitizeSavedDesignThumb('/wallpapers/test/thumb.webp'), '/wallpapers/test/thumb.webp');
  assert.equal(sanitizeSavedDesignThumb('https://img.prettyscreens.com/a/thumb.webp'), 'https://img.prettyscreens.com/a/thumb.webp');

  assert.equal(sanitizeSavedDesignThumb('javascript:alert(1)'), '');
  assert.equal(sanitizeSavedDesignThumb('data:image/svg+xml;base64,PHN2Zz4='), '');
  assert.equal(sanitizeSavedDesignThumb('data:text/html;base64,PHNjcmlwdD4='), '');
  assert.equal(sanitizeSavedDesignThumb('//evil.example/a.jpg'), '');
  assert.equal(sanitizeSavedDesignThumb(''), '');
});

test('hexLuma and isDarkInk use perceptual luminance rather than only the red channel', () => {
  // All 6 built-in preset inks keep exact classification
  assert.equal(isDarkInk('#ffffff'), false);
  assert.equal(isDarkInk('#f3e9d8'), false);
  assert.equal(isDarkInk('#e8c27a'), false);
  assert.equal(isDarkInk('#f6b8c8'), false);
  assert.equal(isDarkInk('#a8d4ff'), false);
  assert.equal(isDarkInk('#151515'), true);

  // Custom bright cyan/mint/blue have low red channel (< 90) yet high perceptual luminance -> light ink
  assert.ok(hexLuma('#00ffff') > 170);
  assert.equal(isDarkInk('#00ffff'), false);
  assert.equal(isDarkInk('#00ff88'), false);
  assert.equal(isDarkInk('#0071e3'), false);

  // Dark maroon has red channel > 90 yet very low luminance -> dark ink
  assert.ok(hexLuma('#800000') < 45);
  assert.equal(isDarkInk('#800000'), true);
});

test('maker.ts enforces saved-design sanitization, snapshot exports, upload cancellation, and ObjectURL cleanup', () => {
  const src = fs.readFileSync(path.resolve('src/scripts/maker.ts'), 'utf8');
  assert.doesNotMatch(src, /clampFloat\(Number\(st\.dim\),\s*0,\s*0\.85/, 'Legacy 0..0.85 dim corruption bug must be removed');
  assert.doesNotMatch(src, /clampFloat\(Number\(st\.grain\),\s*0,\s*0\.25/, 'Legacy 0..0.25 grain corruption bug must be removed');
  assert.doesNotMatch(src, /URL\.createObjectURL\(/, 'maker.ts must use createObjectUrlManager / triggerSafeBlobDownload instead of raw URL.createObjectURL');
  assert.ok(src.includes('sanitizeSavedMakerState('), 'maker.ts must sanitize loaded saved designs with sanitizeSavedMakerState');
  assert.ok(src.includes('sanitizeSavedDesignThumb('), 'maker.ts must sanitize saved design thumbnails');
  assert.ok(src.includes('isDarkInk('), 'maker.ts must use perceptual isDarkInk instead of red-channel-only check');
  assert.ok(src.includes('triggerSafeBlobDownload('), 'maker.ts must use triggerSafeBlobDownload');
  assert.ok(src.includes('revokePendingDownloadUrls('), 'maker.ts must flush pending download URLs on pagehide');
  assert.ok(src.includes('createObjectUrlManager('), 'maker.ts must track upload ObjectURLs with createObjectUrlManager');
  assert.ok(src.includes('releaseCanvas('), 'maker.ts must release offscreen canvases cleanly');
  assert.ok(src.includes("'aria-busy'"), 'maker.ts must expose aria-busy during exports');
  assert.ok(src.includes('pagehide'), 'maker.ts must clean up resources on pagehide');
});
