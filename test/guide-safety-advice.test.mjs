import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const guide = (slug) => fs.readFileSync(path.join(process.cwd(), `src/content/guides/${slug}.md`), 'utf8');
const quickAnswer = (md) => md.match(/^quickAnswer: "(.*)"$/m)[1];
const faqAnswer = (md, start) => {
  const at = md.indexOf(`q: "${start}`);
  assert.ok(at >= 0, `FAQ missing: ${start}`);
  return md.slice(at).match(/\n\s*a: "(.*)"/)[1];
};

test('Car wallpaper guide says to change settings only while parked, before any step (B-33)', () => {
  const md = guide('carplay-android-auto-wallpaper');
  assert.match(quickAnswer(md), /only while the car is parked/);
  // Google can show an FAQ answer on its own, so each one with steps needs the warning.
  assert.match(faqAnswer(md, 'Can I use a custom photo as my Apple CarPlay wallpaper'), /While the car is parked/);
  assert.match(faqAnswer(md, 'How do I turn on custom wallpapers in Android Auto'), /while the car is parked/);

  const warning = md.search(/only while the car is parked, never while you drive/);
  const firstStep = md.indexOf('## Step 1');
  assert.ok(warning >= 0 && firstStep > warning, 'The warning must come before Step 1');
  for (const step of [/^4\. .*$/m, /^- \*\*Pick the calmest built-in dark theme:.*$/m, /^- \*\*Keep it dark:.*$/m]) {
    assert.match(md.slice(firstStep).match(step)[0], /parked/);
  }
});

test('Old tablet guide gives full first steps for a swollen battery (B-33)', () => {
  const md = guide('old-tablet-photo-frame');
  const section = md.match(/### If the battery swells\n([\s\S]*?)\n## /)?.[1];
  assert.ok(section, 'Swollen battery section missing');
  for (const advice of [
    /Stop charging it at once and turn it off/,
    /Do not use the device again/,
    /Do not press on it, pierce it or open it/,
    /away from anything that can burn/,
    /Do not put it in household waste or recycling/,
    /call the emergency services/,
    /epa\.gov/,
    /london-fire\.gov\.uk/,
  ]) assert.match(section, advice);

  const faq = faqAnswer(md, 'Is it safe to leave an old iPad or Android tablet plugged in');
  for (const advice of [/stop charging the tablet, turn it off and stop using it/, /Do not press on it or open it/, /household waste/]) {
    assert.match(faq, advice);
  }
});
