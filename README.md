[![PODS Framework and an illustrated 30-day cycle](assets/pods-cycle.png?raw=1)](assets/pods-cycle.png)

<p align="center">
  <a href="#quickstart">Quickstart</a> &nbsp; / &nbsp;
  <a href="SPEC.md">Specification</a> &nbsp; / &nbsp;
  <a href="QUICKSTART.md">Integration guide</a> &nbsp; / &nbsp;
  <a href="#research-and-reading">Research and guides</a>
</p>

# PODS Framework

The **Period Open Data Standard (PODS) 1.0** lets people move their period history between compatible apps in a single JSON file. Use the field definitions and test cases to build a tracker or add import and export to an existing app in any language.

## Quickstart

Open the [sample diary](examples/confirmed-start.pods). The person logged spotting on November 2 and marked November 4 as the start of their period. A tracker that counts spotting as day one would add two days to this cycle.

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

The `p3` identifier comes from the [original format name](docs/COMPATIBILITY.md#file-identifiers). The `days` list holds what the person recorded. November 3 is missing because there was no entry. On November 5, the person explicitly recorded no flow and no PMS. The [confirmed starts](docs/COMPATIBILITY.md#confirmed-period-starts) list tells the receiving app which date to use for day one.

### Check the sample locally

Clone this repository or extract the source ZIP. With Node.js 22 or later, run this command from the project folder. It reads the file locally without installing packages or saving records.

```sh
node cli.js examples/confirmed-start.pods
```

```text
Valid PODS core 1.0.0. Daily observations: 3. Confirmed starts: 1. Unchecked extensions: 0.
```

[What the result means](QUICKSTART.md#troubleshooting) · [Run the same check with Rust](docs/RUST.md#run-the-example)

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

1. **Export** the dates and fields the person selects. Keep each local date exactly as recorded. Leave out account IDs, app defaults and predictions.
2. **Preview** the date range, entries and conflicts. Validate the file and stop if your app would lose a recorded value.
3. **Save** the approved changes together. If a write fails, leave the original diary intact.

| If you’re building with | Start here |
| --- | --- |
| JavaScript or TypeScript | [Read and write a file](QUICKSTART.md#use-the-reader-in-another-application) with the included reader and types. |
| Rust | [Use the Rust library](docs/RUST.md#use-the-library) directly. |
| Another language | Implement the [file specification](SPEC.md) using your JSON library. Check the [schema](pods.schema.json) and run the [shared test cases](test/vectors.json). |

The schema checks the shape of the file. Your reader also needs to catch [duplicate keys, repeated dates and other errors](SPEC.md#conformance).

## Verify a round trip

Import the [fictional transfer file](examples/hablist-transfer.pods), close and reopen your app, then export it again. Compare the saved values by date. You should have **three daily entries and two confirmed starts**. December 3 is a confirmed start with no daily entry. Keep that start date and leave its flow blank.

[Run the SQLite example](QUICKSTART.md#run-the-storage-example) · [Map fields to storage](ARCHITECTURE.md) · [Test your implementation](READINESS.md) · [Integration brief](QUICKSTART.md#integration-brief)

## Research and reading

| Resource | What you’ll find |
| --- | --- |
| [PODS white paper, v1.2 (PDF, 59 pages)](publication/pods-white-paper.pdf) | A comparison of ten trackers’ import and export documentation and two tests with fictional records. |
| [Evidence and rerun bundle](publication/pods-evidence-v1.2.zip) | Source tables and fictional records for the white paper. Reproduce the experiments with Node.js 24 and six pinned public files. |
| [Period Health Guide (PDF, 24 pages)](publication/pods-period-health-guide.pdf) | What to record in a cycle diary, how to read your entries and what to bring to a care visit. |
| [Hablist Member Guide (PDF, 21 pages)](publication/hablist-member-guide.pdf) | Preview period tracking, Ask and trip planning in a Hablist test build. Pages 15–18 show how the transfer works in that build. |
| [Research basis](docs/RESEARCH.md) | Sources for the field definitions and related standards. |

The cover illustrates one possible 30-day cycle. The period overlaps the follicular phase. [Cycle timing varies](publication/pods-period-health-guide.pdf).

The white paper’s version number identifies the publication. The [version 1 tests](READINESS.md#local-storage-tests) cover the file format in this repository.

### Authors

Shakil Ahmed, Orgesa Istrefi, Elantra Jashari, Nikolina Buksa

[Alpha Health AI](https://www.alphahealth.one/)

## Privacy and contributions

PODS files contain readable health information. Keep real exports out of logs, issues and pull requests. See [Security and privacy](SECURITY.md) for storage, consent and reporting guidance.

To propose a change, include a fictional input, the expected result and a test. See [Contributing](CONTRIBUTING.md) and the [MIT license](LICENSE).
