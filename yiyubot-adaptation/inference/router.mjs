/**
 * YIYUBOT inference route selector.
 *
 * Adapted from the engine-selection concept in OpenJarvis MultiEngine.
 * This module intentionally does not perform HTTP requests or read secrets.
 * It returns one explicitly configured route or fails closed.
 */

const DATA_CLASSES = new Set(["public", "internal", "private", "secret"]);

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function validateRoute(route) {
  if (!route || typeof route !== "object") {
    throw new TypeError("Each inference route must be an object.");
  }
  for (const field of ["id", "provider", "model", "endpoint", "execution"]) {
    if (!isNonEmptyString(route[field])) {
      throw new TypeError(`Route is missing required field: ${field}`);
    }
  }
  if (!["local", "approved-cloud"].includes(route.execution)) {
    throw new TypeError(`Unsupported execution boundary for route ${route.id}.`);
  }
  let endpoint;
  try {
    endpoint = new URL(route.endpoint);
  } catch {
    throw new TypeError(`Route ${route.id} has an invalid endpoint URL.`);
  }
  if (endpoint.protocol !== "https:") {
    throw new TypeError(`Route ${route.id} must use HTTPS.`);
  }
  if (endpoint.username || endpoint.password || endpoint.hash) {
    throw new TypeError(`Route ${route.id} endpoint must not contain credentials or a fragment.`);
  }
  if (route.enabled !== true) {
    return false;
  }
  if (!Array.isArray(route.capabilities)) {
    throw new TypeError(`Route ${route.id} must declare a capabilities array.`);
  }
  return true;
}

/**
 * Select an explicitly registered route.
 *
 * Sensitive data (private/secret) can only use a route explicitly marked
 * execution="local". Internal data requires explicit allowInternalCloud=true
 * before it can leave the local boundary. There is no implicit fallback.
 */
export function selectInferenceRoute({
  routes,
  dataClass,
  requiredCapabilities = [],
  preferredProvider,
  allowInternalCloud = false,
}) {
  if (!Array.isArray(routes)) {
    throw new TypeError("routes must be an array.");
  }
  if (!DATA_CLASSES.has(dataClass)) {
    throw new TypeError("dataClass must be public, internal, private, or secret.");
  }
  if (!Array.isArray(requiredCapabilities) ||
      requiredCapabilities.some((item) => !isNonEmptyString(item))) {
    throw new TypeError("requiredCapabilities must be an array of non-empty strings.");
  }

  const eligible = [];
  for (const route of routes) {
    if (!validateRoute(route)) continue;

    if ((dataClass === "private" || dataClass === "secret") &&
        route.execution !== "local") continue;

    if (dataClass === "internal" &&
        route.execution === "approved-cloud" &&
        allowInternalCloud !== true) continue;

    const declared = new Set(route.capabilities);
    if (!requiredCapabilities.every((capability) => declared.has(capability))) {
      continue;
    }
    eligible.push(route);
  }

  eligible.sort((a, b) => {
    const aPreferred = preferredProvider && a.provider === preferredProvider ? 1 : 0;
    const bPreferred = preferredProvider && b.provider === preferredProvider ? 1 : 0;
    if (aPreferred !== bPreferred) return bPreferred - aPreferred;
    return (Number(a.priority) || 0) - (Number(b.priority) || 0);
  });

  const selected = eligible[0];
  if (!selected) {
    throw new Error(
      `No permitted inference route for data class "${dataClass}". Request was not sent.`
    );
  }

  // Return a fresh, minimal descriptor. Never return arbitrary route fields
  // such as API keys, headers, credential references, or provider secrets.
  return Object.freeze({
    id: selected.id,
    provider: selected.provider,
    model: selected.model,
    endpoint: selected.endpoint,
    execution: selected.execution,
  });
}
