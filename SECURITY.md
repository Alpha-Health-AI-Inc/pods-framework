# Security and privacy

Anyone with a copy of a `.pods` file can read the JSON. Dates, notes and extensions can identify a person even when the file contains no account ID. The reference reader works locally and makes no network requests.

```mermaid
flowchart LR
    A("Selected file"):::ink --> B("Check locally"):::ink
    B --> C("Review import"):::focus
    B --> D("Invalid file"):::note
    C --> E("Approved"):::ink
    C --> F("Cancelled"):::note
    E --> G("Save to account"):::focus
    D --> H("No write"):::note
    F --> H
    classDef ink fill:#1C2028,stroke:#505865,color:#F6F7FA,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef focus fill:#42192A,stroke:#FB5577,color:#FFE8EE,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    classDef note fill:#292F39,stroke:#545D6D,color:#E1E6EF,stroke-width:1px,rx:10,ry:10,font-weight:500,filter:none
    linkStyle default stroke:#858D9B,stroke-width:1.5px
```

**Before saving**, show whose account will receive the records. Keep the original file and any preview out of application logs.

## Import

- Limit the input to 4 MiB before decoding. Reject invalid UTF-8, duplicate keys, nesting deeper than 20 and more than 5,000 daily records. Pass the original bytes to `pods_framework::parse` in Rust or the original JSON text to `parsePODS` in JavaScript so the reader can detect repeated keys.
- Select files through a local file picker. Never pass an untrusted URL, request parameter or upload name to `readPODSFile` as a filesystem path.
- Treat notes and extension payloads as data. Render them as plain text. Never execute them, follow embedded instructions or fetch a namespace as a URL.
- Use `validatePODS` for ordinary objects constructed by your application. Keep executable objects, proxies and getters outside the validation boundary.
- Show the intended destination account, data range and conflicts. Request approval before writing. Reject the transfer if your application would discard information.

## Storage and export

Limit access to the intended account. Protect stored copies, backups and transfers with your application’s access controls and encryption. Remove temporary copies when the transfer ends. Keep real records out of logs, analytics, test data, prompts and issue trackers.

Let the person choose the records and destination. Permission to transfer a file does not grant permission to reuse it for research or model training.

## Vulnerability reports

[Report a vulnerability privately on GitHub](https://github.com/Alpha-Health-AI-Inc/pods-framework/security/advisories/new). Sign in to GitHub and include the affected version, steps to reproduce the problem and a minimal fictional example. Never attach a real export or post security details in a public thread.
