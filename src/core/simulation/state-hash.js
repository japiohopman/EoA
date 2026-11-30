function stableSerialize(value, path = "state") {
  if (value === null) return "null";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError(`${path} contains a non-finite number.`);
    return Object.is(value, -0) ? "0" : String(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item, index) => stableSerialize(item, `${path}[${index}]`)).join(",")}]`;
  }
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const entries = Object.keys(value).sort().map((key) =>
      `${JSON.stringify(key)}:${stableSerialize(value[key], `${path}.${key}`)}`
    );
    return `{${entries.join(",")}}`;
  }
  throw new TypeError(`${path} must contain only JSON-compatible state data.`);
}

// Deterministic non-cryptographic checksum. This detects divergent simulation
// snapshots; it is not intended for security or network authentication.
export function hashAuthoritativeState(snapshot) {
  const serialized = stableSerialize(snapshot);
  let hash = 0x811c9dc5;
  for (let index = 0; index < serialized.length; index += 1) {
    hash = Math.imul(hash ^ serialized.charCodeAt(index), 0x01000193) >>> 0;
  }
  return `fnv1a32:${hash.toString(16).padStart(8, "0")}`;
}
