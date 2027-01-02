import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Runs the real src/scripts/studio-maker.mjs on a stand-in editor. Only the preview dock (studio-ui) is replaced.
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.endsWith('/studio-ui.mjs'))
      return { url: 'data:text/javascript,export const attach = () => () => {};', shortCircuit: true };
    return next(/^\.{1,2}\//.test(specifier) && !/\.\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context);
  },
});
const { install } = await import('../src/scripts/studio-maker.mjs');

class El {
  constructor(props = {}) {
    Object.assign(this, { hidden: false, textContent: '', children: [], checked: false, ...props });
    this.classes = new Set();
    this.classList = { toggle: (name, on) => (on ? this.classes.add(name) : this.classes.delete(name)) };
  }
  get firstChild() { return this.children[0]; }
  get lastChild() { return this.children.at(-1); }
  addEventListener() {}
  removeAttribute() {}
  prepend() {}
}

/** Opens the page, lets the visitor pick a layout, and only then starts the script. */
function open({ pick, hash = '' }) {
  globalThis.location = { hash, search: '' };
  const radios = ['loud', 'whisper', 'pair', 'free'].map((value) => new El({ value, checked: value === 'free' }));
  if (pick) radios.forEach((radio) => (radio.checked = radio.value === pick));
  const note = new El();
  const layout = new El({
    querySelectorAll: () => radios,
    querySelector: (s) => (s === 'p' ? note : s === ':checked' ? radios.find((r) => r.checked) : radios.find((r) => s.includes(`"${r.value}"`))),
  });
  const buttons = (n) => Array.from({ length: n }, () => new El());
  const controls = new El({ children: [new El(), new El({ children: [new El()] }), new El({ children: buttons(4) }), new El({ children: buttons(3) })] });
  const found = new Map([['#studio-layout', layout], ['#studio-controls', controls]]);
  const root = new El({ querySelector: (s) => found.get(s) ?? found.set(s, new El()).get(s) });
  install(root);
  const scheduled = [];
  root.extension.connect({ st: { text: 'Hi', author: '', tx: 0.5, ty: 0.5 }, schedule: (history) => scheduled.push(history) });
  return { layout: root.extension.save().tp, address: root.extension.hash(''), scheduled };
}

test('a layout picked before the script starts stays picked and reaches the address', () => {
  assert.deepEqual(open({ pick: 'whisper' }), { layout: 'whisper', address: 'tp=whisper', scheduled: [false] });
  assert.equal(open({ pick: 'pair' }).layout, 'pair');
  assert.equal(open({ pick: 'whisper', hash: '#tp=loud' }).layout, 'whisper', 'the choice wins over the link');
});

test('without an early pick the link decides, then the free layout', () => {
  assert.deepEqual(open({ hash: '#tp=loud' }), { layout: 'loud', address: 'tp=loud', scheduled: [] });
  assert.deepEqual(open({}), { layout: 'free', address: '', scheduled: [] });
  assert.equal(open({ hash: '#tp=constructor' }).layout, 'free');
});
