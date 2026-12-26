// The server reserves exactly the space used by the first canvas draw.
export function previewFrame(width: number, height: number, tall: boolean, arranging: boolean) {
  const padX = 46;
  const padTop = 34;
  const padBottom = tall || arranging ? 38 : 76;
  const drawScale = Math.min((1180 - padX * 2) / Math.max(1, width),
    ((tall ? 480 : 416) - padTop - padBottom) / Math.max(1, height));
  const cw = Math.max(240, Math.round(width * drawScale)) + padX * 2;
  const ch = Math.max(130, Math.round(height * drawScale)) + padTop + padBottom;
  return {cw, ch, padX, padTop, drawScale};
}

// Canvas decoration is exclusive to the interactive preview. Downloads use source pixels.
export function drawStand(ctx: CanvasRenderingContext2D, center: number, bottom: number, width: number) {
  const w = Math.min(140, width * .26);
  const h = Math.min(49, width * .096);
  ctx.save();
  ctx.translate(center, bottom);
  const metal = ctx.createLinearGradient(0, 0, 0, h);
  metal.addColorStop(0, '#545459');
  metal.addColorStop(.76, '#c6c7ca');
  metal.addColorStop(.83, '#aaaaae');
  metal.addColorStop(.94, '#eeeeef');
  metal.addColorStop(1, '#838387');
  ctx.fillStyle = metal;
  ctx.shadowColor = '#0003';
  ctx.shadowOffsetY = 3;
  ctx.shadowBlur = 7;
  ctx.beginPath();
  ctx.moveTo(-w/4, 0);
  ctx.lineTo(w/4, 0);
  ctx.lineTo(w/4, h*.78);
  ctx.lineTo(w/2, h*.92);
  ctx.lineTo(w/2, h);
  ctx.lineTo(-w/2, h);
  ctx.lineTo(-w/2, h*.92);
  ctx.lineTo(-w/4, h*.78);
  ctx.fill();
  ctx.restore();
}

export function drawDesktop(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const unit = Math.min(w/480,h/270);
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(unit,unit);
  ctx.shadowColor = '#000b';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1;
  ctx.textAlign = 'center';
  ctx.font = '600 11px system-ui';
  ['Projects','Work','Photos'].forEach((name, i) => {
    const top = 17 + 61*i;
    ctx.fillStyle = '#bfe4ff';
    ctx.fillRect(22,top,14,7);
    ctx.fillStyle = '#5ab7f9';
    ctx.beginPath();
    ctx.roundRect(22,top+3,33,23,3);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(name,38,top+40);
  });
  ctx.translate(w/unit/2, h/unit-22);
  ctx.fillStyle = '#ffffff70';
  ctx.beginPath();
  ctx.roundRect(-66,-15,132,30,9);
  ctx.fill();
  ['#217be5','#2eb74b','#ed5b61','#9869de','#242729'].forEach((color,i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(i*25-10-50,-10,20,20,5);
    ctx.fill();
  });
  ctx.restore();
}
