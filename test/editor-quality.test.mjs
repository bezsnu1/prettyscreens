import test from 'node:test';
import assert from 'node:assert/strict';
import { IDEAS, applyStarter } from '../src/lib/maker-inspiration.ts';
import { createDefaultMakerState, nativeCropSize } from '../src/lib/maker-state.ts';
import { normalizeSimilarItem, scoreSimilarPair } from '../src/lib/similar.ts';
import { SETUP_PACKS } from '../src/lib/setup-packs.ts';

test('cover crop honors zoom, orientation and editor size limits', () => {
  assert.deepEqual(nativeCropSize(3840,2160,1920,1080,100),[1920,1080]);
  assert.deepEqual(nativeCropSize(1080,1920,3840,2160,200),[607,1080]);
  assert.equal(nativeCropSize(1920,1080,3840,2160,200),null);
  assert.equal(nativeCropSize(1920,1080,128,64,100),null);
  assert.equal(nativeCropSize(1920,1080,NaN,2160,100),null);
});
test('photo recommendations reward similar framing and compare palettes symmetrically', () => {
  const item = (id, palette) => normalizeSimilarItem({id,palette,tags:['ocean'],category:'nature'});
  const a = item('blue-aerial-ocean',['#115599','#001122']);
  const b = item('aerial-lake',['#115599']);
  const c = item('lake',['#115599']);
  assert.ok(scoreSimilarPair(a,b).score > scoreSimilarPair(a,c).score);
  assert.equal(scoreSimilarPair(a,b).dist, scoreSimilarPair(b,a).dist);
});
test('sets have distinct names and three separate assets each', () => {
  assert.equal(new Set(SETUP_PACKS.map(p=>p.slug)).size,SETUP_PACKS.length);
  for(const p of SETUP_PACKS) assert.equal(new Set([p.desktopSlug,p.phoneSlug,p.wideSlug]).size,3);
});
test('optional starter styles preserve export size and cover every mood', () => {
  const state = createDefaultMakerState('scene');
  state.size = '3840x2160';
  for (const id of ['dopamine','quietfocus','editorial','stoic','amoled','clean']) {
    applyStarter(state, id, 'scene');
    assert.equal(state.size, '3840x2160');
    assert.equal(state.zoom, 100);
    assert.ok(state.bg);
  }
  assert.equal(state.bg, 'scene');
  assert.equal(state.text, '');
  for (const mood of ['dopamine','focus','stoic','calm','gym']) {
    assert.ok(IDEAS.some(item => item.mood === mood && item.text));
  }
});
