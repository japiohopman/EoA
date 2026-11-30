import test from "node:test";
import assert from "node:assert/strict";
import { DeterministicCommandQueue } from "../src/core/commands/command-queue.js";
import { createFixedTickSimulation } from "../src/core/simulation/fixed-tick-simulation.js";

test("commands are drained in tick, player ID and sequence order", () => {
  const queue = new DeterministicCommandQueue();
  assert.equal(queue.enqueue({tick:2,playerId:2,sequence:1,command:{type:"Ping"}},0).accepted,true);
  assert.equal(queue.enqueue({tick:1,playerId:2,sequence:2,command:{type:"Move"}},0).accepted,true);
  assert.equal(queue.enqueue({tick:1,playerId:1,sequence:1,command:{type:"Move"}},0).accepted,true);
  assert.equal(queue.enqueue({tick:1,playerId:1,sequence:2,command:{type:"Stop"}},0).accepted,true);

  assert.deepEqual(queue.drainForTick(1).map(item=>[item.playerId,item.sequence]),[[1,1],[1,2],[2,2]]);
  assert.equal(queue.size,1);
  assert.deepEqual(queue.drainForTick(2).map(item=>item.command.type),["Ping"]);
});

test("commands must target a future tick and player sequences must increase", () => {
  const queue = new DeterministicCommandQueue();
  assert.equal(queue.enqueue({tick:0,playerId:1,sequence:1,command:{type:"Move"}},0).accepted,false);
  assert.equal(queue.enqueue({tick:1,playerId:1,sequence:1,command:{type:"Move"}},0).accepted,true);
  assert.equal(queue.enqueue({tick:2,playerId:1,sequence:1,command:{type:"Stop"}},0).accepted,false);
  assert.equal(queue.enqueue({tick:2,playerId:1,sequence:3,command:{type:"Stop"}},0).accepted,true);
});

test("commands are copied and frozen when accepted", () => {
  const queue = new DeterministicCommandQueue();
  const envelope = {tick:1,playerId:1,sequence:1,command:{type:"Move",destination:{x:4,y:5}}};
  const result = queue.enqueue(envelope,0);
  envelope.command.destination.x = 99;
  assert.equal(result.command.command.destination.x,4);
  assert.equal(Object.isFrozen(result.command.command.destination),true);
});

test("invalid non-JSON values and unsupported objects are rejected", () => {
  const queue = new DeterministicCommandQueue();
  assert.equal(queue.enqueue({tick:1,playerId:1,sequence:1,command:{type:"Move",x:Infinity}},0).accepted,false);
  assert.equal(queue.enqueue({tick:1,playerId:1,sequence:1,command:{type:"Move",x:undefined}},0).accepted,false);
  assert.equal(queue.enqueue({tick:1,playerId:1,sequence:1,command:"Move"},0).accepted,false);
});

test("a missed command tick is detected instead of silently applied late", () => {
  const queue = new DeterministicCommandQueue();
  queue.enqueue({tick:2,playerId:1,sequence:1,command:{type:"Move"}},0);
  assert.throws(()=>queue.drainForTick(3),/already passed/);
});

test("JSON command payloads preserve an own __proto__ key without changing prototypes",()=>{
 const queue=new DeterministicCommandQueue();
 const payload=JSON.parse('{"tick":1,"playerId":1,"sequence":1,"command":{"type":"Probe","__proto__":{"safe":true}}}');
 const accepted=queue.enqueue(payload,0);
 assert.equal(accepted.accepted,true);
 assert.equal(Object.hasOwn(accepted.command.command,"__proto__"),true);
 assert.equal(Object.getPrototypeOf(accepted.command.command),Object.prototype);

 const simulation=createFixedTickSimulation({initialState:{tick:0},commandQueue:queue,snapshot:state=>({tick:state.tick})});
 const command=simulation.getSnapshot().commandQueue.pending[0];
 assert.equal(Object.hasOwn(command.command,"__proto__"),true);
 assert.equal(command.command.__proto__.safe,true);
 assert.equal(Object.getPrototypeOf(command.command),Object.prototype);
});
