import { readPODSFile } from './file.js';
import { VERSION, PERIOD_STARTS, confirmedPeriodStartDates } from './index.js';

const usage = `Usage: node cli.js <file.pods>
Example: node cli.js examples/confirmed-start.pods
Checks the file locally without saving any records. Exit 0 means the core and
confirmed starts passed. Review unchecked extensions separately. Exit 1 means
the check failed. See QUICKSTART.md for troubleshooting.`;

async function main() {
  const [path, ...extra] = process.argv.slice(2);
  if (!path || extra.length) throw new Error(usage);
  if (path === '--help' || path === '-h') return console.log(usage);
  if (path === '--version') return console.log(VERSION);
  const file = await readPODSFile(path, {
    onUpgrade: from => console.error(`Converted PODS ${from} to ${VERSION} in memory. Original file unchanged.`)
  });
  const starts = confirmedPeriodStartDates(file);
  const unchecked = Object.keys(file.extensions ?? {}).filter(key => key !== PERIOD_STARTS);
  console.log(`Valid PODS core ${file.version}. Daily observations: ${file.days.length}. Confirmed starts: ${starts.length}. Unchecked extensions: ${unchecked.length}.`);
}

try {
  await main();
} catch (error) {
  if (error.code === 'ERR_ENCODING_INVALID_ENCODED_DATA') console.error('Invalid UTF-8');
  else console.error(error.code ? 'Unable to read input file. Check the path and permissions.' : error.message);
  if (error.message !== usage) console.error('See QUICKSTART.md under Troubleshooting.');
  process.exitCode = 1;
}
