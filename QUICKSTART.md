# Build a PODS importer and exporter

Use the [Rust library or command](docs/RUST.md), follow the JavaScript example below, or implement the [specification](SPEC.md) directly.

```mermaid
flowchart TB
    A("Open a copy"):::ink --> B("Review changes"):::focus
    B --> C("Approve"):::ink
    B --> D("Cancel"):::ink
    C --> E("Save and verify"):::note
    D --> F("Keep original"):::note
    classDef ink fill:#1C2028,stroke:#505865,color:#F6F7FA,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef focus fill:#42192A,stroke:#FB5577,color:#FFE8EE,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef note fill:#292F39,stroke:#545D6D,color:#E1E6EF,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    linkStyle default stroke:#858D9B,stroke-width:1.5px
```

For JavaScript, start with **Node.js 22 or later**. Extract the source ZIP or clone the repository. In the folder containing `cli.js`, run these commands. No package installation or account is required.

```sh
node cli.js --version
node cli.js examples/confirmed-start.pods
```

The first command prints `1.0.0`. The second reports three daily observations, one confirmed start and zero unchecked extensions. The file stays on your computer. [Troubleshooting](#troubleshooting) covers common errors.

## Diary exercise

Open the [fictional diary](examples/confirmed-start.pods). On November 5 the person recorded `flow: "none"` and `pms: false`. If you remove only `flow`, will the file still pass validation? Will the new tracker know what the person reported?

Run the [Rust exercise](examples/diary.rs) from the repository root with stable Cargo. It changes an in-memory copy.

```sh
cargo run --quiet --locked --example diary
```

```mermaid
flowchart LR
    A("No flow · PMS false"):::ink --> B("Remove flow"):::note
    B --> C("Valid · PMS false"):::focus
    C --> D("Remove PMS"):::note
    D --> E("Invalid · Date only"):::ink
    classDef ink fill:#1C2028,stroke:#505865,color:#F6F7FA,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef focus fill:#42192A,stroke:#FB5577,color:#FFE8EE,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef note fill:#292F39,stroke:#545D6D,color:#E1E6EF,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    linkStyle default stroke:#858D9B,stroke-width:1.5px
```

**Check your answer.** Both the original and the first copy have three observations and one confirmed start. The copy loses the explicit no-flow answer. Removing `pms` as well makes the last row invalid because the date is its only field.

**Try it in your own language.** Repeat those two changes and compare the fields on November 5. A test that compares only row counts will miss the first change.

## Integration brief

Give a developer or coding agent this brief with the repository link or source ZIP. The paths below are relative to the repository root.

```text
Add PODS import and export to the existing app. Start with fictional data.

Read SPEC.md, pods.schema.json and docs/COMPATIBILITY.md. Use format "p3"
and version "1.0.0". Map the app’s stored fields to PODS and identify
anything the app cannot preserve before changing storage.

1. Validate examples/confirmed-start.pods locally. Keep local dates, missing
   fields, empty lists and explicit false values distinct. Never infer a start
   from flow. Preserve confirmed starts even on dates without a daily entry.
2. Show a preview before writing. Require explicit approval and a decision
   for each conflict. Reject any file the app cannot preserve. On failure,
   leave existing records intact.
3. Export from saved records, reopen the file and compare by date. Verify
   three daily entries and one confirmed start on 2026-11-04. November 3
   stays absent. November 5 retains flow "none" and pms false.
4. Compare each input in test/vectors.json with its expected schemaValid,
   coreValid and starts results. Test retries,
   cancellation and rollback. Report the commands, results and any limits.

Use only fictional records in logs, prompts and test data.
```

## Run the storage example

Use Node.js 24 for the [SQLite example](examples/sqlite-roundtrip.mjs). It uses the built-in `node:sqlite` module and fictional data. It needs no server or npm packages.

```sh
node examples/sqlite-roundtrip.mjs
```

The example creates a temporary database, simulates approval and exports the saved records after reopening SQLite. Look for three observations and one confirmed start. It also runs 13 cases. Four are saved and nine are refused by design. The [test guide](READINESS.md#local-storage-tests) explains each result.

## Use the reader in another application

For a Node.js application, place `index.js`, `file.js`, `package.json` and `LICENSE` together in a `pods-framework` directory. Keep `index.d.ts` and `file.d.ts` for TypeScript. The included `package.json` selects ES modules. Import `readPODSFile` from `./pods-framework/file.js`. For other runtimes implement the [specification](SPEC.md) and run the [JSON cases](test/vectors.json).

## Write and read a file

Save the following as `roundtrip.mjs` in the repository root. Run `node roundtrip.mjs`. It creates a temporary file with fictional records, reads it back and checks every field.

```js
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { readPODSFile } from './file.js';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  VERSION, PERIOD_STARTS, validatePODS, parsePODS, confirmedPeriodStartDates
} from './index.js';

const history = validatePODS({
  format: 'p3',
  version: VERSION,
  exportedAt: new Date().toISOString(),
  days: [
    { date: '2026-11-02', flow: 'spotting' },
    { date: '2026-11-04', symptoms: ['cramps'] },
    { date: '2026-11-05', flow: 'none', pms: false }
  ],
  extensions: { [PERIOD_STARTS]: { dates: ['2026-11-04'] } }
});
const directory = await mkdtemp(join(tmpdir(), 'pods-example-'));
const path = join(directory, 'diary.pods');
await writeFile(path, JSON.stringify(history), { mode: 0o600 });

const copy = await readPODSFile(path);
assert.deepEqual(copy, history);
assert.deepEqual(confirmedPeriodStartDates(copy), ['2026-11-04']);
assert.equal(copy.days.some(day => day.date === '2026-11-03'), false);
assert.equal(Object.hasOwn(copy.days[1], 'flow'), false);
assert.equal(copy.days[2].pms, false);
console.log('3 observations, 1 confirmed start');
```

## Handle invalid input

A document can pass JSON Schema and still repeat a date. Append this test to `roundtrip.mjs` and run it again. The reader must reject the duplicate before any write to your application's storage.

```js
const duplicate = { ...copy, days: [...copy.days, copy.days[0]] };
assert.throws(() => parsePODS(JSON.stringify(duplicate)), /duplicate date/);

const badStarts = structuredClone(copy);
badStarts.extensions[PERIOD_STARTS].dates.push('2026-11-04');
assert.throws(() => confirmedPeriodStartDates(badStarts), /Invalid confirmed/);
```

## Connect your storage

1. Limit incoming files to 4 MiB and reject invalid UTF-8. Pass the original text to `parsePODS` so repeated JSON keys are detectable. For a document your application constructs, use `validatePODS`.
2. Check each extension you support. Preserve an unfamiliar payload unchanged or stop the import. Show unsupported values and conflicting dates before asking for confirmation.
3. Save the approved records together. Recheck conflicts if storage changed during the preview. On failure, leave the original history intact.
4. Read from storage and export again. Compare days by local date, including omitted fields, empty arrays and explicit `false`. Compare confirmed starts separately. The new export can have a different `exportedAt`.

See the [SQLite field mapping](ARCHITECTURE.md) for an example. Run the [conformance tests](READINESS.md) to compare your results with the reference reader.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| `node` is missing or the example fails to start | Run `node --version`. Use Node.js 22 or later for the CLI and Node.js 24 for the SQLite example. |
| Cannot find `cli.js` or unable to read input file | Extract the ZIP first. Open the directory containing both `cli.js` and `examples`. Quote paths that contain spaces. |
| Unsupported version | Check the exporter. Version 1 requires `1.0.0`, including the final zero. See [earlier files](docs/COMPATIBILITY.md#earlier-files) for supported conversions. |
| Invalid UTF-8, invalid JSON or file exceeds 4 MiB | Request a fresh UTF-8 JSON export, using a smaller date range if needed. Renaming a PDF, CSV or ZIP will not convert it. |
| Duplicate date or JSON member | Correct the source export. Include one entry per local date and one value per field. Do not silently choose the last value. |
| Invalid confirmed period start dates | Check that `dates` contains unique, valid `YYYY-MM-DD` strings. Keep confirmations separate from flow. |
| Unchecked extensions | The CLI counted payloads it could not interpret. Stop before saving unless the app can preserve each payload. |
| Tests cannot find `ajv` | Run `npm ci` in the repository root before `npm test`. Only the test suite needs these packages. |

Run `node cli.js --help` for usage. When checking a file, exit code `0` means the core document and any confirmed starts passed. Exit code `1` means the CLI could not read or validate the file. Reproduce failures with fictional data and keep personal histories out of logs, issue reports and coding prompts.
