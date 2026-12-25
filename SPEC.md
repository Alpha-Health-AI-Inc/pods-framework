# PODS 1.0 specification

The **Period Open Data Standard** defines how apps exchange a recorded period history in one JSON file.

```mermaid
flowchart TB
    P("PODS 1.0"):::focus --> H("File details"):::ink
    P --> D("days"):::ink
    P -.-> X("extensions"):::ink
    H --- V("Format and time"):::note
    D --- O("Nov 4 · Cramps"):::note
    X --- S("Nov 4 · Day one"):::note
    classDef ink fill:#1C2028,stroke:#505865,color:#F6F7FA,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef focus fill:#42192A,stroke:#FB5577,color:#FFE8EE,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef note fill:#292F39,stroke:#545D6D,color:#E1E6EF,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    linkStyle default stroke:#858D9B,stroke-width:1.5px
```

The [sample file](examples/confirmed-start.pods) records cramps and a confirmed start on November 4. The two records share a date. Either can exist alone.

[JSON Schema](pods.schema.json) · [Test cases](test/vectors.json) · [Compatibility](docs/COMPATIBILITY.md)

**Reading the rules.** MUST and MUST NOT are requirements. SHOULD marks a recommendation. MAY marks an option.

## Envelope and observations

A file represents recorded observations for one person. It MUST NOT mix people.
The user-facing file extension is `.pods`. Its contents are UTF-8 JSON, not an
encrypted archive or a new binary format. Readers MUST validate contents rather than
trust the extension. See [earlier files](docs/COMPATIBILITY.md#earlier-files) for migration. Use
`application/json` when a platform accepts it. A generic file MIME type may be needed
for native file pickers. No registered PODS MIME type is claimed.

Only the following top-level fields are allowed. All except `extensions` are required.

| Field | Meaning |
|---|---|
| `format` | Literal `p3`, the file format identifier. See [file identifiers](docs/COMPATIBILITY.md#file-identifiers) |
| `version` | Literal `1.0.0`. Readers reject unsupported versions |
| `exportedAt` | Time the file was created. Use uppercase T and either Z or an explicit ±HH:MM offset. Seconds range from 00 to 59 |
| `days` | Up to 5,000 daily objects. An empty history is valid |
| `extensions` | Optional map of up to 32 namespaced JSON objects |

### Daily observations

A daily object requires `date` (`YYYY-MM-DD`, a real calendar date) and at least
one recorded field. Dates MUST be unique in the file. Array order is not meaningful.
A calendar date is not midnight UTC and MUST NOT shift when crossing timezones.

| Optional field | Interpretation |
|---|---|
| `flow` | Self-reported `none`, `spotting`, `light`, `medium`, or `heavy`. These labels do not specify volume |
| `moods` | Unique mood codes selected by the person |
| `symptoms` | Unique symptom codes reported by the person |
| `energyLevel` | Self-reported `exhausted`, `tired`, `ok`, or `energized` |
| `pms` | Explicit self-report of PMS (`true` or `false`), not a clinical assessment |
| `notes` | Optional text, at most 2,000 Unicode scalar values, without unpaired surrogates. Notes may identify the person |

### Missing and explicit values

- An absent field means unknown. Consumers MUST NOT turn it into a negative finding.
- An empty array records an empty selection. It does not establish that the person experienced no symptoms.
- The `ovulation` code is a label the person logged. It does not confirm ovulation.
- Readers MUST reject null core fields, unknown fields or codes, duplicate selection codes and `none` combined with any other symptom.
- Predictions, diagnoses, fertility confirmations and inferred cycle boundaries MUST NOT be written as recorded observations.

### JSON input

Readers MUST reject repeated member names, including escaped equivalents, before a decoder can overwrite them. Notes MUST contain well-formed Unicode. Reject unpaired surrogates, including JSON escapes. A valid surrogate pair counts as one scalar value.

## Conformance

```mermaid
flowchart LR
    A("Read file"):::ink --> B("Validate core"):::ink
    B --> C("Check storage"):::ink
    B --> X("Invalid file"):::note
    C --> D("Preview import"):::focus
    C --> E("Data loss"):::note
    X --> F("Stop"):::note
    E --> F
    classDef ink fill:#1C2028,stroke:#505865,color:#F6F7FA,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef focus fill:#42192A,stroke:#FB5577,color:#FFE8EE,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef note fill:#292F39,stroke:#545D6D,color:#E1E6EF,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    linkStyle default stroke:#858D9B,stroke-width:1.5px
```

A reader MUST reject an invalid core file before writing records. An exporter MUST emit a valid core file. An importer can reject a valid file if its storage cannot preserve a recorded value.

| Input | Core reader | Importer |
| --- | --- | --- |
| Two `days` entries share a date | Reject | Leave existing records unchanged |
| No entry for a date | Accept | Preserve the gap |
| `flow` is `"none"` | Accept | Preserve the explicit value or refuse the import |
| Unknown, well-formed extension | Accept | Retain the payload unchanged or refuse the import |
| Repeated date in the confirmed-starts extension | Accept at the core layer | Reject when interpreting the extension |

### Check an implementation

Use the [language-independent test cases](test/vectors.json) to compare implementations. Each case has an `input` document and two expected booleans. `schemaValid` covers Draft 7 with formats enabled. `coreValid` adds semantic checks. For valid core documents, `starts` gives the expected confirmed dates in input order, or `null` if the extension reader must reject the payload. Tests for duplicate JSON keys require raw text and are separate.

The [JSON Schema](pods.schema.json) uses Draft 7. With format validation enabled it checks shape, types, dates, enumerations and the supported timestamp
subset (not leap seconds or lowercase separators). Full conformance
also requires reference-validator checks for unique dates, a 4 MiB UTF-8 limit,
maximum nesting depth 20 and finite, dense, plain JSON data. Raw input bytes are
bounded before decoding. Object inputs are bounded by their compact JSON byte size.
Enable format validation when using a third-party JSON Schema implementation.
Passing the schema alone does not prove semantic conformance or medical accuracy.

In [Rust](docs/RUST.md), `pods_framework::parse(bytes)` checks a version 1 file. Call `history.confirmed_starts()` separately to check the confirmed dates.

In JavaScript, `parsePODS(text)` parses and validates JSON text. `validatePODS(value)` validates an existing
JSON object. They reject unsupported content, perform no normalization and make no
network calls. The validator returns the original object. It neither clones nor freezes
it. Keep records unchanged between preview and commit. Extension payloads
are structurally checked but their domain meanings are not certified.

### Import and export rules

Importers MUST preview what they will retain and reject an unsupported extension or
preserve it without changing its meaning. They MUST NOT silently discard unknown
health data and report a complete import. They MUST NOT overwrite conflicting dates
without an explicit conflict decision. Validation is separate from committing records.
Exporters MUST preserve observed values, omit unavailable values and exclude internal
account/tenant credentials and derived statistics. A file is not an identity proof.

## Extensions

An omitted `extensions` field and an empty object both supply no extension data. For a faithful round trip, exporters SHOULD preserve the distinction. The SQLite example tracks whether the field was present, even when the map had no entries.

Extension keys MUST match the schema pattern and be at most 160 characters long. Use at least three lowercase, dot-separated components, for example
`org.example.symptom-diary.v1`. An object payload is required. The namespace identifies
a contract, not a server to contact. Consumers MUST NOT fetch a URL or execute data
from an extension. Different vendors can implement the same reviewed extension.

An extension proposal must define its owner, schema/version, meaning and units,
missing-data rules, synthetic examples, privacy implications and round-trip tests.
Core fields cannot be reinterpreted by an extension. The example symptom
diary illustrates the naming convention only.

The [confirmed period starts extension](docs/COMPATIBILITY.md#confirmed-period-starts) carries member-identified day one separately from flow observations.

## Versioning and transport

Readers MUST check both `format` and `version` before interpreting observations. Version 1 readers MUST require `"format": "p3"` and `"version": "1.0.0"`. An importer MAY convert an explicitly supported [earlier file](docs/COMPATIBILITY.md#earlier-files) before validation. It MUST reject unknown versions and MUST NOT change the original file. Exporters targeting version 1 MUST use the full version string.

PODS defines a file format, not a hosted API, synchronization protocol, encryption
scheme, consent service or authentication mechanism. Transport and storage security
belong to the integrating application. A successful export does not authorize a
recipient's research, training or other secondary use.
