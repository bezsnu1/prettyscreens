// C-01: on 384-430 px phones the "Colors & Dim" sliders were allowed to shrink to 155px,
// less than label + slider + value need, so they spilled out and the page scrolled sideways.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const css = fs
  .readFileSync(fileURLToPath(new URL('../src/styles/wallpaper.css', import.meta.url)), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '');

/** Top-level `prelude{body}` blocks of a stylesheet. */
function blocks(text) {
  const out = [];
  let depth = 0, start = 0, open = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '{' && depth++ === 0) open = i;
    if (text[i] === '}' && --depth === 0) {
      out.push([text.slice(start, open).trim(), text.slice(open + 1, i)]);
      start = i + 1;
    }
  }
  return out;
}

/** Last `prop` value set on exactly `selector` at a viewport width (width-only media queries). */
function valueAt(width, selector, prop) {
  let value;
  const visit = (text) => {
    for (const [prelude, body] of blocks(text)) {
      const media = prelude.match(/^@media\s*\((min|max)-width:\s*(\d+)px\)$/);
      if (media) {
        if (media[1] === 'max' ? width <= +media[2] : width >= +media[2]) visit(body);
      } else if (prelude.split(',').some((s) => s.trim() === selector)) {
        for (const decl of body.split(';')) {
          const [name, ...rest] = decl.split(':');
          if (name.trim() === prop) value = rest.join(':').trim();
        }
      }
    }
  };
  visit(css);
  return value;
}

test('Colors & Dim sliders never get narrower than their content on phones', () => {
  assert.equal(valueAt(390, '.wp-slider-field', 'flex'), '1', 'the slider field rule is still there');
  for (let width = 320; width <= 430; width++) {
    assert.equal(valueAt(width, '.wp-slider-field', 'min-width'), 'auto', `min-width at ${width}px`);
  }
});

test('the sliders can move to separate rows when they do not fit side by side', () => {
  assert.equal(valueAt(390, '.palette-bar', 'flex-wrap'), 'wrap');
});
