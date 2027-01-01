export function chars(t) {
  t = t.normalize('NFC');
  return Intl.Segmenter
    ? Array.from(new Intl.Segmenter().segment(t), (s) => s.segment)
    : t.match(/\P{M}\p{M}*|\p{M}+/gu) || [];
}
export async function fonts(sample = 'A') {
  const text = `${sample || ''} A`;
  await Promise.allSettled(
    ['400 32px "Instrument Serif"', ...[550, 600, 650, 750, 850].map((w) => w + ' 32px "Inter Variable"')].map(
      (f) => document.fonts.load(f, text),
    ),
  );
  await document.fonts.ready;
}
export function plan(c, s) {
  const { width: W, height: H } = c.canvas,
    p = H >= W,
    dual = W / H >= 3,
    X = (dual ? W / 2 : W) / 100,
    Y = H / 100,
    u = Math.min(X, Y),
    right = s.side === 'right',
    offset = dual && right ? (50 * W) / 100 : 0;
  const t = s.tp,
    card = t === 'card',
    left = p ? 8 : right && !dual ? 53 : 7,
    end = p ? 92 : left + 40;
  const rows = [],
    items = s.items || [],
    type = s.font,
    serif = type !== 'sans' ? 400 : 600;
  function add(
    text,
    y,
    size,
    min,
    weight,
    x = left,
    r = end,
    center = false,
    mark = '',
    item = {},
    role = 'body',
    col = 0,
  ) {
    if (!text && !mark) return;
    rows.push({
      text: (text || '').normalize('NFC'),
      y: y * Y,
      size,
      min,
      weight,
      x: Math.ceil(offset + x * X) + 2,
      r: Math.floor(offset + r * X) - 2,
      center,
      mark,
      item,
      role,
      col,
    });
  }
  if (t === 'goals' || t === 'card') {
    if (!card) add('2027', p ? 40 : 23, p ? 23 : 21, 10, serif, left, end, p, '', {}, 'year');
    add(
      s.heading,
      card ? (p ? 49 : 22) : p ? 49 : 37,
      card ? (p ? 10.5 : 7) : p ? 4.6 : 2.8,
      card ? (p ? 5.2 : 3) : p ? 3.8 : 2,
      card ? serif : 650,
      card ? (p ? 7 : 70) : left,
      card ? (p ? 93 : dual && !right ? 94 : 97) : end,
      p && !card,
      '',
      {},
      'heading',
    );
    items.forEach((v, i) =>
      add(
        v.text,
        (card ? (p ? 69 : 55) : p ? 67 : 61) + (i - (items.length - 1) / 2) * (card ? (p ? 6.5 : 10) : p ? 6 : 8),
        card ? (p ? 6.85 : 3.55) : p ? 6.4 : 4,
        card ? (p ? 3.8 : 2) : p ? 3.8 : 2.2,
        card || type === 'sans' ? 550 : 400,
        card ? (p ? 16 : 73.5) : left + (p ? 9 : (4.8 * u) / X),
        card ? (p ? 93 : dual && !right ? 94 : 97) : end,
        false,
        String(i + 1),
        v,
      ),
    );
  } else if (t === 'word') {
    add(s.word, p ? 51 : 44, p ? 33 : 31, p ? 8 : 5, serif, p ? 7 : left, p ? 93 : end, true);
    add('2027', p ? 63 : 65, p ? 5.2 : 4, p ? 4.2 : 2.4, 600, left, end, true, '', {}, 'year');
  } else if (t === 'three')
    items.forEach((v, i) =>
      add(
        v.text,
        (p ? 57 : 48) + (i - (items.length - 1) / 2) * (p ? 16 : 18),
        p ? 9.6 : 8,
        p ? 4.4 : 2.6,
        serif,
        left,
        end,
        p,
        '',
        v,
      ),
    );
  else if (t === 'steps') {
    add(
      s.main,
      p ? 42 : 26,
      p ? 11.3 : 10,
      p ? 6 : 4,
      type === 'serif' ? 400 : 750,
      p ? 7 : left,
      p ? 93 : end,
      false,
      '',
      s.mainRecord,
      'heading',
    );
    items.forEach((v, i) =>
      add(
        v.text,
        (p ? 56 : 50) + i * (p ? 10 : 11),
        p ? 6.6 : 4.9,
        p ? 4.6 : 2.4,
        550,
        p ? 15 : left + (5.2 * u) / X,
        p ? 93 : end,
        false,
        'box',
        v,
      ),
    );
  } else if (t === 'quarters')
    items.forEach((v, i) => {
      let x = 7 + i * 22,
        q = 'Q' + (i + 1);
      if (!p) add(q, 41, 8, 4, serif, x, x + 19, false, '', {}, 'q', i);
      add(
        v.text,
        p ? 39 + i * 13 : 55,
        p ? 7.6 : 4.3,
        p ? 4.4 : 2.1,
        550,
        p ? 25 : x,
        p ? 93 : x + 19,
        false,
        p ? q : '',
        v,
        'body',
        p ? 0 : i,
      );
    });
  else {
    const loud = t === 'loud',
      pair = t === 'pair';
    add(
      s.text,
      p ? (loud ? 59 : pair ? 55 : 61) : loud ? 48 : 79,
      p ? (loud ? 25 : pair ? 11.8 : 7.6) : loud ? 13 : 4.4,
      p ? (loud || pair ? 5 : 5.4) : loud ? 3.2 : 2.6,
      pair ? 400 : loud ? 850 : p ? 600 : 550,
      pair ? 9 : left,
      pair ? 91 : end,
      p && !loud,
    );
    add(
      s.author,
      rows[0]?.y / Y + 5 || 60,
      p ? 4.4 : 2.8,
      p ? 3.8 : 2,
      '550',
      left,
      end,
      p && !loud,
      '',
      {},
      'author',
    );
  }
  const family = (r) =>
    rows.some((a) => a.role === r.role && /[^\x20-\xff\u2010-\u2027]/u.test(a.text))
      ? r.weight === 400
        ? 'Georgia, "Times New Roman", serif'
        : 'system-ui, "Segoe UI", Arial, sans-serif'
      : r.weight === 400
        ? '"Instrument Serif",Georgia,serif'
        : '"Inter Variable",system-ui,sans-serif';
  let cut = [],
    top,
    bottom,
    cardY = 43;
  function wrap(r) {
    if (r.cached === r.size) return true;
    let fs = r.size * u;
    r.font = c.font = r.weight + ' ' + fs + 'px ' + family(r);
    r.spacing = t === 'word' && r.role === 'year' ? fs * 0.18 + 'px' : '0px';
    c.letterSpacing = r.spacing;
    const max = r.r - r.x - (r.item.done ? 1.1 * fs : 0);
    const measure = (a) => {
      let m = c.measureText(a);
      return {
        a,
        w: Math.max(m.width, m.actualBoundingBoxRight) + Math.max(0, m.actualBoundingBoxLeft),
        l: Math.max(0, m.actualBoundingBoxLeft),
        up: m.actualBoundingBoxAscent,
        down: m.actualBoundingBoxDescent,
      };
    };
    const fits = (a) => measure(a).w <= max;
    let lines = [];
    for (const raw of r.text.split('\n')) {
      let words = raw.trim().split(/\s+/),
        line = '';
      if (t === 'loud' && r.role === 'body' && words.length >= 2 && words.length <= 4) {
        if (p && words.every(fits)) {
          lines.push(...words);
          continue;
        }
        if (!p) {
          let k = Math.ceil(words.length / 2),
            parts = [words.slice(0, k).join(' '), words.slice(k).join(' ')];
          if (parts.every(fits)) {
            lines.push(...parts);
            continue;
          }
        }
      }
      for (const word of words) {
        let next = line ? line + ' ' + word : word;
        if (fits(next)) {
          line = next;
          continue;
        }
        if (line) lines.push(line);
        line = '';
        if (!fits(word) && r.size > r.min) return false;
        for (const g of chars(word)) {
          if (!fits(line + g)) {
            if (!line) return false;
            lines.push(line);
            line = '';
          }
          line += g;
        }
      }
      lines.push(line);
    }
    if (
      (r.role === 'heading' || ['pair', 'whisper', 'loud'].includes(t)) &&
      !r.text.includes('\n') &&
      lines.length === 2
    ) {
      const parts = r.text.split(/\s+/);
      let best = Infinity;
      for (let i = 1; i < parts.length; i++) {
        const a = parts.slice(0, i).join(' '),
          b = parts.slice(i).join(' '),
          gap = Math.abs(measure(a).w - measure(b).w);
        if (fits(a) && fits(b) && gap < best) {
          best = gap;
          lines = [a, b];
        }
      }
    }
    r.lines = lines.map(measure);
    r.trim = () => {
      let a = r.lines.at(-1).a;
      while (a && !fits(a + '…')) a = chars(a).slice(0, -1).join('');
      return measure(a + '…');
    };
    r.cached = r.size;
    r.markSize =
      (r.mark === 'box'
        ? p
          ? 5.6
          : 3.6
        : r.mark.startsWith('Q')
          ? Math.min(9.4, r.size * 1.23)
          : card
            ? p
              ? 4.4
              : 2.45
            : p
              ? 4.4
              : 2.6) * u;
    return true;
  }
  function flow(tight) {
    top = (p ? (tight ? 32 : 34) : t === 'quarters' ? 24 : 12) * Y + 3;
    bottom = (p ? (tight ? 86 : 84) : t === 'quarters' ? 76 : 84) * Y - 3;
    if (card && p) top = Math.max(top, cardY * Y + 2 * u);
    for (const col of new Set(rows.map((r) => r.col))) {
      let group = rows.filter((r) => r.col === col),
        cursor = 0;
      for (const [i, r] of group.entries()) {
        let fs = r.size * u;
        r.h = 0;
        for (const [j, l] of r.lines.entries()) {
          const prev = r.lines[j - 1];
          l.base = j
            ? Math.max(
                r.h + 0.12 * fs + l.up,
                prev.base +
                  fs * (t === 'loud' ? 1.04 : r.weight === 400 ? 1.16 : r.role === 'heading' ? 1.08 : 1.2),
              )
            : l.up;
          r.h = l.base + l.down;
        }
        r.h = Math.max(r.h, r.mark ? r.markSize : 0, r.item.done ? fs : 0);
        let gap = i
          ? r.role === 'author'
            ? fs * 0.5
            : group[i - 1].role === 'heading'
              ? (p ? (tight ? 1.5 : 3) : tight ? 1 : 2) * u
              : (p ? (tight ? 0.9 : 2) : tight ? 0.6 : 1.4) * u
          : 0;
        r.start = cursor + gap;
        cursor = r.start + r.h;
      }
      if (cursor > bottom - top) return false;
      let prev = top;
      for (const r of group) {
        let target = r.y - r.h / 2 + (s.dy || 0) * Y;
        r.y0 = Math.max(prev + r.start, Math.min(target, bottom - cursor + r.start));
        prev = r.y0 - r.start;
      }
    }
    return true;
  }
  for (let pass = 0; pass < 800; pass++) {
    let invalid = rows.find((r) => !wrap(r));
    if (!invalid && (flow(false) || flow(true))) break;
    if (card && p && cardY === 43) {
      cardY = 32;
      continue;
    }
    let role =
      invalid ||
      rows
        .filter((r) => r.size > r.min)
        .sort((a, b) => (a.role === 'year' ? -1 : b.role === 'year' ? 1 : b.h - a.h))[0];
    if (role && role.size > role.min) {
      for (const r of rows)
        if (r.role === role.role) r.size = Math.max(r.min, Math.round((r.size - 0.1) * 10) / 10);
      continue;
    }
    if (invalid) throw Error('Choose a taller size or shorten the text.');
    const all = rows.map((r) => r.lines.splice(1));
    if (!flow(true)) throw Error('Choose a taller size or shorten the text.');
    for (let more = true; more;) {
      more = false;
      rows.forEach((r, i) => {
        if (all[i].length) {
          r.lines.push(all[i][0]);
          if (flow(true)) {
            all[i].shift();
            more = true;
          } else r.lines.pop();
        }
      });
    }
    rows.forEach((r, i) => {
      if (all[i].length) {
        c.font = r.font;
        c.letterSpacing = r.spacing;
        r.lines[r.lines.length - 1] = r.trim();
        cut.push(r.item.id || r.role);
      }
    });
    if (!flow(true)) throw Error('Choose a taller size or shorten the text.');
    break;
  }
  c.letterSpacing = '0px';
  return { rows, cut, cardY, u, p, X, Y, offset };
}

const tooLong = 'Shorten your text.';
const unconfirmed = 'Confirm shortened text first.';

export function validateStudioText(status, withinLimit, needsConfirmation) {
  if (!withinLimit || needsConfirmation) {
    status.textContent = withinLimit ? unconfirmed : tooLong;
    return false;
  }
  if (status.textContent === tooLong || status.textContent === unconfirmed) status.textContent = '';
  return true;
}
