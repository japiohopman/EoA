const DEFAULT_COOLDOWN_MS = 850;
const SOUND_ROOT = "./public/assets/sounds/";

function defaultAudioContextFactory() {
  const AudioContextConstructor = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (typeof AudioContextConstructor !== "function") {
    throw new Error("This browser does not support Web Audio.");
  }
  return new AudioContextConstructor();
}

function validateManifest(manifest, defaultCooldownMs) {
  if (!manifest || typeof manifest !== "object" || manifest.version !== 1
    || !manifest.events || typeof manifest.events !== "object" || Array.isArray(manifest.events)) {
    throw new TypeError("Sound manifest must be a version 1 object with an events map.");
  }

  const entries = new Map();
  for (const [eventId, definition] of Object.entries(manifest.events)) {
    if (!/^[a-z0-9][a-z0-9._-]*$/i.test(eventId)) {
      throw new TypeError(`Invalid sound event ID: ${eventId}`);
    }
    if (!definition || typeof definition !== "object" || !Array.isArray(definition.files)
      || definition.files.length === 0) {
      throw new TypeError(`Sound event ${eventId} must define at least one file.`);
    }
    const files = definition.files.map((file) => {
      if (typeof file !== "string" || !file.startsWith(SOUND_ROOT)
        || file.includes("..") || file.includes("\\") || file.includes("?") || file.includes("#")) {
        throw new TypeError(`Sound event ${eventId} contains an unsafe local asset path.`);
      }
      return file;
    });
    const cooldownMs = definition.cooldownMs ?? defaultCooldownMs;
    const volume = definition.volume ?? 0.68;
    if (!Number.isFinite(cooldownMs) || cooldownMs < 0
      || !Number.isFinite(volume) || volume < 0 || volume > 1) {
      throw new TypeError(`Sound event ${eventId} has invalid playback settings.`);
    }
    entries.set(eventId, { files, cooldownMs, volume });
  }
  return entries;
}

/**
 * Web Audio playback is explicitly resumed from the first user gesture.
 * Sound buffers are fetched and decoded once, then can be played from later
 * fixed-tick callbacks without relying on HTMLAudioElement autoplay rules.
 */
export function createSoundController({
  audioContextFactory = defaultAudioContextFactory,
  fetcher = (...args) => globalThis.fetch(...args),
  now = () => Date.now(),
  onError = (error, context) => console.warn("[EoA audio]", context, error),
  defaultCooldownMs = DEFAULT_COOLDOWN_MS
} = {}) {
  if (typeof audioContextFactory !== "function" || typeof fetcher !== "function"
    || typeof now !== "function" || typeof onError !== "function"
    || !Number.isFinite(defaultCooldownMs) || defaultCooldownMs < 0) {
    throw new TypeError("Sound controller options are invalid.");
  }

  let context = null;
  let unlocked = false;
  let unlockPromise = Promise.resolve(false);
  let entries = new Map();
  let activeSource = null;
  let playbackRequest = 0;
  const lastPlayedAt = new Map();
  const nextVariantByEvent = new Map();

  function getContext() {
    if (!context) context = audioContextFactory();
    if (!context || typeof context.resume !== "function"
      || typeof context.decodeAudioData !== "function"
      || typeof context.createBufferSource !== "function"
      || typeof context.createGain !== "function") {
      throw new TypeError("The audio context factory returned an incompatible context.");
    }
    return context;
  }

  async function configure(manifest) {
    const definitions = validateManifest(manifest, defaultCooldownMs);
    const audioContext = getContext();
    const cache = new Map();
    const nextEntries = new Map();

    for (const [eventId, definition] of definitions) {
      const buffers = [];
      for (const file of definition.files) {
        let buffer = cache.get(file);
        if (!buffer) {
          const response = await fetcher(file, { cache: "force-cache" });
          if (!response?.ok) {
            throw new Error(`Sound asset request failed for ${file} (${response?.status ?? "network error"}).`);
          }
          const encoded = await response.arrayBuffer();
          buffer = await audioContext.decodeAudioData(encoded);
          if (!buffer) throw new Error(`Sound asset could not be decoded: ${file}`);
          cache.set(file, buffer);
        }
        buffers.push(buffer);
      }
      nextEntries.set(eventId, Object.freeze({
        buffers: Object.freeze(buffers),
        cooldownMs: definition.cooldownMs,
        volume: definition.volume
      }));
    }

    stopActiveSource();
    entries = nextEntries;
    lastPlayedAt.clear();
    nextVariantByEvent.clear();
    return entries.size;
  }

  function stopActiveSource() {
    const current = activeSource;
    activeSource = null;
    if (!current) return;
    try {
      current.onended = null;
      current.stop();
      current.disconnect?.();
    } catch {
      // Stopping a node that has already ended is harmless.
    }
  }

  function unlock() {
    unlocked = true;
    try {
      const audioContext = getContext();
      if (audioContext.state === "running") {
        unlockPromise = Promise.resolve(true);
      } else {
        // resume() is invoked synchronously inside the actual pointer/key gesture.
        unlockPromise = Promise.resolve(audioContext.resume())
          .then(() => audioContext.state === "running")
          .catch((error) => {
            onError(error, "AudioContext could not be resumed after user interaction.");
            return false;
          });
      }
    } catch (error) {
      unlockPromise = Promise.resolve(false);
      onError(error, "AudioContext could not be created.");
    }
    return unlockPromise;
  }

  async function play(eventId, { entityId = null } = {}) {
    if (!unlocked) return false;
    const definition = entries.get(eventId);
    if (!definition) {
      onError(new Error(`Unknown sound event: ${eventId}`), "No matching sound manifest entry.");
      return false;
    }

    const currentTime = now();
    if (!Number.isFinite(currentTime)) return false;
    const cooldownKey = `${eventId}:${entityId ?? "global"}`;
    const previousTime = lastPlayedAt.get(cooldownKey);
    if (previousTime !== undefined && currentTime - previousTime < definition.cooldownMs) return false;

    const requestId = ++playbackRequest;
    const variantIndex = nextVariantByEvent.get(eventId) ?? 0;
    const buffer = definition.buffers[variantIndex % definition.buffers.length];
    nextVariantByEvent.set(eventId, (variantIndex + 1) % definition.buffers.length);

    try {
      const resumed = await unlockPromise;
      if (!resumed || !context || context.state !== "running" || requestId !== playbackRequest) {
        onError(new Error("AudioContext is not running. Click inside the game once to enable sound."), "Playback was blocked.");
        return false;
      }

      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      gain.gain.value = definition.volume;
      source.connect(gain);
      gain.connect(context.destination);

      // Keep one voice channel: a new response replaces the previous response.
      stopActiveSource();
      activeSource = source;
      source.onended = () => {
        if (activeSource === source) activeSource = null;
        source.disconnect?.();
        gain.disconnect?.();
      };
      source.start(0);
      lastPlayedAt.set(cooldownKey, currentTime);
      return true;
    } catch (error) {
      onError(error, `Could not play sound event ${eventId}.`);
      return false;
    }
  }

  return Object.freeze({ configure, unlock, play });
}
