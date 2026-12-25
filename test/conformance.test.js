import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { parsePODS, validatePODS, parseP3, validateP3, PERIOD_STARTS, confirmedPeriodStartDates, VERSION } from '../index.js';
const schema=JSON.parse(readFileSync(new URL('../pods.schema.json',import.meta.url)));
const ajv=new Ajv({allErrors:true});addFormats(ajv);
const shape=ajv.compile(schema);
const example=JSON.parse(readFileSync(new URL('../examples/observations.json',import.meta.url)));
const clone=()=>structuredClone(example);
for(const name of ['observations','extension'])test(`synthetic ${name} passes schema and semantic validation unchanged`,()=>{
 const text=readFileSync(new URL(`../examples/${name}.json`,import.meta.url),'utf8');
 const input=JSON.parse(text);assert.equal(shape(input),true,JSON.stringify(shape.errors));
 assert.deepEqual(parsePODS(text),input);assert.equal(validatePODS(input),input);
});
test('version 1 retains the file identifier and SDK aliases',()=>{
 assert.equal(VERSION,'1.0.0');assert.equal(example.format,'p3');
 assert.equal(parseP3,parsePODS);assert.equal(validateP3,validatePODS);
 assert.deepEqual(parseP3(JSON.stringify(example)),parsePODS(JSON.stringify(example)));
});
for(const [label,mutate] of [
 ['unknown version',x=>{x.version='1.0';}],['unknown field',x=>{x.userId='synthetic';}],
 ['impossible date',x=>{x.days[0].date='2026-02-30';}],['invalid flow',x=>{x.days[0].flow='super';}],
 ['duplicate mood',x=>{x.days[0].moods=['happy','happy'];}],['invalid boolean',x=>{x.days[0].pms='false';}],
 ['null field',x=>{x.days[0].notes=null;}],['long note',x=>{x.days[0].notes='x'.repeat(2001);}],
 ['empty observation',x=>{x.days=[{date:'2026-01-01'}];}],['invalid namespace',x=>{x.extensions={unknown:{}};}],
 ['too many days',x=>{x.days=Array.from({length:5001},()=>x.days[0]);}]
])test(`schema and reference reject ${label}`,()=>{const x=clone();mutate(x);assert.equal(shape(x),false);assert.throws(()=>validatePODS(x));});
test('semantic validation rejects duplicate dates even with distinct values',()=>{
 const x=clone();x.days.push({...x.days[0],notes:'Different'});assert.equal(shape(x),true);assert.throws(()=>validatePODS(x),/duplicate date/);
});
test('semantic validation rejects contradictory symptom selection',()=>{const x=clone();x.days[0].symptoms=['none','cramps'];assert.throws(()=>validatePODS(x),/none cannot/);});
test('unknown extension content is retained, never fetched or reinterpreted',()=>{
 const x=clone();x.extensions={'org.example.research.v1':{value:7,units:'example',url:'https://example.invalid/untrusted'}};
 assert.deepEqual(parsePODS(JSON.stringify(x)),x);
});
test('absent fields, false, empty strings and unicode survive without defaults',()=>{
 const x=clone();x.days=[{date:'2024-02-29',notes:''},{date:'2026-01-01',pms:false,notes:'🌸'.repeat(2000)}];
 assert.equal(shape(x),true);assert.deepEqual(parsePODS(JSON.stringify(x)),x);
 assert.equal(Object.hasOwn(x.days[0],'pms'),false);
});
test('empty history is valid, version/name do not imply adoption',()=>{const x=clone();x.days=[];assert.equal(shape(x),true);assert.deepEqual(parsePODS(JSON.stringify(x)),x);});
test('rejects non-JSON and deeply nested extensions',()=>{
 const x=clone();x.extensions={'org.example.values.v1':{n:NaN}};assert.throws(()=>validatePODS(x),/non-JSON/);
 let nested={};for(let i=0;i<25;i++)nested={child:nested};x.extensions={'org.example.values.v1':nested};assert.throws(()=>validatePODS(x),/nesting/);
});
test('malformed JSON rejects without echoing records',()=>{assert.throws(()=>parsePODS('{"notes":"sensitive-marker"'),e=>!e.message.includes('sensitive-marker'));});


test('another reader can recover a member-confirmed start without interpreting Hablist groups',()=>{
 const input={...clone(),days:[{date:'2026-11-02',flow:'spotting'}]};
 assert.deepEqual(confirmedPeriodStartDates(input),[]);
 const file={...input,extensions:{[PERIOD_STARTS]:{dates:['2026-11-04']}}};
 const parsed=parsePODS(JSON.stringify(file));
 assert.deepEqual(parsed.days,input.days);
 assert.deepEqual(confirmedPeriodStartDates(parsed),['2026-11-04']);
});

const vectors = JSON.parse(readFileSync(new URL('./vectors.json', import.meta.url), 'utf8'));
for (const {name, input, schemaValid, coreValid, starts} of vectors) {
  test('Portable case: ' + name, () => {
    assert.equal(shape(input), schemaValid);
    const read = () => parsePODS(JSON.stringify(input));
    if (!coreValid) return assert.throws(read);
    const file = read();
    assert.deepEqual(file, input);
    if (starts === null) assert.throws(() => confirmedPeriodStartDates(file));
    else assert.deepEqual(confirmedPeriodStartDates(file), starts);
  });
}
