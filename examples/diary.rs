//! Try removing a field from a fictional diary without changing the source file.
use pods_framework::parse;
use serde_json::Value;
use std::error::Error;

fn main() -> Result<(), Box<dyn Error>> {
    let original = parse(include_bytes!("confirmed-start.pods"))?;
    let mut copy = original.document().clone();
    let last = copy["days"][2].as_object_mut().ok_or("expected day")?;
    let flow = last.remove("flow").ok_or("expected flow")?;
    assert_eq!(flow, "none");

    // Is the altered document valid? Is it still a faithful transfer?
    let changed = parse(&serde_json::to_vec(&copy)?)?;
    assert_eq!(changed.days().len(), original.days().len());
    assert_eq!(changed.confirmed_starts()?, original.confirmed_starts()?);
    assert_eq!(changed.days()[2].get("flow"), None);
    assert_eq!(changed.days()[2].get("pms"), Some(&Value::Bool(false)));
    assert_ne!(changed.document(), original.document());

    println!("Both files are valid. Each has 3 entries and 1 confirmed start.");
    println!("Nov 5 changed from explicit no flow to unknown. PMS stayed false.");

    copy["days"][2]
        .as_object_mut()
        .ok_or("expected day")?
        .remove("pms");
    assert!(parse(&serde_json::to_vec(&copy)?).is_err());
    println!("Removing PMS as well leaves a date with no observation. Rejected.");
    Ok(())
}
