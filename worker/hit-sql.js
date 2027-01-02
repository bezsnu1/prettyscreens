// Kept out of worker/index.js: the Workers runtime rejects entry-module exports
// that are not functions or handlers, so exporting this string there stops the Worker.
export const UPSERT_HIT_SQL =
  'INSERT INTO events_daily (day, slug, event, variant, count) VALUES (?, ?, ?, ?, 1) ' +
  'ON CONFLICT(day, slug, event, variant) DO UPDATE SET count = count + 1';
