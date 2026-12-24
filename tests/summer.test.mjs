import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {label,value,trend,delta,change,exportData} from '../web/summer/model.mjs';
const read=f=>JSON.parse(readFileSync(new URL('../web/data/'+f,import.meta.url)));
const first=read('summer.json').editions[0],data=read(first.file);
test('matched August year and standard errors',()=>{
  const dates=data.dates.filter(d=>d.endsWith('-08'));
  const r=trend(dates,data.records.Canada['Returning students'],0);
  assert.equal(r.at(-1).rate,15.6);
  assert.equal(r.at(-1).diff,-1.3);
  assert.equal(r.at(-1).se,.7);
  assert.equal(r[0].diff,null);
});
test('keep suppression separate from zero or caution',()=>{
  assert.equal(label('x'),'Suppressed');
  assert.equal(label([5,'E']),'5.0% E');
  assert.equal(value('F'),null);assert.equal(value(0),0);
  assert.equal(delta(change(5,'x')),'—');
  const points=trend(['1981-06'],data.records.Alberta['Other students'],0);
  assert.equal(points[0].diff,null);
});
test('download arbitrary province and group with all three indicators',()=>{
  const text=exportData(['2025-05'],[['Nova Scotia','Non-students']],data,first.captured);
  assert.equal(text.split('\r\n').length,4);
  assert.match(text,/Participation rate/);
});
