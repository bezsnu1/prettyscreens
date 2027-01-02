import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

// The "+" (folder) button on /saved/ used to sit under the save button on desktop, so a click
// on it removed the wallpaper. Work out both boxes from the real CSS and check they stay apart.

const read = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

/** Flat list of { media, selector, decls } in source order. */
function parseRules(css, media = null) {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  let i = 0;
  while (i < src.length) {
    const open = src.indexOf('{', i);
    if (open < 0) break;
    let depth = 1;
    let end = open + 1;
    while (end < src.length && depth > 0) {
      if (src[end] === '{') depth += 1;
      if (src[end] === '}') depth -= 1;
      end += 1;
    }
    const head = src.slice(i, open).trim();
    const body = src.slice(open + 1, end - 1);
    if (head.startsWith('@media')) out.push(...parseRules(body, head.slice(6).trim()));
    else if (!head.startsWith('@')) {
      const decls = Object.fromEntries(
        body.split(';').filter((d) => d.includes(':')).map((d) => {
          const at = d.indexOf(':');
          return [d.slice(0, at).trim(), d.slice(at + 1).trim()];
        }),
      );
      for (const selector of head.split(',')) {
        out.push({ media, selector: selector.replace(/:global\(([^)]*)\)/g, '$1').trim(), decls });
      }
    }
    i = end;
  }
  return out;
}

const matchesMedia = (media, device) =>
  media === null ||
  media.split(',').some((query) =>
    query.split(/\band\b/).every((part) => {
      const [, name, value] = part.match(/\(\s*([\w-]+)\s*:\s*([^)]+?)\s*\)/) || [];
      if (name === 'hover') return device.hover === value;
      if (name === 'pointer') return device.pointer === value;
      if (name === 'max-width') return device.width <= Number.parseFloat(value);
      if (name === 'min-width') return device.width >= Number.parseFloat(value);
      return false;
    }),
  );

const savedPage = read('src/pages/saved.astro');
const rules = [
  ...['gallery', 'quiet-gallery', 'utilities'].flatMap((name) => parseRules(read(`src/styles/partials/${name}.css`))),
  ...parseRules(savedPage.slice(savedPage.lastIndexOf('<style>') + 7, savedPage.lastIndexOf('</style>'))),
];

/** Button box inside a card, in px from the card's left and top edges. */
function boxOf(className, device, card) {
  const style = {};
  for (const selector of [`.${className}`, `.card .${className}`]) {
    for (const rule of rules) {
      if (rule.selector === selector && matchesMedia(rule.media, device)) Object.assign(style, rule.decls);
    }
  }
  const px = (prop) => (/^-?[\d.]+px$/.test(style[prop] || '') ? Number.parseFloat(style[prop]) : null);
  const w = Math.max(px('width') ?? 0, px('min-width') ?? 0);
  const h = Math.max(px('height') ?? 0, px('min-height') ?? 0);
  assert.ok(w >= 24 && h >= 24, `${className} needs a usable size on ${device.name}`);
  const x = px('left') ?? card.w - px('right') - w;
  const y = px('top') ?? card.h - px('bottom') - h;
  assert.ok(Number.isFinite(x) && Number.isFinite(y), `${className} needs a position on ${device.name}`);
  return { x, y, w, h };
}

const devices = [
  { name: 'desktop', width: 1280, hover: 'hover', pointer: 'fine' },
  { name: 'narrow desktop window', width: 700, hover: 'hover', pointer: 'fine' },
  { name: 'touch laptop', width: 1280, hover: 'hover', pointer: 'coarse' },
  { name: 'phone', width: 390, hover: 'none', pointer: 'coarse' },
  { name: 'tablet', width: 820, hover: 'none', pointer: 'coarse' },
];

for (const device of devices) {
  test(`saved card: folder and save buttons do not overlap on ${device.name}`, () => {
    const card = { w: 144, h: 256 };
    const folder = boxOf('card-folder-btn', device, card);
    const save = boxOf('card-save-btn', device, card);
    const apart =
      folder.x + folder.w <= save.x || save.x + save.w <= folder.x || folder.y + folder.h <= save.y || save.y + save.h <= folder.y;
    assert.ok(apart, `folder ${JSON.stringify(folder)} overlaps save ${JSON.stringify(save)}`);
    for (const box of [folder, save]) {
      assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.w <= card.w && box.y + box.h <= card.h, `${JSON.stringify(box)} leaves the card`);
    }
  });
}
