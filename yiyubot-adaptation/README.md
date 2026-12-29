# YIYUBOT 2.0 adaptation workspace

This directory is an additive integration workspace. It does **not** replace OpenJarvis and does not modify the existing YIYUBOT Cloudflare Worker or D1 schema.

## Scope

- Reuse architectural patterns from OpenJarvis (engine abstraction, explicit routing, capability checks, traceability).
- Keep YIYUBOT identity, authorization, memory contract, and Cloudflare Worker as the system of record.
- Keep D1 authoritative. Any retrieval index is derived, rebuildable, and never allowed to silently overwrite D1.
- Keep Python/OpenJarvis runtime separate from the Cloudflare Worker runtime. Integrate across a versioned HTTP contract when the existing Worker contract has been reviewed.
- No implicit local-to-cloud fallback for private or secret data.
- No autonomous changes to code, permissions, secrets, or trusted memories.

## Current deliverable

- `inference/router.mjs`: dependency-free route selection policy adapted from the useful idea in OpenJarvis' `MultiEngine`, with explicit privacy boundaries and fail-closed behavior.
- `inference/router.test.mjs`: Node built-in tests for routing and privacy decisions.
- `security/capabilities.mjs`: deny-by-default capability checks adapted from OpenJarvis' capability model.
- `security/capabilities.test.mjs`: Node built-in tests for grants, resource scope, and denial precedence.
- `AUDIT.md`: source-to-adaptation decisions and known incompatibilities.

## Running tests

From a Node.js environment:

```bash
node --test yiyubot-adaptation/inference/router.test.mjs
```

This is an isolated policy module, not yet connected to production inference endpoints. Do not put API keys in this directory or commit them to GitHub.

## Source attribution

The design review references Stanford OpenJarvis, licensed under Apache License 2.0. See the repository's root `LICENSE`. Any future copied or modified source files must retain applicable copyright and license notices and clearly mark modifications.
