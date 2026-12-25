//! Local PODS 1.0 validation. Core and extension checks are separate.
//!
//!     let bytes = include_bytes!("../examples/confirmed-start.pods");
//!     let history = pods_framework::parse(bytes)?;
//!     assert_eq!(history.days().len(), 3);
//!     assert_eq!(history.confirmed_starts()?, ["2026-11-04"]);
//!     # Ok::<(), pods_framework::Error>(())
#![forbid(unsafe_code)]
mod json;
use serde_json::Value;
use std::{collections::HashSet, fmt};

pub const MAX_BYTES: usize = 4 * 1024 * 1024;
pub const VERSION: &str = "1.0.0";
pub const PERIOD_STARTS: &str = "org.alphahealth.pods.period-starts.v1";
const LIMIT: usize = 5000;

/// Errors contain no diary text, extension names or dates.
#[derive(Debug, PartialEq, Eq)]
pub enum Error {
    Size,
    Json,
    Envelope,
    Version,
    Timestamp,
    Days,
    Day(usize),
    DuplicateDate(usize),
    Extensions,
    Starts,
}
impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Size => f.write_str("file exceeds 4 MiB"),
            Self::Json => f.write_str("invalid UTF-8 JSON, duplicate key or excessive nesting"),
            Self::Envelope => f.write_str("expected a PODS document with format p3"),
            Self::Version => f.write_str("expected PODS 1.0.0"),
            Self::Timestamp => f.write_str("invalid exportedAt timestamp"),
            Self::Days => f.write_str("expected at most 5000 daily observations"),
            Self::Day(i) => write!(f, "invalid observation at days[{i}]"),
            Self::DuplicateDate(i) => write!(f, "duplicate date at days[{i}]"),
            Self::Extensions => f.write_str("invalid extension map"),
            Self::Starts => f.write_str("invalid confirmed period starts"),
        }
    }
}
impl std::error::Error for Error {}

/// A validated core document. Retain the original bytes for lossless forwarding.
pub struct History(Value);

impl History {
    pub fn document(&self) -> &Value {
        &self.0
    }
    pub fn days(&self) -> &[Value] {
        self.0["days"].as_array().expect("validated days")
    }
    /// Returns only explicitly recorded starts, in file order.
    pub fn confirmed_starts(&self) -> Result<Vec<&str>, Error> {
        let Some(data) = self.0["extensions"].get(PERIOD_STARTS) else {
            return Ok(vec![]);
        };
        let dates = data["dates"].as_array().ok_or(Error::Starts)?;
        if dates.len() > LIMIT || data.as_object().map(|m| m.len()) != Some(1) {
            return Err(Error::Starts);
        }
        let mut seen = HashSet::new();
        dates
            .iter()
            .map(|d| {
                d.as_str()
                    .filter(|s| date(s) && seen.insert(*s))
                    .ok_or(Error::Starts)
            })
            .collect()
    }
    /// Each unknown extension needs its own preservation or refusal policy.
    pub fn unchecked_extensions(&self) -> usize {
        self.0["extensions"]
            .as_object()
            .map_or(0, |m| m.keys().filter(|k| *k != PERIOD_STARTS).count())
    }
}

fn date(s: &str) -> bool {
    if s.len() != 10 || !s.is_ascii() || s.as_bytes()[4] != b'-' || s.as_bytes()[7] != b'-' {
        return false;
    }
    let (year, month, day) = (&s[..4], &s[5..7], &s[8..]);
    if ![year, month, day]
        .iter()
        .all(|x| x.bytes().all(|b| b.is_ascii_digit()))
    {
        return false;
    }
    let y = year.parse::<u16>().unwrap();
    let last = match month {
        "02" if y % 4 == 0 && (y % 100 != 0 || y % 400 == 0) => 29,
        "02" => 28,
        "04" | "06" | "09" | "11" => 30,
        "01" | "03" | "05" | "07" | "08" | "10" | "12" => 31,
        _ => return false,
    };
    (1..=last).contains(&day.parse::<u8>().unwrap())
}

fn clock(s: &str) -> bool {
    s.len() == 5
        && s.as_bytes()[2] == b':'
        && s[..2]
            .bytes()
            .chain(s[3..].bytes())
            .all(|b| b.is_ascii_digit())
        && &s[..2] <= "23"
        && &s[3..] <= "59"
}
fn timestamp(s: &str) -> bool {
    if s.len() < 20
        || !s.is_ascii()
        || !date(&s[..10])
        || &s[10..11] != "T"
        || !clock(&s[11..16])
        || &s[16..17] != ":"
        || !s[17..19].bytes().all(|b| b.is_ascii_digit())
        || &s[17..19] > "59"
    {
        return false;
    }
    let mut tail = &s[19..];
    if let Some(frac) = tail.strip_prefix('.') {
        tail = frac.trim_start_matches(|c: char| c.is_ascii_digit());
        if tail.len() == frac.len() {
            return false;
        }
    }
    tail == "Z" || (tail.starts_with(['+', '-']) && clock(&tail[1..]))
}

fn namespace(name: &str) -> bool {
    if name.len() > 160 || name.split('.').count() < 3 {
        return false;
    }
    name.split('.').enumerate().all(|(i, part)| {
        let mut bytes = part.bytes();
        bytes.next().is_some_and(|b| b.is_ascii_lowercase())
            && bytes.all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || (i > 0 && b == b'-'))
    })
}

const MOODS: &[&str] = &[
    "happy",
    "sad",
    "anxious",
    "confident",
    "excited",
    "irritable",
    "sensitive",
    "mood_swings",
    "not_in_control",
    "angry",
    "insecure",
    "grateful",
    "indifferent",
];
const SYMPTOMS: &[&str] = &[
    "none",
    "cramps",
    "ovulation",
    "tender_breasts",
    "headache",
    "migraine",
    "lower_back",
    "leg",
    "joint",
    "vulvar",
];
fn selections(v: &Value, allowed: &[&str]) -> bool {
    let Some(items) = v.as_array() else {
        return false;
    };
    items.len() <= allowed.len()
        && items.iter().enumerate().all(|(i, item)| {
            item.as_str()
                .is_some_and(|s| allowed.contains(&s) && (s != "none" || items.len() == 1))
                && !items[..i].contains(item)
        })
}
fn observation(day: &Value) -> bool {
    let Some(fields) = day.as_object() else {
        return false;
    };
    fields.len() >= 2
        && fields.iter().all(|(key, v)| match key.as_str() {
            "date" => v.as_str().is_some_and(date),
            "flow" => matches!(
                v.as_str(),
                Some("none" | "spotting" | "light" | "medium" | "heavy")
            ),
            "energyLevel" => matches!(v.as_str(), Some("exhausted" | "tired" | "ok" | "energized")),
            "pms" => v.is_boolean(),
            "notes" => v
                .as_str()
                .is_some_and(|s| s.chars().take(2001).count() <= 2000),
            "moods" => selections(v, MOODS),
            "symptoms" => selections(v, SYMPTOMS),
            _ => false,
        })
}

/// Validate the original file bytes before interpreting any extensions.
pub fn parse(input: &[u8]) -> Result<History, Error> {
    if input.len() > MAX_BYTES {
        return Err(Error::Size);
    }
    let input = input.strip_prefix(b"\xef\xbb\xbf").unwrap_or(input);
    let doc = json::decode(input).map_err(|_| Error::Json)?;
    let fields = doc.as_object().ok_or(Error::Envelope)?;
    if doc["format"] != "p3"
        || fields.keys().any(|k| {
            !matches!(
                k.as_str(),
                "format" | "version" | "exportedAt" | "days" | "extensions"
            )
        })
    {
        return Err(Error::Envelope);
    }
    if doc["version"] != VERSION {
        return Err(Error::Version);
    }
    if !doc["exportedAt"].as_str().is_some_and(timestamp) {
        return Err(Error::Timestamp);
    }
    let days = doc["days"]
        .as_array()
        .filter(|v| v.len() <= LIMIT)
        .ok_or(Error::Days)?;
    let mut seen = HashSet::new();
    for (i, day) in days.iter().enumerate() {
        let key = day
            .get("date")
            .and_then(Value::as_str)
            .ok_or(Error::Day(i))?;
        if !observation(day) {
            return Err(Error::Day(i));
        }
        if !seen.insert(key) {
            return Err(Error::DuplicateDate(i));
        }
    }
    if let Some(ext) = doc.get("extensions") {
        let map = ext.as_object().ok_or(Error::Extensions)?;
        if map.len() > 32 || map.iter().any(|(k, v)| !namespace(k) || !v.is_object()) {
            return Err(Error::Extensions);
        }
    }
    Ok(History(doc))
}
