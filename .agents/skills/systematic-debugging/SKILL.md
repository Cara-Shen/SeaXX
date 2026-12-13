---
name: systematic-debugging
description: Use when fixing any bug, failing test, crash or unexpected behavior, before proposing a fix.
---

# Systematic debugging

Adapted and condensed from [obra/superpowers](https://github.com/obra/superpowers/tree/522986dabe61efd8bee711a6ffe30df679cf6195) (MIT, © 2025 Jesse Vincent; see `LICENSE` in this folder). Do not fix what you have not understood.

1. **Reproduce.** Get the exact error, stack trace or steps. Use a failing test in `mobile/tests/`, stable reproduction steps, or device logs for issues that only appear on a phone or a particular network. If it cannot be reproduced, gather evidence (logs, data, recent commits) instead of guessing.
2. **Find the root cause.** Read the code path end to end and check recent changes (`git log -p`, `git diff`). Compare with similar code that works. Trace bad data back to where it first goes wrong, not where it surfaces.
3. **One hypothesis at a time.** Write it down ("X fails because Y"), make the smallest change that tests it, and check the result. Do not stack several fixes at once.
4. **Fix at the source.** Confirm the reproduction now passes, then run the checks in "Done means verified" in the root `AGENTS.md`.

If three hypotheses in a row prove wrong, stop changing code and go back to step 1 to gather fresh evidence; question the approach or design rather than trying a fourth patch. Hand off to the user only when you need their device, account access or a product decision.
