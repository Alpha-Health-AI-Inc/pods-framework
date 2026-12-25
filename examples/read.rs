fn main() -> Result<(), pods_framework::Error> {
    let bytes = include_bytes!("confirmed-start.pods");
    let history = pods_framework::parse(bytes)?;
    assert_eq!(history.confirmed_starts()?, ["2026-11-04"]);
    Ok(())
}
