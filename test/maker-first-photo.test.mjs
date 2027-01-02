import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// The first photo used to start loading only after the editor scripts had run,
// so the preview stayed black for about 5 s on a slow phone.
const PAGES = ['create', 'motivation/create'];
const html = (page) => fs.readFileSync(`dist/${page}/index.html`, 'utf8');
const attr = (page, name) => JSON.parse(html(page).match(new RegExp(` data-${name}="([^"]*)"`))[1].replaceAll('&quot;', '"').replaceAll('&#34;', '"').replaceAll('&#39;', "'").replaceAll('&amp;', '&'));

function preloads(page, { phone, search = '', hash = '' }) {
  const head = html(page).split('</head>')[0];
  const at = head.indexOf("link.rel = 'preload'") >= 0 ? head.indexOf("link.rel = 'preload'") : head.search(/link\.rel\s*=\s*["']preload["']/);
  assert.ok(at > 0, 'preload script is missing in the head');
  assert.ok(at < head.indexOf('rel="stylesheet"'), 'preload script must come before the stylesheets, or it waits for them');
  const code = head.slice(head.lastIndexOf('<script>', at) + 8, head.indexOf('</script>', at));
  const links = [];
  vm.runInNewContext(code, {
    location: { search, hash },
    matchMedia: () => ({ matches: phone }),
    document: { createElement: () => ({}), head: { append: (link) => links.push(link) } },
  });
  return links;
}

for (const page of PAGES) {
  test(`/${page}/ preloads the photo it opens with`, () => {
    const first = attr(page, 'first');
    const sources = attr(page, 'sources');
    for (const phone of [true, false]) {
      const photo = sources.find((s) => s.slug === first[phone ? 'phone' : 'wide']);
      assert.ok(photo, 'the first photo must be one of the photos in the page');
      const [thumb, preview] = preloads(page, { phone });
      assert.equal(thumb.href, photo.thumb);
      assert.equal(thumb.crossOrigin, undefined, 'a CSS background loads without CORS');
      assert.equal(preview.href, photo.preview);
      assert.equal(preview.crossOrigin, 'anonymous', 'must match the canvas image, or it loads twice');
    }
    assert.ok(sources.find((s) => s.slug === first.phone).h >= 2796, 'phones open with a tall photo');
  });

  test(`/${page}/ does not preload when the link brings its own background`, () => {
    for (const link of [{ search: '?bg=black' }, { hash: '#bg=black' }, { hash: '#t=Hi&bg=g-night' }])
      assert.deepEqual(preloads(page, { phone: true, ...link }), []);
    assert.equal(preloads(page, { phone: true, hash: '#t=Hi' }).length, 2);
  });
}

test('a link with a designed quote layout does not preload a preview that the editor never uses', () => {
  const files = (link) => preloads('motivation/create', { phone: true, ...link }).map((l) => l.href.split('/').at(-1));
  const [thumb, preview] = files({});
  for (const link of [{ hash: '#tp=loud' }, { hash: '#t=Hi&tp=pair' }, { search: '?tp=whisper' }]) assert.deepEqual(files(link), [thumb]);
  assert.deepEqual(files({ hash: '#tp=free' }), [thumb, preview]);
});
