import test from "node:test";
import assert from "node:assert/strict";
import { selectInferenceRoute } from "./router.mjs";

const routes = [
  {
    id: "local-fast",
    provider: "ollama",
    model: "qwen-local",
    endpoint: "https://local-gateway.example/v1",
    execution: "local",
    capabilities: ["chat", "tools"],
    priority: 20,
    enabled: true,
  },
  {
    id: "cloud-strong",
    provider: "cloud-provider",
    model: "reasoning-model",
    endpoint: "https://api.example/v1",
    execution: "approved-cloud",
    capabilities: ["chat", "tools", "vision"],
    priority: 10,
    enabled: true,
    apiKey: "must-never-be-returned",
  },
];

test("private data is routed only to an explicitly local route", () => {
  const route = selectInferenceRoute({
    routes,
    dataClass: "private",
    requiredCapabilities: ["chat"],
  });
  assert.equal(route.id, "local-fast");
  assert.equal(route.execution, "local");
  assert.equal("apiKey" in route, false);
});

test("secret data never falls back to an approved cloud route", () => {
  assert.throws(
    () => selectInferenceRoute({
      routes: routes.filter((route) => route.execution !== "local"),
      dataClass: "secret",
    }),
    /Request was not sent/,
  );
});

test("internal data requires explicit approval for cloud routing", () => {
  const cloudOnly = routes.filter((route) => route.execution === "approved-cloud");
  assert.throws(
    () => selectInferenceRoute({
      routes: cloudOnly,
      dataClass: "internal",
      preferredProvider: "cloud-provider",
    }),
    /Request was not sent/,
  );
  const route = selectInferenceRoute({
    routes: cloudOnly,
    dataClass: "internal",
    preferredProvider: "cloud-provider",
    allowInternalCloud: true,
  });
  assert.equal(route.id, "cloud-strong");
});

test("missing capability blocks route selection", () => {
  assert.throws(
    () => selectInferenceRoute({
      routes,
      dataClass: "public",
      requiredCapabilities: ["audio"],
    }),
    /Request was not sent/,
  );
});

test("disabled routes are ignored", () => {
  assert.throws(
    () => selectInferenceRoute({
      routes: [{ ...routes[0], enabled: false }],
      dataClass: "public",
    }),
    /Request was not sent/,
  );
});

test("non-HTTPS endpoints are rejected", () => {
  assert.throws(
    () => selectInferenceRoute({
      routes: [{ ...routes[0], endpoint: "http://insecure.example" }],
      dataClass: "public",
    }),
    /must use HTTPS/,
  );
});

test("invalid data classifications are rejected", () => {
  assert.throws(
    () => selectInferenceRoute({ routes, dataClass: "ultra-secret" }),
    /dataClass/,
  );
});
