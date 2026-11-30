import test from "node:test";
import assert from "node:assert/strict";
import {
  getFacingSuffix,
  getPrototypeVisualFamily,
  getSpriteFrameIndex,
  getSpriteSourceRect,
  getUnitSpriteClip
} from "../src/unit-sprites.js";

test("prototype entities use existing Unarmed, Sword and Bow visuals only", () => {
  assert.equal(getPrototypeVisualFamily({type:"villager",team:"player"}),"Unarmed");
  assert.equal(getPrototypeVisualFamily({type:"spearman",team:"player"}),"Sword");
  assert.equal(getPrototypeVisualFamily({type:"spearman",team:"enemy"}),"Bow");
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

test("intermediate facing is quantised to one of the 16 available sheet directions", () => {
  assert.equal(getFacingSuffix(1,-1),"045");
  assert.equal(getFacingSuffix(1,1),"135");
  assert.equal(getFacingSuffix(-1,1),"225");
  assert.equal(getFacingSuffix(-1,-1),"315");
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
