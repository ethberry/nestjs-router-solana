<!-- Shared rule (stacks: base). Maintained outside this repository; local edits are overwritten. -->

# Long-running commands: inside the sandbox

The user's rule (2026-12-04): every command runs only inside the agent's own sandbox. No progress indicator is required; the user asked to drop it, because a progress line does not show real progress.

1. **Only inside the sandbox.** Every command runs with the Bash tool inside the sandbox. Never in a Terminal panel tab (`run_in_terminal`), never with the sandbox switched off, and never as a script started outside the sandbox, because those ask the user for permission every time. A step the sandbox really cannot do (Docker, for example) is asked once, through the permission prompt, and never worked around.
2. **Long means in the background.** A command that may run longer than ~60 seconds runs with `run_in_background: true`, not with a raised foreground `timeout`, not in `&` subshells, and not in polling loops. Always long, no estimate needed:
   - `npm i`, `npm ci`, `npm install`, `npm uninstall`;
   - any build (`build`, `build:full`, `nest build`, `tsc` over a project, webpack);
   - any test run (jest, playwright, hardhat, `npm t`, `test:e2e`);
   - migrations;
   - starting an app to see whether it starts;
   - anything over many repositories.
   Several steps go into one script in the scratchpad, run as `bash <script>`.
3. **Output to a log file.** The command writes its full output to a log in the scratchpad (`2>&1 | tee <log>`, or `> <log> 2>&1`). Read the log afterwards with `grep` for what matters; never paste it whole into the chat.
4. **One wake-up per run.** The background run wakes the agent once, when it ends, with its exit code. The script exits with the code of the step that decides the result, not of a filter after it (`set -o pipefail`, or `exit ${PIPESTATUS[0]}`). Meanwhile do other work or end the turn. Never poll the log, never use a watch that sends a message per line, and never wait without that wake-up. A run that may hang gets its own `timeout <minutes>m`.
5. **In the chat:** one line when the run starts (what runs, the log's full path), then the result when it ends, fails or hangs. No progress lines.
6. **Stop on a slip.** A command sent the wrong way (a terminal tab, outside the sandbox, a long foreground Bash) is admitted in the next message, stopped, and restarted the right way.

## A release over several repositories

One script runs every step of every repository in order and stops at the first failing step, so a failed build never reaches publish:

```bash
#!/bin/bash
set -o pipefail
C=<folder with the checkouts>; LOG=$C/release.log; : > "$LOG"
REPOS="repo-a repo-b"   # release order: a lower level first
STEPS=("git fetch -q origin" "git checkout -q -B main origin/main" "git status --short" "npm ci" "npm run build" "npm run lerna:version -- minor --yes" "npm run lerna:publish")
for r in $REPOS; do
  cd "$C/$r" || exit 1
  for s in "${STEPS[@]}"; do
    echo "== $r: $s" >> "$LOG"
    sh -c "$s" >> "$LOG" 2>&1 || { echo "== FAILED: $r: $s" >> "$LOG"; exit 1; }
  done
done
echo "== done" >> "$LOG"
```

- `git status --short` before versioning shows any leftover change that would block `lerna version`.
- Each release still needs the user's explicit yes.
- The bump is always named (`minor` or `patch`), and the `Changes:` lines in the log are read before publishing: a major stops the release (`packages` rule).
