/** PODS reference validator. No network, persistence, telemetry or inferred values. */
export const VERSION = '1.0.0';
export const PERIOD_STARTS = 'org.alphahealth.pods.period-starts.v1';
/** Member-confirmed calendar dates, independent of flow observations and storage groups. */
export function confirmedPeriodStartDates(doc) {
  const value = validatePODS(doc).extensions?.[PERIOD_STARTS];
  if (value === undefined) return [];
  if (!record(value) || Object.keys(value).length !== 1 || !Array.isArray(value.dates)
      || value.dates.length > 5000 || !value.dates.every(isCalendarDate)
      || new Set(value.dates).size !== value.dates.length) {
    throw new Error('Invalid confirmed period start dates');
  }
  return [...value.dates];
}
export const MAX_BYTES = 4 * 1024 * 1024;
const vocab = {"flow": ["none", "spotting", "light", "medium", "heavy"], "moods": ["happy", "sad", "anxious", "confident", "excited", "irritable", "sensitive", "mood_swings", "not_in_control", "angry", "insecure", "grateful", "indifferent"], "symptoms": ["none", "cramps", "ovulation", "tender_breasts", "headache", "migraine", "lower_back", "leg", "joint", "vulvar"], "energyLevel": ["exhausted", "tired", "ok", "energized"]};
const MAX_DEPTH = 20;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)(?![\s\S])/;
const NAMESPACE = /^[a-z][a-z0-9]*(?:\.[a-z][a-z0-9-]*){2,}(?![\s\S])/;
const SHORT_ESCAPES = [8, 9, 10, 12, 13, 0x22, 0x5c];
const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const fail = (path, reason) => { throw new Error(`${path}: ${reason}`); };
function keys(value, allowed, path) {
  if (!record(value)) fail(path, 'expected object');
  for (const key of Object.keys(value)) if (!allowed.includes(key)) fail(path, 'unsupported field');
}
// Count raw UTF-8 or the UTF-8 bytes of a JSON string, including escape sequences.
function stringBytes(value, jsonString = false) {
  let bytes = jsonString ? 2 : 0;
  if (value.length + bytes > MAX_BYTES) return MAX_BYTES + 1;
  for (let i = 0; i < value.length && bytes <= MAX_BYTES; i++) {
    const code = value.charCodeAt(i);
    if (code < 0x80) {
      if (!jsonString) bytes++;
      else if (SHORT_ESCAPES.includes(code)) bytes += 2;
      else bytes += code < 0x20 ? 6 : 1;
    } else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff && value.charCodeAt(i + 1) >= 0xdc00 && value.charCodeAt(i + 1) <= 0xdfff) {
      bytes += 4;
      i++;
    } else bytes += jsonString && code >= 0xd800 && code <= 0xdfff ? 6 : 3;
  }
  return bytes;
}

// Inspect property descriptors before reading values. Count the compact JSON size
// as we go so a large graph cannot make us allocate its serialized form.
function checkJsonValue(value) {
  let bytes = 0;
  function count(size) {
    bytes += size;
    if (bytes > MAX_BYTES) fail('$', 'file exceeds 4 MiB');
  }
  function ownValue(item, key) {
    const descriptor = Object.getOwnPropertyDescriptor(item, key);
    if (!descriptor?.enumerable || !hasOwn(descriptor, 'value')) fail('$', 'expected a JSON data property');
    return descriptor.value;
  }
  function visit(item, depth) {
    if (depth > MAX_DEPTH) fail('$', 'nesting limit exceeded');
    if (typeof item === 'string') return count(stringBytes(item, true));
    if (item === null || typeof item === 'boolean' || (typeof item === 'number' && Number.isFinite(item))) {
      return count(JSON.stringify(item).length);
    }
    if (typeof item !== 'object') fail('$', 'non-JSON value');

    const array = Array.isArray(item);
    const prototype = Object.getPrototypeOf(item);
    if (array ? prototype !== Array.prototype : prototype !== Object.prototype && prototype !== null) {
      fail('$', 'non-JSON object');
    }
    count(2);
    if (array) {
      count(Math.max(0, item.length - 1));
      if (Reflect.ownKeys(item).length !== item.length + 1) fail('$', 'expected a dense JSON array');
      for (let i = 0; i < item.length; i++) visit(ownValue(item, String(i)), depth + 1);
      return;
    }

    const properties = Reflect.ownKeys(item);
    count(Math.max(0, properties.length - 1));
    for (const key of properties) {
      if (typeof key !== 'string') fail('$', 'expected a JSON member name');
      count(stringBytes(key, true) + 1);
      visit(ownValue(item, key), depth + 1);
    }
  }
  visit(value, 0);
}

// JSON.parse silently overwrites repeated members. Scan string tokens and their
// containing objects first, then let JSON.parse enforce the complete grammar.
function checkJsonText(raw) {
  const containers = [];
  for (let i = 0; i < raw.length; i++) {
    const character = raw[i];
    if (character === '{' || character === '[') {
      if (containers.length > MAX_DEPTH) fail('$', 'nesting limit exceeded');
      containers.push(character === '{' ? new Set() : null);
    } else if (character === '}' || character === ']') {
      containers.pop();
    } else if (character === '"') {
      const start = i++;
      while (i < raw.length && raw[i] !== '"') i += raw[i] === '\\' ? 2 : 1;
      if (i >= raw.length) fail('$', 'invalid JSON');
      const names = containers[containers.length - 1];
      if (!names) continue;
      let next = i + 1;
      while (next < raw.length && ' \t\n\r'.includes(raw[next])) next++;
      if (raw[next] !== ':') continue;

      let name;
      try { name = JSON.parse(raw.slice(start, i + 1)); } catch { fail('$', 'invalid JSON'); }
      if (names.has(name)) fail('$', 'duplicate JSON member name');
      names.add(name);
    }
  }
}

export function isCalendarDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value + 'T00:00:00Z'))
    && new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value;
}
/** Throws metadata-only errors. Returns the same value without coercion or dropping extensions. */
export function validatePODS(value) {
  checkJsonValue(value);
  keys(value, ['format','version','exportedAt','days','extensions'], '$');
  if (value.format !== 'p3') fail('$.format', 'expected p3');
  if (value.version !== VERSION) fail('$.version', 'unsupported version');
  if (typeof value.exportedAt !== 'string' || !TIMESTAMP.test(value.exportedAt)
      || !isCalendarDate(value.exportedAt.slice(0, 10))) {
    fail('$.exportedAt', 'expected a PODS timestamp');
  }
  if (!Array.isArray(value.days) || value.days.length > 5000) fail('$.days', 'expected at most 5000 daily observations');
  const dates = new Set();
  value.days.forEach((day, i) => {
    const path = `$.days[${i}]`;
    keys(day, ['date','flow','moods','symptoms','energyLevel','pms','notes'], path);
    if (!isCalendarDate(day.date)) fail(`${path}.date`, 'invalid calendar date');
    if (dates.has(day.date)) fail(`${path}.date`, 'duplicate date');
    dates.add(day.date);
    if (Object.keys(day).length < 2) fail(path, 'no recorded fields');
    for (const field of ['flow','energyLevel']) if (hasOwn(day,field) && !vocab[field].includes(day[field])) fail(`${path}.${field}`, 'unsupported code');
    for (const field of ['moods','symptoms']) if (hasOwn(day,field)) {
      if (!Array.isArray(day[field]) || day[field].some(v => !vocab[field].includes(v)) || new Set(day[field]).size !== day[field].length) fail(`${path}.${field}`, 'invalid or duplicate codes');
    }
    if (day.symptoms?.includes('none') && day.symptoms.length > 1) fail(`${path}.symptoms`, 'none cannot coexist with a symptom');
    if (hasOwn(day,'notes') && (typeof day.notes !== 'string' || !day.notes.isWellFormed()
        || [...day.notes].length > 2000)) fail(`${path}.notes`, 'expected up to 2000 Unicode scalar values');
    if (hasOwn(day,'pms') && typeof day.pms !== 'boolean') fail(`${path}.pms`, 'expected boolean');
  });
  if (hasOwn(value,'extensions')) {
    if (!record(value.extensions) || Object.keys(value.extensions).length > 32) fail('$.extensions', 'expected at most 32 named objects');
    for (const [name, extension] of Object.entries(value.extensions)) {
      if (name.length > 160 || !NAMESPACE.test(name) || !record(extension)) fail('$.extensions', 'invalid extension');
    }
  }
  return value;
}
function decodePODS(raw) {
  if (typeof raw !== 'string') fail('$', 'expected JSON text');
  if (stringBytes(raw) > MAX_BYTES) fail('$', 'file exceeds 4 MiB');
  checkJsonText(raw);
  let value;
  try { value = JSON.parse(raw); } catch { fail('$', 'invalid JSON'); }
  return value;
}

export function parsePODS(raw) {
  return validatePODS(decodePODS(raw));
}

export const LEGACY_VERSION = '0.1.0-draft.1';

// Only this predecessor used the same observation and confirmed-start contracts.
// Decode into a new object. Never rewrite the source file or guess future versions.
export function parseCompatiblePODS(raw, { onUpgrade } = {}) {
  const value = decodePODS(raw);
  if (value?.format !== 'p3' || value.version !== LEGACY_VERSION) return validatePODS(value);
  value.version = VERSION;
  confirmedPeriodStartDates(value);
  if (Object.keys(value.extensions ?? {}).some(key => key !== PERIOD_STARTS)) {
    fail('$.extensions', 'cannot upgrade an unknown extension');
  }
  onUpgrade?.(LEGACY_VERSION);
  return value;
}

// Compatibility aliases for older SDKs. Use PODS names in new code.
export const validateP3 = validatePODS;
export const parseP3 = parsePODS;
