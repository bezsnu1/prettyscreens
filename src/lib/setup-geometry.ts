export function framing(
  iw: number,
  ih: number,
  w: number,
  h: number,
  fill: boolean,
  zoom = 1,
  x = 0.5,
  y = 0.5,
) {
  const scale = fill ? Math.max(w / iw, h / ih) * zoom : Math.min(w / iw, h / ih);
  const dw = iw * scale,
    dh = ih * scale;
  return {
    dw,
    dh,
    dx: (w - dw) * (fill ? x : 0.5),
    dy: (h - dh) * (fill ? y : 0.5),
    roomX: Math.max(0, dw - w),
    roomY: Math.max(0, dh - h),
  };
}

export function displays(w: number, h: number, mode = '', aspect = '') {
  const [a, b] = aspect.split('/').map(Number);
  const ratio =
    a > 0
      ? a / (b || 1)
      : (
          {
            phone: 9 / 19.5,
            desktop: 1.6,
            dual: 32 / 9,
            triple: 48 / 9,
            ultrawide: 21 / 9,
            ipad: 4 / 3,
          } as Record<string, number>
        )[mode] || w / h;
  const dual = ratio >= 3 && mode !== 'desktop';
  const phone = ratio < 0.68;
  const monitor = [16 / 9, 1.6, 21 / 9, 43 / 18, 32 / 9].find((v) => Math.abs(v - ratio) < 0.001);
  return {
    scene: dual ? 'Dual' : ratio < 1 ? 'Phone' : 'Monitor',
    ratio,
    monitor,
    phone,
    triple: ratio >= 5,
  };
}

const linear = Array.from({ length: 256 }, (_, i) =>
  i <= 10 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4,
);
export function clockInk(data: Uint8ClampedArray) {
  let min = 1,
    max = 0;
  for (let i = 0; i < data.length; i += 4) {
    const l = linear[data[i]] * 0.2126 + linear[data[i + 1]] * 0.7152 + linear[data[i + 2]] * 0.0722;
    min = Math.min(l, min);
    max = Math.max(l, max);
  }
  const white = 1.05 / (max + 0.05),
    black = (min + 0.05) / 0.05;
  return { ink: white >= black ? 'white' : 'black', ratio: Math.max(white, black), bright: min + max > 1 };
}
