use pods_framework::{parse, Error, MAX_BYTES, PERIOD_STARTS};
use serde_json::{json, Value};
use std::io::Write;
use std::process::{Command, Stdio};

const SAMPLE: &[u8] = include_bytes!("../examples/confirmed-start.pods");
fn sample() -> Value {
    serde_json::from_slice(SAMPLE).unwrap()
}

#[test]
fn portable_export_keeps_a_start_without_a_daily_entry() {
    let history = parse(include_bytes!("../examples/hablist-transfer.pods")).unwrap();
    assert_eq!(history.unchecked_extensions(), 0);
    assert_eq!(history.days().len(), 3);
    assert_eq!(
        history.confirmed_starts().unwrap(),
        ["2026-11-04", "2026-12-03"]
    );
    assert!(history.days().iter().all(|day| day["date"] != "2026-12-03"));
}

#[test]
fn shared_vectors() {
    let vectors: Vec<Value> = serde_json::from_str(include_str!("../test/vectors.json")).unwrap();
    for case in vectors {
        let result = parse(&serde_json::to_vec(&case["input"]).unwrap());
        assert_eq!(result.is_ok(), case["coreValid"], "{}", case["name"]);
        if let Ok(history) = result {
            assert_eq!(history.document(), &case["input"]);
            let starts = history.confirmed_starts().ok();
            assert_eq!(json!(starts), case["starts"], "{}", case["name"]);
        }
    }
}

#[test]
fn validates_original_bytes() {
    for input in [
        br#"{"days":[],"d\u0061ys":[]}"#.as_slice(),
        br#"{"a":[{"b":0,"b":1}]}"#,
        br#"{"a":"\ud800"}"#,
        br#"{"a":1e999}"#,
        b"\xff",
        b"{}{}",
    ] {
        assert_eq!(parse(input).err(), Some(Error::Json));
    }
    let mut data = SAMPLE.to_vec();
    data.resize(MAX_BYTES, b' ');
    assert!(parse(&data).is_ok());
    data.push(b' ');
    assert_eq!(parse(&data).err(), Some(Error::Size));
}

#[test]
fn nested_extension_limit() {
    let mut doc = sample();
    let mut depth = json!(true);
    for _ in 0..18 {
        depth = json!({"n":depth});
    }
    doc["extensions"]["org.test.extra"] = depth.clone();
    let bytes = serde_json::to_vec(&doc).unwrap();
    assert_eq!(parse(&bytes).unwrap().unchecked_extensions(), 1);
    doc["extensions"]["org.test.extra"] = json!({"n":depth});
    assert_eq!(
        parse(&serde_json::to_vec(&doc).unwrap()).err(),
        Some(Error::Json)
    );
}

#[test]
fn timestamps_and_leap_years() {
    let mut doc = sample();
    for (s, valid) in [
        ("2000-02-29T23:59:59.123+23:59", true),
        ("1900-02-29T00:00:00Z", false),
        ("2024-03-01T00:00:00-03:30", true),
        ("2024-03-01T00:00:60Z", false),
        ("2024-03-01T00:00:00.Z", false),
        ("2024-03-01T00:00:00+00:60", false),
        ("2024-03-01T00:00:00Z\n", false),
        ("2024-03-01T00:00:00🌸", false),
    ] {
        doc["exportedAt"] = json!(s);
        assert_eq!(
            parse(&serde_json::to_vec(&doc).unwrap()).is_ok(),
            valid,
            "{s}"
        );
    }
}

#[test]
fn preserves_explicit_values_and_rejects_unsupported_fields() {
    let mut doc = sample();
    doc["days"] = json!([{"date":"2024-02-29","notes":"🌸".repeat(2000),"moods":[],"pms":false,"flow":"none"}]);
    let history = parse(&serde_json::to_vec(&doc).unwrap()).unwrap();
    assert_eq!(history.document(), &doc);
    assert_eq!(history.confirmed_starts().unwrap(), ["2026-11-04"]);
    for (key, value) in [
        ("moods", json!(["happy", "happy"])),
        ("symptoms", json!(["none", "cramps"])),
        ("pms", json!(0)),
        ("notes", json!("🌸".repeat(2001))),
        ("energyLevel", json!("normal")),
        ("extra", json!(true)),
        ("flow", Value::Null),
    ] {
        let mut bad = doc.clone();
        bad["days"][0][key] = value;
        assert_eq!(
            parse(&serde_json::to_vec(&bad).unwrap()).err(),
            Some(Error::Day(0))
        );
    }
}

#[test]
fn malformed_starts_are_separate_from_core() {
    let mut doc = sample();
    for dates in [
        json!({"dates":["2023-02-29"]}),
        json!({"dates":[],"extra":false}),
        json!({"dates":null}),
        json!({}),
    ] {
        doc["extensions"][PERIOD_STARTS] = dates;
        let history = parse(&serde_json::to_vec(&doc).unwrap()).unwrap();
        assert_eq!(history.confirmed_starts(), Err(Error::Starts));
    }
}

#[test]
fn cli_pipe_returns_only_counts() {
    for valid in [false, true] {
        let mut doc = sample();
        doc["days"][0]["notes"] = json!("private text");
        if !valid {
            doc["days"][0]["flow"] = json!("private value")
        }
        let mut child = Command::new(env!("CARGO_BIN_EXE_pods"))
            .args(["--json", "-"])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .unwrap();
        child
            .stdin
            .take()
            .unwrap()
            .write_all(&serde_json::to_vec(&doc).unwrap())
            .unwrap();
        let out = child.wait_with_output().unwrap();
        assert_eq!(out.status.success(), valid);
        assert!(!String::from_utf8_lossy(&out.stderr).contains("private"));
        if valid {
            assert_eq!(
                serde_json::from_slice::<Value>(&out.stdout).unwrap(),
                json!({"version":"1.0.0","days":3,"confirmedStarts":1,"uncheckedExtensions":0})
            );
        } else {
            assert!(out.stdout.is_empty())
        }
    }
}
