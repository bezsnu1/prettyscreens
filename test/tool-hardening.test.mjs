import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  MAX_LOCAL_IMAGE_BYTES,
  createObjectUrlManager,
  escapeHtml,
  readHashOrSearchParams,
  sanitizeDownloadFilename,
  sanitizeLabelParam,
  sanitizePixelDimParam,
  sanitizeSafeUrl,
  sanitizeSlugParam,
  validateDecodedImageDimensions,
  validateLocalImageFile,
} from '../src/lib/tool-hardening.ts';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('escapeHtml neutralizes all 5 HTML & attribute injection characters', () => {
  const payload = `<img src=x onerror="alert('xss')">&`;
  const out = escapeHtml(payload);
  assert.equal(out, '&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;&amp;');
  assert.ok(!/[<>"']/.test(out));
});

test('sanitizeSlugParam blocks XSS, traversal, protocols, and oversized ?slug= / ?bg= / ?preset= inputs', () => {
  assert.equal(sanitizeSlugParam('midnight-fjord-4k'), 'midnight-fjord-4k');
  assert.equal(sanitizeSlugParam('  27-1440P '), '27-1440p');

  const attacks = [
    '<script>alert(1)</script>',
    'javascript:alert(1)',
    '../../etc/passwd',
    'foo" onmouseover="alert(1)',
    "bar' onclick='alert(1)",
    'slug with spaces',
    'a'.repeat(121),
    '',
    null,
    undefined,
  ];
  for (const a of attacks) {
    assert.equal(sanitizeSlugParam(a), '', `Expected empty slug for malicious input: ${String(a)}`);
  }
});

test('sanitizeLabelParam and sanitizePixelDimParam block XSS & NaN/overflow payloads on ?w=, ?h=, ?label=', () => {
  assert.equal(sanitizeLabelParam('27" 1440p <script>alert(1)</script>', 28, 'Screen'), '27 1440p script alert(1) /sc');
  assert.ok(!/[<>'"`\\]/.test(sanitizeLabelParam('<img src=x onerror="alert(1)">', 28, 'Screen')));
  assert.equal(sanitizeLabelParam('<>""\'\'', 28, 'Fallback'), 'Fallback');

  assert.equal(sanitizePixelDimParam('2560', 1920), 2560);
  assert.equal(sanitizePixelDimParam('99999', 1920), 11520);
  assert.equal(sanitizePixelDimParam('100', 1920), 320);
  assert.equal(sanitizePixelDimParam('2560;alert(1)', 1920), 1920);
  assert.equal(sanitizePixelDimParam('-500', 1920), 1920);
  assert.equal(sanitizePixelDimParam('Infinity', 1920), 1920);
  assert.equal(sanitizePixelDimParam('NaN', 1920), 1920);
});

test('sanitizeSafeUrl allows safe http/https/relative/blob URLs and blocks javascript:/data:/protocol-relative URLs', () => {
  assert.equal(sanitizeSafeUrl('/wallpapers/foo/thumb.webp'), '/wallpapers/foo/thumb.webp');
  assert.equal(sanitizeSafeUrl('https://img.prettyscreens.com/wallpapers/a.webp'), 'https://img.prettyscreens.com/wallpapers/a.webp');
  assert.equal(sanitizeSafeUrl('blob:https://prettyscreens.com/1234', { allowBlob: true }), 'blob:https://prettyscreens.com/1234');
  assert.equal(sanitizeSafeUrl('blob:https://prettyscreens.com/1234', { allowBlob: false }), '');

  for (const bad of [
    'javascript:alert(1)',
    '  JAVASCRIPT:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    '//evil.example/payload.png',
    'https://ok.com/\u0000evil',
    '',
  ]) {
    assert.equal(sanitizeSafeUrl(bad, { allowBlob: true }), '', `Should block unsafe URL: ${bad}`);
  }
});

test('sanitizeDownloadFilename strips path traversal and unsafe characters', () => {
  assert.equal(sanitizeDownloadFilename('../../etc/passwd.png', 'fallback'), 'etc-passwd');
  assert.equal(sanitizeDownloadFilename('My Cool Photo (4K)!.webp', 'fallback'), 'my-cool-photo-4k');
  assert.equal(sanitizeDownloadFilename('///...///', 'fallback'), 'fallback');
});

test('validateLocalImageFile enforces strict raster MIME allowlist, blocks SVG, and caps size at 25 MB', () => {
  assert.equal(validateLocalImageFile({ name: 'photo.png', type: 'image/png', size: 1024 }).ok, true);
  assert.equal(validateLocalImageFile({ name: 'photo.jpg', type: 'image/jpeg', size: 2_000_000 }).ok, true);
  assert.equal(validateLocalImageFile({ name: 'photo.webp', type: 'image/webp', size: 500_000 }).ok, true);
  assert.equal(validateLocalImageFile({ name: 'photo.avif', type: 'image/avif', size: 500_000 }).ok, true);
  // Extension fallback when browser sends empty MIME
  assert.equal(validateLocalImageFile({ name: 'camera.JPG', type: '', size: 400_000 }).ok, true);

  // Explicit SVG block (both MIME and extension)
  const svgMime = validateLocalImageFile({ name: 'vector.svg', type: 'image/svg+xml', size: 1200 });
  assert.equal(svgMime.ok, false);
  assert.equal(svgMime.code, 'svg');

  const svgSpoof = validateLocalImageFile({ name: 'exploit.svg', type: 'image/png', size: 1200 });
  assert.equal(svgSpoof.ok, false);
  assert.equal(svgSpoof.code, 'svg');

  // Non-image, empty, and oversized >25 MB DoS payloads
  assert.equal(validateLocalImageFile({ name: 'doc.pdf', type: 'application/pdf', size: 1024 }).code, 'mime');
  assert.equal(validateLocalImageFile({ name: 'empty.png', type: 'image/png', size: 0 }).code, 'empty');
  assert.equal(validateLocalImageFile({ name: 'bomb.png', type: 'image/png', size: MAX_LOCAL_IMAGE_BYTES + 1 }).code, 'too_large');
  assert.equal(validateLocalImageFile(null).code, 'missing');
});

test('validateDecodedImageDimensions allows 4K/5K/8K panoramas and blocks decompression bombs', () => {
  assert.equal(validateDecodedImageDimensions(3840, 2160).ok, true);
  assert.equal(validateDecodedImageDimensions(7680, 1440).ok, true);
  assert.equal(validateDecodedImageDimensions(7680, 4320).ok, true);

  assert.equal(validateDecodedImageDimensions(0, 1080).ok, false);
  assert.equal(validateDecodedImageDimensions(-10, 1080).ok, false);
  assert.equal(validateDecodedImageDimensions(20000, 20000).ok, false); // 400 MP bomb
  assert.equal(validateDecodedImageDimensions(16385, 500).ok, false); // >16384 max edge
});

test('createObjectUrlManager immediately revokes replaced upload URLs with zero memory leaks', () => {
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;
  let seq = 0;
  const active = new Set();
  const revoked = [];

  URL.createObjectURL = () => {
    const u = `blob:mock/${++seq}`;
    active.add(u);
    return u;
  };
  URL.revokeObjectURL = (u) => {
    active.delete(u);
    revoked.push(u);
  };

  try {
    const mgr = createObjectUrlManager();
    const u1 = mgr.replace(new Blob(['a']), 'upload');
    const u2 = mgr.replace(new Blob(['b']), 'upload');
    const u3 = mgr.replace(new Blob(['c']), 'upload');
    assert.deepEqual(revoked, [u1, u2]);
    assert.equal(active.size, 1);
    assert.ok(active.has(u3));

    // Multi-slot isolation (Vision Board tiles)
    const s0 = mgr.replace(new Blob(['0']), 'slot-0');
    const s1 = mgr.replace(new Blob(['1']), 'slot-1');
    const s0b = mgr.replace(new Blob(['0b']), 'slot-0');
    assert.ok(revoked.includes(s0));
    assert.ok(active.has(s1));
    assert.ok(active.has(s0b));

    mgr.revokeAll();
    assert.equal(active.size, 0);
  } finally {
    URL.createObjectURL = origCreate;
    URL.revokeObjectURL = origRevoke;
  }
});

test('All 13 interactive tools enforce raster upload guards, ObjectURL cleanup, and WCAG AA focus/contrast rules', () => {
  const uploadPages = [
    'src/components/Maker.astro',
    'src/components/DualSplitterApp.astro',
    'src/components/CalendarMakerApp.astro',
    'src/pages/tools/multi-monitor-cropper.astro',
    'src/pages/tools/desk-rgb-theme-matcher.astro',
    'src/pages/tools/print-dpi-checker.astro',
    'src/pages/tools/amoled-black-checker.astro',
    'src/pages/tools/lock-screen-preview.astro',
    'src/pages/tools/wallpaper-color-palette.astro',
    'src/pages/tools/vision-board-2027.astro',
    'src/pages/tools/desktop-icon-organizer.astro',
    'src/pages/tools/depth-effect-crop-checker.astro',
  ];
  for (const rel of uploadPages) {
    const src = read(rel);
    assert.equal(/accept="image\/\*"/.test(src), false, `${rel} must not use broad accept="image/*" (allows SVG)`);
    assert.ok(src.includes('accept="image/png,image/jpeg,image/webp,image/avif'), `${rel} missing strict raster accept attribute`);
  }

  const uploadScripts = [
    'src/scripts/maker.ts',
    'src/scripts/dual-splitter.ts',
    'src/components/CalendarMakerApp.astro',
    'src/scripts/custom-cropper.ts',
    'src/scripts/desk-rgb-matcher.ts',
    'src/scripts/print-dpi-checker.ts',
    'src/scripts/amoled-checker.ts',
    'src/scripts/lock-screen-preview.ts',
    'src/scripts/color-palette.ts',
    'src/scripts/vision-board.ts',
    'src/pages/tools/desktop-icon-organizer.astro',
    'src/pages/tools/depth-effect-crop-checker.astro',
  ];
  for (const rel of uploadScripts) {
    const src = read(rel);
    assert.ok(src.includes('validateLocalImageFile'), `${rel} must validate local uploads via validateLocalImageFile`);
    assert.ok(
      src.includes('validateDecodedImageDimensions'),
      `${rel} must guard decoded dimensions against decompression bombs via validateDecodedImageDimensions`,
    );
    assert.ok(
      src.includes('createObjectUrlManager') || src.includes('revokeObjectURL'),
      `${rel} must clean up ObjectURLs to prevent memory leaks`,
    );
  }

  // Verify print-dpi-checker calls 4-argument sanitizePixelDimParam(raw, fallback, min, max)
  const printDpiSrc = read('src/scripts/print-dpi-checker.ts');
  assert.equal(
    /sanitizePixelDimParam\([^,]+,\s*64\s*,\s*32768\s*\)/.test(printDpiSrc),
    false,
    'print-dpi-checker.ts must pass 4 arguments (raw, fallback, min, max) to sanitizePixelDimParam',
  );
  assert.ok(printDpiSrc.includes(', 0, 64, 32768)'), 'print-dpi-checker.ts should pass fallback=0, min=64, max=32768');

  // WCAG AA focus-visible and Light Mode contrast guards
  const toolsCss = read('src/styles/tools.css');
  assert.equal(/\.split-picker-search:focus\s*\{\s*outline:\s*none;/.test(toolsCss), false, 'tools.css must not strip focus outline');
  assert.ok(toolsCss.includes('.split-picker-search:focus-visible'), 'tools.css should style .split-picker-search:focus-visible');
  assert.ok(toolsCss.includes('.vb-canvas:focus-visible'), 'tools.css should style .vb-canvas:focus-visible');

  const makerAstro = read('src/components/Maker.astro');
  assert.equal(/\.mk-search:focus\s*\{[^}]*outline:\s*none/.test(makerAstro), false, 'Maker.astro must not strip focus outline on .mk-search');
  assert.equal(/textarea:focus[^{]*\{[^}]*outline:\s*none/.test(makerAstro), false, 'Maker.astro must not strip focus outline on inputs/textarea');

  for (const rel of [
    'src/pages/tools/multi-monitor-cropper.astro',
    'src/pages/tools/desk-rgb-theme-matcher.astro',
    'src/pages/tools/monitor-resolution-finder.astro',
    'src/pages/tools/print-dpi-checker.astro',
  ]) {
    assert.ok(read(rel).includes("html[data-theme='light']"), `${rel} missing Light Mode WCAG AA contrast overrides`);
  }

  // Keyboard accessibility on interactive crop & collage canvases
  assert.ok(read('src/pages/tools/multi-monitor-cropper.astro').includes('tabindex="0"'));
  assert.ok(read('src/scripts/custom-cropper.ts').includes("addEventListener('keydown'"));
  assert.ok(read('src/pages/tools/depth-effect-crop-checker.astro').includes('tabindex="0"'));
  assert.ok(read('src/pages/tools/depth-effect-crop-checker.astro').includes("addEventListener('keydown'"));
  assert.ok(read('src/pages/tools/vision-board-2027.astro').includes('tabindex="0"'));
  assert.ok(read('src/scripts/vision-board.ts').includes("addEventListener('keydown'"));
});

test('readHashOrSearchParams prefers #hash params with full fallback to legacy ?search (FIX-06)', () => {
  const fromHash = readHashOrSearchParams({ hash: '#bg=alpine-peak-4k&orient=landscape', search: '' });
  assert.equal(fromHash.get('bg'), 'alpine-peak-4k');
  assert.equal(fromHash.get('orient'), 'landscape');

  const fromSearch = readHashOrSearchParams({ hash: '', search: '?slug=nordic-fjord-4k&w=3840&h=2160' });
  assert.equal(fromSearch.get('slug'), 'nordic-fjord-4k');
  assert.equal(fromSearch.get('w'), '3840');
  assert.equal(fromSearch.get('h'), '2160');

  // Hash overrides legacy query when both are present; plain section anchors (#faq) leave search intact
  const override = readHashOrSearchParams({ hash: '#bg=hash-wins', search: '?bg=old-query&orient=portrait' });
  assert.equal(override.get('bg'), 'hash-wins');
  assert.equal(override.get('orient'), 'portrait');

  const anchor = readHashOrSearchParams({ hash: '#faq-heading', search: '?bg=kept-from-search' });
  assert.equal(anchor.get('bg'), 'kept-from-search');
});
