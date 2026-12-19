import test from "node:test";
import assert from "node:assert/strict";
import { SimGame, UNIT_MOVE_SPEED } from "../src/game.js";
import { FIRST_MATCH_SCENARIO } from "../src/content/scenarios/first-match.js";
import { RESOURCE_CARRY_CAPACITY, RESOURCE_GATHERING_DEFINITIONS } from "../src/content/resource-definitions.js";
import {
  applyLegacyPlayerCommand,
  createLegacySimulation,
  createLegacySimulationSnapshot,
  processPrototypeAttacks,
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
    buildings:[{id:10,type:"town-center",x:20,y:20,hp:400,maxHp:400,team:"player"}],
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

test("fixed-tick resource tasks expose separate order, task, inventory and activity fields",()=>{
 const game=makeGame();
 game.units[0].resourceTask={
  nodeId:30,resourceType:"food",state:"MovingToResource",dropOffId:null,blockedReason:null
 };
 game.units[0].inventory={resourceType:null,amount:0,capacity:10};
 game.units[0].target={x:1,y:1};
 syncLegacyUnitStates(game);
 assert.equal(game.units[0].order.type,"Gather");
 assert.equal(game.units[0].order.taskState,"MovingToResource");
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

test("a Bow/Sword unit immediately counterattacks when targeted and cancels its old movement order",()=>{
 const game=makeGame();
 const enemySword=game.units.find(unit=>unit.id===3);
 const playerSword=game.units.find(unit=>unit.id===4);
 playerSword.target={x:12,y:4};
 playerSword.order={type:"Move",destination:{x:12,y:4}};
 playerSword.activity="Moving";

 const result=applyLegacyPlayerCommand(game,{
  playerId:2,command:{type:"AttackUnits",unitIds:[enemySword.id],targetId:playerSword.id}
 });

 assert.equal(result.accepted,true);
 assert.equal(enemySword.attackTargetId,playerSword.id);
 assert.equal(playerSword.attackTargetId,enemySword.id);
 assert.equal(playerSword.attackTargetBuildingId,null);
 assert.equal(playerSword.target,null);
 assert.deepEqual(playerSword.order,{type:"Attack",targetId:enemySword.id});
 assert.equal(playerSword.activity,"Moving");
});

test("an attacked Bow unit also cancels a stale Move order and retaliates",()=>{
 const game=makeGame();
 const enemySword=game.units.find(unit=>unit.id===3);
 const playerBow=game.units.find(unit=>unit.id===4);
 playerBow.prototypeVisualFamily="Bow";
 playerBow.target={x:12,y:4};
 playerBow.order={type:"Move",destination:{x:12,y:4}};
 playerBow.activity="Moving";

 const result=applyLegacyPlayerCommand(game,{
  playerId:2,command:{type:"AttackUnits",unitIds:[enemySword.id],targetId:playerBow.id}
 });

 assert.equal(result.accepted,true);
 assert.equal(playerBow.attackTargetId,enemySword.id);
 assert.equal(playerBow.target,null);
 assert.deepEqual(playerBow.order,{type:"Attack",targetId:enemySword.id});
});

test("an attacked Villager does not counterattack the enemy combat unit",()=>{
 const game=makeGame();
 const enemySword=game.units.find(unit=>unit.id===3);
 const villager=game.units.find(unit=>unit.id===1);
 villager.target={x:1,y:2};
 villager.order={type:"Move",destination:{x:1,y:2}};
 villager.activity="Moving";

 const result=applyLegacyPlayerCommand(game,{
  playerId:2,command:{type:"AttackUnits",unitIds:[enemySword.id],targetId:villager.id}
 });

 assert.equal(result.accepted,true);
 assert.equal(enemySword.attackTargetId,villager.id);
 assert.equal(villager.attackTargetId,undefined);
 assert.equal(villager.target.x,1);
 assert.deepEqual(villager.order,{type:"Move",destination:{x:1,y:2}});
});

test("a combat unit keeps its existing valid attack order when a second enemy targets it",()=>{
 const game=makeGame();
 const defender=game.units.find(unit=>unit.id===4);
 const originalTarget=game.units.find(unit=>unit.id===3);
 const newAttacker={id:5,type:"spearman",prototypeVisualFamily:"Bow",x:6,y:6,
  hp:55,maxHp:55,team:"enemy",target:null,resource:null};
 game.units.push(newAttacker);
 const existing=applyLegacyPlayerCommand(game,{
  playerId:1,command:{type:"AttackUnits",unitIds:[defender.id],targetId:originalTarget.id}
 });
 assert.equal(existing.accepted,true);

 const incoming=applyLegacyPlayerCommand(game,{
  playerId:2,command:{type:"AttackUnits",unitIds:[newAttacker.id],targetId:defender.id}
 });
 assert.equal(incoming.accepted,true);
 assert.equal(defender.attackTargetId,originalTarget.id);
});

test("manual prototype attack and automatic retaliation both reach range and deal damage",()=>{
 const game=makeGame();
 const simulation=createLegacySimulation(game,{tickRate:20,mapSize:64});
 const target=game.units.find(unit=>unit.id===3);
 const attacker=game.units.find(unit=>unit.id===4);
 const targetStartingHp=target.hp;
 const attackerStartingHp=attacker.hp;
 assert.equal(simulation.enqueuePlayerCommand("AttackUnits",{unitIds:[4],targetId:3}).accepted,true);
 let sawAttacking=false;
 for(let i=0;i<200;i++){
  simulation.step();
  sawAttacking ||= attacker.activity==="Attacking";
  if(target.hp<targetStartingHp&&attacker.hp<attackerStartingHp) break;
 }
 assert.ok(target.hp<targetStartingHp);
 assert.ok(attacker.hp<attackerStartingHp);
 assert.equal(sawAttacking,true);
 assert.equal(attacker.lifeState,"Alive");
});
test("attack approach keeps facing along actual movement until the unit can attack",()=>{
 const game=new SimGame({aiEnabled:false,ambientCombatEnabled:false});
 const attacker=game.units.find(unit=>unit.id===3);
 const target=game.units.find(unit=>unit.id===5);
 attacker.facing={x:-1,y:0};
 attacker.attackTargetId=target.id;
 attacker.attackApproach={x:15,y:10};
 attacker.target={x:15,y:10};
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
  unitIds:[villager.id,sword.id,bow.id],destination:{x:18,y:14}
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

test("queued Villagers spawn at distinct positions after sequential production time",()=>{
 const game=new SimGame({aiEnabled:false,ambientCombatEnabled:false});
 const startingCount=game.units.length;
 assert.ok(game.train("villager"));
 assert.ok(game.train("villager"));
 assert.ok(game.train("villager"));
 assert.equal(game.units.length,startingCount);
 game.update(51);
 const produced=game.units.filter(unit=>unit.type==="villager"&&unit.team==="player").slice(-3);
 const positions=produced.map(unit=>`${unit.x.toFixed(2)},${unit.y.toFixed(2)}`);
 assert.equal(produced.length,3);
 assert.equal(new Set(positions).size,3);
});

function makeResourceGame() {
 const game=new SimGame({aiEnabled:false,ambientCombatEnabled:false});
 game.units=[
  {id:1,type:"villager",x:7,y:10,hp:30,maxHp:30,team:"player",target:null,resource:null}
 ];
 game.buildings=[
  {id:10,type:"town-center",x:10,y:10,hp:400,maxHp:400,team:"player"},
  {id:11,type:"town-center",x:60,y:60,hp:400,maxHp:400,team:"enemy"}
 ];
 game.resourceNodes=[
  {id:30,type:"berries",x:6,y:7,amount:80,maxAmount:80},
  {id:31,type:"tree",x:14,y:4,amount:80,maxAmount:80},
  {id:32,type:"gold",x:4,y:14,amount:80,maxAmount:80},
  {id:33,type:"stone",x:14,y:13,amount:80,maxAmount:80}
 ];
 game.resources={food:100,wood:100,gold:100,stone:100};
 game.enemyResources={food:0,wood:0,gold:0,stone:0};
 return game;
}

test("GatherResources is queued and does not change stockpile before a deposit",()=>{
 const game=makeResourceGame();
 const simulation=createLegacySimulation(game,{tickRate:20,mapSize:64});
 const before=game.resources.food;
 const result=simulation.enqueuePlayerCommand("GatherResources",{unitIds:[1],nodeId:30});
 assert.equal(result.accepted,true);
 assert.equal(game.units[0].resourceTask,undefined);
 const tick=simulation.step();
 assert.equal(tick.commandResults[0].accepted,true);
 assert.equal(game.units[0].resourceTask.state,"MovingToResource");
 assert.equal(game.resources.food,before);
});


test("each resource uses its own fixed-tick work rate and a full carry takes meaningful time", () => {
  const cases = [
    { type: "berries", resourceType: "food" },
    { type: "tree", resourceType: "wood" },
    { type: "gold", resourceType: "gold" },
    { type: "stone", resourceType: "stone" }
  ];

  for (const resourceCase of cases) {
    const game = makeResourceGame();
    const villager = game.units[0];
    const node = game.resourceNodes.find((candidate) => candidate.type === resourceCase.type);
    villager.x = node.x;
    villager.y = node.y + 1;
    if (resourceCase.resourceType === "gold" || resourceCase.resourceType === "stone") {
      game.buildings.push({
        id: 40,
        type: "mining-camp",
        x: 22,
        y: 22,
        hp: 200,
        maxHp: 200,
        team: "player",
        construction: null
      });
    }

    const definition = RESOURCE_GATHERING_DEFINITIONS[resourceCase.resourceType];
    const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
    assert.equal(simulation.enqueuePlayerCommand("GatherResources", {
      unitIds: [villager.id],
      nodeId: node.id
    }).accepted, true);

    let gatherTicks = 0;
    while ((villager.inventory?.amount ?? 0) < RESOURCE_CARRY_CAPACITY - 1e-8 && gatherTicks < 800) {
      simulation.step();
      gatherTicks += 1;
    }

    const expectedTicks = Math.ceil(RESOURCE_CARRY_CAPACITY / (definition.gatherRatePerSecond / 20) - 1e-9);
    assert.ok(Math.abs(villager.inventory.amount - RESOURCE_CARRY_CAPACITY) < 1e-8,
      resourceCase.resourceType + " reaches one full load");
    assert.equal(gatherTicks, expectedTicks,
      resourceCase.resourceType + " is gathered over its declared fixed-tick work duration");
    assert.ok(gatherTicks >= 250,
      resourceCase.resourceType + " cannot be gathered almost instantly");
    assert.equal(villager.resourceTask.state, "Returning");
    assert.ok(Math.abs(node.amount - (80 - RESOURCE_CARRY_CAPACITY)) < 1e-8);
  }
});

test("Villager gathers into carried inventory and deposits exactly once at the Town Center",()=>{
 const game=makeResourceGame();
 const simulation=createLegacySimulation(game,{tickRate:20,mapSize:64});
 const before=game.resources.food;
 assert.equal(simulation.enqueuePlayerCommand("GatherResources",{unitIds:[1],nodeId:30}).accepted,true);

 let sawCargo=false;
 let sawStockpileUnchangedWhileCarrying=false;
 let deposited=false;
 for(let tick=0;tick<600;tick++){
  simulation.step();
  const villager=game.units.find(unit=>unit.id===1);
  if(villager?.inventory?.amount>0){
   sawCargo=true;
   if(game.resources.food===before) sawStockpileUnchangedWhileCarrying=true;
  }
  if(game.resources.food>before){deposited=true;break;}
 }
 assert.equal(sawCargo,true, JSON.stringify({ villager: game.units[0], berries: game.resourceNodes.find(node => node.id === 30), food: game.resources.food }));
 assert.equal(sawStockpileUnchangedWhileCarrying,true);
 assert.equal(deposited,true);
 assert.ok(Math.abs(game.resources.food-before-10)<1e-8);
 assert.equal(game.units[0].inventory.amount,0);
 assert.equal(game.units[0].inventory.resourceType,null);
});

test("Gold and Stone commands require a player Mining Camp",()=>{
 const game=makeResourceGame();
 const simulation=createLegacySimulation(game,{tickRate:20,mapSize:64});
 assert.equal(simulation.enqueuePlayerCommand("GatherResources",{unitIds:[1],nodeId:32}).accepted,true);
 const rejected=simulation.step().commandResults[0];
 assert.equal(rejected.accepted,false);
 assert.match(rejected.reason,/Mining Camp/);
 assert.equal(game.units[0].resourceTask,undefined);

 game.buildings.push({id:40,type:"mining-camp",x:15,y:15,hp:200,maxHp:200,team:"player"});
 assert.equal(simulation.enqueuePlayerCommand("GatherResources",{unitIds:[1],nodeId:32}).accepted,true);
 assert.equal(simulation.step().commandResults[0].accepted,true);
 assert.equal(game.units[0].resourceTask.state,"MovingToResource");
});

test("Stop preserves cargo; a new resource order deposits that cargo before retasking",()=>{
 const game=makeResourceGame();
 const simulation=createLegacySimulation(game,{tickRate:20,mapSize:64});
 const villager=game.units[0];
 const foodBefore=game.resources.food;
 const woodBefore=game.resources.wood;

 assert.equal(simulation.enqueuePlayerCommand("GatherResources",{unitIds:[1],nodeId:30}).accepted,true);
 simulation.step();
 for(let tick=0;tick<250 && !(villager.inventory?.amount>0);tick++) simulation.step();
 assert.ok(villager.inventory.amount>0);
 const carried=villager.inventory.amount;

 assert.equal(simulation.enqueuePlayerCommand("StopUnits",{unitIds:[1]}).accepted,true);
 simulation.step();
 assert.equal(villager.resourceTask,null);
 assert.equal(villager.inventory.amount,carried);
 assert.equal(game.resources.food,foodBefore);

 assert.equal(simulation.enqueuePlayerCommand("GatherResources",{unitIds:[1],nodeId:31}).accepted,true);
 simulation.step();
 assert.ok(["Returning", "MovingToResource"].includes(villager.resourceTask.state));
 for(let tick=0;tick<400 && game.resources.food===foodBefore;tick++) simulation.step();
 assert.ok(Math.abs(game.resources.food-foodBefore-carried)<1e-8);
 assert.equal(game.resources.wood,woodBefore);
 assert.equal(villager.inventory.amount,0);
 assert.equal(villager.resourceTask.state,"MovingToResource");
});

test("multi-selected Villagers reserve distinct adjacent resource work positions",()=>{
 const game=makeResourceGame();
 game.units.push({id:2,type:"villager",x:7,y:9,hp:30,maxHp:30,team:"player",target:null,resource:null});
 const simulation=createLegacySimulation(game,{tickRate:20,mapSize:64});
 assert.equal(simulation.enqueuePlayerCommand("GatherResources",{unitIds:[1,2],nodeId:30}).accepted,true);
 simulation.step();
 const positions=game.units.map(unit=>unit.target ?? unit.path?.[0] ?? null);
 assert.ok(positions[0] && positions[1]);
 assert.notDeepEqual(positions[0],positions[1]);
});


test("AttackBuildings rejects Villagers and unfinished or friendly buildings", () => {
  const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  const sword = game.units.find((unit) => unit.id === 3);
  const ownTownCenter = game.buildings.find((building) => building.team === "player" && building.type === "town-center");
  const enemyTownCenter = game.buildings.find((building) => building.team === "enemy" && building.type === "town-center");
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });

  const villagerOrder = simulation.enqueuePlayerCommand("AttackBuildings", {
    unitIds: [1], targetId: enemyTownCenter.id
  });
  assert.equal(villagerOrder.accepted, true);
  assert.equal(simulation.step().commandResults[0].accepted, false);
  assert.equal(game.units.find((unit) => unit.id === 1).attackTargetBuildingId, undefined);

  const friendlyOrder = simulation.enqueuePlayerCommand("AttackBuildings", {
    unitIds: [sword.id], targetId: ownTownCenter.id
  });
  assert.equal(friendlyOrder.accepted, true);
  assert.equal(simulation.step().commandResults[0].accepted, false);

  enemyTownCenter.construction = { progressSeconds: 1, workRequiredSeconds: 10 };
  const unfinishedOrder = simulation.enqueuePlayerCommand("AttackBuildings", {
    unitIds: [sword.id], targetId: enemyTownCenter.id
  });
  assert.equal(unfinishedOrder.accepted, true);
  assert.equal(simulation.step().commandResults[0].accepted, false);
});

test("a player combat unit can destroy the enemy Town Center and win the prototype match", () => {
  const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  game.units = [{
    id: 1, type: "spearman", prototypeVisualFamily: "Sword",
    x: 8.5, y: 10, hp: 55, maxHp: 55, team: "player",
    target: null, resource: null
  }];
  game.buildings = [
    { id: 10, type: "town-center", x: 10, y: 10, hp: 400, maxHp: 400, team: "player" },
    { id: 11, type: "town-center", x: 10, y: 8, hp: 24, maxHp: 24, team: "enemy" }
  ];
  game.resourceNodes = [];
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const target = game.buildings.find((building) => building.id === 11);

  assert.equal(simulation.enqueuePlayerCommand("AttackBuildings", {
    unitIds: [1], targetId: target.id
  }).accepted, true);
  simulation.step();
  assert.equal(game.units[0].attackTargetBuildingId, target.id);
  assert.equal(game.units[0].order.targetType, "building");

  for (let tick = 0; tick < 600 && game.status === "playing"; tick += 1) simulation.step();
  assert.equal(game.buildings.some((building) => building.id === target.id), false);
  assert.equal(game.status, "victory");
});


test("Offence units acquire enemies inside their recognition radius and ignore targets outside it", () => {
  const game = makeGame();
  const enemyBow = game.units.find((unit) => unit.id === 3);
  const playerVillager = game.units.find((unit) => unit.id === 1);
  game.units = [enemyBow, playerVillager];
  enemyBow.x = 7;
  enemyBow.y = 8;
  enemyBow.combatStance = "offence";
  playerVillager.x = 16;
  playerVillager.y = 8;
  game.buildings = [];

  processPrototypeAttacks(game, 1);
  assert.equal(enemyBow.attackTargetId ?? null, null, "9 tiles is outside the Bow recognition radius");

  playerVillager.x = 14;
  processPrototypeAttacks(game, 2);
  assert.equal(enemyBow.attackTargetId, playerVillager.id);
  assert.equal(enemyBow.attackIsAutomatic, true);
  assert.deepEqual(enemyBow.attackAcquiredAt, { x: 7, y: 8 });
});

test("Defence stance does not proactively acquire targets but still returns fire when attacked", () => {
  const game = makeGame();
  const enemyBow = game.units.find((unit) => unit.id === 3);
  const playerSword = game.units.find((unit) => unit.id === 4);
  game.units = [enemyBow, playerSword];
  enemyBow.x = 9;
  enemyBow.y = 9;
  playerSword.x = 12;
  playerSword.y = 9;
  enemyBow.combatStance = "defence";
  playerSword.combatStance = "defence";
  game.buildings = [];

  processPrototypeAttacks(game, 1);
  assert.equal(enemyBow.attackTargetId ?? null, null);
  assert.equal(playerSword.attackTargetId ?? null, null);

  const incoming = applyLegacyPlayerCommand(game, {
    playerId: 1,
    command: { type: "AttackUnits", unitIds: [playerSword.id], targetId: enemyBow.id }
  });
  assert.equal(incoming.accepted, true);
  assert.equal(enemyBow.attackTargetId, playerSword.id, "the attacked Bow unit automatically returns fire");
  assert.equal(enemyBow.attackAutomaticMode, "retaliation");
  assert.deepEqual(enemyBow.attackAcquiredAt, { x: 9, y: 9 });

  // Defence may return fire, but it does not pursue beyond its own recognition circle.
  playerSword.x = 18;
  processPrototypeAttacks(game, 2);
  assert.equal(enemyBow.attackTargetId, null);
  assert.equal(enemyBow.attackAutomaticMode, null);
  assert.equal(enemyBow.activity, "Idle");
});

test("Offence pursuit stops when a target escapes the original recognition circle", () => {
  const game = makeGame();
  const enemyBow = game.units.find((unit) => unit.id === 3);
  const playerVillager = game.units.find((unit) => unit.id === 1);
  game.units = [enemyBow, playerVillager];
  enemyBow.x = 7;
  enemyBow.y = 8;
  enemyBow.combatStance = "offence";
  playerVillager.x = 10;
  playerVillager.y = 8;
  game.buildings = [];

  processPrototypeAttacks(game, 1);
  assert.equal(enemyBow.attackTargetId, playerVillager.id);
  playerVillager.x = 20;
  processPrototypeAttacks(game, 2);
  assert.equal(enemyBow.attackTargetId, null);
  assert.equal(enemyBow.attackIsAutomatic, false);
});

test("SetCombatStance only accepts Bow/Sword units and cancels automatic pursuit on Defence", () => {
  const game = makeGame();
  const sword = game.units.find((unit) => unit.id === 4);
  const offence = applyLegacyPlayerCommand(game, {
    playerId: 1,
    command: { type: "SetCombatStance", unitIds: [sword.id], stance: "offence" }
  });
  assert.equal(offence.accepted, true);
  assert.equal(sword.combatStance, "offence");

  sword.attackTargetId = 3;
  sword.attackIsAutomatic = true;
  sword.attackAutomaticMode = "offence";
  sword.attackAcquiredAt = { x: sword.x, y: sword.y };
  const defence = applyLegacyPlayerCommand(game, {
    playerId: 1,
    command: { type: "SetCombatStance", unitIds: [sword.id], stance: "defence" }
  });
  assert.equal(defence.accepted, true);
  assert.equal(sword.combatStance, "defence");
  assert.equal(sword.attackTargetId, null);
  assert.equal(sword.attackIsAutomatic, false);
  assert.equal(sword.attackAutomaticMode, null);

  const villagersCannotSetStance = applyLegacyPlayerCommand(game, {
    playerId: 1,
    command: { type: "SetCombatStance", unitIds: [1], stance: "offence" }
  });
  assert.equal(villagersCannotSetStance.accepted, false);
});

test("opponent attack commands use enemy ownership and reject friendly targets and non-combat commands", () => {
  const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  const enemySword = game.units.find((unit) => unit.team === "enemy" && unit.prototypeVisualFamily === "Sword");
  const playerVillager = game.units.find((unit) => unit.team === "player" && unit.type === "villager");
  const otherEnemy = game.units.find((unit) => unit.team === "enemy" && unit.id !== enemySword.id);

  const accepted = applyLegacyPlayerCommand(game, {
    playerId: 2,
    command: { type: "AttackUnits", unitIds: [enemySword.id], targetId: playerVillager.id }
  });
  assert.equal(accepted.accepted, true);
  assert.equal(enemySword.attackTargetId, playerVillager.id);

  const friendlyTargetGame = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  const friendlyAttacker = friendlyTargetGame.units.find((unit) =>
    unit.team === "enemy" && unit.prototypeVisualFamily === "Sword"
  );
  const friendlyTarget = friendlyTargetGame.units.find((unit) =>
    unit.team === "enemy" && unit.id !== friendlyAttacker.id
  );
  const rejectedFriendly = applyLegacyPlayerCommand(friendlyTargetGame, {
    playerId: 2,
    command: { type: "AttackUnits", unitIds: [friendlyAttacker.id], targetId: friendlyTarget.id }
  });
  assert.equal(rejectedFriendly.accepted, false);
  assert.equal(friendlyAttacker.attackTargetId, undefined);

  const rejectedMove = applyLegacyPlayerCommand(game, {
    playerId: 2,
    command: {
      type: "MoveUnits",
      unitIds: [otherEnemy.id],
      destination: { x: 12, y: 12 }
    }
  });
  assert.equal(rejectedMove.accepted, false);
  assert.equal(otherEnemy.target, null);
});

test("opponent Villager gathers Food through the shared command queue and deposits only to enemy stockpile", () => {
  const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  const enemyVillager = {
    id: 20,
    type: "villager",
    x: 25,
    y: 32,
    hp: 25,
    maxHp: 25,
    team: "enemy",
    target: null,
    resource: null,
    lifeState: "Alive",
    activity: "Idle"
  };
  game.units = [enemyVillager];
  game.buildings = [
    { id: 10, type: "town-center", x: 30, y: 32, hp: 400, maxHp: 400, team: "enemy" },
    { id: 11, type: "town-center", x: 8, y: 8, hp: 400, maxHp: 400, team: "player" }
  ];
  game.resourceNodes = [{ id: 40, type: "berries", x: 27, y: 32, amount: 1000 }];
  game.resources = { food: 500, wood: 200, gold: 100, stone: 100 };
  game.enemyResources = { food: 100, wood: 300, gold: 100, stone: 100 };

  const simulation = createLegacySimulation(game, {
    tickRate: 20,
    mapSize: 64,
    opponentAiEnabled: true,
    aiDecisionIntervalTicks: 1
  });

  simulation.step();
  const queued = simulation.getSnapshot().commandQueue.pending;
  assert.equal(queued.length, 1);
  assert.equal(queued[0].playerId, 2);
  assert.equal(queued[0].command.type, "GatherResources");
  assert.equal(queued[0].command.unitIds[0], enemyVillager.id);
  assert.equal(queued[0].command.nodeId, 40);

  const applyStep = simulation.step();
  const result = applyStep.commandResults.find((command) => command.playerId === 2);
  assert.equal(result.accepted, true);
  assert.equal(enemyVillager.resourceTask.resourceType, "food");

  for (let tick = 0; tick < 800 && game.enemyResources.food === 100; tick += 1) {
    simulation.step();
  }

  assert.ok(game.enemyResources.food > 100, "enemy stockpile receives deposited Food");
  assert.equal(game.resources.food, 500, "player stockpile is unchanged");
  assert.equal(enemyVillager.inventory.amount, 0, "cargo is delivered instead of being credited directly");
});

test("opponent cannot mine Gold or Stone using the player's Mining Camp", () => {
  const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
  const enemyVillager = {
    id: 20,
    type: "villager",
    x: 24,
    y: 25,
    hp: 25,
    maxHp: 25,
    team: "enemy",
    target: null,
    resource: null,
    lifeState: "Alive",
    activity: "Idle"
  };
  game.units = [enemyVillager];
  game.buildings = [
    { id: 10, type: "town-center", x: 24, y: 27, hp: 400, maxHp: 400, team: "enemy" },
    { id: 11, type: "mining-camp", x: 15, y: 15, hp: 200, maxHp: 200, team: "player", construction: null }
  ];
  game.resourceNodes = [{ id: 40, type: "gold", x: 25, y: 25, amount: 500 }];

  const result = applyLegacyPlayerCommand(game, {
    playerId: 2,
    command: { type: "GatherResources", unitIds: [enemyVillager.id], nodeId: 40 }
  });

  assert.equal(result.accepted, false);
  assert.match(result.reason, /Mining Camp/);
  assert.equal(enemyVillager.resourceTask, undefined);
});

test("opponent builds a House and its own Mining Camp before assigning Gold and Stone workers", () => {
  const game = new SimGame({
    aiEnabled: false,
    ambientCombatEnabled: false,
    initialState: FIRST_MATCH_SCENARIO
  });

  // Give the opponent four Villagers so its five-population starting cap
  // triggers housing, while keeping the player side unchanged.
  for (const unit of game.units.filter((candidate) => candidate.team === "enemy")) {
    if (unit.type !== "villager") {
      unit.type = "villager";
      delete unit.prototypeVisualFamily;
      delete unit.prototypeFormationSubformation;
    }
  }
  assert.equal(game.population("enemy"), 4);
  assert.equal(game.populationCap("enemy"), 5);

  const simulation = createLegacySimulation(game, {
    tickRate: 20,
    mapSize: 64,
    opponentAiEnabled: true,
    aiDecisionIntervalTicks: 1
  });

  simulation.step();
  const houseIntent = simulation.getSnapshot().commandQueue.pending
    .find((envelope) => envelope.command.type === "PlaceBuilding"
      && envelope.command.buildingType === "house");
  assert.ok(houseIntent, "the opponent queues a House before filling its starting cap");
  assert.equal(houseIntent.playerId, 2);

  const enemyWoodBeforeHouse = game.enemyResources.wood;
  const houseStep = simulation.step();
  const houseResult = houseStep.commandResults.find((result) =>
    result.playerId === 2 && result.type === "PlaceBuilding"
  );
  assert.equal(houseResult?.accepted, true);

  const house = game.buildings.find((building) =>
    building.team === "enemy" && building.type === "house"
  );
  assert.ok(house?.construction, "the House starts as an unfinished construction site");
  assert.equal(game.enemyResources.wood, enemyWoodBeforeHouse - 25, "the enemy pays the House cost");
  assert.equal(game.resources.wood, 200, "the player's stockpile is not charged");
  assert.ok(game.units.some((unit) => unit.team === "enemy"
    && unit.constructionTask?.buildingId === house.id));

  for (let tick = 0; tick < 1400 && house.construction; tick += 1) simulation.step();
  assert.equal(house.construction, null, "the enemy's Villagers complete the House");
  assert.equal(game.populationCap("enemy"), 10);

  let miningCampIntent = simulation.getSnapshot().commandQueue.pending.find((envelope) =>
    envelope.playerId === 2 && envelope.command.type === "PlaceBuilding"
      && envelope.command.buildingType === "mining-camp"
  );
  for (let tick = 0; tick < 5 && !miningCampIntent; tick += 1) {
    simulation.step();
    miningCampIntent = simulation.getSnapshot().commandQueue.pending.find((envelope) =>
      envelope.playerId === 2 && envelope.command.type === "PlaceBuilding"
        && envelope.command.buildingType === "mining-camp"
    );
  }
  assert.ok(miningCampIntent, "the opponent queues its own Mining Camp after the House is complete");

  const enemyWoodBeforeCamp = game.enemyResources.wood;
  const campStep = simulation.step();
  const campResult = campStep.commandResults.find((result) =>
    result.playerId === 2 && result.type === "PlaceBuilding"
  );
  assert.equal(campResult?.accepted, true);
  const camp = game.buildings.find((building) =>
    building.team === "enemy" && building.type === "mining-camp"
  );
  assert.ok(camp?.construction);
  assert.ok(game.enemyResources.wood < enemyWoodBeforeCamp,
    "the Mining Camp cost is paid from the enemy stockpile while resource deposits continue");
  assert.equal(game.resources.wood, 200);

  for (let tick = 0; tick < 1900 && camp.construction; tick += 1) simulation.step();
  assert.equal(camp.construction, null, "the enemy's Mining Camp must be fully built");

  let miningOrder = null;
  let miningTask = null;
  for (let tick = 0; tick < 2200 && !miningOrder && !miningTask; tick += 1) {
    miningOrder = simulation.getSnapshot().commandQueue.pending.find((envelope) =>
      envelope.playerId === 2 && envelope.command.type === "GatherResources"
        && [36, 37].includes(envelope.command.nodeId)
    );
    miningTask = game.units.find((unit) =>
      unit.team === "enemy" && ["gold", "stone"].includes(unit.resourceTask?.resourceType)
    )?.resourceTask ?? null;
    if (!miningOrder && !miningTask) simulation.step();
  }
  assert.ok(miningOrder || miningTask,
    "Gold/Stone gather orders become eligible after the enemy's own camp completes, even after its Barracks construction priority");
  if (miningOrder) {
    const miningNode = game.resourceNodes.find((node) => node.id === miningOrder.command.nodeId);
    assert.ok(["gold", "stone"].includes(miningNode.type));
  } else {
    assert.ok(["gold", "stone"].includes(miningTask.resourceType));
  }
});

test("opponent PlaceBuilding and BuildBuilding commands enforce team ownership", () => {
  const game = new SimGame({
    aiEnabled: false,
    ambientCombatEnabled: false,
    initialState: FIRST_MATCH_SCENARIO
  });
  const enemyVillager = game.units.find((unit) => unit.team === "enemy" && unit.type === "villager");
  const playerVillager = game.units.find((unit) => unit.team === "player" && unit.type === "villager");

  const placement = applyLegacyPlayerCommand(game, {
    playerId: 2,
    command: {
      type: "PlaceBuilding",
      unitIds: [enemyVillager.id],
      buildingType: "house",
      x: 50,
      y: 50
    }
  });
  assert.equal(placement.accepted, true);
  const enemySite = game.buildings.find((building) => building.id === placement.buildingId);
  assert.equal(enemySite.team, "enemy");
  assert.ok(enemySite.construction);
  assert.equal(game.enemyResources.wood, 175);
  assert.equal(game.resources.wood, 200);

  const playerCannotBuildEnemySite = applyLegacyPlayerCommand(game, {
    playerId: 1,
    command: {
      type: "BuildBuilding",
      unitIds: [playerVillager.id],
      buildingId: enemySite.id
    }
  });
  assert.equal(playerCannotBuildEnemySite.accepted, false);
  assert.equal(playerCannotBuildEnemySite.reason.includes("owned by the builders"), true);

  const assigned = applyLegacyPlayerCommand(game, {
    playerId: 2,
    command: {
      type: "BuildBuilding",
      unitIds: [enemyVillager.id],
      buildingId: enemySite.id
    }
  });
  assert.equal(assigned.accepted, true);
});

test("opponent AI makes deterministic decisions on fixed ticks", () => {
  const makeSimulation = () => {
    const game = new SimGame({ aiEnabled: false, ambientCombatEnabled: false });
    return { game, simulation: createLegacySimulation(game, {
      tickRate: 20, mapSize: 64, opponentAiEnabled: true, aiDecisionIntervalTicks: 20
    }) };
  };
  const first = makeSimulation();
  const second = makeSimulation();
  for (let tick = 0; tick < 160; tick += 1) {
    first.simulation.step();
    second.simulation.step();
  }

  assert.equal(first.simulation.getStateHash(), second.simulation.getStateHash());
});


test("opponent builds a Barracks and trains Bow/Sword reinforcements through the shared production queue", () => {
  const game = new SimGame({
    aiEnabled: false,
    ambientCombatEnabled: false,
    initialState: FIRST_MATCH_SCENARIO
  });
  game.buildings.push(
    { id: 50, type: "house", x: 55, y: 50, hp: 180, maxHp: 180, team: "enemy", construction: null },
    { id: 51, type: "mining-camp", x: 49, y: 54, hp: 200, maxHp: 200, team: "enemy", construction: null }
  );
  game.enemyResources = { food: 1000, wood: 1000, gold: 1000, stone: 1000 };
  const playerResourcesBefore = { ...game.resources };

  const simulation = createLegacySimulation(game, {
    tickRate: 20,
    mapSize: 64,
    opponentAiEnabled: true,
    aiDecisionIntervalTicks: 1
  });

  simulation.step();
  const barracksIntent = simulation.getSnapshot().commandQueue.pending.find((envelope) =>
    envelope.playerId === 2 && envelope.command.type === "PlaceBuilding"
      && envelope.command.buildingType === "barracks"
  );
  assert.ok(barracksIntent, "the opponent places a military production building after its Mining Camp");

  const placementStep = simulation.step();
  const placementResult = placementStep.commandResults.find((result) =>
    result.playerId === 2 && result.type === "PlaceBuilding"
  );
  assert.equal(placementResult?.accepted, true);
  const barracks = game.buildings.find((building) => building.team === "enemy" && building.type === "barracks");
  assert.ok(barracks?.construction);
  assert.equal(game.resources.wood, playerResourcesBefore.wood);
  assert.equal(game.enemyResources.wood, 825);

  for (let tick = 0; tick < 1800 && barracks.construction; tick += 1) simulation.step();
  assert.equal(barracks.construction, null, "the opponent's own Villagers complete the Barracks");

  let queueCommands = simulation.getSnapshot().commandQueue.pending.filter((envelope) =>
    envelope.playerId === 2 && envelope.command.type === "QueueUnit"
  );
  for (let tick = 0; tick < 5 && queueCommands.length < 2; tick += 1) {
    simulation.step();
    queueCommands = simulation.getSnapshot().commandQueue.pending.filter((envelope) =>
      envelope.playerId === 2 && envelope.command.type === "QueueUnit"
    );
  }
  assert.deepEqual(queueCommands.map((envelope) => envelope.command.unitType).sort(), ["archer", "swordsman"]);

  const queueStep = simulation.step();
  const acceptedQueues = queueStep.commandResults.filter((result) =>
    result.playerId === 2 && result.type === "QueueUnit"
  );
  assert.equal(acceptedQueues.length, 2);
  assert.ok(acceptedQueues.every((result) => result.accepted));
  assert.deepEqual(
    barracks.productionQueue.map((item) => item.unitType).sort(),
    ["archer", "swordsman"]
  );
  assert.equal(game.resources.food, playerResourcesBefore.food);
  assert.ok(game.enemyResources.food < 1000);
  assert.ok(game.enemyResources.gold < 1000);

  for (let tick = 0; tick < 1250; tick += 1) {
    simulation.step();
    if (game.units.some((unit) => unit.team === "enemy" && unit.type === "swordsman")
      && game.units.some((unit) => unit.team === "enemy" && unit.type === "archer")) break;
  }

  const sword = game.units.find((unit) => unit.team === "enemy" && unit.type === "swordsman");
  const bow = game.units.find((unit) => unit.team === "enemy" && unit.type === "archer");
  assert.ok(sword, "the Sword reinforcement is trained and spawned");
  assert.ok(bow, "the Bow reinforcement is trained and spawned");
  assert.equal(sword.prototypeVisualFamily, "Sword");
  assert.equal(bow.prototypeVisualFamily, "Bow");
});


test("a Villager re-routes to the same resource when another unit blocks its active gather path", () => {
  const game = makeResourceGame();
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const villager = game.units[0];
  const node = game.resourceNodes.find((candidate) => candidate.id === 30);
  const stockpileBefore = game.resources.food;
  const nodeBefore = node.amount;

  assert.equal(simulation.enqueuePlayerCommand("GatherResources", {
    unitIds: [villager.id],
    nodeId: node.id
  }).accepted, true);
  simulation.step();

  const blockedWaypoint = { ...villager.target };
  assert.ok(blockedWaypoint);
  game.units.push({
    id: 2,
    type: "villager",
    x: blockedWaypoint.x,
    y: blockedWaypoint.y,
    hp: 25,
    maxHp: 25,
    team: "enemy",
    target: null,
    resource: null
  });
  simulation.step();

  assert.equal(villager.resourceTask.state, "MovingToResource");
  assert.equal(villager.resourceTask.blockedReason, null);
  assert.notDeepEqual(villager.target, blockedWaypoint);
  assert.equal(villager.inventory.amount, 0);
  assert.equal(node.amount, nodeBefore);
  assert.equal(game.resources.food, stockpileBefore);

  let deposited = false;
  for (let tick = 0; tick < 700; tick += 1) {
    simulation.step();
    if (game.resources.food > stockpileBefore) {
      deposited = true;
      break;
    }
  }
  assert.equal(deposited, true, "the Villager can still gather and deposit after the route changes");
  assert.ok(Math.abs(game.resources.food - stockpileBefore - 10) < 1e-8);
  assert.equal(villager.inventory.amount, 0);
  assert.equal(villager.inventory.resourceType, null);
});

test("a blocked return-to-dropoff route is recalculated without losing carried resources", () => {
  const game = makeResourceGame();
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const villager = game.units[0];
  villager.x = 15;
  villager.y = 15;
  const stockpileBefore = game.resources.food;
  villager.inventory = { resourceType: "food", amount: 4, capacity: 10 };

  assert.equal(simulation.enqueuePlayerCommand("GatherResources", {
    unitIds: [villager.id],
    nodeId: 31
  }).accepted, true);
  simulation.step();
  assert.equal(villager.resourceTask.state, "Returning");
  const blockedWaypoint = { ...villager.target };
  assert.ok(blockedWaypoint);

  game.units.push({
    id: 2,
    type: "villager",
    x: blockedWaypoint.x,
    y: blockedWaypoint.y,
    hp: 25,
    maxHp: 25,
    team: "enemy",
    target: null,
    resource: null
  });
  simulation.step();

  assert.equal(villager.resourceTask.state, "Returning");
  assert.equal(villager.resourceTask.blockedReason, null);
  assert.notDeepEqual(villager.target, blockedWaypoint);
  assert.equal(villager.inventory.resourceType, "food");
  assert.equal(villager.inventory.amount, 4);
  assert.equal(game.resources.food, stockpileBefore);

  for (let tick = 0; tick < 500 && game.resources.food === stockpileBefore; tick += 1) {
    simulation.step();
  }
  assert.equal(game.resources.food - stockpileBefore, 4);
  assert.equal(villager.inventory.amount, 0);
  assert.equal(villager.inventory.resourceType, null);
  assert.equal(villager.resourceTask.state, "MovingToResource");
});


test("a destroyed drop-off never receives cargo when no alternative is available", () => {
  const game = makeResourceGame();
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const villager = game.units[0];
  const stockpileBefore = game.resources.food;
  villager.inventory = { resourceType: "food", amount: 4, capacity: 10 };
  villager.resourceTask = {
    nodeId: 31,
    resourceType: "food",
    state: "Returning",
    dropOffId: 10,
    blockedReason: null
  };
  game.buildings.find((building) => building.id === 10).hp = 0;

  simulation.step();

  assert.equal(villager.resourceTask.state, "Blocked");
  assert.match(villager.resourceTask.blockedReason, /drop-off/);
  assert.equal(villager.inventory.resourceType, "food");
  assert.equal(villager.inventory.amount, 4);
  assert.equal(game.resources.food, stockpileBefore,
    "cargo must not be deposited into the destroyed Town Center");
});

test("a destroyed drop-off is replaced by another eligible Town Center without losing cargo", () => {
  const game = makeResourceGame();
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const villager = game.units[0];
  villager.x = 15;
  villager.y = 15;
  const stockpileBefore = game.resources.food;
  villager.inventory = { resourceType: "food", amount: 4, capacity: 10 };
  villager.resourceTask = {
    nodeId: 31,
    resourceType: "food",
    state: "Returning",
    dropOffId: 10,
    blockedReason: null
  };
  game.buildings.find((building) => building.id === 10).hp = 0;
  game.buildings.push({
    id: 12,
    type: "town-center",
    x: 20,
    y: 20,
    hp: 400,
    maxHp: 400,
    team: "player",
    construction: null
  });

  simulation.step();

  assert.equal(villager.resourceTask.state, "Returning");
  assert.equal(villager.resourceTask.dropOffId, 12);
  assert.equal(villager.resourceTask.blockedReason, null);
  assert.equal(villager.inventory.resourceType, "food");
  assert.equal(villager.inventory.amount, 4);
  assert.equal(game.resources.food, stockpileBefore);

  for (let tick = 0; tick < 500 && game.resources.food === stockpileBefore; tick += 1) {
    simulation.step();
  }

  assert.equal(game.resources.food - stockpileBefore, 4);
  assert.equal(villager.inventory.amount, 0);
  assert.equal(villager.inventory.resourceType, null);
});


test("a resource node depleted before a Villager arrives ends the task without granting resources", () => {
  const game = makeResourceGame();
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const villager = game.units[0];
  villager.x = 15;
  villager.y = 15;
  const stockpileBefore = game.resources.food;
  const node = game.resourceNodes.find((candidate) => candidate.id === 30);

  assert.equal(simulation.enqueuePlayerCommand("GatherResources", {
    unitIds: [villager.id],
    nodeId: node.id
  }).accepted, true);
  simulation.step();
  assert.equal(villager.resourceTask.state, "MovingToResource");
  assert.ok(villager.target);

  node.amount = 0;
  simulation.step();

  assert.equal(game.resourceNodes.some((candidate) => candidate.id === node.id), false);
  assert.equal(game.resourceRemnants.some((remnant) =>
    remnant.sourceId === node.id && remnant.remnantType === "withered-bush"
  ), true, "depletion leaves a visible withered source remnant");
  assert.equal(villager.resourceTask, null);
  assert.equal(villager.inventory?.amount ?? 0, 0);
  assert.equal(game.resources.food, stockpileBefore);
});

test("a resource node depleted while a Villager carries cargo sends the cargo to a drop-off exactly once", () => {
  const game = makeResourceGame();
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const villager = game.units[0];
  const stockpileBefore = game.resources.food;
  const node = game.resourceNodes.find((candidate) => candidate.id === 30);

  assert.equal(simulation.enqueuePlayerCommand("GatherResources", {
    unitIds: [villager.id],
    nodeId: node.id
  }).accepted, true);
  simulation.step();

  for (let tick = 0; tick < 600 && !(villager.inventory?.amount > 0); tick += 1) {
    simulation.step();
  }
  assert.ok(villager.inventory.amount > 0);
  const carried = villager.inventory.amount;
  node.amount = 0;
  simulation.step();

  assert.equal(game.resourceNodes.some((candidate) => candidate.id === node.id), false);
  assert.equal(game.resourceRemnants.some((remnant) =>
    remnant.sourceId === node.id && remnant.remnantType === "withered-bush"
  ), true, "the exhausted bush remains visible while cargo is returned");
  assert.equal(villager.resourceTask.state, "Returning");
  assert.equal(villager.inventory.resourceType, "food");
  assert.equal(villager.inventory.amount, carried);
  assert.equal(game.resources.food, stockpileBefore);

  for (let tick = 0; tick < 500 && game.resources.food === stockpileBefore; tick += 1) {
    simulation.step();
  }
  assert.ok(Math.abs(game.resources.food - stockpileBefore - carried) < 1e-8);
  assert.equal(villager.inventory.amount, 0);
  assert.equal(villager.inventory.resourceType, null);
  assert.equal(villager.resourceTask, null);

  for (let tick = 0; tick < 20; tick += 1) simulation.step();
  assert.ok(Math.abs(game.resources.food - stockpileBefore - carried) < 1e-8,
    "the same cargo must not be deposited a second time");
});


for (const resourceCase of [
  { label: "Food", nodeId: 30, resourceType: "food" },
  { label: "Wood", nodeId: 31, resourceType: "wood" },
  { label: "Gold", nodeId: 32, resourceType: "gold" },
  { label: "Stone", nodeId: 33, resourceType: "stone" }
]) {
  test("Villager completes repeated " + resourceCase.label + " gather/deposit cycles", () => {
    const game = makeResourceGame();
    if (resourceCase.resourceType === "gold" || resourceCase.resourceType === "stone") {
      game.buildings.push({
        id: 41,
        type: "mining-camp",
        x: 22,
        y: 22,
        hp: 200,
        maxHp: 200,
        team: "player",
        construction: null
      });
    }

    const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
    const villager = game.units[0];
    const node = game.resourceNodes.find((candidate) => candidate.id === resourceCase.nodeId);
    const stockpileBefore = game.resources[resourceCase.resourceType];

    assert.equal(simulation.enqueuePlayerCommand("GatherResources", {
      unitIds: [villager.id],
      nodeId: node.id
    }).accepted, true);

    let steps = 0;
    while (game.resources[resourceCase.resourceType] - stockpileBefore < 20 - 1e-8 && steps < 4000) {
      simulation.step();
      steps += 1;
    }

    assert.ok(steps < 4000, "the Villager completes two trips for " + resourceCase.resourceType);
    assert.ok(Math.abs(game.resources[resourceCase.resourceType] - stockpileBefore - 20) < 1e-8);
    assert.ok(Math.abs(node.amount - 60) < 1e-8, "two full loads are removed from the finite node");
    assert.equal(villager.inventory.amount, 0);
    assert.equal(villager.inventory.resourceType, null);
    assert.equal(villager.resourceTask.state, "MovingToResource",
      "the worker resumes the same resource node after its second deposit");
  });
}

test("a blocked returning Villager safely resumes when a same-team Town Center is built later", () => {
  const game = makeResourceGame();
  const simulation = createLegacySimulation(game, { tickRate: 20, mapSize: 64 });
  const villager = game.units[0];
  const stockpileBefore = game.resources.food;
  villager.x = 15;
  villager.y = 15;
  villager.inventory = { resourceType: "food", amount: 4, capacity: 10 };
  villager.resourceTask = {
    nodeId: 31,
    resourceType: "food",
    state: "Returning",
    dropOffId: 10,
    blockedReason: null
  };
  game.buildings.find((building) => building.id === 10).hp = 0;

  simulation.step();
  assert.equal(villager.resourceTask.state, "Blocked");
  assert.equal(villager.inventory.amount, 4);
  for (let tick = 0; tick < 45; tick += 1) simulation.step();
  assert.equal(villager.resourceTask.state, "Blocked");
  assert.equal(villager.inventory.amount, 4);
  assert.equal(game.resources.food, stockpileBefore);

  game.buildings.push({
    id: 12,
    type: "town-center",
    x: 30,
    y: 30,
    hp: 400,
    maxHp: 400,
    team: "player",
    construction: null
  });

  for (let tick = 0; tick < 1000 && game.resources.food === stockpileBefore; tick += 1) {
    simulation.step();
  }

  assert.equal(game.resources.food - stockpileBefore, 4);
  assert.equal(villager.inventory.amount, 0);
  assert.equal(villager.inventory.resourceType, null);
  for (let tick = 0; tick < 20; tick += 1) simulation.step();
  assert.equal(game.resources.food - stockpileBefore, 4,
    "cargo remains deposited once after the task resumes");
});

test("GatherResources rejects cross-team Villager selections without assigning either task", () => {
  const game = makeResourceGame();
  game.units.push({
    id: 2,
    type: "villager",
    x: 50,
    y: 50,
    hp: 25,
    maxHp: 25,
    team: "enemy",
    target: null,
    resource: null
  });

  const playerUsingEnemyVillager = applyLegacyPlayerCommand(game, {
    playerId: 1,
    command: { type: "GatherResources", unitIds: [2], nodeId: 30 }
  });
  const opponentUsingPlayerVillager = applyLegacyPlayerCommand(game, {
    playerId: 2,
    command: { type: "GatherResources", unitIds: [1], nodeId: 30 }
  });

  assert.equal(playerUsingEnemyVillager.accepted, false);
  assert.equal(opponentUsingPlayerVillager.accepted, false);
  assert.match(playerUsingEnemyVillager.reason, /owned by player/);
  assert.match(opponentUsingPlayerVillager.reason, /owned by enemy/);
  assert.equal(game.units[0].resourceTask, undefined);
  assert.equal(game.units[1].resourceTask, undefined);
});
