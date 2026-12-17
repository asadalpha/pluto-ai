---
name: linux
description: Linux systems and Bash shell engineering covering strict shell safety, safe path/quoting handling, systemd services, process and port diagnostics, permissions, and composable CLI pipelines. Use when writing shell scripts or debugging Linux environments.
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: systems
---

# Linux & Bash Systems

Defensive Linux administration and shell scripting practices that prevent word-splitting bugs, silent failures, and unsafe permission changes.

## When to Activate

- Writing `#!/usr/bin/env bash` or POSIX `sh` scripts, `systemd` unit files, or cron/CI automation.
- Investigating Linux processes, open ports, disk usage, journal logs, file permissions, or network connectivity.

## Core Invariants

1. **Strict Bash Safety Header**
   - Start Bash scripts with:
     ```bash
     #!/usr/bin/env bash
     set -Eeuo pipefail
     IFS=$'\n\t'
     ```
   - Understand `set -e` caveats: commands inside `if`, `while`, `||`, or `&&` do not abort; check explicit exit codes when capturing expected failures.
   - Use `trap cleanup EXIT` for temporary files (`mktemp -d`) so interrupted scripts leave no stale artifacts.
2. **Quoting, Variables & Iteration**
   - Always double-quote variable expansions (`"$var"`, `"${arr[@]}"`) to prevent word splitting and glob expansion on filenames containing spaces.
   - Prefer `[[ ... ]]` over `[ ... ]` in Bash, `$(...)` over backticks, and `printf '%s\n' "$var"` over `echo "$var"` (which breaks on flags like `-n` or backslashes).
   - Never parse `ls` output (`for f in $(ls)`); use shell globs (`for f in ./*.log; do [ -e "$f" ] || continue; ...`) or `find ... -print0 | while IFS= read -r -d '' file; do ...`.
3. **Fast System & Service Diagnostics**
   - Ports & sockets: `ss -tulpn` (prefer `ss` over deprecated `netstat`).
   - Processes & resources: `ps aux --sort=-%mem`, `lsof -i :PORT`, `df -h`, `du -sh *`, `free -h`.
   - `systemd` services & logs: `systemctl status <unit>`, `journalctl -u <unit> -n 100 --no-pager -f`.
4. **Permissions & Privileges**
   - Never apply `chmod 777` to "fix" permission errors; inspect ownership (`ls -la`, `id`, `namei -l <path>`) and apply minimal modes (`644` files, `755` executables/dirs, `600` private keys/secrets).

## Anti-Patterns to Avoid

- **`eval` on untrusted strings or unquoted `$@`**: Opens command-injection holes.
- **`curl ... | bash` without checksum/signature verification** in automated production provisioning.
- **`rm -rf "${DIR}/"` without checking `[[ -n "${DIR:-}" ]]`**: Catastrophic if `$DIR` is unset and `set -u` is missing (`${DIR:?must be set}`).

## Verification Checklist

```bash
shellcheck script.sh
bash -n script.sh
```
