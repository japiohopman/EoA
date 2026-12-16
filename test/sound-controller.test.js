import test from "node:test";
import assert from "node:assert/strict";
import { createSoundController } from "../src/client/audio/sound-controller.js";

function createFakeAudioContext() {
  const sources = [];
  const gains = [];
  const context = {
    state: "suspended",
    destination: { id: "destination" },
    resumeCount: 0,
    decodeCount: 0,
    async resume() {
      this.resumeCount += 1;
      this.state = "running";
    },
    async decodeAudioData(data) {
      this.decodeCount += 1;
      return { decodedFrom: data.byteLength, id: this.decodeCount };
    },
    createBufferSource() {
      const source = {
        buffer: null,
        connections: [],
        started: 0,
        stopped: 0,
        connect(node) { this.connections.push(node); },
        disconnect() {},
        start() { this.started += 1; },
        stop() { this.stopped += 1; this.onended?.(); },
        onended: null
      };
      sources.push(source);
      return source;
    },
    createGain() {
      const gain = {
        gain: { value: 1 },
        connections: [],
        connect(node) { this.connections.push(node); },
        disconnect() {}
      };
      gains.push(gain);
      return gain;
    }
  };
  return { context, sources, gains };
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

test("sound files are fetched and decoded before playback", async () => {
  const fake = createFakeAudioContext();
  const requests = [];
  const sound = createSoundController({
    audioContextFactory: () => fake.context,
    fetcher: async (url) => {
      requests.push(url);
      return { ok: true, async arrayBuffer() { return new ArrayBuffer(16); } };
    }
  });
  assert.equal(await sound.configure(manifest), 2);
  assert.deepEqual(requests, [
    "./public/assets/sounds/units/Taunts/English/01%20yes.mp3",
    "./public/assets/sounds/units/Taunts/English/02%20no.mp3"
  ]);
  assert.equal(fake.context.decodeCount, 2);
});

test("AudioContext resumes from the user gesture and later tick callbacks can play", async () => {
  const fake = createFakeAudioContext();
  const sound = createSoundController({
    audioContextFactory: () => fake.context,
    fetcher: async () => ({ ok: true, async arrayBuffer() { return new ArrayBuffer(8); } })
  });
  await sound.configure(manifest);
  assert.equal(await sound.play("villager.selected", { entityId: 7 }), false);
  assert.equal(fake.sources.length, 0);

  const unlockPromise = sound.unlock();
  assert.equal(fake.context.resumeCount, 1);
  assert.equal(await unlockPromise, true);

  assert.equal(await sound.play("villager.move.accepted"), true);
  assert.equal(fake.sources.length, 1);
  assert.equal(fake.sources[0].started, 1);
  assert.equal(fake.gains[0].gain.value, 0.5);
});

test("voice cooldown is per unit/event and only one acknowledgement is active", async () => {
  let currentTime = 100;
  const fake = createFakeAudioContext();
  const sound = createSoundController({
    audioContextFactory: () => fake.context,
    fetcher: async () => ({ ok: true, async arrayBuffer() { return new ArrayBuffer(8); } }),
    now: () => currentTime
  });
  await sound.configure(manifest);
  await sound.unlock();

  assert.equal(await sound.play("villager.selected", { entityId: 7 }), true);
  assert.equal(await sound.play("villager.selected", { entityId: 7 }), false);
  assert.equal(fake.sources.length, 1);

  currentTime += 200;
  assert.equal(await sound.play("villager.move.accepted"), true);
  assert.equal(fake.sources.length, 2);
  assert.equal(fake.sources[0].stopped, 1);
  assert.equal(fake.sources[1].started, 1);

  currentTime += 900;
  assert.equal(await sound.play("villager.selected", { entityId: 7 }), true);
  assert.equal(fake.sources.length, 3);
  assert.equal(fake.sources[2].buffer.id, 2);
});

test("invalid manifests, remote paths and failed requests are rejected", async () => {
  const fake = createFakeAudioContext();
  const errors = [];
  const sound = createSoundController({
    audioContextFactory: () => fake.context,
    fetcher: async () => ({ ok: false, status: 404 }),
    onError: (error) => errors.push(error.message)
  });
  await assert.rejects(() => sound.configure({
    version: 1,
    events: { "villager.remote": { files: ["https://example.com/voice.mp3"] } }
  }), /unsafe local asset path/);
  await assert.rejects(() => sound.configure(manifest), /request failed/);
  assert.equal(errors.length, 0);
});
