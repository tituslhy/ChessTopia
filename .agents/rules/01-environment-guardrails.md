---
trigger: always_on
---

# Environment & Terminal Execution Guardrails

## Package Manager & Binary Targeting

- **Manager Lock**: This repository strictly uses `npm`. Never introduce `yarn.lock` or `pnpm-lock.yaml`.
- **Binary Execution**: To prevent global environment leaks or version mismatches, always execute workspace binaries using `npx` (e.g., `npx next dev`, `npx eslint`, `npx tsc`) rather than naked global strings.

## Next.js Build & Cache Controls

- **Stale Builds**: When troubleshooting mysterious UI or compilation glitches, the agent is authorized to silently clear the local build cache by executing `rm -rf .next` before running a fresh development or build pass.
- **Production Verification**: Before declaring any feature branch or major task complete, the agent must run `npm run build` to verify that Next.js Server-Side Rendering (SSR) and static optimization compilation succeeds without layout errors.
