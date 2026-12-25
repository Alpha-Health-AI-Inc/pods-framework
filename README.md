<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/pods-framework-cover-dark.png">
    <img src="assets/pods-framework-cover.png" alt="PODS Framework by Alpha Health AI. A file format for moving period history between apps." width="100%">
  </picture>
</p>

<p align="center">
  <a href="#quickstart">Quickstart</a> &nbsp; / &nbsp;
  <a href="SPEC.md">Specification</a> &nbsp; / &nbsp;
  <a href="QUICKSTART.md">Integration guide</a> &nbsp; / &nbsp;
  <a href="docs/COMPATIBILITY.md">Compatibility</a> &nbsp; / &nbsp;
  <a href="#research-and-reading">Research and guides</a>
</p>

# PODS Framework

Moving to a new period tracker often means entering years of history again. Even if the old app exports a file, the new one needs to know what each entry means.

**PODS (Period Open Data Standard)** gives apps a shared JSON format for period history. A person can export a `.pods` file from one compatible app, review the entries in another and choose what to import.

This repository includes the [specification](SPEC.md), [JSON Schema](pods.schema.json), a JavaScript reader with TypeScript definitions and [test cases](test/vectors.json) for implementations in any language.

**Version 1.0** · [Integration guide](QUICKSTART.md) · [Test suite](READINESS.md) · [MIT license](LICENSE)

## Quickstart

Download and extract the source ZIP, then open a terminal in the folder containing `cli.js`. With **Node.js 22 or later**, validate a fictional history without installing dependencies.

```sh
node cli.js examples/confirmed-start.pods
```

Expected output

```text
Valid PODS core 1.0.0. Daily observations: 3. Confirmed starts: 1. Unchecked extensions: 0.
```

The CLI reads the file locally and writes nothing. [Troubleshooting](QUICKSTART.md#troubleshooting) explains the error messages.

To add PODS to an app, follow the [integration guide](QUICKSTART.md). For a coding agent, send the repository link and the [integration brief](QUICKSTART.md#integration-brief). Use only fictional records in prompts and tests.

## Why portable history matters

Someone logs spotting on Monday and marks Wednesday as the first day of their period. An app that counts Monday as day one adds two days to the interval before the next period.

PODS stores the observation and the confirmed start separately. If the original file contains only bleeding records, the importer leaves the start date unknown.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/period-history-dark.png">
  <img src="assets/period-history.png" alt="Fictional diary. November 2 is recorded spotting, November 3 has no record, and November 4 is explicitly confirmed as day one. PODS keeps the three meanings distinct." width="100%">
</picture>

## Read a PODS file

In this [example](examples/confirmed-start.pods), the person recorded cramps on November 4 and marked it as day one. They left flow blank that day. On November 5 they explicitly recorded no flow.

```json
{
  "format": "p3",
  "version": "1.0.0",
  "exportedAt": "2026-11-09T12:00:00Z",
  "days": [
    { "date": "2026-11-02", "flow": "spotting" },
    { "date": "2026-11-04", "symptoms": ["cramps"] },
    { "date": "2026-11-05", "flow": "none", "pms": false }
  ],
  "extensions": {
    "org.alphahealth.pods.period-starts.v1": { "dates": ["2026-11-04"] }
  }
}
```

To read confirmed starts, save this as `read.mjs` in the repository root and run `node read.mjs`.

```js
import { readPODSFile } from './file.js';
import { confirmedPeriodStartDates } from './index.js';

const history = await readPODSFile('examples/confirmed-start.pods');
console.log(confirmedPeriodStartDates(history)); // [ '2026-11-04' ]
```

`readPODSFile` checks the file size, UTF-8 encoding and core fields. `confirmedPeriodStartDates` checks the [optional extension](docs/COMPATIBILITY.md#confirmed-period-starts) and returns an empty array if it’s absent. See [version handling](docs/COMPATIBILITY.md#earlier-files) for older files.

## File format

Each file contains UTF-8 JSON for one person. Set `format` to `"p3"` and `version` to `"1.0.0"`. The `exportedAt` timestamp records when the app created the file. Keep each observation’s local date even if the person changes time zones.

| Part | What it carries |
| --- | --- |
| `days` | Up to 5,000 unique local dates. Each row has at least one recorded field. |
| `flow` | A self-reported code such as `spotting` or `heavy`. An explicit `none`, an omitted field and an absent day each carry a different meaning. |
| Optional observations | `moods`, `symptoms`, `energyLevel`, `pms` and `notes`. Preserve an explicit `false` for PMS when the person actually recorded it. |
| `extensions` | Optional namespaced data. `org.alphahealth.pods.period-starts.v1` carries confirmed period starts independently of flow. |

Use the [schema](pods.schema.json) to check field types and allowed values. The [specification](SPEC.md#conformance) also requires checks for duplicate keys, repeated dates, file size and nesting depth.

## Import and export

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/import-flow-dark.png">
  <img src="assets/import-flow.png" alt="An app exports a file the person chooses to share. The receiver validates it, previews coverage and conflicts, saves the approved transfer, then checks a return export." width="100%">
</picture>

1. **Validate the file.** Check the core fields and each extension your app understands.
2. **Preview the import.** Show the date range, record count and conflicts. Stop if saving would discard a value.
3. **Save after approval.** Check for new conflicts inside the transaction. Roll back the entire import if a write fails.
4. **Export from storage.** Reopen the database and compare the exported observations and confirmed starts by date.

## Verify a round trip

Run the [SQLite example](examples/sqlite-roundtrip.mjs) with **Node.js 24**. It uses a temporary database and the same file as the quickstart.

```sh
node examples/sqlite-roundtrip.mjs
```

The example prints `Verified 3 observations and 1 confirmed start after reopening SQLite.` followed by the path to the exported file. It checks three details that are easy to lose during import.

| Date | Expected result after export |
| --- | --- |
| November 3 | No entry |
| November 4 | Cramps and a confirmed start, with `flow` omitted |
| November 5 | `flow: "none"` and `pms: false` |

The example also tests cancellation, repeated imports and rollback after a failed write. See [how to run the full suite](READINESS.md) or [map the fields to your database](ARCHITECTURE.md).

## Research and reading

| Resource | What you’ll find |
| --- | --- |
| [PODS white paper, v1.2 (PDF, 59 pages)](publication/pods-white-paper.pdf) | A comparison of ten trackers’ import and export documentation and two tests with fictional records. |
| [Evidence and rerun bundle](publication/pods-evidence-v1.2.zip) | Source tables and fictional records for the white paper. Reproduce the experiments with Node.js 24 and six pinned public files. |
| [Period Health Guide (PDF, 24 pages)](publication/pods-period-health-guide.pdf) | What to record in a cycle diary, how to read your entries and what to bring to a care visit. |
| [Hablist Member Guide (PDF, 21 pages)](publication/hablist-member-guide.pdf) | Preview period tracking, Ask and trip planning in a Hablist test build. Pages 15–18 show how the transfer works in that build. |
| [Research basis](docs/RESEARCH.md) | Sources for the field definitions and related standards. |

The white paper’s version number identifies the publication. The [version 1 tests](READINESS.md#local-storage-tests) cover the file format in this repository.

### Authors

Shakil Ahmed, Orgesa Istrefi, Elantra Jashari, Nikolina Buksa

[Alpha Health AI](https://www.alphahealth.one/)

## Privacy and contributions

PODS files contain readable health information. Keep real exports out of logs, issues and pull requests. See [Security and privacy](SECURITY.md) for storage, consent and reporting guidance.

To propose a change, include a fictional input, the expected result and a test. See [Contributing](CONTRIBUTING.md).
