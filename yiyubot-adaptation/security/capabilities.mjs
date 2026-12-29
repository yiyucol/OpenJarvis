/**
 * Minimal deny-by-default capability policy for YIYUBOT.
 *
 * Inspired by OpenJarvis CapabilityPolicy, but deliberately changes its
 * permissive default. Missing policies and missing grants always deny.
 * This is a policy primitive, not an authentication mechanism: callers must
 * derive agentId and policy from trusted server-side state.
 */

function validText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function globMatch(pattern, value) {
  if (!validText(pattern) || !validText(value)) return false;
  if (pattern === "*") return true;
  const escaped = pattern
    .split("*")
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp("^" + escaped.join(".*") + "$").test(value);
}

export function hasCapability({
  policy,
  agentId,
  capability,
  resource = "*",
}) {
  if (!validText(agentId) || !validText(capability) || !validText(resource)) {
    return false;
  }
  if (!policy || typeof policy !== "object" || policy.defaultDeny !== true) {
    return false;
  }
  const agentPolicy = policy.agents?.[agentId];
  if (!agentPolicy || typeof agentPolicy !== "object") return false;

  const denials = Array.isArray(agentPolicy.deny) ? agentPolicy.deny : [];
  if (denials.some((pattern) => globMatch(pattern, capability))) return false;

  const grants = Array.isArray(agentPolicy.grants) ? agentPolicy.grants : [];
  return grants.some((grant) => (
    grant &&
    globMatch(grant.capability, capability) &&
    globMatch(grant.resource ?? "*", resource)
  ));
}

export function assertCapability(input) {
  if (!hasCapability(input)) {
    throw new Error("Capability denied. No action was authorized.");
  }
  return true;
}
