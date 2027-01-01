import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { setToolWallpaper } from '../src/scripts/tool-wallpaper.ts';
import {
  buildToolHref,
  QUICK_DOCK_TOOLS,
} from '../src/lib/tool-dock.ts';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Switch tool marks only the supported links that carry the selected wallpaper', (t) => {
  const links = QUICK_DOCK_TOOLS.map(tool => {
    const attrs = new Map();
    const url = new URL(tool.href, 'https://example.test');
    return {
      get pathname() { return url.pathname; },
      set href(value) { url.href = new URL(value, url).href; },
      get hash() { return url.hash; },
      get search() { return url.search; },
      dataset: { photoParam: tool.paramMode },
      textContent: tool.label,
      hasAttribute: key => key === 'data-wide-only' && tool.landscapeOnlyParam,
      toggleAttribute: (key, active) => active ? attrs.set(key, '') : attrs.delete(key),
      setAttribute: (key, value) => attrs.set(key, value),
      removeAttribute: key => attrs.delete(key),
      attrs, tool,
    };
  });
  const menu = { dataset: {}, querySelectorAll: () => links };
  const previous = globalThis.document;
  t.after(() => { if (previous) globalThis.document = previous; else delete globalThis.document; });
  globalThis.document = { querySelector: () => menu };
  for (const [slug, portrait] of [['snow-4k', false], ['rose-phone', true], [undefined, false]]) {
    setToolWallpaper(slug, portrait);
    for (const { attrs, tool, hash } of links) {
      const carries = !!slug && ['bg', 'slug'].includes(tool.paramMode) && !(portrait && tool.landscapeOnlyParam);
      assert.equal(hash, carries ? '#' + tool.paramMode + '=' + slug : '', tool.id);
      assert.equal(attrs.has('data-carries-photo'), carries, tool.id);
      assert.equal(attrs.get('aria-label'), carries ? tool.label + ' with this wallpaper' : undefined, tool.id);
    }
  }
});

function routeExistsInPages(route) {
  const clean = route.replace(/^\/+|\/+$/g, '');
  if (!clean) return fs.existsSync(path.join(ROOT, 'src/pages/index.astro'));
  const direct = path.join(ROOT, 'src/pages', `${clean}.astro`);
  const nested = path.join(ROOT, 'src/pages', clean, 'index.astro');
  return fs.existsSync(direct) || fs.existsSync(nested);
}

test('QUICK_DOCK_TOOLS routes all resolve to real pages and never hit _redirects', () => {
  assert.ok(QUICK_DOCK_TOOLS.length >= 14, `Expected at least 14 tools, found ${QUICK_DOCK_TOOLS.length}`);

  const redirectsRaw = fs.readFileSync(path.join(ROOT, 'public/_redirects'), 'utf8');
  const redirectSources = new Set(
    redirectsRaw
      .split(/\r?\n/)
      .filter((line) => line.startsWith('/') && !line.includes('*'))
      .map((line) => line.trim().split(/\s+/)[0]),
  );

  const seenIds = new Set();
  const seenHrefs = new Set();
  for (const tool of QUICK_DOCK_TOOLS) {
    assert.ok(tool.id.length > 0);
    assert.ok(!seenIds.has(tool.id), `Duplicate tool id: ${tool.id}`);
    seenIds.add(tool.id);

    assert.ok(tool.href.startsWith('/') && tool.href.endsWith('/'), `Route must start and end with /: ${tool.href}`);
    assert.ok(!seenHrefs.has(tool.href), `Duplicate tool href: ${tool.href}`);
    seenHrefs.add(tool.href);

    assert.ok(routeExistsInPages(tool.href), `Dead tool route (missing src/pages file): ${tool.href}`);
    assert.ok(!redirectSources.has(tool.href), `Tool route hits _redirects: ${tool.href}`);

    assert.ok(tool.label.trim().length >= 6, `Tool label too short for ${tool.id}`);
    assert.ok(tool.shortDesc.trim().length >= 20, `Tool shortDesc too short for ${tool.id}`);
    assert.ok(tool.icon.includes('<'), `Tool icon must contain SVG shapes for ${tool.id}`);
  }
});

test('QUICK_DOCK_TOOLS includes Triple 48:9 first, all 8 flagship tools, and all 15 ToolsSwitcher tools', () => {
  assert.equal(QUICK_DOCK_TOOLS[0].href, '/tools/triple-monitor-splitter/', 'Triple 48:9 Splitter must be prominently first');

  const hrefSet = new Set(QUICK_DOCK_TOOLS.map((t) => t.href));
  const flagshipRoutes = [
    '/tools/triple-monitor-splitter/',
    '/tools/dual-monitor-splitter/',
    '/tools/lock-screen-preview/',
    '/tools/amoled-black-checker/',
    '/tools/desk-rgb-theme-matcher/',
    '/tools/multi-monitor-cropper/',
    '/tools/print-dpi-checker/',
    '/tools/monitor-resolution-finder/',
  ];
  for (const route of flagshipRoutes) {
    assert.ok(hrefSet.has(route), `Missing flagship tool route: ${route}`);
  }

  // Every canonical tool in ToolsSwitcher.astro must be 1-click reachable in QUICK_DOCK_TOOLS
  const switcherSrc = fs.readFileSync(path.join(ROOT, 'src/components/ToolsSwitcher.astro'), 'utf8');
  const switcherHrefs = [...switcherSrc.matchAll(/href:\s*'([^']+)'/g)].map((m) => m[1]);
  assert.equal(switcherHrefs.length, 15, 'Expected 15 canonical tools in ToolsSwitcher.astro');
  for (const href of switcherHrefs) {
    assert.ok(hrefSet.has(href), `ToolsSwitcher tool missing from QUICK_DOCK_TOOLS: ${href}`);
  }
});

test('buildToolHref injects #bg=, #slug=, and #w=&h= hash params only for tools that support them and safely encodes slugs', () => {
  const byId = new Map(QUICK_DOCK_TOOLS.map((t) => [t.id, t]));

  // Without context, every tool returns its clean canonical path
  for (const tool of QUICK_DOCK_TOOLS) {
    assert.equal(buildToolHref(tool), tool.href);
  }

  const landscapeCtx = {
    slug: 'alpine-peak-4k',
    width: 3840,
    height: 2160,
    orientation: 'landscape',
  };

  // #bg= tools
  assert.equal(buildToolHref(byId.get('lock-screen-preview'), landscapeCtx), '/tools/lock-screen-preview/#bg=alpine-peak-4k');
  assert.equal(buildToolHref(byId.get('amoled-black-checker'), landscapeCtx), '/tools/amoled-black-checker/#bg=alpine-peak-4k');
  assert.equal(buildToolHref(byId.get('wallpaper-color-palette'), landscapeCtx), '/tools/wallpaper-color-palette/#bg=alpine-peak-4k');
  assert.equal(buildToolHref(byId.get('wallpaper-maker'), landscapeCtx), '/create/#bg=alpine-peak-4k');
  assert.equal(buildToolHref(byId.get('wallpaper-resizer'), landscapeCtx), '/tools/wallpaper-resizer/#bg=alpine-peak-4k');
  assert.equal(buildToolHref(byId.get('calendar-maker'), landscapeCtx), '/calendar/#bg=alpine-peak-4k');
  assert.equal(buildToolHref(byId.get('triple-splitter'), landscapeCtx), '/tools/triple-monitor-splitter/#bg=alpine-peak-4k');
  assert.equal(buildToolHref(byId.get('dual-splitter'), landscapeCtx), '/tools/dual-monitor-splitter/#bg=alpine-peak-4k');

  // Splitters skip #bg= for explicit portrait wallpapers (splitter catalog only loads landscape)
  const portraitCtx = { slug: 'oled-moon-phone', width: 1440, height: 3120, orientation: 'portrait' };
  assert.equal(buildToolHref(byId.get('triple-splitter'), portraitCtx), '/tools/triple-monitor-splitter/');
  assert.equal(buildToolHref(byId.get('dual-splitter'), portraitCtx), '/tools/dual-monitor-splitter/');
  assert.equal(buildToolHref(byId.get('wallpaper-resizer'), portraitCtx), '/tools/wallpaper-resizer/#bg=oled-moon-phone');

  // #slug= tools
  assert.equal(buildToolHref(byId.get('desk-rgb-matcher'), landscapeCtx), '/tools/desk-rgb-theme-matcher/#slug=alpine-peak-4k');
  assert.equal(buildToolHref(byId.get('multi-monitor-cropper'), landscapeCtx), '/tools/multi-monitor-cropper/#slug=alpine-peak-4k');

  // #w=&h= tool
  assert.equal(buildToolHref(byId.get('print-dpi-checker'), landscapeCtx), '/tools/print-dpi-checker/#w=3840&h=2160');
  assert.equal(buildToolHref(byId.get('print-dpi-checker'), { slug: 'alpine-peak-4k' }), '/tools/print-dpi-checker/');
  assert.equal(buildToolHref(byId.get('print-dpi-checker'), { width: 0, height: 2160 }), '/tools/print-dpi-checker/');

  // Tools without wallpaper hash params must never receive trailing params
  for (const id of ['monitor-resolution-finder', 'vision-board-2027', 'desktop-icon-organizer', 'depth-effect-crop']) {
    assert.equal(buildToolHref(byId.get(id), landscapeCtx), byId.get(id).href);
  }

  // Safe encoding & blank slug guard
  assert.equal(
    buildToolHref(byId.get('desk-rgb-matcher'), { slug: 'a b&c=1' }),
    '/tools/desk-rgb-theme-matcher/#slug=a%20b%26c%3D1',
  );
  assert.equal(buildToolHref(byId.get('lock-screen-preview'), { slug: '   ' }), '/tools/lock-screen-preview/');
});

test('ToolsQuickDock.astro honors strict CSS budget and renders folded wallpaper variant with 14 tools and selective badges', () => {
  const dockSrc = fs.readFileSync(path.join(ROOT, 'src/components/ToolsQuickDock.astro'), 'utf8');
  const dockStyleMatch = dockSrc.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
  assert.ok(dockStyleMatch, 'ToolsQuickDock.astro must contain a <style> block');
  const dockCssBytes = Buffer.byteLength(dockStyleMatch[1].trim(), 'utf8');
  assert.ok(dockCssBytes < 2048, `ToolsQuickDock.astro <style> is ${dockCssBytes} bytes (budget < 2048 bytes)`);
  assert.ok(dockSrc.includes('Zero upload · Runs in browser'));
  assert.ok(dockSrc.includes('href="/tools/"'));
  assert.ok(dockSrc.includes('scroll-snap-type'));

  // Wallpaper variant renders as a native <details class="fold" id="wp-tools"> with all 14 tools and selective badges
  assert.ok(dockSrc.includes('<details class="fold" id="wp-tools"'), 'Wallpaper variant must render native disclosure #wp-tools');
  assert.ok(dockSrc.includes('Open in a tool'), 'Wallpaper variant must use "Open in a tool" heading');
  assert.ok(dockSrc.includes('amoledTrueBlackPct'), 'ToolsQuickDock must accept amoledTrueBlackPct prop');
  assert.ok(dockSrc.includes('% black'), 'AMOLED badge must render "{pct}% black" when measured');
  assert.ok(dockSrc.includes("tool.id === 'triple-splitter' || tool.id === 'dual-splitter'"), 'Only 48:9, 32:9, and AMOLED badges render on wallpaper pages');
  assert.equal(QUICK_DOCK_TOOLS.length, 15, 'Wallpaper tool dock must include all 15 interactive tools');
  assert.ok(
    !fs.existsSync(path.join(ROOT, 'src/components/wallpaper/PreviewQuickBar.astro')),
    'Redundant PreviewQuickBar.astro must stay removed',
  );
});
