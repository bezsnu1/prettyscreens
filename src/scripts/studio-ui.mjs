export function selector(parent, title, names, change) {
  const f = document.createElement('fieldset');
  f.className = 'studio-select';
  f.innerHTML =
    '<legend>' +
    title +
    '</legend><div>' +
    Object.entries(names)
      .map(
        ([v, n]) =>
          '<label><input type="radio" name="tp" value="' +
          v +
          '"><span class="sketch" data-pattern="' +
          v +
          '"><i></i><i></i><i></i></span>' +
          n +
          '</label>',
      )
      .join('') +
    '</div><p aria-live="polite"></p>';
  f.onchange = (e) => change(e.target.value);
  parent.prepend(f);
  return f;
}
export function attach(root, canvas, dock, actions, preview) {
  root.classList.add('studio');
  let button = actions.querySelector('.studio-preview');
  if (!button) {
    button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Preview';
    button.className = 'btn secondary studio-preview';
    actions.append(button);
  }
  const dialog = document.createElement('dialog');
  dialog.className = 'studio-dialog';
  dialog.innerHTML =
    '<button autofocus>Close</button> <button aria-pressed="false">Actual pixels</button><div></div>';
  root.append(dialog);
  let [close, zoom, holder] = dialog.children;
  close.onclick = () => dialog.close();
  dialog.onclose = () => {
    holder.replaceChildren();
    button.focus();
  };
  zoom.onclick = () => {
    const c = holder.firstChild,
      on = zoom.getAttribute('aria-pressed') !== 'true';
    zoom.setAttribute('aria-pressed', String(on));
    c.style.cssText = on ? 'width:' + c.width / devicePixelRatio + 'px;max-width:none;max-height:none' : '';
  };
  button.onclick = async () => {
    try {
      let c = await preview();
      if (!c) return;
      let copy = document.createElement('canvas');
      copy.width = c.width;
      copy.height = c.height;
      copy.getContext('2d').drawImage(c, 0, 0);
      holder.replaceChildren(copy);
      zoom.setAttribute('aria-pressed', 'false');
      dialog.showModal();
    } catch (e) {
      root.querySelector('[aria-live="polite"]').textContent = e.message;
    }
  };
  const detail = document.createElement('figure');
  detail.innerHTML = '<canvas></canvas><figcaption>Detail</figcaption>';
  detail.hidden = true;
  detail.className = 'studio-detail';
  dock.prepend(detail);
  let result;
  function fit() {
    const vv = window.visualViewport,
      H = vv?.height || innerHeight,
      header = document.querySelector('.site-header')?.offsetHeight || 57,
      nav = document.querySelector('.mobile-tabbar,.mobile-tabs,.bottom-nav,.mobile-nav')?.offsetHeight || 0;
    root.style.setProperty('--top', header + 'px');
    root.classList.toggle('compact', H < 540);
    root.classList.toggle('static', H < 300 || (innerWidth < 960 && H <= 400) || H - header - nav - dock.offsetHeight < 112);
    const a = document.activeElement,
      editing = root.contains(a) && a.matches('textarea,input:not([type]),input[type=text]');
    const row =
      result?.rows?.find(
        (r) =>
          (r.item.id === a?.dataset.id && r.item.id) ||
          r.role === a?.name ||
          (a?.name === 'author' && r.role === 'author'),
      ) || result?.rows?.[0];
    detail.hidden = !(editing && row && innerWidth < 960);
    if (!detail.hidden) {
      let d = detail.firstChild,
        l = row.lines[0],
        h = Math.max(1, l.up + l.down + row.size * result.unit * 0.4);
      d.width = 640;
      d.height = Math.min(410, (640 * h) / (row.r - row.x));
      d.getContext('2d').drawImage(canvas, row.x, row.y0 - h * 0.1, row.r - row.x, h, 0, 0, d.width, d.height);
    }
    if (editing)
      requestAnimationFrame(() => {
        let b = a.getBoundingClientRect(),
          top =
            (vv?.offsetTop || 0) +
            header +
            8 +
            (root.classList.contains('static') || innerWidth >= 960 ? 0 : dock.offsetHeight),
          bottom = (vv?.offsetTop || 0) + H - nav - 9; // Leave 8px even when scroll positions round to whole pixels.
        if (b.top < top || b.bottom > bottom)
          scrollBy({
            top: b.top < top ? b.top - top : Math.min(b.top - top, b.bottom - bottom),
            behavior: 'instant',
          });
      });
  }
  window.visualViewport?.addEventListener('resize', fit);
  window.addEventListener('resize', fit);
  root.addEventListener('focusin', fit);
  root.addEventListener('focusout', () => requestAnimationFrame(fit));
  new ResizeObserver(fit).observe(dock);
  fit();
  return (r) => {
    result = r;
    if (r) r.unit = Math.min(canvas.width, canvas.height) / 100;
    fit();
  };
}
