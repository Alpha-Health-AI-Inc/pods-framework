# Rust reader for PODS 1.0

The library accepts the original bytes of a `.pods` file. The `pods` command checks a file or reads standard input. Both run locally. No Node.js installation is required.

```mermaid
flowchart LR
A["Rust app"]:::file --> B["parse(bytes)"]:::keep
    B --> C["Parsed records"]:::keep
    D["Other language"]:::file --> E["pods --json -"]:::record
    E --> F["Exit status and counts"]:::record
    classDef record fill:#fae4eb,color:#67213c,stroke:#cf7292
    classDef file fill:#e1eefb,color:#163a5c,stroke:#7ca7c9
    classDef keep fill:#d9f1e7,color:#144839,stroke:#60a48a
```

Use the library when you need the records. Use the command when you only need to check a file.

## Run the example

From the repository root with stable Rust and Cargo installed, run

```sh
cargo run --quiet --locked -- examples/confirmed-start.pods
cargo test --locked
```

The first build downloads the dependencies pinned in [Cargo.lock](../Cargo.lock). The example has three daily observations, one confirmed start and no unchecked extensions. The tests read the same [cases](../test/vectors.json) as the JavaScript reader.

## Use the library

For a checkout named `pods-framework` beside your Rust app, add this entry under `[dependencies]` in your app’s `Cargo.toml`. Adjust the path to match your checkout.

```toml
pods-framework = { path = "../pods-framework" }
```

Save this as `src/main.rs` in a new app and run `cargo run`.

```rust
use std::error::Error;

fn main() -> Result<(), Box<dyn Error>> {
    let bytes = include_bytes!("../../pods-framework/examples/confirmed-start.pods");
    let history = pods_framework::parse(bytes)?;
    let starts = history.confirmed_starts()?;
    if history.unchecked_extensions() != 0 {
        return Err("This importer cannot preserve every extension".into());
    }
    assert_eq!(history.days().len(), 3);
    assert_eq!(starts, ["2026-11-04"]);
    Ok(())
}
```

Use `include_bytes!` only for fictional test fixtures. For user-selected files, read at most `pods_framework::MAX_BYTES + 1` bytes at runtime and pass the slice to `parse`. The extra byte lets the reader reject oversized input.

| API | Result |
| --- | --- |
| `parse(bytes)` | Checks the 4 MiB limit, UTF-8, duplicate keys, depth, dates and core fields. Accepts version `1.0.0` only. |
| `history.days()` | Validated observations in file order. Check `day.get("flow")` for field presence. |
| `history.confirmed_starts()` | Checks the optional start dates and returns them in file order. A malformed extension returns an error. |
| `history.unchecked_extensions()` | Counts other extensions whose contents still need review. |
| `history.document()` | Borrows the parsed JSON, including extension objects. Keep the original bytes if exact numeric precision or byte preservation matters. |

Validate before writing. Show the person what the app can keep, resolve conflicts and ask for approval. [Storage and export](../ARCHITECTURE.md) describes the transaction. The [JavaScript compatibility reader](COMPATIBILITY.md#earlier-files) handles earlier files.

## Call from another language

Build the executable once for the target platform. An application that can launch a local process can call it without installing Rust on the user's machine.

```sh
cargo build --release --locked
```

Run this Python example from the repository root with the default Cargo target directory. It passes bytes through standard input and reads only the counts. The command never prints diary entries.

```python
import json
import os
from pathlib import Path
import subprocess

binary = Path("target/release") / ("pods.exe" if os.name == "nt" else "pods")
with Path("examples/confirmed-start.pods").open("rb") as sample:
    result = subprocess.run(
        [str(binary), "--json", "-"], stdin=sample,
        capture_output=True, check=True, timeout=10,
    )
summary = json.loads(result.stdout)
assert summary["days"] == 3
assert summary["confirmedStarts"] == 1
assert summary["uncheckedExtensions"] == 0
print(summary)
```

Exit code `0` means the core and confirmed starts passed. Exit code `1` means validation or reading failed. On failure, diagnostics go to standard error. Stop before saving if an extension cannot be preserved. A count alone does not import any records.

For an in-process implementation in another language, use the [file specification](../SPEC.md), [schema](../pods.schema.json) and [test cases](../test/vectors.json). Applications can read and write PODS without either reference reader.
