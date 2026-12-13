---
name: systematic-debugging
description: Use when fixing any bug, failing test, crash or unexpected behavior, before proposing a fix.
---

# Systematic debugging

Adapted and condensed from obra/superpowers (MIT). Do not fix what you have not understood.

1. **Reproduce.** Get the exact error, stack trace or steps. Prefer a failing test in `mobile/tests/`. If it cannot be reproduced, gather evidence (logs, data, recent commits) instead of guessing.
2. **Find the root cause.** Read the code path end to end and check recent changes (`git log -p`, `git diff`). Compare with similar code that works. Trace bad data back to where it first goes wrong, not where it surfaces.
3. **One hypothesis at a time.** Write it down ("X fails because Y"), make the smallest change that tests it, and check the result. Do not stack several fixes at once.
4. **Fix at the source.** Make the reproduction pass, then run `npm run check` and the relevant `npm test` in `mobile/`, and report the output.

If three fixes in a row fail, stop. Report what you tried and what you learned, and question the approach or design instead of trying a fourth patch.
