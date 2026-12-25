# Contributing to PODS

Use fictional data in issues, examples and tests. See [Security and privacy](SECURITY.md) for sensitive reports.

## Report a compatibility problem

```mermaid
flowchart LR
A["Flow field absent"]:::file --> B["Import and export"]
    B --> C["Field stays absent"]:::keep
    B --> D["Field becomes none"]:::record
    C --> E["Meaning preserved"]:::keep
    D --> F["Report a mismatch"]:::record
    classDef record fill:#fae4eb,color:#67213c,stroke:#cf7292
    classDef file fill:#e1eefb,color:#163a5c,stroke:#7ca7c9
    classDef keep fill:#d9f1e7,color:#144839,stroke:#60a48a
```

Include the smallest file that reproduces the issue, the reader and writer versions, the expected result and the actual result. For example, if a missing `flow` becomes `"none"` after import, show both the input and the re-exported day.

## Propose a change

1. Identify the rule in the [specification](SPEC.md) and describe what existing readers will do with the new data.
2. Add passing and failing examples. Keep the schema, Rust and JavaScript readers, TypeScript types and documentation in sync.
3. Run `cargo test --locked` with stable Rust. Run `npm ci` and `npm test` on Node.js 24 to include the SQLite tests. Include the Node.js version and [test results](READINESS.md) in your pull request.

For an extension, document the namespace owner, version, units, missing values, privacy implications and expected round trip. Breaking changes require a migration plan and review by another implementer.

Alpha Health AI Inc. maintains the PODS specification and reference implementation. Contribute only material you can share under the [MIT license](LICENSE).
