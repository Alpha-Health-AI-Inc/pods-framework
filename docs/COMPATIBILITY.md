# PODS compatibility

## File identifiers

Write `"format": "p3"` and `"version": "1.0.0"`. The identifier `p3` comes from the original project name, Portable Period Protocol. The version string has three parts. A file marked `"1.0"` fails validation.

## Choosing a reader

```mermaid
flowchart TB
    A("Check version"):::focus --> B("1.0.0"):::ink
    A --> C("0.1.0-draft.1"):::ink
    A --> D("Unknown"):::ink
    B --> E("Rust or JavaScript"):::note
    C --> F("Check migration rules"):::note
    D --> G("Reject file"):::note
    classDef ink fill:#1C2028,stroke:#505865,color:#F6F7FA,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef focus fill:#42192A,stroke:#FB5577,color:#FFE8EE,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef note fill:#292F39,stroke:#545D6D,color:#E1E6EF,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    linkStyle default stroke:#858D9B,stroke-width:1.5px
```

| Input | Function | Checks |
| --- | --- | --- |
| Version 1 bytes in Rust | [`pods_framework::parse(bytes)`](RUST.md#use-the-library) | Size, encoding, duplicate keys and core fields |
| Version 1 JSON text | `parsePODS(text)` | Size, duplicate JSON keys and core fields |
| An object your app constructed | `validatePODS(value)` | JSON values, size and core fields |
| JSON text from either supported version | `parseCompatiblePODS(text)` | Text checks and the conversion rules below |
| A local file in Node.js | `readPODSFile(path)` | Byte limit and UTF-8 decoding before `parseCompatiblePODS` |

Call `history.confirmed_starts()` in Rust or `confirmedPeriodStartDates(document)` in JavaScript separately to validate confirmed starts. A valid core document can contain an invalid extension. The CLI performs both checks and reports how many other extensions it left unchecked.

Use `PODSDay` and `PODSDocument` in TypeScript. The older names `parseP3` and `validateP3` alias the strict version 1 functions.

## Confirmed period starts

Alpha Health maintains `org.alphahealth.pods.period-starts.v1`. Its only field, `dates`, holds up to 5,000 unique calendar dates in `YYYY-MM-DD` format. Include only dates the person explicitly marked as day one. A date can appear here without a corresponding entry in `days`.

In the [sample file](../examples/confirmed-start.pods), November 2 has spotting and November 4 is the confirmed start. An importer must keep those dates separate. Neither flow nor a storage group’s start date establishes a confirmation.

`confirmedPeriodStartDates` returns a copy of the dates in input order. An absent extension and an empty list both return `[]`. Preserve the distinction on export. Reject duplicate dates, invalid dates and extra fields in this payload.

## Earlier files

The JavaScript compatibility readers accept `0.1.0-draft.1` files containing core observations and the optional confirmed starts extension. They update the version in memory, validate the result and leave the original file untouched. They reject all other versions except `1.0.0`.

For a JavaScript conversion notice, pass an `onUpgrade` callback as the second argument to `readPODSFile` or `parseCompatiblePODS`. The callback receives the original version. The Node.js CLI writes the notice to standard error.

If an earlier file contains another extension, use an adapter that understands its payload. Removing the extension or changing the version by hand can lose data.

<a id="hablist-adapter-limits-found-during-verification"></a>

## Hablist Calendar migration

A Calendar backup can include record groups and form defaults used to restore Hablist’s own storage. For a transfer to another tracker, the exporter can build a separate file from the selected observations and confirmed starts. The [fictional transfer file](../examples/hablist-transfer.pods) demonstrates that mapping. It was generated with a prototype exporter.

| Input | Calendar adapter with the earlier reader |
| --- | --- |
| Version `1.0.0` | The adapter expects `0.1.0-draft.1` and rejects a different version. |
| Observations without groups | Creates one group per date, up to 500. Each daily observation needs `moods`, `symptoms` and `pms`. |
| Confirmed starts | A start may have no daily observation. Only a date in the confirmed starts list marks day one. |
| `flow: "none"` | Rejects the file because storage cannot preserve that value. |
| Other extensions | Accepts one of the two group formats below alongside confirmed starts. Rejects unsupported payloads. |
| Notes and dates | Rejects empty core notes, NUL characters, notes over 2,000 UTF-16 code units and dates before `0100-01-01`. |

When migrating an adapter, test both file versions. Preserve missing fields separately from empty lists, explicit `false` and explicit no-flow entries. Run the [storage tests](../READINESS.md#local-storage-tests) before enabling writes.

### Hablist record-groups v2

The `org.alphahealth.hablist.record-groups.v2` extension preserves how Calendar grouped records and which fields it populated by default. Alpha Health maintains this mapping. The payload has two required properties, `groups` and `defaults`.

```json
{
  "groups": [{ "startDate": "2026-11-01", "cycleLength": 28, "dates": ["2026-11-01"] }],
  "defaults": { "2026-11-01": ["moods", "symptoms", "pms"] }
}
```

Here, Calendar stored empty mood and symptom lists and a false PMS flag by default. The exporter omits those fields from `days` because it cannot attribute them to the person. A date containing only defaults appears in the extension alone.

- `groups` contains up to 500 ordered groups. Each has a unique `startDate` and an ordered `dates` array. Empty groups are allowed. An optional `endDate` must be on or after `startDate`. An optional `cycleLength` is a stored integer from 0 through 2,147,483,647.
- Each date in `days` or `defaults` belongs to exactly one group. Every grouped date must appear in `days`, `defaults` or the confirmed starts list. Each confirmed start must belong to a group. The combined limit is 5,000 distinct dates.
- `defaults` maps each date to a nonempty list of distinct field names. Restore `moods` and `symptoms` as `[]`, `pms` as `false` and `notes` as `""`. A field cannot appear as both a default and an observation for the same date.
- Preserve a missing `pms` if neither source supplies it. Exclude internal record, account and tenant IDs. Apply the same access controls to groups and observations.

### Hablist record-groups v1

`org.alphahealth.hablist.record-groups.v1` contains only `groups`. Each group has a `startDate`, an optional `endDate` and a nonempty `dates` list. Each listed date must appear in `days`. This version has no `cycleLength` or `defaults`. The importer accepts at most one group extension per file.
