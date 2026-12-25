import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readPODSFile } from '../file.js';
import { parsePODS, parseCompatiblePODS, LEGACY_VERSION, MAX_BYTES, VERSION, PERIOD_STARTS } from '../index.js';

const cli = fileURLToPath(new URL('../cli.js', import.meta.url));
const run = path => spawnSync(process.execPath, [cli, path], {encoding:'utf8'});

test('README sample and expected output match the distributed CLI', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const input = readFileSync(new URL('../examples/confirmed-start.pods', import.meta.url), 'utf8');
  assert.deepEqual(JSON.parse(/```json\n([\s\S]*?)```/.exec(readme)[1]), JSON.parse(input));
  const result = run(fileURLToPath(new URL('../examples/confirmed-start.pods', import.meta.url)));
  assert.equal(result.status, 0);
  assert.match(readme, /```sh\nnode cli\.js examples\/confirmed-start\.pods\n```/);
  const output = result.stdout.trim();
  const expected = JSON.parse(input);
  const days = expected.days.length;
  const starts = expected.extensions[PERIOD_STARTS].dates.length;
  assert.equal(output, `Valid PODS core ${VERSION}. Daily observations: ${days}. Confirmed starts: ${starts}. Unchecked extensions: 0.`);
  assert.ok(readme.includes(`**${days} daily observations**, **${starts} confirmed start** and **0 unchecked extensions**`));
});

test('CLI rejects missing, malformed and oversized files without exposing input', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'pods-test-'));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  const path = join(dir, 'private-name.pods');
  const missing = run(path);
  assert.equal(missing.status, 1);
  assert.doesNotMatch(missing.stderr, /private-name/);
  const data = Buffer.from(JSON.stringify({format:'p3',version:VERSION,
    exportedAt:'2026-11-09T12:00:00Z',days:[{date:'2026-11-04',notes:'marker'}]}));
  data[data.indexOf('marker')] = 0xff;
  writeFileSync(path, data);
  await assert.rejects(readPODSFile(path), { code: 'ERR_ENCODING_INVALID_ENCODED_DATA' });
  const invalid = run(path);
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /Invalid UTF-8/);
  writeFileSync(path, Buffer.alloc(MAX_BYTES + 1));
  await assert.rejects(readPODSFile(path), /4 MiB/);
  const large = run(path);
  assert.equal(large.status, 1);
  assert.match(large.stderr, /4 MiB/);
});

test('CLI rejects malformed confirmed starts and flags unrecognized extensions', t => {
  const dir = mkdtempSync(join(tmpdir(), 'pods-test-'));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  const path = join(dir, 'demo.pods');
  const base = {format:'p3', version:VERSION, exportedAt:'2026-11-09T12:00:00Z', days:[]};
  const dates = ['2026-11-04', '2026-11-04'];
  writeFileSync(path, JSON.stringify({...base, extensions:{[PERIOD_STARTS]:{dates}}}));
  const malformed = run(path);
  assert.equal(malformed.status, 1);
  assert.match(malformed.stderr, /Invalid confirmed/);
  assert.equal(malformed.stdout, '');
  writeFileSync(path, JSON.stringify({...base, extensions:{'org.example.diary.v1':{}}}));
  const unknown = run(path);
  assert.equal(unknown.status, 0);
  assert.match(unknown.stdout, /Unchecked extensions: 1/);
});

test('SQLite preserves absent extensions, an empty map and empty starts after reopen', {
  skip: Number(process.versions.node.split('.')[0]) < 24 && 'The storage example requires Node.js 24'
}, () => {
  const path = fileURLToPath(new URL('../examples/sqlite-roundtrip.mjs', import.meta.url));
  const temp = mkdtempSync(join(tmpdir(), 'pods-storage-test-'));
  try {
    const result = spawnSync(process.execPath, [path], {
      encoding: 'utf8', env: {...process.env, TMPDIR: temp, TMP: temp, TEMP: temp}
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Verified the transfer file after reopening SQLite: 3 observations, 2 starts/);
    assert.match(result.stdout, /PASS extension presence after reopening SQLite/);
  } finally {
    rmSync(temp, {recursive: true, force: true});
  }
});

test('CLI help and version agree with the package and schema', () => {
  assert.match(run('--help').stdout, /node cli.js examples/);
  assert.equal(run('--version').stdout.trim(), VERSION);
  const load = name => JSON.parse(readFileSync(new URL('../' + name, import.meta.url)));
  assert.equal(load('package.json').version, VERSION);
  assert.equal(load('pods.schema.json').properties.version.const, VERSION);
});

test('legacy file import upgrades only the version and leaves the input intact', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'pods-v1-'));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  const path = join(dir, 'example.pods');
  const sample = JSON.parse(readFileSync(new URL('../examples/confirmed-start.pods', import.meta.url)));
  const original = JSON.stringify({...sample, version:LEGACY_VERSION});
  writeFileSync(path, original);
  assert.throws(() => parsePODS(original), /unsupported version/);
  const calls = [];
  assert.deepEqual(await readPODSFile(path, {onUpgrade: v => calls.push(v)}), sample);
  assert.deepEqual(calls, [LEGACY_VERSION]);
  const result = run(path);
  assert.equal(result.status, 0);
  assert.match(result.stderr, /Original file unchanged/);
  assert.equal(readFileSync(path,'utf8'), original);
});

test('compatibility reader refuses unknown versions, invalid inputs and unsafe conversions', () => {
  const base = {format:'p3',version:LEGACY_VERSION,exportedAt:'2026-11-09T12:00:00Z',days:[]};
  const read = changes => parseCompatiblePODS(JSON.stringify({...base,...changes}));
  for (const version of ['1.0','2.0.0',undefined]) assert.throws(() => read({version}), /unsupported version/);
  assert.throws(() => read({format:'other'}), /expected p3/);
  assert.throws(() => read({days:[{date:'2026-02-29',pms:false}]}), /calendar date/);
  assert.throws(() => read({extensions:{[PERIOD_STARTS]:{dates:['invalid']}}}), /Invalid confirmed/);
  assert.throws(() => read({extensions:{'org.example.diary.v1':{}}}), /unknown extension/);
  const repeated = JSON.stringify(base).replace('{','{"format":"p3",');
  assert.throws(() => parseCompatiblePODS(repeated), /duplicate JSON/);
});
