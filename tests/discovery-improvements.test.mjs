import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {prepareSearchIndex, runSearchQuery, matchAutocomplete, normalizeSearchQuery, screenOf} from '../src/lib/search-match.mjs';
import {savedPicks} from '../src/lib/saved-picks.mjs';

test('Autocomplete completes a phrase without losing the previous word',()=>{
  const words=[{term:'nebula',count:3},{term:'forest',count:15}];
  assert.equal(matchAutocomplete(words,'blue neb')[0].term,'blue nebula');
  assert.equal(matchAutocomplete(words,'dark for')[0].term,'dark forest');
  assert.equal(normalizeSearchQuery('Góry na telefon'),normalizeSearchQuery('mountains phone'));
  assert.equal(normalizeSearchQuery('tapety na trzy monitory'),'triple-monitor');
  assert.equal(screenOf({orientation:'landscape',width:7680,height:1440}),'triple');
});

test('Local matches stay relevant to a saved folder and avoid old scenes and quotes',()=>{
  const make=slug=>({slug,width:3840,height:2160,category:'space',tags:['nebula','blue'],orientation:'landscape',family:'blue'});
  const seed=make('night-4k'), old=make('seen');
  const data=[seed,old,make('night-desktop'),make('new-4k'),make('new-desktop'),
    {...make('portrait'),orientation:'portrait'}, {...make('quote'),category:'motivation'},
    {...make('hidden'),excludeFromHome:true},{...make('unrelated'),tags:['forest'],category:'nature'}];
  assert.deepEqual(savedPicks(data,[seed],[seed,old]).map(w=>w.slug),['new-4k']);
  assert.deepEqual(savedPicks(data,[],[]),[]);
});

test('All collection links are discoverable in structured data and the plain-text directory',t=>{
  if(!existsSync('dist/index.html'))return t.skip('Build first');
  const read=p=>readFileSync('dist/'+p,'utf8');
  function collection(p){
    return [...read(p+'index.html').matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
      .flatMap(m=>JSON.parse(m[1])).find(o=>o['@type']==='CollectionPage').mainEntity;
  }
  const bundle=prepareSearchIndex(JSON.parse(read('search-index.json')));
  for(const [query,bucket] of [['dual monitor','dual'],['32:9','dual'],['48:9','triple']]){
    const results=runSearchQuery(bundle,{query}).ranked.items;
    assert.ok(results.length && results.every(w=>screenOf(w)===bucket),query);
  }
  const hub=collection('collections/'), text=read('llms.txt');
  assert.equal(hub.numberOfItems,hub.itemListElement.length);
  for(const item of hub.itemListElement){
    assert.ok(text.includes(item.url),item.url);
    const list=collection(new URL(item.url).pathname.slice(1));
    assert.equal(list.itemListElement.length, Math.min(12,list.numberOfItems));
    assert.ok(list.itemListElement.every(x=>x.url.includes('/wallpaper/') && x.image.startsWith('https://')));
  }
});
