# Testing PODS 1.0

Start with [13 fictional cases](test/vectors.json). Compare your reader’s results with the [expected outcomes](SPEC.md#check-an-implementation). You can run these cases in any language.

Run the JavaScript suite from the repository root with Node.js 24. The CLI and core tests also run on Node.js 22. The SQLite test skips on versions below 24.

```sh
npm ci
npm test
```

For the optional [Rust library and CLI](docs/RUST.md), run `cargo test --locked` with stable Rust.

## What the tests check

| Test | Coverage |
| --- | --- |
| [Conformance](test/conformance.test.js) | Compares the JSON Schema, core reader and confirmed starts reader against the same inputs. |
| [Validation](test/validation-hardening.test.js) | Checks malformed JSON, Unicode, nesting depth and input limits. |
| [CLI and file reader](test/cli.test.js) | Checks file decoding, version conversion, extension reporting and errors. |
| [SQLite](examples/sqlite-roundtrip.mjs) | Saves, reopens and exports records. Checks cancellation, conflicts, retries and rollback. |

## Local storage tests

```mermaid
flowchart TB
    A("13 test cases"):::focus --> B("4 saved"):::ink
    A --> C("9 refused"):::ink
    C --> D("7 invalid files"):::note
    C --> E("1 invalid start list"):::note
    C --> F("1 unknown extension"):::note
    classDef ink fill:#1C2028,stroke:#505865,color:#F6F7FA,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef focus fill:#42192A,stroke:#FB5577,color:#FFE8EE,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef note fill:#292F39,stroke:#545D6D,color:#E1E6EF,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    linkStyle default stroke:#858D9B,stroke-width:1.5px
```

All nine refusals protect existing records. A test passes when the importer makes the expected decision.

Run `node examples/sqlite-roundtrip.mjs`. The example first compares the [sample file](examples/confirmed-start.pods) with an export from a reopened database. It then checks all 13 [test cases](test/vectors.json).

| Expected behavior | Cases | Reason |
| --- | ---: | --- |
| Save and export | 4 | Empty history, a diary with gaps, a confirmed start without a daily entry, and a leap day with Unicode text |
| Reject the core document | 7 | Duplicate date, invalid date, missing observation, null flow, conflicting symptoms, unknown version, or unknown field |
| Reject the confirmed starts | 1 | The same start date appears twice |
| Decline an unsupported extension | 1 | The document is valid, but the example stores only the confirmed starts extension |

The output `PASS vectors { retained: 4, refused: 9 }` means all 13 results matched. A refusal is an expected outcome for the last three rows. The example also checks that a failed import leaves the database unchanged.

## Comparing implementations

In a separate local test, a Python diary and the JavaScript SQLite example exchanged 21 fictional files in both directions. For each accepted file, each app closed and reopened its database before exporting. Both preserved the same 11 inputs and declined the same 10. The inputs included 5,000 observations with 5,000 starts, an empty extension map and an invalid Unicode note. This count includes the 13 cases above.

To check your own adapter, repeat the [round trip](README.md#verify-a-round-trip) in both directions. Compare each local date, the fields present on that date, and each confirmed start. Ignore the export timestamp and the order of days. Compare the presence of the extension map separately from its contents.

When reporting results, identify both application versions, the file version and the supported extensions. Include the input, the return export and the reason for each refusal. Use fictional data throughout.
