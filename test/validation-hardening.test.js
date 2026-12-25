import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_BYTES, VERSION, parsePODS, validatePODS } from '../index.js';

const fixture = () => ({
  format: 'p3',
  version: VERSION,
  exportedAt: '2026-11-15T12:00:00Z',
  days: [{ date: '2026-11-10', pms: false }],
});

test('rejects unpaired surrogates in notes and preserves valid Unicode', () => {
  const doc = fixture();
  for (const text of ['\ud800', '\udfff', 'a\ud800z']) {
    doc.days[0].notes = text;
    assert.throws(() => validatePODS(doc), /Unicode scalar/);
    assert.throws(() => parsePODS(JSON.stringify(doc)), /Unicode scalar/);
  }
  doc.days[0].notes = '🌐'.repeat(2000);
  assert.deepEqual(parsePODS(JSON.stringify(doc)), doc);
});

test('bounds actual UTF-8 JSON text before parsing', () => {
  const value = fixture();
  const text = JSON.stringify(value);
  const before = '{"org.example.synthetic":{"value":"';
  const after = '"}}';
  const base = text.replace(/}$/, ',"extensions":' + before + after + '}');
  const space = MAX_BYTES - Buffer.byteLength(base);
  const body = 'é'.repeat(Math.floor(space / 2)) + ' '.repeat(space % 2);
  const exact = text.replace(/}$/, ',"extensions":' + before + body + after + '}');
  assert.equal(Buffer.byteLength(exact), MAX_BYTES);
  assert.equal(parsePODS(exact).extensions['org.example.synthetic'].value.length, body.length);
  assert.throws(() => parsePODS(exact + ' '), /exceeds 4 MiB/);
});

test('counts compact JSON bytes with Unicode and escapes', () => {
  const doc = fixture();
  const value = { filler: '', mixed: 'é中🌸\u0000\n"\\\ud800', [':é\n']: true };
  doc.extensions = { 'org.example.synthetic': value };
  value.filler = 'x'.repeat(MAX_BYTES - Buffer.byteLength(JSON.stringify(doc)));
  assert.equal(Buffer.byteLength(JSON.stringify(doc)), MAX_BYTES);
  assert.equal(validatePODS(doc), doc);
  value.filler += 'x';
  assert.throws(() => validatePODS(doc), /exceeds 4 MiB/);
});

test('rejects duplicate decoded member names at any object level', () => {
  const raw = JSON.stringify(fixture());
  assert.throws(() => parsePODS(raw.replace('"pms":false', '"pms":true,"\u0070ms":false')), /duplicate JSON member/);
  assert.throws(() => parsePODS(raw.replace('"pms":false', '"pms":true,"\\u0070ms":false')), /duplicate JSON member/);
  const nested = raw.replace(/}$/, ',"extensions":{"org.example.synthetic":{"array":[{"x":0,"x":1}]}}}');
  assert.throws(() => parsePODS(nested), /duplicate JSON member/);
  const doc = fixture();
  doc.days.push({ date: '2026-11-11', pms: true, notes: '"pms":false; escaped slash \\ and brackets {}[]' });
  assert.deepEqual(parsePODS(JSON.stringify(doc, null, 2)), doc);
});

test('bounds nesting before decoding', () => {
  assert.throws(() => parsePODS('['.repeat(22) + ']'.repeat(22)), /nesting/);
  assert.throws(() => parsePODS('{"value":"unclosed\\'), /invalid JSON/);
});

test('rejects non-JSON properties without reading or invoking them', () => {
  const doc = fixture();
  Object.defineProperty(doc.days[0], 'notes', { enumerable: true, get() { assert.fail('getter was invoked'); } });
  assert.throws(() => validatePODS(doc), /JSON data property/);
  const withHook = fixture();
  Object.defineProperty(withHook.days[0], 'toJSON', { value() { assert.fail('toJSON was invoked'); } });
  assert.throws(() => validatePODS(withHook), /JSON data property/);
  const withSymbol = fixture();
  withSymbol.days[0][Symbol('private')] = true;
  assert.throws(() => validatePODS(withSymbol), /JSON member name/);
  const withNonfinite = fixture();
  withNonfinite.extensions = { 'org.example.synthetic': { number: Infinity } };
  assert.throws(() => validatePODS(withNonfinite), /non-JSON/);
  const withDataKey = fixture();
  withDataKey.extensions = { 'org.example.synthetic': { toJSON: 'literal', constructor: false } };
  assert.deepEqual(parsePODS(JSON.stringify(withDataKey)), withDataKey);
});

test('rejects arrays with holes and named properties', () => {
  const doc = fixture();
  doc.days = new Array(1);
  assert.throws(() => validatePODS(doc), /dense JSON array/);
  doc.days = [{ date: '2026-11-10', moods: new Array(1) }];
  assert.throws(() => validatePODS(doc), /dense JSON array/);
  doc.days[0].moods = ['happy'];
  doc.days[0].moods.details = 'named property';
  assert.throws(() => validatePODS(doc), /dense JSON array/);
});

test('errors avoid echoing unrecognized member names', () => {
  const doc = { ...fixture(), 'sensitive-record-marker': 'value' };
  assert.throws(() => validatePODS(doc), error => /unsupported field/.test(error.message) && !error.message.includes('sensitive-record-marker'));
});

test('keeps the strict PODS timestamp subset', () => {
  for (const stamp of ['2024-02-29T12:00:00Z', '2024-02-29T12:00:00.12345+02:30', '2024-02-29T12:00:00-00:00']) {
    assert.equal(validatePODS({ ...fixture(), exportedAt: stamp }).exportedAt, stamp);
  }
  for (const stamp of ['2024-02-29t12:00:00z', '2024-02-29 12:00:00Z', '2024-12-31T23:59:60Z',
    '2024-02-30T12:00:00Z', '2024-02-29T12:00:00Z\n', '2024-02-29T12:00:00+24:00']) {
    assert.throws(() => validatePODS({ ...fixture(), exportedAt: stamp }), /expected a PODS timestamp/);
  }
});
