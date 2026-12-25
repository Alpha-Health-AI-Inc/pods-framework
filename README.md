[![PODS Framework and an illustrated 30-day cycle](https://staging-www.alphahealth.one/pods/1.0/pods-cycle.png)](https://staging-www.alphahealth.one/pods/1.0/pods-cycle.png)

<p align="center">
  <a href="#quickstart">Quickstart</a> &nbsp; / &nbsp;
  <a href="SPEC.md">Specification</a> &nbsp; / &nbsp;
  <a href="QUICKSTART.md">Integration guide</a> &nbsp; / &nbsp;
  <a href="https://staging-www.alphahealth.one/pods/1.0/pods-white-paper.pdf">White paper</a> &nbsp; / &nbsp;
  <a href="#research-and-reading">Research and guides</a>
</p>

# PODS Framework

The **Period Open Data Standard (PODS) 1.0** defines a JSON file format for moving period history between apps. Someone switching trackers can export their selected records as a `.pods` file and import it into another compatible app.

This repository includes the [file specification](SPEC.md), sample exports and [test cases](test/vectors.json). You can add PODS to an existing app in any language.

## Quickstart

The first step in an import is to validate the file someone selects. This example checks a [sample export](examples/confirmed-start.pods) that contains fictional period history. You can try it before connecting a database or building an import screen.

Clone this repository or extract the source ZIP. With **Node.js 22 or later**, run this command from the folder containing `cli.js`. It runs locally without installing packages or saving records.

```sh
node cli.js examples/confirmed-start.pods
```

Expect **3 daily observations**, **1 confirmed start** and **0 unchecked extensions**. The start falls on one of the three recorded dates. The reader checked every extension in the file.

Next, [connect the reader to your app](QUICKSTART.md#use-the-reader-in-another-application) or [run the import and export example](QUICKSTART.md#run-the-storage-example).

## What the file preserves

In this example, the person recorded spotting on November 2 and marked November 4 as the start of their period. An importer that treats spotting as day one shifts the start back two days. The [white paper](https://staging-www.alphahealth.one/pods/1.0/pods-white-paper.pdf) shows how that changes the calculated cycle length (pages 38–39).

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

The `days` array holds what the person recorded on each date. The [confirmed starts](docs/COMPATIBILITY.md#confirmed-period-starts) extension stores day one separately. November 3 has no entry. On November 5 the person explicitly recorded no flow and no PMS.

```json
{
  "format": "p3",
  "version": "1.0.0",
  "exportedAt": "2026-11-09T12:00:00Z",
  "days": [
    {
      "date": "2026-11-02",
      "flow": "spotting"
    },
    {
      "date": "2026-11-04",
      "symptoms": ["cramps"]
    },
    {
      "date": "2026-11-05",
      "flow": "none",
      "pms": false
    }
  ],
  "extensions": {
    "org.alphahealth.pods.period-starts.v1": {
      "dates": ["2026-11-04"]
    }
  }
}
```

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

Use [`p3`](docs/COMPATIBILITY.md#file-identifiers) as the format identifier. The schema checks the shape of the file. Your reader also needs to catch [duplicate keys, repeated dates and other errors](SPEC.md#conformance).

## Verify a round trip

The [second sample export](examples/hablist-transfer.pods) includes the next period start. Use it to [reproduce the comparison](docs/RESEARCH.md#reproduce-the-two-day-shift) from the white paper in your app.

Import the second file, reopen your app and export the saved records. Compare the values by date. You should find **three daily entries and two confirmed starts**. The starts are November 4 and December 3, 29 days apart. December 3 has no daily entry. Preserve the start without inventing a flow value.

[Run the SQLite example](QUICKSTART.md#run-the-storage-example) · [Map fields to storage](ARCHITECTURE.md) · [Test your implementation](READINESS.md) · [Integration brief](QUICKSTART.md#integration-brief)

## Research and reading

The source ZIP includes the paper, both guides and the study data. For more publications and videos, visit [Alpha Health AI Research](https://www.alphahealth.one/research).

| Resource | What you’ll find |
| --- | --- |
| [PODS white paper, v1.2 (PDF, 59 pages)](https://staging-www.alphahealth.one/pods/1.0/pods-white-paper.pdf) | A comparison of ten trackers’ import and export documentation and two tests with fictional records. |
| [Research data and code (ZIP)](publication/pods-evidence-v1.2.zip) | Source tables and fictional records for the white paper. Reproduce the experiments with Node.js 24 and six pinned public files. |
| [Period Health Guide (PDF, 24 pages)](https://staging-www.alphahealth.one/pods/1.0/pods-period-health-guide.pdf) | What to record in a cycle diary, how to read your entries and what to bring to a care visit. |
| [Hablist Member Guide (PDF, 21 pages)](https://staging-www.alphahealth.one/pods/1.0/hablist-member-guide.pdf) | Preview period tracking, Ask and trip planning in a Hablist test build. Pages 15–18 show how the transfer works in that build. |
| [Research behind PODS](docs/RESEARCH.md) | Sources for the field definitions and related standards. |

The cover illustrates one possible 30-day cycle. The period overlaps the follicular phase. [Cycle timing varies](https://staging-www.alphahealth.one/pods/1.0/pods-period-health-guide.pdf).

The white paper’s version number identifies the publication. The [version 1 tests](READINESS.md#local-storage-tests) cover the file format in this repository.

### Authors

Shakil Ahmed, Orgesa Istrefi, Elantra Jashari, Nikolina Buksa

[Alpha Health AI](https://www.alphahealth.one/)

## Privacy and contributions

PODS files contain readable health information. Keep real exports out of logs, issues and pull requests. See [Security and privacy](SECURITY.md) for storage, consent and reporting guidance.

To propose a change, include a fictional input, the expected result and a test. See [Contributing](CONTRIBUTING.md) and the [MIT license](LICENSE).
