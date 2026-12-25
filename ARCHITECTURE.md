# Mapping PODS to storage

The [SQLite example](examples/sqlite-roundtrip.mjs) stores daily entries and confirmed starts in separate tables. A person can mark day one without logging a flow value or creating a daily entry.

```mermaid
flowchart LR
A["Nov 4"]:::file --> B["Cramps"]:::record
    A --> C["Start marked"]:::keep
    B --> D[("diary")]:::record
    C --> E[("day_one")]:::keep
    D --> F["Export by local date"]:::file
    E --> F
    classDef record fill:#fae4eb,color:#67213c,stroke:#cf7292
    classDef file fill:#e1eefb,color:#163a5c,stroke:#7ca7c9
    classDef keep fill:#d9f1e7,color:#144839,stroke:#60a48a
```

| PODS value | SQLite representation | Export rule |
| --- | --- | --- |
| `days[].date` | `diary.local_day`, a text primary key | Return the original calendar date. |
| `flow` | `diary.bleeding` | Omit a SQL `NULL`. Preserve the string `"none"`. |
| `moods` and `symptoms` | JSON arrays in text columns | Distinguish `[]` from SQL `NULL`. |
| `pms` | Nullable integer | Export `0` as `false`, `1` as `true` and omit `NULL`. |
| `energyLevel` and `notes` | Energy code and JSON-encoded note | Preserve empty text and Unicode. |
| Confirmed starts | `day_one.local_day` | Export each date independently of the diary. |
| Extension presence | `present_extension` | Distinguish an omitted map, an empty map and a present extension with no dates. |

## Read and preview

The [file reader](file.js) checks byte length and encoding. The [core reader](index.js) validates the document. A separate reader checks the contents of each supported extension. The example rejects unknown extensions before creating a preview.

`preview(db, bytes)` returns the affected dates, recorded fields and conflicts. It checks both tables so that a confirmation without an observation still counts as an existing date.

## Commit and export

`commit(true)` simulates approval. It starts a transaction and rechecks the affected dates. A conflicting record or a failed write rolls back the import. Before committing, the example validates the combined history against the file limits.

`exportHistory(db)` reads from storage, creates a new export timestamp and validates the result. Run the [storage tests](READINESS.md#local-storage-tests) to check these mappings.

The example uses a temporary database for one person. In a shared database, scope every read, conflict check and write to the account that approved the transfer. See [Security and privacy](SECURITY.md).
