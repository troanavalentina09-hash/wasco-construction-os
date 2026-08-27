const positiveNumber = (name, fallback) => {
  const value = Number(process.env[name] ?? fallback);
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

export const config = {
  maxInputBytes: positiveNumber("VCAD_MAX_INPUT_MB", 250) * 1024 * 1024,
  // Avoid serializing very large normalized drawings in the same serverless
  // invocation. The original DWG and final analysis remain the source/audit data.
  persistNormalizedBelowBytes: positiveNumber("VCAD_PERSIST_NORMALIZED_BELOW_MB", 8) * 1024 * 1024,
};
