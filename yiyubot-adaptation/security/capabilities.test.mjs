import test from "node:test";
import assert from "node:assert/strict";
import { assertCapability, hasCapability } from "./capabilities.mjs";

const policy = {
  defaultDeny: true,
  agents: {
    assistant: {
      grants: [
        { capability: "memory:read", resource: "user:*" },
        { capability: "task:create", resource: "*" },
      ],
      deny: ["memory:write"],
    },
  },
};

test("missing policy denies by default", () => {
  assert.equal(hasCapability({ agentId: "assistant", capability: "task:create" }), false);
});

test("policy without explicit deny-by-default flag is rejected", () => {
  assert.equal(hasCapability({
    policy: { defaultDeny: false, agents: policy.agents },
    agentId: "assistant",
    capability: "task:create",
  }), false);
});

test("explicit capability and resource grant is allowed", () => {
  assert.equal(hasCapability({
    policy,
    agentId: "assistant",
    capability: "memory:read",
    resource: "user:profile",
  }), true);
});

test("resource outside grant is denied", () => {
  assert.equal(hasCapability({
    policy,
    agentId: "assistant",
    capability: "memory:read",
    resource: "system:secrets",
  }), false);
});

test("explicit denial takes precedence over a broad grant", () => {
  const policyWithConflict = {
    defaultDeny: true,
    agents: { assistant: { grants: [{ capability: "memory:*" }], deny: ["memory:write"] } },
  };
  assert.equal(hasCapability({
    policy: policyWithConflict,
    agentId: "assistant",
    capability: "memory:write",
  }), false);
});

test("unknown agent is denied", () => {
  assert.equal(hasCapability({
    policy,
    agentId: "unknown",
    capability: "task:create",
  }), false);
});

test("assertCapability throws instead of silently authorizing", () => {
  assert.throws(() => assertCapability({
    policy,
    agentId: "assistant",
    capability: "memory:write",
  }), /Capability denied/);
});
