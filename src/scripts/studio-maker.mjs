import { chars, fonts, validateStudioText } from '../lib/studio.mjs';
import { paint, home } from '../lib/studio-paint.mjs';
import { selector, attach } from './studio-ui.mjs';
import { buildZipParts } from '../lib/tools-math';
import { triggerSafeBlobDownload, releaseCanvas } from '../lib/tool-hardening';
export function install(root) {
  const q = (s) => root.querySelector(s),
    panel = q('#mk-panel-text'),
    status = q('#mk-status'),
    actions = q('.mk-main-actions');
  q('.mk-inspector').prepend(q('#mk-soft-warn'));
  let api,
    tp = 'free',
    previous = 'free',
    screen = 'lock',
    revision = 0,
    busy = false,
    detail,
    manual,
    output;
  const names = { loud: 'Full width', whisper: 'Quiet reminder', pair: 'Lock and Home', free: 'Free layout' };
  const group = selector(panel, 'Motivation', names, (v) => {
    choose(v);
    api.schedule();
  });
  let note = group.querySelector('p');
  const controls = document.createElement('div');
  controls.innerHTML =
    '<small aria-live="polite"></small><label hidden><input type="checkbox"> Use shortened text in PNG</label><div><button type="button">Left</button><button type="button">Right</button><button type="button">Up</button><button type="button">Down</button></div><div hidden><button type="button">Save Lock</button><button type="button">Save Home</button><button type="button">Share both</button></div>';
  group.after(controls);
  const [count, ok, move, saves] = controls.children;
  ok.oninput = (e) => {
    e.stopPropagation();
    valid();
  };
  const dim = document.createElement('small');
  actions.prepend(dim);
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.hidden = true;
  toggle.textContent = 'Lock / Home';
  actions.append(toggle);
  toggle.onclick = () => {
    screen = screen === 'lock' ? 'home' : 'lock';
    api.schedule();
  };
  for (const el of [q('#mk-text'), q('[name=author]')]) el.removeAttribute('maxlength');
  function choose(v) {
    if (!Object.hasOwn(names, v)) v = 'free';
    const { st } = api;
    if (tp === 'free' && v !== 'free') manual = { tx: st.tx, ty: st.ty };
    if (v === 'pair' && tp !== 'pair') previous = tp;
    if (v === 'free' && manual) {
      Object.assign(st, manual);
      manual = null;
    } else if (v !== 'free') {
      st.tx = 0.27;
      st.ty = 0.5;
    }
    screen = 'lock';
    tp = v;
    ok.hidden = true;
    ok.firstChild.checked = false;
    group.querySelector('[value="' + tp + '"]').checked = true;
    root.classList.toggle('composed', tp !== 'free');
    root.classList.toggle('paired', tp === 'pair');
    move.hidden = tp === 'free';
    toggle.hidden = saves.hidden = tp !== 'pair';
    note.textContent = tp === 'free' ? '' : 'Text style adjusts to your photo. Use Free layout to customise it.';
  }
  for (const [i, b] of [...move.children].entries())
    b.onclick = () => {
      let s = api.st;
      if (i < 2) s.tx = i ? 0.73 : 0.27;
      else s.ty = Math.max(0.12, Math.min(0.88, s.ty + (i === 2 ? -0.03 : 0.03)));
      api.schedule();
    };
  function valid() {
    let { text, author } = api.st,
      n = chars(text).length,
      a = chars(author).length;
    let good = n <= 160 && a <= 40;
    count.textContent = n + ' / 160 · Author ' + a + ' / 40' + (good ? '' : ' · Shorten your text before saving.');
    return validateStudioText(status, good, !ok.hidden && !ok.firstChild.checked);
  }
  async function full(which) {
    const c = document.createElement('canvas'),
      rev = revision;
    output = which;
    try {
      await api.draw(c);
      if (rev !== revision) throw Error('Design changed. Try again.');
      return c;
    } finally {
      output = null;
    }
  }
  async function download(which) {
    if (busy || !valid()) return;
    busy = true;
    let rev = revision;
    try {
      let entries = [];
      for (const name of which === 'both' || which === 'share' ? ['lock', 'home'] : [which]) {
        const c = await full(name);
        try {
          if (!valid()) return;
          const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
          if (!blob?.size) throw Error('Could not create PNG.');
          entries.push({
            name: name + '-' + c.width + 'x' + c.height + '.png',
            data: new Uint8Array(await blob.arrayBuffer()),
          });
        } finally {
          releaseCanvas(c);
        }
      }
      if (rev !== revision) throw Error('Design changed. Try again.');
      if (which === 'share')
        await navigator.share({ files: entries.map((e) => new File([e.data], e.name, { type: 'image/png' })) });
      else if (entries.length === 2)
        triggerSafeBlobDownload(
          new Blob(buildZipParts(entries), { type: 'application/zip' }),
          'lock-and-home.zip',
        );
      else triggerSafeBlobDownload(new Blob([entries[0].data], { type: 'image/png' }), entries[0].name);
      api.exportFinished();
    } catch (e) {
      api.exportFailed(e);
    } finally {
      busy = false;
    }
  }
  saves.lastChild.hidden = !navigator.canShare?.({ files: [new File(['x'], 'x.png', { type: 'image/png' })] });
  ['lock', 'home', 'share'].forEach((v, i) => (saves.children[i].onclick = () => download(v)));
  q('#mk-download').addEventListener(
    'click',
    (e) => {
      if (tp === 'pair') {
        e.stopImmediatePropagation();
        download('both');
      }
    },
    true,
  );
  q('#mk-save-design').addEventListener(
    'click',
    (e) => {
      if (!valid()) e.stopImmediatePropagation();
    },
    true,
  );
  root.extension = {
    key: 'ps_motivation_designs_v1',
    active: () => tp !== 'free',
    ready: fonts,
    valid,
    invalidate() {
      revision++;
      ok.firstChild.checked = false;
      valid();
    },
    connect(a) {
      api = a;
      detail = attach(root, a.canvas, q('.mk-stage'), actions, () => full(screen));
      const h = new URLSearchParams(location.hash.slice(1));
      const {tx,ty}=api.st;
      choose(h.get('tp') || new URLSearchParams(location.search).get('tp') || 'free');
      if(h.has('tx'))api.st.tx=tx; if(h.has('ty'))api.st.ty=ty;
      valid();
    },
    size(w, h) {
      dim.textContent = w + ' \u00d7 ' + h;
      const phone = h / w >= 1.6;
      group.querySelector('[value=pair]').parentElement.hidden = !phone;
      if (!phone && tp === 'pair') {
        choose(previous);
        note.textContent = 'Lock and Home is available for phone sizes.';
      }
      q('#mk-download span').textContent =
        tp === 'pair' ? 'Download both' : tp === 'free' ? 'Download ' + api.st.fmt.toUpperCase() : 'Download PNG';
      toggle.textContent = (screen === 'home' ? 'Home / Lock' : 'Lock / Home') + ' · ZIP · 2 PNG';
      if (tp === 'free') detail(null);
      valid();
      return chars(api.st.text).length <= 160 && chars(api.st.author).length <= 40;
    },
    hash(h) {
      let p = new URLSearchParams(h);
      if (tp !== 'free') p.set('tp', tp);
      return p.toString();
    },
    save: () => ({ tp, manual }),
    restore(extra, saved) {
      for (const [k, n] of [
        ['text', 160],
        ['author', 40],
      ])
        if (typeof saved[k] === 'string' && saved[k].length < 4096 && chars(saved[k]).length <= n)
          api.st[k] = saved[k].normalize('NFC');
      manual = null;
      tp = 'free';
      let x = api.st.tx,
        y = api.st.ty;
      choose(extra?.tp || 'free');
      api.st.tx = x;
      api.st.ty = y;
      if (extra?.manual && [extra.manual.tx, extra.manual.ty].every((n) => Number.isFinite(n) && n >= 0 && n <= 1))
        manual = { tx: extra.manual.tx, ty: extra.manual.ty };
    },
    paint(c, s) {
      if (tp === 'pair' && (output || screen) === 'home') {
        home(c);
        detail(null);
        return null;
      }
      if (chars(s.text).length > 160 || chars(s.author).length > 40) throw Error('Shorten your text.');
      const r = paint(c, {
        tp,
        text: s.text,
        author: s.author,
        side: s.tx > 0.5 ? 'right' : 'left',
        dy: (s.ty - 0.5) * 100,
      });
      if (c.canvas === api.canvas) detail(r);
      ok.hidden = !r.cut.length;
      if (ok.hidden && c.canvas === api.canvas) valid();
      if (r.cut.length) note.textContent = 'Shortened in preview. Edit the text or choose another layout.';
      else if (note.textContent.startsWith('Shortened'))
        note.textContent = 'Text style adjusts to your photo. Use Free layout to customise it.';
      const b = r.box;
      return b ? { ...b, cx: b.x + b.w / 2, cy: b.y + b.h / 2 } : null;
    },
  };
}
