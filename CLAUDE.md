# The David

Local-first strength and running analytics from Garmin FIT files, with a marble statue theme.

Spec-driven: read these before changing anything.

- `docs/SPEC.md`: requirements (FR-/NFR- IDs with acceptance criteria) + the Marble design system (§11)
- `docs/ALGORITHMS.md`: every formula. Implemented as pure functions in `src/lib/calc/`, constants in `config.ts`
- `docs/PLAN.md`: phases, tasks, exit criteria
- `docs/DECISIONS.md`: decisions D-xx and open items O-x. Supersede, don't edit

Rules

- Cite requirement IDs in commits and PRs. Update the spec docs in the same change as the code.
- Write tests first for anything in `src/lib/calc/` and `src/lib/import/`.
- v1 sends no user data to any server. Store SI units and convert only for display.

@AGENTS.md
