<picture>
  <img src="assets/pods-cycle.png" alt="PODS Framework, a .pods file and an illustrated 30-day cycle">
</picture>

<p align="center">
  <a href="#quickstart">Quickstart</a> &nbsp; / &nbsp;
  <a href="docs/RUST.md">Rust library</a> &nbsp; / &nbsp;
  <a href="SPEC.md">Specification</a> &nbsp; / &nbsp;
  <a href="QUICKSTART.md">Integration guide</a> &nbsp; / &nbsp;
  <a href="#research-and-reading">Research and guides</a>
</p>

# PODS Framework

**PODS (Period Open Data Standard)** is a JSON format for moving period history between apps. It keeps the dates people marked as the start of a period separate from the days they logged bleeding.

In this 30-day example, the period falls within the follicular phase. Ovulation marks the transition to the luteal phase. [Cycle timing varies](publication/pods-period-health-guide.pdf). A `.pods` file carries the person’s entries without adding predicted dates.

**Version 1.0** · [Rust source](rust/lib.rs) · [JavaScript and TypeScript](QUICKSTART.md#use-the-reader-in-another-application) · [JSON Schema](pods.schema.json) · [MIT license](LICENSE)

## Quickstart

Clone this repository or extract the source ZIP. From its root, run **either** command against the same [fictional diary](examples/confirmed-start.pods).

**Rust** · Stable Rust and Cargo

```sh
cargo run --quiet --locked -- examples/confirmed-start.pods
```

**JavaScript** · Node.js 22 or later, no npm install needed

```sh
node cli.js examples/confirmed-start.pods
```

Both print the same summary without writing any records.

```text
Valid PODS core 1.0.0. Daily observations: 3. Confirmed starts: 1. Unchecked extensions: 0.
```

**Using another language?** [Call the Rust validator from your app](docs/RUST.md#call-from-another-language) or implement the [specification](SPEC.md) in your own language. Use the [13 shared cases](test/vectors.json) to check your reader. Your app can read and write PODS without installing Rust or Node.js.

[Try the diary exercise](QUICKSTART.md#diary-exercise) · [Integration brief](QUICKSTART.md#integration-brief) · [Troubleshooting](QUICKSTART.md#troubleshooting)

## Why portable history matters

Imagine switching trackers in November. You logged spotting on Monday and marked Wednesday as the start of your period. If the new app treats the spotting as day one, it adds two days to that cycle.

```mermaid
flowchart LR
    A("Nov 2<br/>Spotting"):::ink --> B("Nov 3<br/>No entry"):::note
    B --> C("Nov 4<br/>Day one"):::focus
    C --> D("Nov 5<br/>No flow"):::ink
    classDef ink fill:#1C2028,stroke:#505865,color:#F6F7FA,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef focus fill:#42192A,stroke:#FB5577,color:#FFE8EE,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef note fill:#292F39,stroke:#545D6D,color:#E1E6EF,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    linkStyle default stroke:#858D9B,stroke-width:1.5px
```

| Date | What you recorded | What the new app should keep |
| --- | --- | --- |
| Nov 2 | Spotting | A flow observation |
| Nov 3 | No entry | A gap in the diary |
| Nov 4 | Cramps and the start of your period | A confirmed start, with flow left blank |
| Nov 5 | No flow and no PMS | Two explicit answers |

PODS keeps start dates separate from daily observations. When a file contains only flow records, the importer leaves the start date unknown.

## Read a PODS file

Here is the complete [example file](examples/confirmed-start.pods). Notice that November 3 has no row.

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

**Rust** · Run `cargo run --locked --example read` or [add the library to your project](docs/RUST.md#use-the-library).

```rust
fn main() -> Result<(), pods_framework::Error> {
    let bytes = include_bytes!("confirmed-start.pods");
    let history = pods_framework::parse(bytes)?;
    assert_eq!(history.confirmed_starts()?, ["2026-11-04"]);
    Ok(())
}
```

**JavaScript** · Save this as `read.mjs` in the repository root and run `node read.mjs`.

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

```mermaid
flowchart LR
    A("Original tracker"):::ink --> B("Selected entries"):::note
    B --> C(".pods file"):::focus
    C --> D("New tracker"):::ink
    D --> E("Review import"):::note
    classDef ink fill:#1C2028,stroke:#505865,color:#F6F7FA,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef focus fill:#42192A,stroke:#FB5577,color:#FFE8EE,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef note fill:#292F39,stroke:#545D6D,color:#E1E6EF,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    linkStyle default stroke:#858D9B,stroke-width:1.5px
```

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
