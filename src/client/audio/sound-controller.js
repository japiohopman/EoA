const DEFAULT_COOLDOWN_MS = 900;
const SOUND_ROOT = "./public/assets/sounds/";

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
    const volume = definition.volume ?? 0.65;
    if (!Number.isFinite(cooldownMs) || cooldownMs < 0
      || !Number.isFinite(volume) || volume < 0 || volume > 1) {
      throw new TypeError(`Sound event ${eventId} has invalid playback settings.`);
    }

    entries.set(eventId, Object.freeze({
      files: Object.freeze(files),
      cooldownMs,
      volume
    }));
  }

  return entries;
}

/**
 * Presentation-only one-shot audio playback. This controller has no reference to
 * simulation state and can only play explicitly registered local sound IDs.
 */
export function createSoundController({
  audioFactory = (source) => new Audio(source),
  now = () => Date.now(),
  defaultCooldownMs = DEFAULT_COOLDOWN_MS
} = {}) {
  if (typeof audioFactory !== "function" || typeof now !== "function"
    || !Number.isFinite(defaultCooldownMs) || defaultCooldownMs < 0) {
    throw new TypeError("Sound controller options are invalid.");
  }

  let entries = new Map();
  let unlocked = false;
  let activeAudio = null;
  let playbackToken = 0;
  const lastPlayedAt = new Map();
  const nextVariantByEvent = new Map();

  function stopActiveAudio() {
    const current = activeAudio;
    activeAudio = null;
    playbackToken += 1;
    if (!current) return;
    try {
      current.pause();
      current.currentTime = 0;
    } catch {
      // Playback cleanup must never affect gameplay or user input.
    }
  }

  function configure(manifest) {
    const nextEntries = validateManifest(manifest, defaultCooldownMs);
    stopActiveAudio();
    entries = nextEntries;
    lastPlayedAt.clear();
    nextVariantByEvent.clear();
    return entries.size;
  }

  function unlock() {
    // Call once from a real pointer/keyboard gesture before attempting playback.
    unlocked = true;
  }

  function play(eventId, { entityId = null } = {}) {
    if (!unlocked) return false;
    const definition = entries.get(eventId);
    if (!definition) return false;

    const currentTime = now();
    if (!Number.isFinite(currentTime)) return false;
    const cooldownKey = `${eventId}:${entityId ?? "global"}`;
    const previousTime = lastPlayedAt.get(cooldownKey);
    if (previousTime !== undefined && currentTime - previousTime < definition.cooldownMs) {
      return false;
    }

    const variantIndex = nextVariantByEvent.get(eventId) ?? 0;
    const source = definition.files[variantIndex % definition.files.length];
    nextVariantByEvent.set(eventId, (variantIndex + 1) % definition.files.length);

    let audio;
    try {
      audio = audioFactory(source);
      if (!audio || typeof audio.play !== "function" || typeof audio.pause !== "function") return false;
      audio.preload = "auto";
      audio.volume = definition.volume;
      audio.currentTime = 0;
    } catch {
      return false;
    }

    // Only one voice response may be active at a time; a new accepted response
    // replaces the previous one rather than stacking overlapping voices.
    stopActiveAudio();
    const token = ++playbackToken;
    activeAudio = audio;
    const release = () => {
      if (token === playbackToken && activeAudio === audio) activeAudio = null;
    };
    audio.addEventListener?.("ended", release, { once: true });
    audio.addEventListener?.("error", release, { once: true });

    try {
      const playback = audio.play();
      if (playback && typeof playback.catch === "function") playback.catch(release);
      lastPlayedAt.set(cooldownKey, currentTime);
      return true;
    } catch {
      release();
      return false;
    }
  }

  return Object.freeze({ configure, unlock, play });
}
