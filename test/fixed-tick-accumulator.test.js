import test from "node:test";
import assert from "node:assert/strict";
import { createFixedTickAccumulator } from "../src/client/fixed-tick-accumulator.js";

function runSchedule(frameTimes) {
  let ticks = 0;
  const clock = createFixedTickAccumulator(() => { ticks += 1; }, {tickRate:20});
  for (const elapsed of frameTimes) clock.advance(elapsed);
  return {ticks,alpha:clock.alpha};
}

test("different render schedules advance the same number of fixed simulation ticks",()=>{
 const tenMillisecondFrames=Array(100).fill(10);
 const fiftyMillisecondFrames=Array(20).fill(50);
 assert.equal(runSchedule(tenMillisecondFrames).ticks,20);
 assert.equal(runSchedule(fiftyMillisecondFrames).ticks,20);
 assert.equal(runSchedule(tenMillisecondFrames).ticks,runSchedule(fiftyMillisecondFrames).ticks);
});

test("long frame deltas are capped and catch-up work has a hard per-frame limit",()=>{
 let ticks=0;
 const clock=createFixedTickAccumulator(()=>{ticks+=1;},{tickRate:20,maxFrameDeltaMs:250,maxTicksPerFrame:5});
 assert.equal(clock.advance(1000),5);
 assert.equal(ticks,5);
 assert.equal(clock.alpha,0);
});

test("negative and non-finite frame times are rejected",()=>{
 const clock=createFixedTickAccumulator(()=>{});
 assert.throws(()=>clock.advance(-1),/finite non-negative/);
 assert.throws(()=>clock.advance(Infinity),/finite non-negative/);
});
