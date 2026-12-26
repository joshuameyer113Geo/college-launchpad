# AGENTS.md

This repository follows the harness vendored in `harness/`, copied from [joshuameyer113Geo/q-agent-harness](https://github.com/joshuameyer113Geo/q-agent-harness). Start with `harness/AGENTS.md`.

## Project

College Launchpad: a zero-resource California college onboarding app. Product content lives in `docs/`; guide code lives in `src/guides/`. The layout is defined in `docs/mobile-first-ia-spec.md`.

## Rules

- Be truthful about what is done and verified. Do not report unfinished work as complete.
- Keep the student's language plain and the layout mobile-first.
- Never collect or store SSNs, dates of birth, passwords, backup codes, or tax records in the app. Link out to official sites.
- Do not force-push or delete without approval.
- Verify with tests before reporting (for example `node --experimental-strip-types --test src/guides/fafsa/fafsaLogic.test.mjs`).
- Log finished work in `harness/memory/episodic/task-log.md`.
