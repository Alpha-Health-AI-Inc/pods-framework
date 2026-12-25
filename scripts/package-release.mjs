// Prepare an allowlisted standalone archive. Never publish or include private app code.
import { mkdtemp, copyFile, mkdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const source=fileURLToPath(new URL('..',import.meta.url));
const files=['.gitattributes','.gitignore','README.md','SPEC.md','QUICKSTART.md','ARCHITECTURE.md','CONTRIBUTING.md','SECURITY.md','READINESS.md','LICENSE','package.json','package-lock.json','index.js','index.d.ts','file.js','file.d.ts','cli.js','examples/sqlite-roundtrip.mjs','pods.schema.json','docs/COMPATIBILITY.md','docs/RESEARCH.md','examples/observations.json','examples/extension.json','examples/confirmed-start.pods','examples/hablist-transfer.pods','test/conformance.test.js','test/vectors.json','test/cli.test.js','test/validation-hardening.test.js','scripts/package-release.mjs'];
// Include the artwork and documents linked from the publication README.
files.push(
  'Cargo.toml', 'Cargo.lock', 'rust/lib.rs', 'rust/main.rs', 'rust/json.rs',
  'rust/conformance.rs', 'docs/RUST.md', 'assets/pods-cycle.png', 'examples/read.rs', 'examples/diary.rs',
  'assets/pods-framework-cover.png', 'assets/pods-framework-cover-dark.png',
  'assets/period-history.png', 'assets/period-history-dark.png',
  'assets/import-flow.png', 'assets/import-flow-dark.png',
  'publication/pods-white-paper.pdf', 'publication/pods-evidence-v1.2.zip',
  'publication/pods-period-health-guide.pdf', 'publication/hablist-member-guide.pdf',
);
// Check links against the exact archive manifest, including case on macOS.
const manifest = new Set(files);
for (const name of files.filter(file => file.endsWith('.md'))) {
  const text = (await readFile(join(source, name), 'utf8')).replace(/^```[^]*?^```/gm, '');
  for (const [, ref] of text.matchAll(/(?:\]\(|(?:href|src|srcset)=")([^"\s)]+)/g)) {
    if (/^(https:|mailto:)/.test(ref)) continue;
    const url = new URL(ref, 'file:///' + name);
    const path = decodeURIComponent(url.pathname.slice(1));
    if (url.protocol !== 'file:' || url.host || !manifest.has(path)) {
      throw new Error(`Missing release target in ${name}: ${ref}`);
    }
  }
}
const temp=await mkdtemp(join(tmpdir(),'pods-framework-'));
const root=join(temp,'pods-framework');
for(const file of files){const target=join(root,file);await mkdir(dirname(target),{recursive:true});await copyFile(join(source,file),target);}
const archive=join(temp,'pods-framework-v1.0.0.zip');
execFileSync('zip', ['-q', '-X', '-r', archive, 'pods-framework'], { cwd: temp });
const members=execFileSync('unzip',['-Z1',archive],{encoding:'utf8'}).trim().split('\n').filter(name=>!name.endsWith('/')).sort();
const expected=files.map(name=>'pods-framework/'+name).sort();
if(JSON.stringify(members)!==JSON.stringify(expected)) throw new Error('Archive contains unexpected or missing files');
console.log(JSON.stringify({archive,sha256:createHash('sha256').update(await readFile(archive)).digest('hex'),files:files.length,published:false}));
