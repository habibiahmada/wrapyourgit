# 0042. Changes reach main through dev

- Status: Accepted
- Date: 2026-12-29
- Amends: [ADR-0014](0014-contribution-workflow-enforcement.md)

## Context

Since ADR-0014 every pull request, Dependabot's included, merged straight into `main`. The maintainer wants a step between: work lands on `dev`, and `dev` is promoted to `main` when it is ready. A `dev` branch existed, but it held the rejected soft-look ride (105 commits `main` never took) and had fallen 70 commits behind `main`, so promoting it would have brought the old ride back.

## Decision

1. **`dev` starts again from `main`.** On 2026-12-29 `dev` was moved to `main`'s commit; its earlier history is kept as the tag `archive/dev-2026-12-16`.
2. **Every change merges into `dev`.** Issue branches come from `dev` (`gh issue develop N --base dev`), and their pull requests target it. Dependabot targets it too (`target-branch: dev`).
3. **`dev` is promoted to `main` by one pull request from `dev`**, with a Conventional title and a `Closes #N` line for every issue it brings in: GitHub closes an issue only when the closing pull request merges into the default branch, so a pull request into `dev` leaves its issue open. It merges with a merge commit, like every pull request.
4. **`dev` is guarded like `main`.** The policy refuses commits and pushes on `dev`, and accepts `dev` as the head of a pull request. The ruleset `.github/rulesets/dev.json` takes changes only through pull requests with the three checks green, and forbids deleting or force-pushing `dev`; that also keeps "delete branch on merge" from removing it after a promotion.

## Alternatives

- **Merge `main` into the old `dev`:** keeps its history, but a promotion would carry the rejected ride into `main`, and the merge itself conflicts across the whole ride.
- **Keep merging into `main`:** simpler, but not the flow the maintainer asked for.

## Consequences

- An issue stays open until the promotion that brings its change to `main`; the promotion pull request lists them.
- A promotion pull request may need `gh pr update-branch` when `main` has moved (the `main` ruleset requires it up to date); with all changes going through `dev`, it rarely will.
- `bun scripts/github-settings.ts` applies the `dev` ruleset; until it runs, only the hooks and the `Policy` check guard `dev`.
