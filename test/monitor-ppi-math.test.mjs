import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  DISPLAY_PRESETS,
  analyzeDisplayMetrics,
  buildAutoSwitchGuideText,
  buildDayNightPairs,
  compareDualMonitorPpi,
  formatAspectRatioLabel,
  resolveDisplayPreset,
  resolveMatchingGalleryHub,
} from '../src/lib/monitor-ppi-math.ts';

test('DISPLAY_PRESETS cover 24"–49" monitors, Retina MacBooks, and flagship iPhone/Pixel/Galaxy phones', () => {
  assert.ok(DISPLAY_PRESETS.length >= 12);
  const ids = new Set(DISPLAY_PRESETS.map((p) => p.id));
  for (const required of ['24-1080p', '27-1440p', '27-4k', '32-4k', '34-uw', '49-suw', 'mbp-14', 'iphone-16-pm', 'pixel-pro-xl', 'galaxy-ultra']) {
    assert.ok(ids.has(required), `Missing required preset ${required}`);
  }
  assert.equal(resolveDisplayPreset('non-existent').id, '27-1440p');
});

test('analyzeDisplayMetrics computes accurate PPI, pixel pitch, physical dimensions, and Retina threshold', () => {
  // 27" 1440p: sqrt(2560^2 + 1440^2) / 27 = 108.79 -> 108.8 PPI
  const qhd27 = analyzeDisplayMetrics({ width: 2560, height: 1440, diagonalInches: 27, scalePct: 100, viewingInches: 26 });
  assert.equal(qhd27.ppi, 108.8);
  assert.equal(qhd27.aspectLabel, '16:9');
  assert.equal(qhd27.retinaDistanceInches, 31.6);
  assert.equal(qhd27.isRetinaAtViewingDistance, false); // 26" < 31.6"
  assert.equal(qhd27.minWallpaperWidth, 2560);
  assert.equal(qhd27.minWallpaperHeight, 1440);
  assert.equal(qhd27.idealWallpaperWidth, 3840);
  assert.equal(qhd27.idealWallpaperHeight, 2160);
  assert.equal(qhd27.galleryHub.href, '/resolution/2560x1440/');

  // 27" 4K at 150% scaling: 163.2 PPI, logical 2560x1440, Retina >= 21.1"
  const uhd27 = analyzeDisplayMetrics({ width: 3840, height: 2160, diagonalInches: 27, scalePct: 150, viewingInches: 24 });
  assert.equal(uhd27.ppi, 163.2);
  assert.equal(uhd27.logicalWidth, 2560);
  assert.equal(uhd27.logicalHeight, 1440);
  assert.equal(uhd27.minWallpaperWidth, 3840);
  assert.equal(uhd27.minWallpaperHeight, 2160);
  assert.equal(uhd27.isRetinaAtViewingDistance, true); // 24" >= 21.1"
  assert.equal(uhd27.galleryHub.href, '/resolution/3840x2160/');

  // 34" Ultrawide 3440x1440: 109.7 PPI
  const uw34 = analyzeDisplayMetrics({ width: 3440, height: 1440, diagonalInches: 34, scalePct: 100 });
  assert.equal(uw34.ppi, 109.7);
  assert.equal(uw34.galleryHub.href, '/resolution/3440x1440/');
  assert.equal(uw34.idealWallpaperWidth, 3840);
  assert.equal(uw34.idealWallpaperHeight, 1600);

  // 49" Odyssey G9 5120x1440: 108.5 PPI
  const suw49 = analyzeDisplayMetrics({ width: 5120, height: 1440, diagonalInches: 49, scalePct: 100 });
  assert.equal(suw49.ppi, 108.5);
  assert.equal(suw49.aspectLabel, '32:9');
  assert.equal(suw49.galleryHub.href, '/resolution/5120x1440/');

  // iPhone 16 Pro Max 1320x2868 @ 6.9": 457.6 PPI, Super Retina Mobile
  const iphone = analyzeDisplayMetrics({ width: 1320, height: 2868, diagonalInches: 6.9, scalePct: 300, viewingInches: 12 });
  assert.equal(iphone.ppi, 457.6);
  assert.equal(iphone.kind, 'phone');
  assert.equal(iphone.sharpnessTier, 'Super Retina Mobile');
  assert.equal(iphone.isRetinaAtViewingDistance, true);
  assert.equal(iphone.galleryHub.href, '/resolution/1320x2868/');
  assert.match(iphone.cropperHref, /^\/tools\/multi-monitor-cropper\/\?w=1320&h=2868&/);
  assert.match(iphone.cropperHref, /&kind=phone$/);
});

test('analyzeDisplayMetrics clamps extreme or invalid values safely and preserves physical HiDPI minimum', () => {
  const safe = analyzeDisplayMetrics({
    width: -500,
    height: 999999,
    diagonalInches: 0.2,
    scalePct: 900,
    viewingInches: 1,
  });
  assert.ok(safe.width >= 320 && safe.width <= 15360);
  assert.ok(safe.height >= 320 && safe.height <= 8640);
  assert.ok(safe.diagonalInches >= 4 && safe.diagonalInches <= 98);
  assert.ok(safe.scalePct >= 100 && safe.scalePct <= 400);
  assert.ok(safe.ppi > 0 && Number.isFinite(safe.ppi));
});

test('Ideal wallpaper size and its note never recommend a file smaller than the screen (B-06)', () => {
  const sizesIn = (note) => [...note.matchAll(/(\d{3,5})×(\d{3,5})/g)].map((x) => [Number(x[1]), Number(x[2])]);
  const check = (width, height) => {
    const m = analyzeDisplayMetrics({ width, height, diagonalInches: 40 });
    const screen = `${width}×${height}`;
    assert.ok(
      m.idealWallpaperWidth >= width && m.idealWallpaperHeight >= height,
      `${screen}: ideal ${m.idealWallpaperWidth}×${m.idealWallpaperHeight} is smaller than the screen`,
    );
    assert.ok(
      sizesIn(m.idealWallpaperNote).some(([w, h]) => w === m.idealWallpaperWidth && h === m.idealWallpaperHeight),
      `${screen}: note does not name the recommended ${m.idealWallpaperWidth}×${m.idealWallpaperHeight}: ${m.idealWallpaperNote}`,
    );
    return m;
  };

  // Screens larger than every standard panorama used to get a note naming a smaller file.
  for (const [w, h] of [[7680, 2160], [5120, 2160], [11520, 2160], [10320, 1440]]) {
    const m = check(w, h);
    assert.deepEqual([m.idealWallpaperWidth, m.idealWallpaperHeight], [w, h]);
    assert.deepEqual(sizesIn(m.idealWallpaperNote), [[w, h]]);
  }
  // Screens that fit inside a standard panorama keep that recommendation.
  for (const [w, h, idealW, idealH] of [
    [5760, 1080, 7680, 1440],
    [7680, 1440, 7680, 1440],
    [3840, 1080, 5120, 1440],
    [5120, 1440, 5120, 1440],
    [2560, 1080, 3840, 1600],
    [3840, 1600, 3840, 1600],
  ]) {
    const m = check(w, h);
    assert.deepEqual([m.idealWallpaperWidth, m.idealWallpaperHeight], [idealW, idealH]);
  }
  for (const p of DISPLAY_PRESETS) check(p.width, p.height);
  for (let w = 320; w <= 15360; w += 40) for (let h = 320; h <= 8640; h += 40) check(w, h);
});

test('MacBook Pro texts state how much Fill Screen enlarges a 4K file on the 16-inch model (B-06)', () => {
  const enlarged = (id) => {
    const p = resolveDisplayPreset(id);
    return Math.max(0, Math.round((Math.max(p.width / 3840, p.height / 2160) - 1) * 100));
  };
  assert.equal(enlarged('mbp-14'), 0);
  const pct = enlarged('mbp-16');
  assert.equal(pct, 3);

  const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
  const hubs = read('src/lib/seo-hubs.ts');
  const answerTo = (q) => {
    const at = hubs.indexOf(`q: '${q}'`);
    assert.ok(at >= 0, `FAQ missing: ${q}`);
    return hubs.slice(at, at + 700).match(/\n\s*a: '([^']+)'/)[1];
  };
  const row = read('src/content/tool-copy/tools-monitor-resolution-finder.md').match(
    /<td><strong>MacBook Pro 14&quot; \/ 16&quot;<\/strong><\/td>[\s\S]*?<\/tr>/,
  )[0];
  for (const text of [
    answerTo('Do these 4K minimal backgrounds fit MacBook Retina screens?'),
    answerTo('What wallpaper resolution is sharpest for MacBook Pro 14-inch and 16-inch?'),
    row,
    resolveDisplayPreset('mbp-16').panelNote,
  ]) {
    assert.match(text, new RegExp(`enlarge[ds].*about ${pct}%`), text);
  }
  const m = analyzeDisplayMetrics({ width: 3456, height: 2234, diagonalInches: 16.2, scalePct: 200 });
  assert.ok(row.includes(`16&quot;: ${m.idealWallpaperWidth}×${m.idealWallpaperHeight}`), 'Table must match the finder');
});

test('formatAspectRatioLabel and resolveMatchingGalleryHub classify standard and custom ratios accurately', () => {
  assert.equal(formatAspectRatioLabel(1920, 1080), '16:9');
  assert.equal(formatAspectRatioLabel(2560, 1600), '16:10');
  assert.equal(formatAspectRatioLabel(5120, 1440), '32:9');
  assert.equal(formatAspectRatioLabel(7680, 1440), '48:9');
  assert.equal(formatAspectRatioLabel(1080, 1920), '9:16');
  assert.equal(formatAspectRatioLabel(1440, 3120), '9:19.5');
  assert.equal(formatAspectRatioLabel(1080, 2400), '9:20');

  assert.equal(resolveMatchingGalleryHub(7680, 1440).href, '/devices/triple-monitor/');
  assert.equal(resolveMatchingGalleryHub(5760, 1080).href, '/devices/triple-monitor/');
  assert.equal(resolveMatchingGalleryHub(11520, 2160).href, '/devices/triple-monitor/');
  assert.equal(resolveMatchingGalleryHub(2880, 1800).href, '/resolution/2880x1800/');
  assert.equal(resolveMatchingGalleryHub(1440, 3120).href, '/resolution/1440x3120/');
  assert.equal(resolveMatchingGalleryHub(1080, 1920).href, '/resolution/1080x1920/');
  assert.equal(resolveMatchingGalleryHub(2048, 2732).href, '/ipad/');
});

test('compareDualMonitorPpi detects matched 34"+27" densities vs 50% mismatched 4K+1440p displays', () => {
  const matched = compareDualMonitorPpi(
    { width: 3440, height: 1440, diagonalInches: 34 },
    { width: 2560, height: 1440, diagonalInches: 27 },
  );
  assert.equal(matched.matchedPhysically, true);
  assert.ok(matched.percentDiff <= 2);

  const mismatched = compareDualMonitorPpi(
    { width: 3840, height: 2160, diagonalInches: 27 },
    { width: 2560, height: 1440, diagonalInches: 27 },
  );
  assert.equal(mismatched.matchedPhysically, false);
  assert.equal(mismatched.ppiRatio, 1.5);
  assert.equal(mismatched.percentDiff, 50);
});

test('buildDayNightPairs pairs bright daylight picks with dark OLED night picks matching orientation', () => {
  const pool = [
    {
      slug: 'sunlit-travertine-arches-4k',
      title: 'Sunlit Travertine Arches',
      thumb: '/day1.webp',
      full: '/day1-4k.webp',
      color: '#EAE3D6',
      width: 3840,
      height: 2160,
      orientation: 'landscape',
      category: 'architecture',
      tags: ['minimal', 'light', 'sunlit'],
    },
    {
      slug: 'obsidian-brutalist-night-4k',
      title: 'Obsidian Brutalist Night',
      thumb: '/night1.webp',
      full: '/night1-4k.webp',
      color: '#07090D',
      width: 3840,
      height: 2160,
      orientation: 'landscape',
      category: 'architecture',
      tags: ['dark', 'oled', 'minimal'],
    },
    {
      slug: 'morning-nordic-mist-4k',
      title: 'Morning Nordic Mist',
      thumb: '/day2.webp',
      full: '/day2-4k.webp',
      color: '#D5E1EC',
      width: 3840,
      height: 2160,
      orientation: 'landscape',
      category: 'nature',
      tags: ['morning', 'calm', 'light'],
    },
    {
      slug: 'midnight-fjord-amoled-4k',
      title: 'Midnight Fjord AMOLED',
      thumb: '/night2.webp',
      full: '/night2-4k.webp',
      color: '#05080F',
      width: 3840,
      height: 2160,
      orientation: 'landscape',
      category: 'nature',
      tags: ['amoled', 'night', 'dark'],
    },
    {
      slug: 'pastel-clouds-phone',
      title: 'Pastel Clouds Phone',
      thumb: '/pday.webp',
      full: '/pday-full.webp',
      color: '#F2E7E1',
      width: 1440,
      height: 3120,
      orientation: 'portrait',
      category: 'minimal',
      tags: ['pastel', 'light'],
    },
    {
      slug: 'pitch-black-eclipse-phone',
      title: 'Pitch Black Eclipse Phone',
      thumb: '/pnight.webp',
      full: '/pnight-full.webp',
      color: '#020203',
      width: 1440,
      height: 3120,
      orientation: 'portrait',
      category: 'minimal',
      tags: ['amoled', 'dark', 'oled'],
    },
  ];

  const deskPairs = buildDayNightPairs(pool, { width: 3840, height: 2160 }, 2);
  assert.equal(deskPairs.length, 2);
  for (const p of deskPairs) {
    assert.equal(p.day.orientation, 'landscape');
    assert.equal(p.night.orientation, 'landscape');
    assert.ok(p.dayLuminance > p.nightLuminance, 'Day wallpaper should be brighter than Night wallpaper');
    assert.ok(p.harmonyScore >= 62 && p.harmonyScore <= 99);
  }
  // Architecture Day should pair with Architecture Night because of category + tag bonus
  assert.equal(deskPairs[0].day.category, deskPairs[0].night.category);

  const phonePairs = buildDayNightPairs(pool, { width: 1320, height: 2868 }, 2);
  assert.equal(phonePairs.length, 1);
  assert.equal(phonePairs[0].day.slug, 'pastel-clouds-phone');
  assert.equal(phonePairs[0].night.slug, 'pitch-black-eclipse-phone');
});

test('buildAutoSwitchGuideText generates OS-specific setup instructions for Windows, macOS, and Phone', () => {
  const win = buildAutoSwitchGuideText('windows', 'Dawn Mist', 'Midnight OLED');
  assert.match(win, /Windows 11/);
  assert.match(win, /Auto Dark Mode/);
  assert.match(win, /Dawn Mist/);

  const mac = buildAutoSwitchGuideText('macos', 'Dawn Mist', 'Midnight OLED');
  assert.match(mac, /macOS/);
  assert.match(mac, /Shortcuts/);

  const phone = buildAutoSwitchGuideText('phone', 'Dawn Mist', 'Midnight OLED');
  assert.match(phone, /iPhone/);
  assert.match(phone, /Modes and Routines/);
});

test('Monitor PPI Finder, ?w=&h= Multi-Monitor bridge, and 3 hardware SEO guides are cleanly wired', () => {
  const root = process.cwd();
  const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

  assert.ok(read('src/lib/tool-list.ts').includes('/tools/monitor-resolution-finder/'));
  assert.ok(read('src/components/ToolsSwitcher.astro').includes('/tools/monitor-resolution-finder/'));
  assert.ok(read('src/pages/tools/screen-resolution.astro').includes('/tools/monitor-resolution-finder/'));
  assert.ok(read('src/scripts/custom-cropper.ts').includes("params.get('w')"));
  assert.ok(read('src/scripts/custom-cropper.ts').includes("params.get('h')"));

  const guideDates = JSON.parse(read('src/data/guide-dates.json'));
  for (const slug of [
    'best-wallpaper-resolution-27-inch-1440p-vs-4k-monitors',
    'oled-burn-in',
    'dual-monitor',
  ]) {
    const md = read(`src/content/guides/${slug}.md`);
    assert.ok(md.includes('faqs:'), `${slug} missing FAQs for FAQPage JSON-LD`);
    assert.ok(md.includes('/tools/monitor-resolution-finder/'), `${slug} should link to Monitor PPI Finder`);
    assert.ok(guideDates[slug], `${slug} missing from src/data/guide-dates.json`);
  }
});
