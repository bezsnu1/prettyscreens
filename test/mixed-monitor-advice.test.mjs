import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { compareDualMonitorPpi } from '../src/lib/monitor-ppi-math.ts';
import { computeMultiSplitLayout } from '../src/lib/tools-math.ts';

const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
const guide = (slug) => read(`src/content/guides/${slug}.md`);
const count = (text, part) => text.split(part).length - 1;

const QHD27 = { label: '27" 1440p', width: 2560, height: 1440, diagonalIn: 27 };
const UHD27 = { label: '27" 4K', width: 3840, height: 2160, diagonalIn: 27 };
const AIR = { label: 'MacBook Air', width: 2560, height: 1664, diagonalIn: 13.6 };
const MBP14 = { label: 'MacBook Pro 14"', width: 3024, height: 1964, diagonalIn: 14.2 };
const ppi = (m) => Math.hypot(m.width, m.height) / m.diagonalIn;
const gapPx = (mm, m) => Math.round((mm / 25.4) * ppi(m));

/** Inches of picture that the splitter hides between two screens for a given Bezel Gap Trim. */
const hiddenInches = (a, b, bezelGap) => {
  const { monitors } = computeMultiSplitLayout({
    imgW: 7680, imgH: 4320, arrangement: 'horizontal', monitors: [a, b], bezelGap, usePhysicalScale: true,
  });
  const [left, right] = monitors.map((m) => m.virt);
  // Screen a is as wide on the desk as its pixels ÷ PPI, and the gap is drawn at the same scale.
  return ((right.x - left.x - left.w) / left.w) * (a.width / ppi(a));
};

test('Bezel Gap Trim is measured in pixels of the sharpest screen, as the guides say (B-08)', () => {
  for (const [a, b] of [[MBP14, UHD27], [UHD27, MBP14], [AIR, UHD27], [UHD27, QHD27], [QHD27, QHD27]]) {
    const sharpest = ppi(a) >= ppi(b) ? a : b;
    const mm = hiddenInches(a, b, gapPx(14, sharpest)) * 25.4;
    assert.ok(Math.abs(mm - 14) < 0.2, `${a.label} + ${b.label}: ${mm.toFixed(1)} mm instead of 14`);
  }
  // The old advice, the PPI of the external "main" monitor, hides only 9 mm beside a MacBook Pro.
  assert.ok(hiddenInches(MBP14, UHD27, gapPx(14, UHD27)) * 25.4 < 9.2);
});

test('Guides quote the right bezel numbers and the control that exists (B-08, B-24)', () => {
  const slugs = ['dual-monitor', 'match-dual-vertical-horizontal-monitor-wallpapers', 'macos-dual-monitor-span-wallpaper-fix'];
  for (const slug of slugs) {
    const md = guide(slug);
    assert.doesNotMatch(md, /main monitor's PPI/, slug);
    assert.doesNotMatch(md, /splitter's bezel calculator/, slug);
    const claims = [...md.matchAll(/multiply by (?:the PPI of your sharpest screen)[^\n]*/g)].map((m) => m[0].replaceAll('*', ''));
    assert.ok(claims.length >= 1, `${slug}: bezel formula missing`);
    for (const claim of claims) {
      assert.ok(claim.includes(`about ${gapPx(14, QHD27)} px if that screen is a 27-inch 1440p monitor`), claim);
      assert.ok(claim.includes(`about ${gapPx(14, UHD27)} px if it is a 27-inch 4K monitor`), claim);
    }
    assert.match(md, /Bezel Gap Trim/, slug);
  }
  const mac = guide('macos-dual-monitor-span-wallpaper-fix').replaceAll('*', '');
  assert.ok(mac.includes(`about ${gapPx(14, AIR)} px with a 13.6-inch MacBook Air`));
  assert.ok(mac.includes(`about ${gapPx(14, MBP14)} px with a 14-inch MacBook Pro`));
  assert.ok(read('src/components/DualSplitterApp.astro').includes('<span>Bezel Gap Trim</span>'));

  const mm = (px) => Math.round((px / ppi(QHD27)) * 25.4);
  assert.ok(guide('5120x1440-super-ultrawide-setup-scaling-guide').includes(`\`40–80 px\` is about ${mm(40)}–${mm(80)} mm on 27" 1440p`));
  assert.ok(read('src/lib/splitter-pages.ts').includes(`15 to 30 mm of physical plastic. On 27-inch 1440p screens that is about ${gapPx(15, QHD27)} to ${Math.floor((30 / 25.4) * ppi(QHD27))} px`));
});

test('Advice for screens with different PPI names a splitter and its physical size switch (B-25, B-26)', () => {
  const SWITCH = 'Match physical screen size (inches / PPI)';
  assert.ok(read('src/components/DualSplitterApp.astro').includes(`<strong>${SWITCH}</strong>`));

  // Typing inches without the switch does nothing: both screens keep their raw pixel size.
  const crop = (usePhysicalScale) =>
    computeMultiSplitLayout({ imgW: 7680, imgH: 4320, arrangement: 'horizontal', monitors: [UHD27, QHD27], usePhysicalScale }).monitors.map((m) => m.src.sw);
  const [offA, offB] = crop(false);
  const [onA, onB] = crop(true);
  assert.ok(Math.abs(offA / offB - 1.5) < 0.01);
  assert.ok(Math.abs(onA / onB - 1) < 0.01);

  const mixed = compareDualMonitorPpi({ width: 3840, height: 2160, diagonalInches: 27 }, { width: 2560, height: 1440, diagonalInches: 27 });
  assert.match(mixed.advice, /Dual-Monitor Splitter with “Match physical screen size” turned on/);
  assert.doesNotMatch(mixed.advice, /Cropper/);

  for (const slug of [
    'dual-monitor',
    'match-dual-vertical-horizontal-monitor-wallpapers',
    'best-wallpaper-resolution-27-inch-1440p-vs-4k-monitors',
    'windows-dpi-scaling-sharp-wallpaper-guide',
    'triple-monitor-wallpaper-setup-guide',
  ]) assert.ok(guide(slug).includes(SWITCH), `${slug}: does not mention the switch`);
  assert.equal(count(guide('windows-dpi-scaling-sharp-wallpaper-guide'), SWITCH), 2, 'FAQ and Fix 3 both need the switch');

  const finder = read('src/content/tool-copy/tools-monitor-resolution-finder.md');
  assert.equal(count(finder, 'Match physical screen size'), 2);
  assert.doesNotMatch(finder, /individually scaled slices/);
  // These two guides are about mixed desks, so a step must not open with the cropper.
  for (const slug of ['dual-monitor', 'match-dual-vertical-horizontal-monitor-wallpapers']) {
    assert.doesNotMatch(guide(slug), /(?:Splitter|Splitter\]\([^)]*\)),? or (?:our )?\[?Multi-Monitor Cropper/, slug);
  }
});
