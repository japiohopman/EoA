import test from "node:test";
import assert from "node:assert/strict";
import { findEntityAtScreenPoint } from "../src/client/entity-targeting.js";

const project=(x,y)=>({x:120+(x-y)*18,y:80+(x+y)*9});
const pick=(pointer,units=[],buildings=[],zoom=1)=>findEntityAtScreenPoint({pointer,units,buildings,worldPoint:project,zoom});

test("enemy and player units are selectable at the rendered body position",()=>{
 const enemy={id:8,team:"enemy",x:10,y:12,hp:55,maxHp:55};
 const player={id:3,team:"player",x:2,y:4,hp:55,maxHp:55};
 const e=project(enemy.x,enemy.y),p=project(player.x,player.y);
 assert.equal(pick({x:e.x,y:e.y-22},[enemy]),enemy);
 assert.equal(pick({x:p.x,y:p.y-22},[player]),player);
});

test("building roof and wall pixels are selectable, including unfinished sites",()=>{
 const tc={id:11,team:"enemy",type:"town-center",x:30,y:28,hp:400,maxHp:400,construction:null};
 const barracks={id:12,team:"enemy",type:"barracks",x:36,y:34,hp:300,maxHp:300,construction:{progressSeconds:2,workRequiredSeconds:20}};
 const a=project(tc.x,tc.y),b=project(barracks.x,barracks.y);
 assert.equal(pick({x:a.x,y:a.y-64},[],[tc]),tc);
 assert.equal(pick({x:b.x+17,y:b.y-18},[],[barracks]),barracks);
});

test("dead or out-of-range entities cannot intercept pointer selection",()=>{
 const dead={id:1,team:"enemy",x:4,y:5,hp:0,maxHp:55};
 const dying={id:2,team:"enemy",x:4,y:5,hp:10,maxHp:55,lifeState:"Dying"};
 const a=project(4,5);
 assert.equal(pick({x:a.x,y:a.y-22},[dead,dying]),null);
 assert.equal(pick({x:a.x+100,y:a.y+100},[dead]),null);
});

test("nearest visible hit shape wins when unit and building bounds overlap",()=>{
 const unit={id:2,team:"enemy",x:9,y:9,hp:55,maxHp:55};
 const building={id:10,team:"enemy",type:"house",x:9,y:9,hp:180,maxHp:180};
 const a=project(9,9);
 assert.equal(pick({x:a.x,y:a.y-22},[unit],[building]),unit);
});

test("pointer picking scales consistently with camera zoom",()=>{
 const enemy={id:8,team:"enemy",x:10,y:12,hp:55,maxHp:55};
 const a=project(enemy.x,enemy.y);
 assert.equal(pick({x:a.x,y:a.y-44},[enemy],[],2),enemy);
 assert.equal(pick({x:a.x,y:a.y-52},[enemy],[],1),null);
});
