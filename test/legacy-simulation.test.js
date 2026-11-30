import test from "node:test";
import assert from "node:assert/strict";
import {
  applyLegacyPlayerCommand,
  createLegacySimulation,
  createLegacySimulationSnapshot,
  syncLegacyUnitStates
} from "../src/legacy-simulation.js";

function makeGame() {
  const game = {
    resources:{food:300,wood:200,gold:100,stone:100},
    enemyResources:{food:300,wood:200,gold:100,stone:100},
    units:[
      {id:1,type:"villager",x:2,y:2,hp:30,maxHp:30,team:"player",target:null,resource:null},
      {id:2,type:"villager",x:3,y:2,hp:30,maxHp:30,team:"player",target:null,resource:null},
      {id:3,type:"spearman",x:5,y:5,hp:55,maxHp:55,team:"enemy",target:null,resource:null}
    ],
    buildings:[{id:10,type:"town-center",x:2,y:3,hp:400,maxHp:400,team:"player"}],
    resourceNodes:[{id:30,type:"berries",x:1,y:1,amount:100}],
    nextId:20,time:0,status:"playing",aiTimer:0,aiPhase:0,populationLimit:5,
    setMoveTarget(id,x,y){const unit=this.units.find(item=>item.id===id);if(unit)unit.target={x,y};},
    update(dt){this.time+=dt;}
  };
  return game;
}

test("MoveUnits atomically applies one order to the complete owned selection",()=>{
 const game=makeGame();
 const result=applyLegacyPlayerCommand(game,{
  playerId:1,command:{type:"MoveUnits",unitIds:[2,1],destination:{x:8,y:9}}
 });
 assert.equal(result.accepted,true);
 assert.deepEqual(game.units[0].target,{x:8,y:9});
 assert.equal(game.units[0].activity,"Moving");
 assert.deepEqual(game.units[0].order,{type:"Move",destination:{x:8,y:9}});
 assert.equal(game.units[1].activity,"Moving");
});

test("MoveUnits rejects a mixed-owned group without partially mutating it",()=>{
 const game=makeGame();
 const result=applyLegacyPlayerCommand(game,{
  playerId:1,command:{type:"MoveUnits",unitIds:[1,3],destination:{x:8,y:9}}
 });
 assert.equal(result.accepted,false);
 assert.equal(game.units[0].target,null);
 assert.equal(game.units[2].target,null);
});

test("MoveUnits rejects destinations outside the logical map",()=>{
 const game=makeGame();
 const result=applyLegacyPlayerCommand(game,{
  playerId:1,command:{type:"MoveUnits",unitIds:[1],destination:{x:64,y:9}}
 });
 assert.equal(result.accepted,false);
 assert.equal(game.units[0].target,null);
});

test("StopUnits clears movement and gathering intent for the complete selection",()=>{
 const game=makeGame();
 game.units[0].target={x:7,y:8};
 game.units[0].resource="berries";
 game.units[0].activity="Moving";
 const result=applyLegacyPlayerCommand(game,{
  playerId:1,command:{type:"StopUnits",unitIds:[1]}
 });
 assert.equal(result.accepted,true);
 assert.equal(game.units[0].target,null);
 assert.equal(game.units[0].resource,null);
 assert.equal(game.units[0].activity,"Idle");
 assert.equal(game.units[0].order,null);
});

test("legacy adapter advances gameplay only in fixed steps and exposes a stable authoritative snapshot",()=>{
 const game=makeGame();
 const simulation=createLegacySimulation(game);
 const result=simulation.enqueuePlayerCommand("MoveUnits",{unitIds:[1],destination:{x:8,y:8}});
 assert.equal(result.accepted,true);
 assert.equal(simulation.tick,0);
 simulation.step();
 assert.equal(simulation.tick,1);
 assert.equal(game.time,0.05);
 assert.equal(game.units[0].activity,"Moving");
 const snapshot=simulation.getSnapshot();
 assert.equal(snapshot.tick,1);
 assert.equal(snapshot.units[0].activity,"Moving");
 assert.equal(simulation.getStateHash(),simulation.getStateHash());
});

test("presentation-only selected IDs are not included in the authoritative snapshot",()=>{
 const game=makeGame();
 const snapshot=createLegacySimulationSnapshot(game,0);
 game.selected=[1,2];
 assert.deepEqual(snapshot,createLegacySimulationSnapshot(game,0));
});

test("resource assignments are represented as separate order and activity fields",()=>{
 const game=makeGame();
 game.units[0].resource="berries";
 game.units[0].target={x:1,y:1};
 syncLegacyUnitStates(game);
 assert.equal(game.units[0].order.type,"Gather");
 assert.equal(game.units[0].activity,"Moving");
});

test("authoritative snapshot includes the fixed-tick and world configuration",()=>{
 const game=makeGame();
 const simulation=createLegacySimulation(game,{tickRate:20,mapSize:64});
 assert.deepEqual(simulation.getSnapshot().configuration,{tickRate:20,mapSize:64});
});
