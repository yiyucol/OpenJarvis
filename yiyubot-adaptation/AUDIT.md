# OpenJarvis → YIYUBOT 2.0: reuse audit

Reviewed against the fork's `main` source tree and the following files:

- `src/openjarvis/engine/multi.py`
- `src/openjarvis/engine/_base.py`
- `src/openjarvis/engine/_openai_compat.py`
- `src/openjarvis/memory/store.py`
- `src/openjarvis/memory/service.py`
- `src/openjarvis/agents/orchestrator.py`
- `src/openjarvis/agents/executor.py`
- `src/openjarvis/security/capabilities.py`
- `src/openjarvis/security/guardrails.py`
- `src/openjarvis/skills/security.py`
- `src/openjarvis/skills/executor.py`
- `src/openjarvis/traces/store.py`
- `src/openjarvis/security/ssrf.py`

## Reuse decisions

| OpenJarvis component | Decision | YIYUBOT adaptation |
|---|---|---|
| Engine abstraction and `MultiEngine` | Reuse the pattern, not the Python runtime | Small edge-compatible route policy; provider adapters remain separate |
| OpenAI-compatible engine base | Reuse protocol concepts | Implement only after checking current Worker request/stream contract |
| Memory service/store | Reuse extraction/provenance ideas | D1 remains source of truth; local/RAG indexes are disposable projections |
| Orchestrator and executor | Reuse planning/tool-loop concepts | Tool allowlist, per-action authorization, idempotency, bounded steps, audit events |
| Capability policy | Reuse capability vocabulary | Change to deny-by-default; explicit owner approval for sensitive actions |
| Guardrails/scanners | Reuse scan-before-egress concept | Redact/block secrets and personal data before any cloud route |
| Skills registry/security | Reuse manifest, provenance and capability checks | Unreviewed skills cannot execute; no arbitrary shell/network/filesystem access |
| Trace store | Reuse trace schema ideas | Store minimal redacted traces; no secrets or raw private payloads by default |

## Critical findings / adaptation hazards

1. **OpenJarvis capability policy is open by default unless configured with `default_deny=True`.** YIYUBOT must use deny-by-default. A missing policy must never mean unrestricted access.
2. **OpenJarvis SkillExecutor permits all skills when `allowed_capabilities=None`.** YIYUBOT must always pass an explicit capability set; an empty set means no permissions.
3. **OpenJarvis MultiEngine is a model-name router, not a privacy/cost policy engine.** Its cloud-prefix fallback is not sufficient for YIYUBOT. The adaptation requires explicit route registration and must not silently send sensitive data to cloud.
4. **OpenJarvis memory persistence is local-file based, and its trace store is SQLite.** These cannot replace YIYUBOT's Cloudflare D1 contract. D1 remains authoritative; derived indexes must be rebuildable.
5. **OpenJarvis agent/tool execution is a host-side Python capability.** It cannot be copied directly into a Cloudflare Worker or iOS/Android app. It needs a separate runtime/service boundary.
6. **OpenJarvis includes shell, browser, filesystem, HTTP, and code-execution tools.** These are not to be enabled wholesale. Each tool needs an explicit permission, input validation, resource limits, and approval policy.
7. **SSRF protections and credential redaction are valuable references**, but must be reimplemented and tested for the actual YIYUBOT networking/runtime boundary rather than assumed portable.

## Compatibility boundary

- Windows can host a local Python/OpenJarvis-derived runtime when the user has a PC.
- iPhone, Android, and web clients should call the central YIYUBOT service; do not assume the Python framework can run unchanged inside iOS/Android.
- Cloudflare Worker and D1 remain untouched until the currently authorized Worker source and current D1/API contracts are reviewed.
- Voice/Echo Muse work is outside this extraction; it is already a separate YIYUBOT workstream.

## Implemented in the adaptation branch

- A privacy-aware inference route selector with explicit local/cloud classification, capability filtering, HTTPS-only endpoints, and no implicit cloud fallback for private/secret data.
- A deny-by-default capability policy with resource-scoped grants and explicit-denial precedence.
- Both modules are isolated from production and do not call provider endpoints or read secrets.

## Status

This audit is source inspection, not a production integration or security certification. The two adaptation primitives have been exercised with 14 Node.js unit tests (7 routing + 7 capability tests). No Worker, D1 table, production secret, or deployment was changed.
