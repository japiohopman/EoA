import test from "node:test";
import assert from "node:assert/strict";
import { createFixedTickAccumulator } from "../src/client/fixed-tick-accumulator.js";
import { createFixedTickSimulation } from "../src/core/simulation/fixed-tick-simulation.js";
import { hashAuthoritativeState } from "../src/core/simulation/state-hash.js";

function runSchedule(frameTimes) {
  const simulation = createFixedTickSimulation({
    initialState: { tick: 0, score: 0 },
    systems: [(state, tick) => { state.score += tick; }],
    snapshot: (state) => ({ tick: state.tick, score: state.score })
  });
  const clock = createFixedTickAccumulator(() => simulation.step(), {tickRate:20});
  for (const elapsed of frameTimes) clock.advance(elapsed);
  const snapshot = simulation.getSnapshot();
  return {ticks:snapshot.tick,hash:hashAuthoritativeState(snapshot),alpha:clock.alpha};
}

test("different render schedules produce the same fixed-tick state and checksum",()=>{
 const tenMillisecondFrames=Array(100).fill(10);
 const fiftyMillisecondFrames=Array(20).fill(50);
 const faster=runSchedule(tenMillisecondFrames);
 const slower=runSchedule(fiftyMillisecondFrames);
 assert.equal(faster.ticks,20);
 assert.equal(slower.ticks,20);
 assert.equal(faster.hash,slower.hash);
 assert.equal(faster.alpha,slower.alpha);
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
