import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isMotivationCalendarItem,
  pickCalendarSizeForItem,
  resolveCalendarBgFromIndex,
} from '../src/lib/calendar-bg.ts';

const SAMPLE = [
  {
    slug: 'alpine-peaks-4k',
    title: 'Alpine Peaks 4K',
    category: 'nature',
    tags: ['mountains', '4k', 'desktop'],
    orientation: 'landscape',
    width: 3840,
    height: 2160,
    thumb: '/wallpapers/alpine-peaks-4k/thumb.webp',
    color: '#1b2838',
    dl: '4k.jpg',
  },
  {
    slug: 'amoled-flower-phone',
    title: 'AMOLED Flower',
    category: 'dark',
    tags: ['amoled', 'phone'],
    orientation: 'portrait',
    width: 1440,
    height: 3200,
    thumb: '/wallpapers/amoled-flower-phone/thumb.webp',
    color: '#050505',
    dl: 'phone.jpg',
  },
  {
    slug: 'stoic-quote-phone',
    title: 'Keep Going Quote',
    category: 'motivation',
    tags: ['motivation', 'quote'],
    orientation: 'portrait',
    width: 1440,
    height: 3200,
    thumb: '/wallpapers/stoic-quote-phone/thumb.webp',
    color: '#000000',
    dl: 'phone.jpg',
  },
];

test('resolveCalendarBgFromIndex loads landscape catalog wallpaper and selects 4K desktop size', () => {
  const resolved = resolveCalendarBgFromIndex('alpine-peaks-4k', SAMPLE);
  assert.ok(resolved);
  assert.equal(resolved.wide, '/wallpapers/alpine-peaks-4k/4k.jpg');
  assert.equal(resolved.tall, '/wallpapers/alpine-peaks-4k/4k.jpg');
  assert.equal(resolved.suggestedSize, '3840x2160');
});

test('resolveCalendarBgFromIndex loads portrait catalog wallpaper and selects phone size', () => {
  const resolved = resolveCalendarBgFromIndex('amoled-flower-phone', SAMPLE);
  assert.ok(resolved);
  assert.equal(resolved.wide, '/wallpapers/amoled-flower-phone/phone.jpg');
  assert.equal(resolved.suggestedSize, '1290x2796');
});

test('resolveCalendarBgFromIndex enforces /motivation/ isolation', () => {
  assert.equal(isMotivationCalendarItem(SAMPLE[2]), true);
  assert.equal(resolveCalendarBgFromIndex('stoic-quote-phone', SAMPLE), null);
});

test('pickCalendarSizeForItem picks appropriate desktop size buckets', () => {
  assert.equal(pickCalendarSizeForItem({ orientation: 'landscape', width: 2560, height: 1440 }), '2560x1440');
  assert.equal(pickCalendarSizeForItem({ orientation: 'landscape', width: 1920, height: 1080 }), '1920x1080');
  assert.equal(pickCalendarSizeForItem({ orientation: 'portrait', width: 1290, height: 2796 }), '1290x2796');
});
