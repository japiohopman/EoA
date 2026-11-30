import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { buildTerrainCells } from "../src/terrain.js";
import {
  getFacingSuffix,
  getIsometricFacingSuffix,
  getPrototypeVisualFamily,
  getSpriteAnimationFps,
  getSpriteFrameIndex,
  getSpriteSheetLayout,
  getSpriteSourceRect,
  getUnitSpriteClip
} from "../src/unit-sprites.js";

test("prototype entities use existing Unarmed, Sword and Bow visuals only", () => {
  assert.equal(getPrototypeVisualFamily({type:"villager",team:"player"}),"Unarmed");
  assert.equal(getPrototypeVisualFamily({type:"spearman",team:"player"}),"Sword");
  assert.equal(getPrototypeVisualFamily({type:"spearman",team:"enemy"}),"Bow");
  assert.equal(getPrototypeVisualFamily({type:"spearman",team:"player",prototypeVisualFamily:"Bow"}),"Bow");
  assert.equal(getPrototypeVisualFamily({type:"spearman",team:"enemy",prototypeVisualFamily:"Sword"}),"Sword");
  assert.equal(getPrototypeVisualFamily({type:"unknown",team:"player"}),null);
});

test("Idle and Walk select the correct existing unit clip family", () => {
  assert.equal(getUnitSpriteClip("Unarmed",false),"Idle_Unarmed");
  assert.equal(getUnitSpriteClip("Unarmed",true),"WalkForward_Unarmed");
  assert.equal(getUnitSpriteClip("Bow",false),"Idle_Bow");
  assert.equal(getUnitSpriteClip("Bow",true),"WalkForward_Bow");
  assert.equal(getUnitSpriteClip("Sword",false),"Idle_Sword");
  assert.equal(getUnitSpriteClip("Sword",true),"WalkForward_Sword");
});

test("world-space movement maps to all four principal sprite directions", () => {
  assert.equal(getFacingSuffix(0,-1),"000");
  assert.equal(getFacingSuffix(1,0),"090");
  assert.equal(getFacingSuffix(0,1),"180");
  assert.equal(getFacingSuffix(-1,0),"270");
});

test("screen cardinal movement selects the matching isometric sprite direction", () => {
  assert.equal(getIsometricFacingSuffix(1,-1), "090");
  assert.equal(getIsometricFacingSuffix(-1,1), "270");
  assert.equal(getIsometricFacingSuffix(-1,-1), "000");
  assert.equal(getIsometricFacingSuffix(1,1), "180");
});

test("intermediate facing is quantised to one of the 16 available sheet directions", () => {
  assert.equal(getFacingSuffix(1,-1),"045");
  assert.equal(getFacingSuffix(1,1),"135");
  assert.equal(getFacingSuffix(-1,1),"225");
  assert.equal(getFacingSuffix(-1,-1),"315");
});

test("Walk animations play at 16 FPS while other clips stay at 12 FPS", () => {
  assert.equal(getSpriteAnimationFps("WalkForward_Unarmed"), 16);
  assert.equal(getSpriteAnimationFps("WalkForward_Bow"), 16);
  assert.equal(getSpriteAnimationFps("WalkForward_Sword"), 16);
  assert.equal(getSpriteAnimationFps("Idle_Sword"), 12);
  assert.equal(getSpriteAnimationFps("Attack_Bow"), 12);
  assert.equal(getSpriteAnimationFps("Death_Sword"), 12);
  assert.equal(getSpriteAnimationFps(null), null);
});

test("sprite animation wraps at the declared sheet frame count", () => {
  assert.equal(getSpriteFrameIndex(0,12,4,4),0);
  assert.equal(getSpriteFrameIndex(1000/12,12,4,4),1);
  assert.equal(getSpriteFrameIndex(1500,12,4,4),2);
  assert.equal(getSpriteFrameIndex(2000,12,4,4),8);
  assert.equal(getSpriteFrameIndex(4000,12,4,4),0);
  assert.equal(getSpriteFrameIndex(2500,12,6,4),6);
});

test("sprite frames are cropped by the declared sheet grid", () => {
  assert.deepEqual(getSpriteSourceRect(720,720,4,4,5),{
    x:180,y:180,width:180,height:180
  });
  assert.deepEqual(getSpriteSourceRect(1080,720,6,4,23),{
    x:900,y:540,width:180,height:180
  });
});

test("sprite source rect rejects mismatched image dimensions and frames", () => {
  assert.throws(()=>getSpriteSourceRect(721,720,4,4,0),/grid/);
  assert.throws(()=>getSpriteSourceRect(720,720,4,4,16),/grid/);
});

const directionSuffixes=["000","022","045","067","090","112","135","157","180","202","225","247","270","292","315","337"];
const unitAssetRoot=new URL("../public/assets/x180p_unit_hero/",import.meta.url);

test("Idle and Walk Body/Shadow sheets exist for all three visual families and 16 directions",async()=>{
 for(const clip of [{"folder":"Idle_Unarmed","clip":"Idle_Unarmed","cols":4,"rows":4},{"folder":"WalkForward_Unarmed","clip":"WalkForward_Unarmed","cols":6,"rows":4},{"folder":"Idle_Bow","clip":"Idle_Bow","cols":4,"rows":4},{"folder":"WalkForward_Bow","clip":"WalkForward_Bow","cols":6,"rows":4},{"folder":"Idle_Sword","clip":"Idle_Sword","cols":4,"rows":4},{"folder":"WalkForward_Sword","clip":"WalkForward_Sword","cols":6,"rows":4}]){
  for(const angle of directionSuffixes){
   for(const layer of ["Body","Shadow"]){
    await access(new URL(`${clip.folder}/${clip.clip}_${layer}_${angle}.png`,unitAssetRoot));
   }
  }
 }
});

test("Idle and Walk sheets match the declared frame grids for Body and Shadow",async()=>{
 for(const clip of [{"folder":"Idle_Unarmed","clip":"Idle_Unarmed","cols":4,"rows":4},{"folder":"WalkForward_Unarmed","clip":"WalkForward_Unarmed","cols":6,"rows":4},{"folder":"Idle_Bow","clip":"Idle_Bow","cols":4,"rows":4},{"folder":"WalkForward_Bow","clip":"WalkForward_Bow","cols":6,"rows":4},{"folder":"Idle_Sword","clip":"Idle_Sword","cols":4,"rows":4},{"folder":"WalkForward_Sword","clip":"WalkForward_Sword","cols":6,"rows":4}]){
  const expectedWidth=clip.cols*180;
  const expectedHeight=clip.rows*180;
  for(const layer of ["Body","Shadow"]){
   const path=new URL(`${clip.folder}/${clip.clip}_${layer}_000.png`,unitAssetRoot);
   const bytes=await readFile(path);
   assert.equal(bytes.toString("ascii",1,4),"PNG");
   assert.deepEqual({width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20)},
     {width:expectedWidth,height:expectedHeight},`${clip.clip} ${layer} grid`);
  }
 }
});

test("64x64 exploration map contains 4096 terrain cells and a 65x65 corner grid",()=>{
 const size=64;
 const corners=Array.from({length:size+1},()=>Array.from({length:size+1},()=>"grass"));
 assert.equal(corners.length,65);
 assert.equal(corners.every(row=>row.length===65),true);
 assert.equal(buildTerrainCells({size_192:{tiles:{grass:["grass.png"]},transitions:{}}},corners,size).length,4096);
});

test("Attack and Death states select their existing one-shot sprite sheets",()=>{
 assert.equal(getUnitSpriteClip("Sword","Attacking"),"Attack_Sword");
 assert.equal(getUnitSpriteClip("Bow","Attacking"),"Attack_Bow");
 assert.equal(getUnitSpriteClip("Unarmed","Attacking"),null);
 assert.equal(getUnitSpriteClip("Sword","Dying"),"Death_Sword");
 assert.equal(getUnitSpriteClip("Bow","Dying"),"Death_Bow");
 assert.equal(getUnitSpriteClip("Unarmed","Dying"),"Death_Unarmed");
 assert.deepEqual(getSpriteSheetLayout("Attack_Sword"),{columns:6,rows:4,looping:false});
 assert.deepEqual(getSpriteSheetLayout("Death_Bow"),{columns:6,rows:5,looping:false});
});

test("Attack and Death clips stop on their final frame instead of looping",()=>{
 assert.equal(getSpriteFrameIndex(0,12,6,4,false),0);
 assert.equal(getSpriteFrameIndex(1000/12,12,6,4,false),1);
 assert.equal(getSpriteFrameIndex(5000,12,6,4,false),23);
 assert.equal(getSpriteFrameIndex(8000,12,6,5,false),29);
});

const combatClipAssets=[{"folder":"Attack_Bow","clip":"Attack_Bow","cols":6,"rows":4},{"folder":"Attack_Sword","clip":"Attack_Sword","cols":6,"rows":4},{"folder":"Death_Bow","clip":"Death_Bow","cols":6,"rows":5},{"folder":"Death_Sword","clip":"Death_Sword","cols":6,"rows":5},{"folder":"Death_Unarmed","clip":"Death_Unarmed","cols":6,"rows":5}];
test("Attack and Death Body/Shadow assets exist in all 16 directions",async()=>{
 for(const clip of combatClipAssets){
  for(const angle of directionSuffixes){
   for(const layer of ["Body","Shadow"]){
    await access(new URL(`${clip.folder}/${clip.clip}_${layer}_${angle}.png`,unitAssetRoot));
   }
  }
 }
});
test("Attack and Death source sheets match their exact animation grids",async()=>{
 for(const clip of combatClipAssets){
  const expected={width:clip.cols*180,height:clip.rows*180};
  for(const layer of ["Body","Shadow"]){
   const bytes=await readFile(new URL(`${clip.folder}/${clip.clip}_${layer}_000.png`,unitAssetRoot));
   assert.deepEqual({width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20)},expected,
     `${clip.clip} ${layer} dimensions`);
  }
 }
});


test("renderer no longer contains the legacy fallback unit figure", async () => {
  const renderer = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
  assert.doesNotMatch(renderer, /drawFallbackUnit/);
});
