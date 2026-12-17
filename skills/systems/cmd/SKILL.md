---
name: cmd
description: Windows CMD, PowerShell (5.1 & 7+), and cross-platform CLI execution rules covering quoting traps, command chaining differences, environment variable scoping, PATH handling, and process/port diagnostics. Use when running or automating Windows terminal commands.
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: systems
---

# Windows CMD & PowerShell CLI

Reliable command-line execution and scripting on Windows—eliminating shell dialect mismatches, quoting corruption, and broken POSIX assumptions.

## When to Activate

- Executing terminal commands or writing `.cmd` / `.bat` / `.ps1` automation on Windows.
- Debugging quoting failures, path-with-spaces bugs, exit code propagation, or port/process locks on Windows hosts.

## Core Invariants

1. **Know Which Windows Shell You Are Targeting**
   - **Windows PowerShell 5.1** (`powershell.exe`): Does **not** support `&&` or `||` command chaining (PowerShell 7+ `pwsh` does). Use `;` and check `$LASTEXITCODE` (for native EXEs) and `$?` (for cmdlets).
   - **CMD** (`cmd.exe`): Supports `&&` and `||`, uses `%VAR%` (not `$VAR`), and expands environment variables once at parse time unless `Setlocal EnableDelayedExpansion` (`!VAR!`) is enabled inside `for`/`if` blocks.
   - Never assume GNU/POSIX binaries or flags (`grep`, `sed`, `awk`, `rm -rf`, `head -n`, `tail -n`, `ls -la`, `cat`) exist or behave identically in PowerShell/CMD—use native cmdlets (`Select-String`, `Get-Content -Head/-Tail`, `Remove-Item -Recurse -Force`, `Get-ChildItem`) or cross-platform Node/Python scripts.
2. **Quoting & Path Escaping Rules**
   - Always quote paths containing spaces (`"C:\Program Files\..."` or `& "C:\path\tool.exe"` in PowerShell).
   - In PowerShell, `&` is the call operator needed when invoking a quoted executable path; backtick `` ` `` is the escape character (not `\`), while `cmd.exe` uses `^` to escape special characters (`&`, `|`, `<`, `>`, `^`).
   - When passing JSON or complex flags from PowerShell 5.1 to native tools (`node`, `curl.exe`, `git`), beware of PowerShell stripping unescaped inner quotes—prefer `ConvertTo-Json` piped via stdin, `@'` here-strings, or `--%` stop-parsing when needed.
3. **Exit Codes & Pipeline Safety**
   - In `.bat`/`.cmd`, check `if errorlevel 1 exit /b 1` (or `|| exit /b 1`) after build/test steps; never silently ignore failed subcommands.
   - In `.ps1`, set `$ErrorActionPreference = "Stop"` for cmdlet failures AND explicitly check `if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }` after external CLI tools (`git`, `pnpm`, `docker`, `python`).
4. **Windows Port & Process Diagnostics**
   - Check port owners: `Get-NetTCPConnection -LocalPort 3000 | Select-Object OwningProcess, State` or `netstat -ano | findstr :3000`.
   - Inspect/stop process: `Get-Process -Id <PID>` / `Stop-Process -Id <PID>` (or `tasklist /FI "PID eq <PID>"` / `taskkill /PID <PID> /F` in CMD).

## Anti-Patterns to Avoid

- **Using `curl` alias in Windows PowerShell 5.1**: `curl` is an alias for `Invoke-WebRequest` (`iwr`) with incompatible flags; invoke `curl.exe` explicitly when GNU curl behavior is needed.
- **Unquoted `rmdir /s /q %DIR%` or `Remove-Item $dir -Recurse -Force` without guarding non-empty path**: Always assert the path is defined and expected first.

## Verification Checklist

```powershell
# PowerShell syntax & dry check
$ErrorActionPreference = "Stop"
Get-Command <tool>
```
