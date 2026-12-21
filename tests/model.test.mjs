import test from "node:test";
import assert from "node:assert/strict";
import {shift,change,display,monthRange,points,csvCell,rateReading} from "../web/model.mjs";
test("year boundaries, rates, missing values and counts",()=>{
  assert.equal(shift("2026-01",-1),"2025-12");
  assert.equal(change(5.4,5.8,0),"-0.4 pp");
  assert.equal(change(303200,293200,3),"+10,000");
  assert.equal(change(0,null,2),"Unavailable");
  assert.equal(display("x",4),"Suppressed");
  assert.equal(display(0,4),"0");
});
test("history ends at selected month, shows discontinuities and allows CSV quotation",()=>{
  assert.deepEqual(monthRange(["2026-01","2026-02","2026-03"],"2026-02",1),["2026-02"]);
  assert.equal(points([4,null,3],i=>i,v=>v),"M0.00 4.00  M2.00 3.00");
  assert.equal(csvCell('a"b'),'"a""b"');
});

test("interpretation distinguishes a percentage point from a percent",()=>{
  assert.equal(rateReading(5.4,5.8),"The unemployment rate fell by 0.4 percentage points, from 5.8% to 5.4%.");
  assert.equal(rateReading(6.3,6.3),"The unemployment rate held at 6.3%.");
  assert.equal(rateReading(5.4,null),"");
});

import {enrich} from "../web/model.mjs";
test("derived series retain negative growth, suppressed inputs and missing baselines",()=>{
  const data=enrich({"2024-01":[0,0,0,100,10,110,200],"2025-01":[0,0,0,90,20,110,220],
    "2025-02":[0,0,0,"x",0,0,0],"2026-02":[0,0,0,1,0,1,2]});
  assert.deepEqual(data["2025-01"].slice(7),[110,-10,0,10,-20]);
  assert.deepEqual(data["2026-02"].slice(8),["x",null,null,"x"]);
  assert.equal(data["2024-01"][8],null);
  assert.equal(display(-20,11),"-20.0 pp");
  assert.equal(change(-5,-10,8),"+5.0 pp");
});

import {nearestIndex,periodIndex} from "../web/model.mjs";
test("inspection follows the selected window and clamps to its first or last month",()=>{
  const months=["2025-08","2025-09","2025-10"];
  assert.equal(periodIndex(months,"2025-09"),1);
  assert.equal(periodIndex(months,"2025-07"),2);
  assert.equal(periodIndex(months,null),2);
  assert.equal(nearestIndex(-0.2,months.length),0);
  assert.equal(nearestIndex(0.46,months.length),1);
  assert.equal(nearestIndex(1.2,months.length),2);
  assert.equal(nearestIndex(0.8,1),0);
});
