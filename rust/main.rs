#![forbid(unsafe_code)]
use pods_framework::{parse, MAX_BYTES, VERSION};
use std::{
    env,
    error::Error,
    fs::File,
    io::{self, Read},
    process::ExitCode,
};

const HELP: &str = "Usage: pods [--json] <file.pods | ->
Example: pods examples/confirmed-start.pods
Use - for standard input. Only counts and the format version are printed.
Exit 0 means the core and confirmed starts passed. Check unknown extensions before import.";

fn run() -> Result<(), Box<dyn Error>> {
    let mut args = env::args_os().skip(1).peekable();
    let json = args.peek().is_some_and(|v| v == "--json");
    if json {
        args.next();
    }
    let path = args.next().ok_or(HELP)?;
    if args.next().is_some() {
        return Err(HELP.into());
    }
    if path == "--help" || path == "-h" {
        println!("{HELP}");
        return Ok(());
    }
    if path == "--version" {
        println!("{VERSION}");
        return Ok(());
    }
    let reader: Box<dyn Read> = if path == "-" {
        Box::new(io::stdin().lock())
    } else {
        let file = File::open(path)?;
        if !file.metadata()?.is_file() {
            return Err("expected a regular file".into());
        }
        Box::new(file)
    };
    let mut bytes = Vec::new();
    reader.take(MAX_BYTES as u64 + 1).read_to_end(&mut bytes)?;
    let history = parse(&bytes)?;
    let days = history.days().len();
    let starts = history.confirmed_starts()?.len();
    let other = history.unchecked_extensions();
    if json {
        println!(
            "{}",
            serde_json::json!({"version":VERSION,"days":days,"confirmedStarts":starts,"uncheckedExtensions":other})
        );
    } else {
        println!("Valid PODS core {VERSION}. Daily observations: {days}. Confirmed starts: {starts}. Unchecked extensions: {other}.");
    }
    Ok(())
}
fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("{error}");
            ExitCode::FAILURE
        }
    }
}
