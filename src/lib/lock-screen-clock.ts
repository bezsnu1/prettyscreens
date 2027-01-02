/**
 * Where the Lock Screen clock sits, as a share of the screen height. Every tool that draws a sample
 * clock must take it from here, so that two tools never show it in two places.
 *
 * Apple does not publish these values. They are an approximation, measured on screenshots from Apple's
 * developer site (2027-01-02), digits top to bottom:
 *   Liquid Glass clock with widgets        13.3% to 23.2%  (Human Interface Guidelines, Widgets)
 *   iOS 27, clock stretched by the user    13.5% at the top (developer.apple.com/ios)
 *   before iOS 26, Dynamic Island or notch 16.0% to 24.5%  (ActivityKit documentation)
 */
export const CLOCK_DATE_TOP = 0.097;
export const CLOCK_DATE_MIDDLE = 0.107;
export const CLOCK_DIGITS_TOP = 0.133;
export const CLOCK_DIGITS_BOTTOM = 0.233;
/** The widget row that iPhone can show under the clock starts here (25.2% on the Widgets screenshot). */
export const CLOCK_WIDGETS_TOP = 0.253;

/** The tip of the subject belongs here: over the lower edge of the digits, or just under it. */
export const DEPTH_BAND_TOP = 0.21;
export const DEPTH_BAND_BOTTOM = 0.26;

type ClockContext = Pick<
  CanvasRenderingContext2D,
  'font' | 'textAlign' | 'textBaseline' | 'fillText' | 'measureText'
>;

/**
 * Draw the sample date and time in the current fill style. The digits are sized from their measured
 * height, so they fill the same space whichever font the visitor's browser has.
 */
export function drawLockScreenClock(
  ctx: ClockContext,
  w: number,
  h: number,
  opts: { date: string; fontFamily: string; dateWeight?: number },
): void {
  const time = '9:41';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${opts.dateWeight ?? 500} ${Math.round(w * 0.044)}px ${opts.fontFamily}`;
  ctx.fillText(opts.date, w / 2, h * CLOCK_DATE_MIDDLE);

  ctx.textBaseline = 'alphabetic';
  const trial = w * 0.3;
  ctx.font = `700 ${trial}px ${opts.fontFamily}`;
  const box = ctx.measureText(time);
  const trialHeight = box.actualBoundingBoxAscent + box.actualBoundingBoxDescent;
  const scale = trialHeight > 0 ? (h * (CLOCK_DIGITS_BOTTOM - CLOCK_DIGITS_TOP)) / trialHeight : 1;
  ctx.font = `700 ${(trial * scale).toFixed(2)}px ${opts.fontFamily}`;
  ctx.fillText(time, w / 2, h * CLOCK_DIGITS_BOTTOM - box.actualBoundingBoxDescent * scale);
}
