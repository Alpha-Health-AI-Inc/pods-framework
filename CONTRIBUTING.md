# Contributing to PODS

Anyone can fork PODS and run the conformance tests. Only repository collaborators can open pull requests. Issues are disabled.

Use fictional data in examples and tests. Follow the [security reporting instructions](SECURITY.md#vulnerability-reports) to report a vulnerability privately.

## Reproduce a compatibility problem

```mermaid
flowchart LR
    A("Flow omitted"):::ink --> B("Import and export"):::focus
    B --> C("Still omitted"):::ink
    B --> D("Changed to none"):::note
    C --> E("Meaning preserved"):::ink
    D --> F("Report a mismatch"):::note
    classDef ink fill:#1C2028,stroke:#505865,color:#F6F7FA,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef focus fill:#42192A,stroke:#FB5577,color:#FFE8EE,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef note fill:#292F39,stroke:#545D6D,color:#E1E6EF,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    linkStyle default stroke:#858D9B,stroke-width:1.5px
```

Record the reader and writer versions, the expected result and the actual result. Include the smallest fictional file that reproduces the issue. For example, if a missing `flow` becomes `"none"` after import, show both the input and the re-exported day.

## Propose a change

1. Identify the rule in the [specification](SPEC.md) and describe what existing readers will do with the new data.
2. Add passing and failing examples. Keep the schema, Rust and JavaScript readers, TypeScript types and documentation in sync.
3. Run `cargo test --locked` with stable Rust. Run `npm ci` and `npm test` on Node.js 24 to include the SQLite tests. Include the Node.js version and [test results](READINESS.md) in your pull request.

For an extension, document the namespace owner, version, units, missing values, privacy implications and expected round trip. Breaking changes require a migration plan and review by another implementer.

Alpha Health AI Inc. maintains the PODS specification and reference implementation. Contribute only material you can share under the [MIT license](LICENSE).
