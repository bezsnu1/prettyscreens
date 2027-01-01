import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { CANONICAL_TOOL_NAMES, SPLITTER_SETUPS, TOOL_GROUPS } from '../src/lib/tool-list.ts';
import { QUICK_DOCK_TOOLS } from '../src/lib/tool-dock.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');

const EXPECTED_CANONICAL_20 = {
  '/create/': 'Wallpaper Maker',
  '/tools/wallpaper-resizer/': 'No-Crop Wallpaper Resizer',
  '/motivation/create/': 'Quote Wallpaper Maker',
  '/calendar/': 'Calendar Maker',
  '/tools/vision-board-2027/': 'Vision Board Maker',
  '/tools/lock-screen-preview/': 'Lock Screen Preview',
  '/tools/depth-effect-crop-checker/': 'Depth Effect Checker',
  '/tools/amoled-black-checker/': 'AMOLED Black Checker',
  '/tools/screen-resolution/': 'Screen Size Finder',
  '/tools/monitor-resolution-finder/': 'Monitor PPI Finder',
  '/tools/dual-monitor-splitter/': 'Dual-Monitor Splitter',
  '/tools/triple-monitor-splitter/': 'Triple-Monitor Splitter',
  '/tools/stacked-monitor-wallpaper-splitter/': 'Stacked-Monitor Splitter',
  '/tools/mac-dual-monitor-wallpaper-splitter/': 'Mac Dual-Monitor Splitter',
  '/tools/vertical-horizontal-wallpaper-splitter/': 'Vertical + Horizontal Splitter',
  '/tools/multi-monitor-cropper/': 'Multi-Monitor Cropper',
  '/tools/wallpaper-color-palette/': 'Color Palette',
  '/tools/desk-rgb-theme-matcher/': 'Desk RGB Matcher',
  '/tools/desktop-icon-organizer/': 'Desktop Icon Organizer',
  '/tools/print-dpi-checker/': 'Print Size Checker',
};

test('TOOL_GROUPS and SPLITTER_SETUPS define the exact 20 canonical tool names with short === name', () => {
  const allGroupTools = TOOL_GROUPS.flatMap((g) => g.tools);
  assert.equal(allGroupTools.length + SPLITTER_SETUPS.length, 20);

  for (const t of allGroupTools) {
    assert.equal(t.short, t.name, `Tool ${t.href} must have short === name`);
    assert.equal(t.name, EXPECTED_CANONICAL_20[t.href], `Unexpected name for ${t.href}`);
  }
  for (const s of SPLITTER_SETUPS) {
    assert.equal(s.name, EXPECTED_CANONICAL_20[s.href], `Unexpected splitter name for ${s.href}`);
  }
  assert.deepEqual(CANONICAL_TOOL_NAMES, EXPECTED_CANONICAL_20);
});

test('QUICK_DOCK_TOOLS labels match canonical names from tool-list.ts 1:1', () => {
  assert.equal(QUICK_DOCK_TOOLS.length, 15);
  for (const tool of QUICK_DOCK_TOOLS) {
    assert.equal(
      tool.label,
      CANONICAL_TOOL_NAMES[tool.href],
      `QUICK_DOCK_TOOLS label mismatch for ${tool.href}`,
    );
  }
});

test('ToolsSwitcher.astro resolves all 15 tool links from canonical tool names', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/components/ToolsSwitcher.astro'), 'utf8');
  const entries = [...src.matchAll(/\{\s*href:\s*'([^']+)',\s*label:\s*getCanonicalToolName\('([^']+)'\)\s*\}/g)];
  assert.equal(entries.length, 15, 'Expected 15 canonical TOOL_LINKS in ToolsSwitcher.astro');
  for (const [, href, key] of entries) {
    assert.equal(href, key, `ToolsSwitcher href/key mismatch for ${href}`);
    assert.ok(CANONICAL_TOOL_NAMES[href], `Unknown canonical route in ToolsSwitcher: ${href}`);
  }
});

test('Built navigation, tool switcher, and wallpaper dock contain zero legacy tool name variants', (t) => {
  const indexHtml = path.join(DIST, 'index.html');
  const splitterHtml = path.join(DIST, 'tools', 'dual-monitor-splitter', 'index.html');
  const wpHtml = path.join(DIST, 'wallpaper', 'dolomites-alpine-spire-twilight-mist-4k', 'index.html');
  if (!fs.existsSync(indexHtml) || !fs.existsSync(splitterHtml) || !fs.existsSync(wpHtml)) {
    return t.skip('dist/ not built yet');
  }

  const forbidden = [
    'Custom Multi-Monitor Studio',
    'Custom Multi-Monitor Wallpaper Studio',
    'Desk RGB HEX Matcher',
    'Desk RGB &amp; OS Theme Matcher',
    'Live Lock Screen Mockup',
    'AMOLED True Black %',
    'Print &amp; Poster DPI',
    'Resolution &amp; PPI Finder',
    'Color Palette Extractor',
    'Calendar 2027 Maker',
    '2027 Vision Board Maker',
    'Depth Crop Checker',
    'Quote Wallpaper Editor',
    'Dual monitor splitter',
    'Triple monitor splitter',
    'Custom Cropper',
    'Desk RGB Theme',
    'Match desk lighting',
  ];

  for (const [label, file] of [
    ['index.html', indexHtml],
    ['dual-monitor-splitter', splitterHtml],
    ['wallpaper page', wpHtml],
  ]) {
    const html = fs.readFileSync(file, 'utf8');
    for (const bad of forbidden) {
      assert.ok(!html.includes(bad), `Legacy tool name "${bad}" found in built ${label}`);
    }
  }
});
