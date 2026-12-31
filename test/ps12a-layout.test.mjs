import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');
const home = read('pages/index.astro');

test('home images stay inside their grid tracks and viewport before CSS', () => {
  const css = read('styles/home.css');
  const desk = css.match(/\.home-pair-desk\s*\{([^}]+)\}/)[1];
  for (const rule of ['width: 100%', 'height: 100%', 'min-width: 0', 'aspect-ratio: 16 / 9']) {
    assert.ok(desk.split(';').map(x => x.trim()).includes(rule));
  }
  assert.match(css, /\.home-pair-phone\s*\{[^}]*min-width: 0/);
  assert.match(home, /id="hero-img"[^>]+max-width:100%/);
});

test('both goals links reflect visitor month synchronously, preserving seasonal priority', () => {
  const scripts = [...home.matchAll(/<script is:inline>([\s\S]*?)<\/script>/g)]
    .filter(m => m[1].includes('inseasonMonths'));
  assert.equal(scripts.length, 2);
  assert.ok(home.indexOf(scripts[0][0]) < home.indexOf('class="hero-credit-bar"'));
  for (let month = 1; month <= 12; month++) {
    for (const hidden of [true, false]) {
      const expected = ![11, 12, 1].includes(month);
      const goals = { hidden, dataset: { inseasonMonths: '11,12,1' } };
      const links = ['12', '12,1'].map(seasonMonths => ({ dataset: { seasonMonths } }));
      const document = { currentScript: { previousElementSibling: goals } };
      const context = { document, Date: class { getMonth() { return month - 1; } } };
      runInNewContext(scripts[0][1], context);
      assert.equal(goals.hidden, expected);
      goals.hidden = hidden;
      document.currentScript.previousElementSibling = {
        querySelectorAll: selector => selector === '[data-season-months]' ? links : [goals],
      };
      runInNewContext(scripts[1][1], context);
      assert.equal(goals.hidden, expected);
      assert.deepEqual(links.map(a => a.hidden), [month !== 12, month !== 1]);
    }
  }
});

test('Inter fallback uses only local resources and matches vertical metrics', () => {
  const css = read('styles/partials/tokens.css');
  const face = css.match(/@font-face\s*\{[^}]*'Inter Fallback'[^}]*\}/)[0];
  assert.match(face, /src:\s*local\(/);
  assert.doesNotMatch(face, /url\(/);
  const pct = key => Number(face.match(new RegExp(key + ':\\s*([\\d.]+)%'))[1]) / 100;
  for (const [key, units] of [['ascent', 1984], ['descent', 494], ['line-gap', 0]]) {
    assert.ok(Math.abs(pct(key + '-override') * pct('size-adjust') - units / 2048) < .0002);
  }
  for (const name of ['sans', 'display']) {
    assert.match(css, new RegExp('--font-' + name + ":[^;]*'Inter Variable'[^;]*'Inter Fallback'"));
  }
});
