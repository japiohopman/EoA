import test from "node:test";
import assert from "node:assert/strict";
import { createSoundController } from "../src/client/audio/sound-controller.js";

function createAudioFactory() {
  const created = [];
  function audioFactory(source) {
    const listeners = new Map();
    const audio = {
      source,
      volume: 1,
      preload: "",
      currentTime: 0,
      paused: true,
      ended: false,
      playCount: 0,
      pauseCount: 0,
      play() {
        this.paused = false;
        this.ended = false;
        this.playCount += 1;
        return Promise.resolve();
      },
      pause() {
        this.paused = true;
        this.ended = true;
        this.pauseCount += 1;
        listeners.get("ended")?.();
      },
      addEventListener(event, callback) {
        listeners.set(event, callback);
      },
      finish() {
        this.paused = true;
        this.ended = true;
        listeners.get("ended")?.();
      }
    };
    created.push(audio);
    return audio;
  }
  return { audioFactory, created };
}

const manifest = {
  version: 1,
  events: {
    "villager.selected": {
      files: [
        "./public/assets/sounds/units/Taunts/English/01%20yes.mp3",
        "./public/assets/sounds/units/Taunts/English/02%20no.mp3"
      ],
      cooldownMs: 1000,
      volume: 0.6
    },
    "villager.move.accepted": {
      files: ["./public/assets/sounds/units/Taunts/English/01%20yes.mp3"],
      cooldownMs: 800,
      volume: 0.5
    }
  }
};

test("sound playback stays muted until the first user gesture unlocks it", () => {
  const { audioFactory, created } = createAudioFactory();
  const sound = createSoundController({ audioFactory });
  assert.equal(sound.configure(manifest), 2);
  assert.equal(sound.play("villager.selected", { entityId: 7 }), false);
  assert.equal(created.length, 0);

  sound.unlock();
  assert.equal(sound.play("villager.selected", { entityId: 7 }), true);
  assert.equal(created.length, 1);
  assert.equal(created[0].volume, 0.6);
  assert.equal(created[0].source, manifest.events["villager.selected"].files[0]);
});

test("voice cooldown is per event and unit, and playback never stacks", () => {
  let currentTime = 100;
  const { audioFactory, created } = createAudioFactory();
  const sound = createSoundController({ audioFactory, now: () => currentTime });
  sound.configure(manifest);
  sound.unlock();

  assert.equal(sound.play("villager.selected", { entityId: 7 }), true);
  assert.equal(sound.play("villager.selected", { entityId: 7 }), false);
  assert.equal(created.length, 1);

  currentTime += 200;
  assert.equal(sound.play("villager.move.accepted"), true);
  assert.equal(created.length, 2);
  assert.equal(created[0].pauseCount, 1);
  assert.equal(created[1].playCount, 1);
  assert.equal(sound.play("villager.selected", { entityId: 7 }), false);

  currentTime += 900;
  assert.equal(sound.play("villager.selected", { entityId: 7 }), true);
  assert.equal(created.length, 3);
  assert.equal(created[2].source, manifest.events["villager.selected"].files[1]);
});

test("unknown events do not play, and malformed or remote asset paths are rejected", () => {
  const { audioFactory, created } = createAudioFactory();
  const sound = createSoundController({ audioFactory });
  sound.configure(manifest);
  sound.unlock();
  assert.equal(sound.play("villager.unknown"), false);
  assert.equal(created.length, 0);

  assert.throws(() => sound.configure({
    version: 1,
    events: {
      "villager.remote": { files: ["https://example.com/voice.mp3"] }
    }
  }), /unsafe local asset path/);
  assert.throws(() => sound.configure({
    version: 2,
    events: {}
  }), /version 1/);
});
