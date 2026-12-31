export function matching(layout: {
  arrangement: string;
  bezelGap: number;
  monitors: readonly {
    width: number;
    height: number;
    virt: { x: number; y: number; w: number; h: number };
  }[];
}) {
  const [a, b] = layout.monitors;
  return (
    layout.arrangement === 'horizontal' &&
    layout.monitors.length === 2 &&
    a.width === b.width &&
    a.height === b.height &&
    a.width * 9 === a.height * 16 &&
    a.virt.w === b.virt.w &&
    a.virt.h === b.virt.h &&
    a.virt.y === b.virt.y &&
    Math.abs(b.virt.x - a.virt.x - a.virt.w - layout.bezelGap) < 0.01
  );
}
