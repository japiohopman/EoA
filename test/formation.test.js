import test from "node:test";
import assert from "node:assert/strict";
import { createSelectionMovePlan } from "../src/formation.js";

const military=(id,x,y,subformation)=>({
 id,type:"spearman",team:"player",x,y,prototypeFormationSubformation:subformation
});
const villager=(id,x,y)=>({id,type:"villager",team:"player",x,y});

test("Line Formation places melee subformation in front of ranged subformation",()=>{
 const units=[
  military(1,4,4,3),
  military(2,5,4,2),
  military(3,6,4,3),
  military(4,4,5,2)
 ];
 const plan=createSelectionMovePlan(units,{x:10,y:9});
 assert.equal(plan.accepted,true);
 assert.equal(plan.formationType,"line");
 const positions=new Map(plan.assignments.map(a=>[a.unitId,a.destination]));
 // Front is toward the destination (south-east); the melee row is ahead.
 const center={x:20,y:20};
 const forward=plan.forward;
 const meleeDepth=plan.assignments.find(a=>a.unitId===2).offset.x*forward.x
  +plan.assignments.find(a=>a.unitId===2).offset.y*forward.y;
 const rangedDepth=plan.assignments.find(a=>a.unitId===1).offset.x*forward.x
  +plan.assignments.find(a=>a.unitId===1).offset.y*forward.y;
 assert.ok(meleeDepth>rangedDepth);
 assert.equal(new Set([...positions.values()].map(p=>p.x.toFixed(5)+","+p.y.toFixed(5))).size,4);
});

test("villagers stay out of the military formation and get independent distinct destinations",()=>{
 const units=[military(1,2,2,2),villager(2,3,2),villager(3,4,2),military(4,5,2,3)];
 const plan=createSelectionMovePlan(units,{x:20,y:20});
 assert.equal(plan.accepted,true);
 const individual=plan.assignments.filter(a=>a.role==="individual");
 assert.equal(individual.length,2);
 assert.equal(individual.every(a=>a.subformation===null),true);
 assert.notDeepEqual(individual[0].destination,individual[1].destination);
 const formed=plan.assignments.filter(a=>a.role==="formation");
 assert.equal(formed.length,2);
});

test("moves over 10 tiles use the narrow marching column",()=>{
 const plan=createSelectionMovePlan([
  military(1,1,1,2),military(2,2,1,3),military(3,3,1,2)
 ],{x:30,y:1});
 assert.equal(plan.formationType,"marching");
 assert.equal(new Set(plan.assignments.map(a=>a.destination.x.toFixed(5)+","+a.destination.y.toFixed(5))).size,3);
 const lateral=plan.assignments.map(a=>a.offset.x*plan.right.x+a.offset.y*plan.right.y);
 assert.ok(lateral.every(value=>Math.abs(value)<1e-8));
});

test("single unclassified unit moves to the clicked destination as an individual",()=>{
 const plan=createSelectionMovePlan([villager(1,4,4)],{x:8,y:9});
 assert.equal(plan.accepted,true);
 assert.equal(plan.formationType,null);
 assert.deepEqual(plan.assignments[0].destination,{x:8,y:9});
 assert.equal(plan.assignments[0].role,"individual");
});

test("complete formation is rejected if any slot would fall outside map bounds",()=>{
 const plan=createSelectionMovePlan([
  military(1,2,2,2),military(2,3,2,2),military(3,4,2,3)
 ],{x:63.8,y:63.8},{marchingThreshold:100});
 assert.equal(plan.accepted,false);
 assert.match(plan.reason,/beyond the playable map/);
});
