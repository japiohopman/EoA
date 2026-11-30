import test from "node:test";
import assert from "node:assert/strict";
import { createFixedTickSimulation } from "../src/core/simulation/fixed-tick-simulation.js";
import { hashAuthoritativeState } from "../src/core/simulation/state-hash.js";

function createCounterSimulation() {
  const trace = [];
  const simulation = createFixedTickSimulation({
    initialState: { tick: 0, value: 0 },
    applyCommand: (state, envelope) => {
      if (envelope.command.type !== "Add") return { accepted:false, reason:"Unsupported command." };
      state.value += envelope.command.amount;
      trace.push([envelope.tick,envelope.playerId,envelope.sequence]);
      return { accepted:true };
    },
    systems: [(state) => { state.value += 1; }],
    snapshot: (state) => ({ tick:state.tick, value:state.value })
  });
  return {simulation,trace};
}

test("fixed simulation advances exactly one numbered tick per step",()=>{
 const {simulation}=createCounterSimulation();
 assert.equal(simulation.tick,0);
 assert.equal(simulation.step().tick,1);
 assert.equal(simulation.step().tick,2);
 assert.equal(simulation.getSnapshot().tick,2);
});

test("commands run on their target tick before the tick systems",()=>{
 const {simulation}=createCounterSimulation();
 simulation.enqueue({tick:1,playerId:1,sequence:1,command:{type:"Add",amount:4}});
 const result=simulation.step();
 assert.equal(result.commandResults[0].accepted,true);
 assert.equal(simulation.getSnapshot().value,5);
});

test("unsupported commands return a deterministic rejection without a system bypass",()=>{
 const {simulation}=createCounterSimulation();
 simulation.enqueue({tick:1,playerId:1,sequence:1,command:{type:"Bad"}});
 const result=simulation.step();
 assert.equal(result.commandResults[0].accepted,false);
 assert.equal(result.commandResults[0].reason,"Unsupported command.");
 assert.equal(simulation.getSnapshot().value,1);
});

test("same seedless state and ordered command stream produce the same checksum",()=>{
 const run=()=>{
  const {simulation}=createCounterSimulation();
  simulation.enqueue({tick:1,playerId:1,sequence:1,command:{type:"Add",amount:7}});
  simulation.enqueue({tick:3,playerId:1,sequence:2,command:{type:"Add",amount:2}});
  for(let i=0;i<5;i++) simulation.step();
  return hashAuthoritativeState(simulation.getSnapshot());
 };
 assert.equal(run(),run());
});

test("state checksum is independent of object key insertion order",()=>{
 assert.equal(hashAuthoritativeState({tick:1,value:2}),hashAuthoritativeState({value:2,tick:1}));
 assert.notEqual(hashAuthoritativeState({tick:1,value:2}),hashAuthoritativeState({tick:2,value:2}));
});

test("snapshot data is detached and immutable",()=>{
 const {simulation}=createCounterSimulation();
 const snapshot=simulation.getSnapshot();
 assert.equal(Object.isFrozen(snapshot),true);
 assert.throws(()=>{snapshot.value=99;},TypeError);
 assert.equal(simulation.getSnapshot().value,0);
});

test("authoritative snapshot includes pending commands and per-player sequence state",()=>{
 const {simulation}=createCounterSimulation();
 const before=simulation.getSnapshot();
 assert.deepEqual(before.commandQueue,{pending:[],lastSequenceByPlayer:[]});
 simulation.enqueue({tick:2,playerId:1,sequence:1,command:{type:"Add",amount:3}});
 const after=simulation.getSnapshot();
 assert.equal(after.commandQueue.pending.length,1);
 assert.deepEqual(after.commandQueue.lastSequenceByPlayer,[[1,1]]);
 assert.notEqual(hashAuthoritativeState(before),hashAuthoritativeState(after));
});
