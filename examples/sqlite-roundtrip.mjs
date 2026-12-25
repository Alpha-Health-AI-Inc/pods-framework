// Node.js 24. This example uses invented records and simulated approval only.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { VERSION, MAX_BYTES, PERIOD_STARTS, parseCompatiblePODS, validatePODS, confirmedPeriodStartDates } from '../index.js';

// Synthetic, single-person SQLite tracker. Accept starts only, refuse other extensions.
const file = name => readFileSync(new URL('../' + name, import.meta.url));
const encode = value => Buffer.from(JSON.stringify(value));
function read(bytes) {
  if (bytes.length > MAX_BYTES) throw Error('File exceeds 4 MiB');
  return parseCompatiblePODS(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}
function createTracker(path) {
  const db = new DatabaseSync(path);
  db.exec(`CREATE TABLE diary(local_day TEXT PRIMARY KEY, bleeding TEXT, mood_json TEXT,
    symptom_json TEXT, energy TEXT, reported_pms INTEGER, note_json TEXT);
    CREATE TABLE day_one(local_day TEXT PRIMARY KEY);
    CREATE TABLE present_extension(name TEXT PRIMARY KEY);`);
  return db;
}
function preview(db, bytes) {
  const doc = read(bytes);
  const starts = confirmedPeriodStartDates(doc);
  if (Object.keys(doc.extensions ?? {}).some(name => name !== PERIOD_STARTS))
    throw Error('Unsupported extension, no changes');
  const dates = [...new Set([...doc.days.map(d => d.date), ...starts])].sort();
  const exists = db.prepare('SELECT 1 FROM diary WHERE local_day=? UNION SELECT 1 FROM day_one WHERE local_day=?');
  const conflicts = () => dates.filter(date => exists.get(date, date));
  const summary = {
    dates, observations: doc.days.length, starts: starts.length,
    fields: [...new Set(doc.days.flatMap(Object.keys))], conflicts: conflicts()
  };
  const pack = v => v === undefined ? null : JSON.stringify(v);
  function commit(approved) {
    if (approved !== true) throw Error('Approval required');
    db.exec('BEGIN IMMEDIATE');
    try {
      if (conflicts().length) throw Error('Overlapping dates, no changes');
      const log = db.prepare('INSERT INTO diary VALUES (?,?,?,?,?,?,?)');
      for (const d of doc.days) log.run(d.date, d.flow ?? null, pack(d.moods),
        pack(d.symptoms), d.energyLevel ?? null, d.pms === undefined ? null : Number(d.pms), pack(d.notes));
      const mark = db.prepare('INSERT INTO day_one VALUES (?)');
      for (const date of starts) mark.run(date);
      // Track the map and the starts payload separately, including empty values.
      if (doc.extensions) {
        db.prepare('INSERT OR IGNORE INTO present_extension VALUES (?)').run('extensions');
      }
      if (doc.extensions?.[PERIOD_STARTS]) {
        db.prepare('INSERT OR IGNORE INTO present_extension VALUES (?)').run(PERIOD_STARTS);
      }
      exportHistory(db); // Check that the combined history remains representable.
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  return {summary, commit};
}
function exportHistory(db) {
  const days = db.prepare('SELECT * FROM diary ORDER BY local_day').all().map(row => {
    const d = {date: row.local_day};
    if (row.bleeding !== null) d.flow = row.bleeding;
    if (row.mood_json !== null) d.moods = JSON.parse(row.mood_json);
    if (row.symptom_json !== null) d.symptoms = JSON.parse(row.symptom_json);
    if (row.energy !== null) d.energyLevel = row.energy;
    if (row.reported_pms !== null) d.pms = Boolean(row.reported_pms);
    if (row.note_json !== null) d.notes = JSON.parse(row.note_json);
    return d;
  });
  const dates = db.prepare('SELECT local_day FROM day_one ORDER BY local_day').all().map(r => r.local_day);
  const hasStarts = db.prepare('SELECT 1 FROM present_extension WHERE name=?').get(PERIOD_STARTS);
  const hasMap = db.prepare('SELECT 1 FROM present_extension WHERE name=?').get('extensions');
  const doc = validatePODS({format:'p3', version:VERSION, exportedAt:new Date().toISOString(), days,
    ...(hasStarts ? {extensions:{[PERIOD_STARTS]:{dates}}} : hasMap ? {extensions:{}} : {})});
  confirmedPeriodStartDates(doc);
  return encode(doc);
}
function meaning(doc) {
  return {days: Object.fromEntries(doc.days.map(({date, ...fields}) => [date, fields])),
          starts: confirmedPeriodStartDates(doc).sort()};
}

const dir = mkdtempSync(join(tmpdir(), 'pods-example-'));
const path = dir + '/tracker.sqlite';
const src = file('examples/confirmed-start.pods');
let db = createTracker(path);
const review = preview(db, src);
console.log('Preview:', review.summary);
assert.throws(() => review.commit(false), /Approval/);
assert.deepEqual(read(exportHistory(db)).days, []);
review.commit(true); // Simulated confirmation for the synthetic test.
db.close();
db = new DatabaseSync(path);
const dest = dir + '/return.pods';
writeFileSync(dest, exportHistory(db), {mode: 0o600});
const oldState = meaning(read(readFileSync(dest)));
assert.deepEqual(oldState, meaning(read(src)));
assert.deepEqual(oldState.starts, ['2026-11-04']);
assert(!Object.hasOwn(oldState.days, '2026-11-03'));
assert(!Object.hasOwn(oldState.days['2026-11-04'], 'flow'));
assert.deepEqual(oldState.days['2026-11-05'], {flow:'none', pms:false});
console.log('Verified 3 observations and 1 confirmed start after reopening SQLite.', dest);

// A confirmed start can be the only entry for its date.
const transfer = file('examples/hablist-transfer.pods');
const transferPath = join(dir, 'transfer.sqlite');
const receivingApp = createTracker(transferPath);
preview(receivingApp, transfer).commit(true);
receivingApp.close();
const saved = new DatabaseSync(transferPath);
try {
  const returned = read(exportHistory(saved));
  const input = read(transfer);
  assert.deepEqual(returned.days, input.days);
  assert.deepEqual(returned.extensions, input.extensions);
  assert.deepEqual(confirmedPeriodStartDates(returned), ['2026-11-04', '2026-12-03']);
  assert(!returned.days.some(day => day.date === '2026-12-03'));
  console.log('Verified the transfer file after reopening SQLite: 3 observations, 2 starts.');
} finally {
  saved.close();
}

const vectors = JSON.parse(file('test/vectors.json'));
let retained = 0, refused = 0;
for (const v of vectors) {
  const bytes = encode(v.input);
  if (!v.coreValid) {
    assert.throws(() => read(bytes), undefined, v.name);
  } else {
    const doc = read(bytes);
    if (v.starts === null) {
      assert.throws(() => confirmedPeriodStartDates(doc), /Invalid confirmed/);
    } else assert.deepEqual(confirmedPeriodStartDates(doc), v.starts);
    if (v.starts !== null && Object.keys(doc.extensions ?? {}).every(name => name === PERIOD_STARTS)) {
      const blank = createTracker(':memory:');
      preview(blank, bytes).commit(true);
      assert.deepEqual(meaning(read(exportHistory(blank))), meaning(v.input), v.name);
      blank.close();
      retained++;
      continue;
    }
  }
  assert.throws(() => preview(db, bytes), undefined, v.name);
  assert.deepEqual(meaning(read(exportHistory(db))), oldState);
  refused++;
}
console.log('PASS vectors', {retained, refused});
// Reopen each database to check that field presence survives persistence.
for (const [name, fields] of [
  ['absent', {}],
  ['empty-map', {extensions:{}}],
  ['empty-starts', {extensions:{[PERIOD_STARTS]:{dates:[]}}}],
]) {
  const filePath = join(dir, name + '.sqlite');
  const source = read(src);
  delete source.extensions;
  Object.assign(source, fields);
  const tracker = createTracker(filePath);
  preview(tracker, encode(source)).commit(true);
  tracker.close();
  const reopened = new DatabaseSync(filePath);
  try {
    const result = read(exportHistory(reopened));
    assert.equal(Object.hasOwn(result, 'extensions'), Object.hasOwn(source, 'extensions'));
    assert.deepEqual(result.extensions, source.extensions);
  } finally {
    reopened.close();
  }
}
console.log('PASS extension presence after reopening SQLite');
assert.throws(() => preview(db, file('examples/extension.json')), /Unsupported extension/);
assert.throws(() => preview(db, Buffer.from(src.toString().replace('"pms"', '"pms":true,"pms"'))), /duplicate JSON/);
const invalid = file('examples/observations.json');
invalid[invalid.indexOf('Synthetic')] = 0xff;
assert(read(invalid.map(b => b === 0xff ? 65 : b)));
assert.throws(() => preview(db, invalid), /encoded data/);

const retry = preview(db, src);
assert.equal(retry.summary.conflicts.length, 3);
assert.throws(() => retry.commit(true), /Overlapping/);
assert.deepEqual(meaning(read(exportHistory(db))), oldState);
db.close();
db = createTracker(':memory:');
preview(db, src).commit(true);
const other = file('examples/observations.json');
const stale = preview(db, other);
db.exec("CREATE TRIGGER fail_second BEFORE INSERT ON diary WHEN NEW.local_day='2026-10-02' BEGIN SELECT RAISE(ABORT,'simulated failure'); END");
assert.throws(() => stale.commit(true), /simulated failure/);
assert.deepEqual(meaning(read(exportHistory(db))), oldState);
db.exec('DROP TRIGGER fail_second');
preview(db, other).commit(true);
assert.throws(() => stale.commit(true), /Overlapping/);
assert.deepEqual(meaning(read(exportHistory(db))), {days:{...oldState.days, ...meaning(read(other)).days},starts:oldState.starts});
db.close();
console.log('PASS unsupported extension, repeated key, invalid bytes, retry, rollback, stale preview');
