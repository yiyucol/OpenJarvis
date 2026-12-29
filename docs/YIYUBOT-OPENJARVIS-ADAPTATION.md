# YIYUBOT 2.0 — OpenJarvis adaptation inventory

Status: Phase 1 / architecture and compatibility boundary. This document does not claim that OpenJarvis has been integrated into the production YIYUBOT Worker.

## Repository provenance

- Upstream: https://github.com/open-jarvis/OpenJarvis
- Fork: https://github.com/yiyucol/OpenJarvis
- Upstream license reported by the repository metadata and LICENSE: Apache-2.0.
- Upstream implementation is Python (pyproject requires Python >=3.11,<3.14). YIYUBOT's Cloudflare Worker is JavaScript/TypeScript. Python classes must not be imported into the Worker runtime.

## Keep unchanged

- YIYUBOT identity, protected instructions, user ownership and emergency controls.
- Cloudflare Worker production deployment and existing routes.
- D1 as the authoritative memory source of truth.
- Existing `/cerebro` response contract and `localStorage.yiyuCerebro` cache contract.
- Existing cross-platform client architecture and the independent voice pipeline.

## Reusable upstream patterns (not wholesale runtime imports)

| OpenJarvis path | What is reusable | YIYUBOT adaptation |
|---|---|---|
| `src/openjarvis/engine/_stubs.py` | Stable inference-engine contract: generate, stream, model listing, health | Define a TypeScript provider interface at the Worker boundary |
| `src/openjarvis/engine/multi.py` | Explicit model-to-provider routing; avoids silently sending unknown local models to cloud | Build a policy-driven router with privacy, cost, capability and fallback constraints |
| `src/openjarvis/engine/_discovery.py` | Provider discovery/configuration pattern | Use explicit provider registry and health checks; no implicit credential discovery |
| `src/openjarvis/agents/orchestrator.py` | Tool-call loop and bounded turn execution | Port the orchestration pattern, not Python implementation; add YIYUBOT approvals and audit |
| `src/openjarvis/agents/_stubs.py` | Agent context/result separation | Map to YIYUBOT task and conversation contracts |
| `src/openjarvis/skills/security.py` | Trust tiers and capability allowlists | Require default-deny permissions and per-action approval |
| `src/openjarvis/skills/executor.py` | Sequential skill execution and capability checks | Adapt only after tool schemas, sandboxing and cancellation are defined |
| `src/openjarvis/tools/approval_store.py` | Pending action/decision model | Use D1-backed approvals; do not copy its SQLite persistence |
| `src/openjarvis/traces/collector.py` | Capture agent, model, tool and timing traces | Emit privacy-filtered YIYUBOT traces; never log secrets or raw credentials |
| `src/openjarvis/traces/store.py` | Append-only trace model and FTS indexing pattern | Keep audit records in YIYUBOT-controlled storage with retention rules |

## Memory distinction — critical

OpenJarvis has more than one memory-related subsystem:
- `src/openjarvis/memory/store.py` stores extracted durable facts in a local file-backed store; it is not the D1 contract.
- `src/openjarvis/memory/service.py` performs background fact extraction.
- `src/openjarvis/tools/retrieval.py` delegates retrieval to a `MemoryBackend`.
- `src/openjarvis/tools/storage/` contains retrieval backend implementations.

YIYUBOT must keep D1 as source of truth. Any future semantic index is a rebuildable projection/cache; it cannot independently create, overwrite or delete authoritative memories. Preserve provenance, verification status, importance and timestamps from the existing YIYUBOT memory contract.

## Compatibility findings

1. OpenJarvis is a Python application; it cannot be imported directly into a Cloudflare Worker.
2. The inference engines are useful implementation references, but provider SDKs, secrets and transport must be implemented in the correct YIYUBOT execution environment.
3. The agent/tool framework is powerful but must be constrained by YIYUBOT's own allowlist, approvals, rate limits, budgets, deadlines and emergency stop.
4. OpenJarvis's local SQLite/file persistence is not a replacement for D1.
5. Its speech modules are outside this adaptation phase; YIYUBOT's selected original voice and existing audio work remain separate.
6. No production Worker, D1 schema, secret, route or deployment has been modified by this phase.

## Phase 1 deliverables

- A separate Git branch: `yiyubot/adaptation-phase-1`.
- TypeScript boundary contracts in `integrations/yiyubot/contracts.ts`.
- Initial deterministic privacy-aware router in `integrations/yiyubot/inference-router.ts` (explicit provider allowlist, health checks, explicit fallback list, and no implicit cloud escalation).
- This inventory and compatibility record.

## Next implementation gates

Current router limitation: `maxEstimatedCostUsd` is reserved in the policy contract but not enforced yet; cost estimation and budget accounting must be implemented and tested before production use.

Before implementing provider calls:
- review the current authoritative YIYUBOT Worker source and its authentication/rate-limit contracts;
- map the existing `/cerebro` contract exactly;
- define provider secret bindings without exposing secrets to clients;
- add unit tests for routing, privacy policy, default-deny approvals and failure behavior;
- verify the contracts against the deployed Worker without deploying changes.

Do not merge this branch into `main` or deploy it until those checks pass.
