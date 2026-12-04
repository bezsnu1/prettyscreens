#!/usr/bin/env node
// Code-rendered 4K phone wallpaper: a glass snow globe with a lit cabin on a dark table.
// Technique: SVG scene clipped to a sphere (depth-blurred snowflakes), glass pass
// (fresnel rim, window specular, caustic glow on the table) over blurred warm bokeh, plus film grain.
// Usage: node scripts/render-snow-globe.mjs <out.png>
import sharp from 'sharp';

const W = 1440, H = 3120;
const out = process.argv[2] || '/tmp/out/snow-globe.png';
let seed = 20261226;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const rr = (a, b) => a + (b - a) * rnd();
const CX = 720, CY = 1680, R = 520;

// --- background bokeh (warm lights far behind the globe), kept calm in the top quarter
let bokeh = '';
const pal = ['#ffb347', '#ff8a3d', '#e8483c', '#ffd89a', '#6fcf97'];
for (let i = 0; i < 46; i++) {
  const y = rr(H * 0.3, H * 0.86), x = rr(-40, W + 40), r = rr(26, 90);
  if (Math.hypot(x - CX, y - CY) < R + 20) { i--; continue; }
  bokeh += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(0)}" fill="${pal[Math.floor(rnd() * pal.length)]}" opacity="${rr(0.1, 0.4).toFixed(2)}"/>`;
}

// --- inside the globe
const fir = (x, base, h, w, shade) => {
  let s = '';
  const tiers = 5;
  for (let t = 0; t < tiers; t++) {
    const top = base - h + (h * 0.78 * t) / tiers, bot = base - h + (h * (t + 1.5)) / tiers, ww = (w * (t + 1.2)) / (tiers + 0.6);
    s += `<path d="M${x} ${top} L${x + ww} ${bot} L${x - ww} ${bot}Z" fill="${shade}"/>`;
    s += `<path d="M${x} ${top} L${x + ww * 0.25} ${top + (bot - top) * 0.35} L${x - ww * 0.55} ${bot - (bot-top)*0.25} L${x - ww} ${bot}Z" fill="#cfe0f0" opacity="0.5"/>`;
  }
  return s + `<rect x="${x - 6}" y="${base - 4}" width="12" height="22" fill="#2a1a12"/>`;
};
let flakesFar = '', flakesNear = '';
for (let i = 0; i < 260; i++) {
  const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * R * 0.97;
  const x = CX + Math.cos(a) * d, y = CY + Math.sin(a) * d - 20;
  if (i < 200) flakesFar += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rr(1.6, 3.6).toFixed(1)}" opacity="${rr(0.45, 0.9).toFixed(2)}"/>`;
  else flakesNear += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rr(6, 12).toFixed(1)}" opacity="${rr(0.35, 0.7).toFixed(2)}"/>`;
}
const gy = CY + 150; // snow ground line
const inside = `
<g clip-path="url(#globe)">
  <rect x="${CX - R}" y="${CY - R}" width="${2 * R}" height="${2 * R}" fill="url(#sky)"/>
  <circle cx="${CX + 170}" cy="${CY - 250}" r="46" fill="#fff3d6" opacity="0.92"/>
  <circle cx="${CX + 170}" cy="${CY - 250}" r="120" fill="url(#moonglow)"/>
  <path d="M${CX - R} ${gy - 70} Q${CX - 250} ${gy - 150} ${CX - 60} ${gy - 60} T${CX + R} ${gy - 90} L${CX + R} ${CY + R} L${CX - R} ${CY + R}Z" fill="#5d7391"/>
  ${fir(CX - 330, gy - 60, 190, 74, '#16303a')}
  ${fir(CX + 300, gy - 50, 260, 92, '#12292f')}
  ${fir(CX + 395, gy - 20, 150, 60, '#1a3a40')}
  <path d="M${CX - R} ${gy} Q${CX - 180} ${gy - 70} ${CX + 120} ${gy - 10} T${CX + R} ${gy - 30} L${CX + R} ${CY + R} L${CX - R} ${CY + R}Z" fill="#9db2cc"/>
  <path d="M${CX - R} ${gy + 70} Q${CX} ${gy + 10} ${CX + R} ${gy + 60} L${CX + R} ${CY + R} L${CX - R} ${CY + R}Z" fill="url(#snowfg)"/>
  <ellipse cx="${CX - 60}" cy="${gy + 12}" rx="300" ry="60" fill="url(#winglow)"/>
  <!-- cabin -->
  <g transform="translate(${CX - 130} ${gy - 120})">
    <rect x="0" y="40" width="190" height="110" fill="#4a2c1c"/>
    <rect x="0" y="40" width="190" height="14" fill="#5d3925"/>
    <path d="M-18 46 L95 -22 L208 46 L196 56 L95 -2 L-6 56Z" fill="#2f1f1a"/>
    <path d="M-18 46 L95 -22 L208 46 L194 50 L95 -10 L-4 50Z" fill="#eef4fb"/>
    <rect x="22" y="72" width="50" height="46" fill="#ffc062"/>
    <rect x="22" y="72" width="50" height="46" fill="url(#winhot)"/>
    <path d="M47 72 V118 M22 95 H72" stroke="#4a2c1c" stroke-width="5"/>
    <rect x="118" y="82" width="38" height="68" fill="#2a1710"/>
    <rect x="148" y="-24" width="26" height="46" fill="#3a2a2a"/>
    <rect x="144" y="-30" width="34" height="12" fill="#eef4fb"/>
  </g>
  <g fill="#fff" filter="url(#b1)">${flakesFar}</g>
  <g fill="#fff" filter="url(#b6)">${flakesNear}</g>
</g>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070d18"/><stop offset="0.55" stop-color="#0f1826"/><stop offset="1" stop-color="#1a1210"/></linearGradient>
  <radialGradient id="room" cx="0.5" cy="0.54" r="0.6"><stop offset="0" stop-color="#3a2a22" stop-opacity="0.55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c2038"/><stop offset="0.55" stop-color="#27496b"/><stop offset="1" stop-color="#6b88a8"/></linearGradient>
  <linearGradient id="snowfg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3d3e6"/><stop offset="1" stop-color="#4f6785"/></linearGradient>
  <radialGradient id="moonglow"><stop offset="0" stop-color="#fff3d6" stop-opacity="0.45"/><stop offset="1" stop-color="#fff3d6" stop-opacity="0"/></radialGradient>
  <radialGradient id="winglow"><stop offset="0" stop-color="#ffb347" stop-opacity="0.7"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
  <radialGradient id="winhot" cx="0.5" cy="0.5" r="0.7"><stop offset="0" stop-color="#fff0c0"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0.6"/></radialGradient>
  <radialGradient id="glassEdge" cx="0.5" cy="0.5" r="0.5"><stop offset="0.78" stop-color="#9fc4ee" stop-opacity="0"/><stop offset="0.94" stop-color="#9fc4ee" stop-opacity="0.16"/><stop offset="1" stop-color="#e6f1ff" stop-opacity="0.55"/></radialGradient>
  <radialGradient id="glassBody" cx="0.38" cy="0.3" r="0.8"><stop offset="0" stop-color="#fff" stop-opacity="0.1"/><stop offset="0.6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.25"/></radialGradient>
  <linearGradient id="brass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a3318"/><stop offset="0.3" stop-color="#d1a35a"/><stop offset="0.5" stop-color="#f2d596"/><stop offset="0.75" stop-color="#9a6d34"/><stop offset="1" stop-color="#3a2813"/></linearGradient>
  <linearGradient id="wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1c110b"/><stop offset="0.35" stop-color="#4a2e1b"/><stop offset="0.6" stop-color="#3a2316"/><stop offset="1" stop-color="#150c08"/></linearGradient>
  <radialGradient id="caustic"><stop offset="0" stop-color="#ffc476" stop-opacity="0.55"/><stop offset="0.5" stop-color="#ff9a3c" stop-opacity="0.18"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
  <radialGradient id="shadow"><stop offset="0" stop-color="#000" stop-opacity="0.8"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  <clipPath id="globe"><circle cx="${CX}" cy="${CY}" r="${R}"/></clipPath>
  <filter id="b1"><feGaussianBlur stdDeviation="0.8"/></filter>
  <filter id="b6"><feGaussianBlur stdDeviation="5"/></filter>
  <filter id="b40" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40"/></filter>
  <filter id="b24" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22"/></filter>
  <filter id="b3" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
<g filter="url(#b24)">${bokeh}</g>
<rect width="${W}" height="${H}" fill="url(#room)"/>
<!-- table -->
<rect x="0" y="2300" width="${W}" height="${H - 2300}" fill="#120b08"/>
<rect x="0" y="2300" width="${W}" height="${H - 2300}" fill="url(#bg)" opacity="0.0"/>
<ellipse cx="${CX}" cy="2420" rx="${R * 1.1}" ry="70" fill="url(#shadow)"/>
<ellipse cx="${CX + 40}" cy="2470" rx="470" ry="110" fill="url(#caustic)"/>
<!-- base -->
<path d="M${CX - 400} 2250 L${CX - 450} 2390 Q${CX} 2450 ${CX + 450} 2390 L${CX + 400} 2250Z" fill="url(#wood)"/>
<path d="M${CX - 450} 2390 Q${CX} 2450 ${CX + 450} 2390 L${CX + 452} 2402 Q${CX} 2466 ${CX - 452} 2402Z" fill="#0c0705"/>
<path d="M${CX - 428} 2305 Q${CX} 2345 ${CX + 428} 2305" fill="none" stroke="#d1a35a" stroke-width="3" opacity="0.5"/>
<ellipse cx="${CX}" cy="2240" rx="408" ry="52" fill="url(#brass)"/>
<ellipse cx="${CX}" cy="2230" rx="390" ry="40" fill="#0b0705" opacity="0.55"/>
${inside}
<circle cx="${CX}" cy="${CY}" r="${R}" fill="url(#glassBody)"/>
<circle cx="${CX}" cy="${CY}" r="${R}" fill="url(#glassEdge)"/>
<circle cx="${CX}" cy="${CY}" r="${R - 1.5}" fill="none" stroke="#e6f1ff" stroke-width="3" opacity="0.4"/>
<!-- specular window highlight and rim light -->
<path d="M${CX - 380} ${CY - 190} A440 440 0 0 1 ${CX - 130} ${CY - 410}" stroke="#fff" stroke-width="26" stroke-linecap="round" fill="none" opacity="0.55" filter="url(#b3)"/>
<path d="M${CX - 330} ${CY - 100} A400 400 0 0 0 ${CX - 270} ${CY + 80}" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none" opacity="0.28" filter="url(#b3)"/>
<path d="M${CX + 330} ${CY + 270} A440 440 0 0 1 ${CX + 120} ${CY + 440}" stroke="#ffd9a0" stroke-width="16" stroke-linecap="round" fill="none" opacity="0.4" filter="url(#b3)"/>
<!-- globe neck merging into the brass ring -->
<path d="M${CX - 330} 2140 A${R} ${R} 0 0 0 ${CX + 330} 2140 L${CX + 372} 2232 A410 50 0 0 1 ${CX - 372} 2232Z" fill="#9fc4ee" opacity="0.07"/>
</svg>`;

const png = await sharp(Buffer.from(svg)).png().toBuffer();
// film grain: dither on dark gradients
const grain = Buffer.alloc(W * H * 3);
for (let i = 0; i < grain.length; i += 3) { const g = 128 + Math.round((rnd() + rnd() + rnd() - 1.5) * 14); grain[i] = grain[i + 1] = grain[i + 2] = g; }
await sharp(png).composite([{ input: grain, raw: { width: W, height: H, channels: 3 }, blend: 'soft-light' }]).png().toFile(out);
console.log('wrote', out);
