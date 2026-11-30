import test from "node:test";
import assert from "node:assert/strict";
import { SimGame, UNIT_MOVE_SPEED } from "../src/game.js";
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
      {id:3,type:"spearman",x:5,y:5,hp:55,maxHp:55,team:"enemy",target:null,resource:null},
      {id:4,type:"spearman",x:4,y:4,hp:55,maxHp:55,team:"player",target:null,resource:null}
    ],
    buildings:[{id:10,type:"town-center",x:2,y:3,hp:400,maxHp:400,team:"player"}],
    resourceNodes:[{id:30,type:"berries",x:1,y:1,amount:100}],
    nextId:20,time:0,status:"playing",aiTimer:0,aiPhase:0,populationLimit:5,
    setMoveTarget(id,x,y){const unit=this.units.find(item=>item.id===id);if(unit)unit.target={x,y};},
    update(dt){
      this.time+=dt;
      for(const unit of this.units){
        if(!unit.target||unit.hp<=0) continue;
        const dx=unit.target.x-unit.x,dy=unit.target.y-unit.y;
        const distance=Math.hypot(dx,dy);
        if(distance<0.08) unit.target=null;
        else {
          const step=Math.min(UNIT_MOVE_SPEED*dt,distance);
          unit.x+=dx/distance*step;
          unit.y+=dy/distance*step;
        }
      }
    }
  };
  return game;
}

test("MoveUnits atomically applies one order to the complete owned selection",()=>{
 const game=makeGame();
 const result=applyLegacyPlayerCommand(game,{
  playerId:1,command:{type:"MoveUnits",unitIds:[2,1],destination:{x:8,y:9}}
 });
 assert.equal(result.accepted,true);
 assert.notDeepEqual(game.units[0].target,game.units[1].target);
 assert.equal(game.units[0].activity,"Moving");
 assert.equal(game.units[1].activity,"Moving");
 assert.notDeepEqual(game.units[0].order.destination,game.units[1].order.destination);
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

test("AttackUnits rejects villagers and non-enemy targets without partial mutation",()=>{
 const game=makeGame();
 const villagerResult=applyLegacyPlayerCommand(game,{
  playerId:1,command:{type:"AttackUnits",unitIds:[1],targetId:3}
 });
 assert.equal(villagerResult.accepted,false);
 assert.equal(game.units[0].attackTargetId,undefined);
 const friendlyResult=applyLegacyPlayerCommand(game,{
  playerId:1,command:{type:"AttackUnits",unitIds:[2],targetId:1}
 });
 assert.equal(friendlyResult.accepted,false);
});

test("AttackUnits accepts a player Sword unit and creates a tick-based Attack order",()=>{
 const game=makeGame();
 const result=applyLegacyPlayerCommand(game,{
  playerId:1,command:{type:"AttackUnits",unitIds:[4],targetId:3}
 });
 assert.equal(result.accepted,true);
 assert.equal(game.units[3].attackTargetId,3);
 assert.deepEqual(game.units[3].order,{type:"Attack",targetId:3});
 assert.equal(game.units[3].activity,"Moving");
});

test("manual prototype attack moves into range, plays Attacking and deals its first hit",()=>{
 const game=makeGame();
 const simulation=createLegacySimulation(game,{tickRate:20,mapSize:64});
 const target=game.units.find(unit=>unit.id===3);
 const attacker=game.units.find(unit=>unit.id===4);
 const startingHp=target.hp;
 assert.equal(simulation.enqueuePlayerCommand("AttackUnits",{unitIds:[4],targetId:3}).accepted,true);
 let sawAttacking=false;
 for(let i=0;i<200;i++){
  simulation.step();
  sawAttacking ||= attacker.activity==="Attacking";
  if(target.hp<startingHp) break;
 }
 assert.ok(target.hp<startingHp);
 assert.equal(sawAttacking,true);
 assert.equal(attacker.lifeState,"Alive");
});

test("attack approach keeps facing along actual movement until the unit can attack",()=>{
 const game=new SimGame({aiEnabled:false,ambientCombatEnabled:false});
 const attacker=game.units.find(unit=>unit.id===3);
 const target=game.units.find(unit=>unit.id===5);
 attacker.facing={x:-1,y:0};
 attacker.attackTargetId=target.id;
 attacker.attackApproach={x:8,y:9};
 attacker.target={x:8,y:9};
 const simulation=createLegacySimulation(game,{tickRate:20,mapSize:64});
 simulation.step();
 assert.equal(attacker.activity,"Moving");
 assert.ok(attacker.facing.x > 0);
 assert.ok(Math.abs(attacker.facing.y) < 1e-10);
});

test("manual attack transitions a defeated target to Dying, then removes it after 50 ticks",()=>{
 const game=makeGame();
 game.units.find(unit=>unit.id===3).hp=12;
 const simulation=createLegacySimulation(game,{tickRate:20,mapSize:64});
 assert.equal(simulation.enqueuePlayerCommand("AttackUnits",{unitIds:[4],targetId:3}).accepted,true);
 for(let i=0;i<60;i++) simulation.step();
 const target=game.units.find(unit=>unit.id===3);
 assert.ok(target);
 assert.equal(target.lifeState,"Dying");
 assert.ok(Number.isSafeInteger(target.deathStartedTick));
 for(let i=0;i<50;i++) simulation.step();
 assert.equal(game.units.some(unit=>unit.id===3),false);
});

test("sandbox constructor options do not change the default legacy AI/combat settings",()=>{
 const legacyMode=new SimGame();
 const sandbox=new SimGame({aiEnabled:false,ambientCombatEnabled:false});
 assert.equal(legacyMode.aiEnabled,true);
 assert.equal(legacyMode.ambientCombatEnabled,true);
 assert.equal(sandbox.aiEnabled,false);
 assert.equal(sandbox.ambientCombatEnabled,false);
});

test("a new move order cancels attack state and returns to Idle at its destination",()=>{
 const game=makeGame();
 const simulation=createLegacySimulation(game,{tickRate:20,mapSize:64});
 const attacker=game.units.find(unit=>unit.id===4);
 assert.equal(simulation.enqueuePlayerCommand("AttackUnits",{unitIds:[4],targetId:3}).accepted,true);
 simulation.step();
 assert.equal(attacker.activity,"Moving");
 assert.ok(attacker.attackTargetId);
 assert.equal(simulation.enqueuePlayerCommand("MoveUnits",{unitIds:[4],destination:{x:8,y:4}}).accepted,true);
 simulation.step();
 assert.equal(attacker.attackTargetId,null);
 assert.equal(attacker.attackApproach,null);
 assert.equal(attacker.activity,"Moving");
 for(let i=0;i<205;i++) simulation.step();
 assert.equal(attacker.target,null);
 assert.equal(attacker.activity,"Idle");
 assert.equal(attacker.lifeState,"Alive");
 assert.equal(attacker.attackStartedTick,null);
});

test("the browser test lineup can issue a Bow attack with the existing Bow attack sheet",()=>{
 const game=new SimGame({aiEnabled:false,ambientCombatEnabled:false});
 const bowUnit=game.units.find(unit=>unit.team==="player"&&unit.prototypeVisualFamily==="Bow");
 const target=game.units.find(unit=>unit.team==="enemy"&&unit.prototypeVisualFamily==="Bow");
 assert.ok(bowUnit);
 assert.ok(target);
 const startingHp=target.hp;
 const simulation=createLegacySimulation(game,{tickRate:20,mapSize:64});
 assert.equal(simulation.enqueuePlayerCommand("AttackUnits",{unitIds:[bowUnit.id],targetId:target.id}).accepted,true);
 let sawAttacking=false;
 for(let i=0;i<400;i++){
  simulation.step();
  sawAttacking ||= bowUnit.activity==="Attacking";
  if(target.hp<startingHp) break;
 }
 assert.ok(target.hp<startingHp);
 assert.equal(sawAttacking,true);
 assert.ok(Number.isSafeInteger(bowUnit.attackStartedTick));
});

test("a mixed selection creates a military line formation while Villagers move independently",()=>{
 const game=new SimGame({aiEnabled:false,ambientCombatEnabled:false});
 const villager=game.units.find(unit=>unit.id===1);
 const sword=game.units.find(unit=>unit.id===3);
 const bow=game.units.find(unit=>unit.id===6);
 const simulation=createLegacySimulation(game,{tickRate:20,mapSize:64});
 const result=simulation.enqueuePlayerCommand("MoveUnits",{
  unitIds:[villager.id,sword.id,bow.id],destination:{x:14,y:14}
 });
 assert.equal(result.accepted,true);
 simulation.step();
 assert.equal(sword.formationMove.type,"line");
 assert.equal(bow.formationMove.type,"line");
 assert.equal(villager.formationMove,null);
 assert.notDeepEqual(villager.target,{x:14,y:14});
 assert.deepEqual(sword.order.formationType,"line");
 assert.equal(bow.order.formationType,"line");
});

test("formed units assemble first, then travel as one rigid line and arrive on the same tick",()=>{
 const game=new SimGame({aiEnabled:false,ambientCombatEnabled:false});
 const sword=game.units.find(unit=>unit.id===3);
 const bow=game.units.find(unit=>unit.id===6);
 const simulation=createLegacySimulation(game,{tickRate:20,mapSize:64});
 assert.equal(simulation.enqueuePlayerCommand("MoveUnits",{
  unitIds:[sword.id,bow.id],destination:{x:16,y:16}
 }).accepted,true);
 const initialX=sword.x, initialY=sword.y;
 simulation.step();
 assert.equal(sword.formationMove.phase,"assemble");
 const formationId=sword.formationMove.id;
 assert.equal(bow.formationMove.id,formationId);
 const maxAssembly=Math.max(sword.formationMove.totalTicks,bow.formationMove.totalTicks);
 for(let i=1;i<maxAssembly;i++) simulation.step();
 assert.equal(sword.formationMove.phase,"travel");
 assert.equal(bow.formationMove.phase,"travel");
 const initialSeparation=Math.hypot(bow.x-sword.x,bow.y-sword.y);
 assert.ok(initialSeparation>0.5);
 const travelTicks=sword.formationMove.travelTicks;
 let swordArrivalTick=null;
 let bowArrivalTick=null;
 for(let i=0;i<travelTicks;i++){
  simulation.step();
  if(!sword.formationMove&&swordArrivalTick===null) swordArrivalTick=i+1;
  if(!bow.formationMove&&bowArrivalTick===null) bowArrivalTick=i+1;
 }
 assert.equal(swordArrivalTick,bowArrivalTick);
 assert.equal(sword.formationMove,null);
 assert.equal(bow.formationMove,null);
 assert.ok(Math.hypot(sword.x-bow.x,bow.y-sword.y)>0.5);
 assert.ok(Math.hypot(sword.x-16,sword.y-16)<2);
 assert.ok(Math.hypot(sword.x-initialX,sword.y-initialY)>1);
});

test("Marching formation is selected for destinations beyond 10 tiles",()=>{
 const game=new SimGame({aiEnabled:false,ambientCombatEnabled:false});
 const simulation=createLegacySimulation(game,{tickRate:20,mapSize:64});
 const sword=game.units.find(unit=>unit.id===3);
 const bow=game.units.find(unit=>unit.id===6);
 const result=applyLegacyPlayerCommand(game,{
  playerId:1,sequence:99,command:{type:"MoveUnits",unitIds:[sword.id,bow.id],destination:{x:35,y:35}}
 });
 assert.equal(result.accepted,true);
 assert.equal(sword.formationMove.type,"marching");
 assert.equal(bow.formationMove.type,"marching");
});

test("group attack assigns different approach positions around a shared target",()=>{
 const game=new SimGame({aiEnabled:false,ambientCombatEnabled:false});
 const result=applyLegacyPlayerCommand(game,{
  playerId:1,command:{type:"AttackUnits",unitIds:[3,6],targetId:4}
 });
 assert.equal(result.accepted,true);
 assert.notDeepEqual(game.units.find(unit=>unit.id===3).attackApproach,
  game.units.find(unit=>unit.id===6).attackApproach);
});

test("training spawn search rejects occupied unit positions",()=>{
 const game=new SimGame({aiEnabled:false,ambientCombatEnabled:false});
 const first=game.train("villager");
 const second=game.train("villager");
 const third=game.train("villager");
 const positions=[first,second,third].map(unit=>`${unit.x.toFixed(2)},${unit.y.toFixed(2)}`);
 assert.equal(new Set(positions).size,3);
});
