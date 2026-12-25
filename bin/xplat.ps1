<#
.SYNOPSIS
    Native Windows PowerShell launcher for xplat-lab (PowerShell 5.1 & 7+).
.DESCRIPTION
    Locates Node.js, discovers standard Windows QEMU directories when
    XPLAT_QEMU_DIR is unset, and forwards arguments to the CLI, TUI, or tests.
#>
$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Resolve-Path (Join-Path $ScriptDir '..')

function Resolve-NodeExe {
    if ($env:XPLAT_NODE -and (Test-Path -LiteralPath $env:XPLAT_NODE)) {
        return $env:XPLAT_NODE
    }
    $cmd = Get-Command node -ErrorAction SilentlyContinue
    if ($cmd -and $cmd.Source) {
        return $cmd.Source
    }
    $candidates = @()
    if ($env:ProgramFiles) {
        $candidates += (Join-Path $env:ProgramFiles 'nodejs\node.exe')
    }
    if ($env:LOCALAPPDATA) {
        $candidates += (Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe')
    }
    foreach ($candidate in $candidates) {
        if (Test-Path -LiteralPath $candidate) {
            return $candidate
        }
    }
    # Generic ancestor Tools\node*\node.exe lookup (up to 3 parent levels).
    $dir = $RepoRoot.Path
    for ($level = 0; $level -le 3; $level++) {
        $toolsDir = Join-Path $dir 'Tools'
        if (Test-Path -LiteralPath $toolsDir) {
            $matches = Get-ChildItem -LiteralPath $toolsDir -Directory -Filter 'node*' -ErrorAction SilentlyContinue
            foreach ($m in $matches) {
                $exe = Join-Path $m.FullName 'node.exe'
                if (Test-Path -LiteralPath $exe) {
                    return $exe
                }
            }
        }
        $parent = Split-Path -Parent $dir
        if (-not $parent -or $parent -eq $dir) {
            break
        }
        $dir = $parent
    }
    return $null
}

function Initialize-WindowsQemuDir {
    if ($env:XPLAT_QEMU_DIR) {
        return
    }
    $onPath = Get-Command 'qemu-system-x86_64.exe' -ErrorAction SilentlyContinue
    if ($onPath) {
        return
    }
    $candidates = @()
    if ($env:ProgramFiles) {
        $candidates += (Join-Path $env:ProgramFiles 'qemu')
    }
    if ($env:LOCALAPPDATA) {
        $candidates += (Join-Path $env:LOCALAPPDATA 'Programs\qemu')
    }
    $dir = $RepoRoot.Path
    for ($level = 0; $level -le 3; $level++) {
        $candidates += (Join-Path $dir 'Tools\QEMU')
        $parent = Split-Path -Parent $dir
        if (-not $parent -or $parent -eq $dir) {
            break
        }
        $dir = $parent
    }
    foreach ($candidate in $candidates) {
        if (Test-Path -LiteralPath (Join-Path $candidate 'qemu-system-x86_64.exe')) {
            $env:XPLAT_QEMU_DIR = $candidate
            return
        }
    }
}

$NodeExe = Resolve-NodeExe
if (-not $NodeExe) {
    Write-Error '[xplat] ERROR: Node.js 20+ not found. Set XPLAT_NODE or add node.exe to PATH.'
    exit 1
}

Initialize-WindowsQemuDir

$Sub = ''
$Rest = @()
if ($args.Count -gt 0) {
    $Sub = [string]$args[0]
    if ($args.Count -gt 1) {
        $Rest = $args[1..($args.Count - 1)]
    }
}

if ($Sub -eq 'tui') {
    & $NodeExe (Join-Path $RepoRoot.Path 'scripts\tui.mjs') @Rest
} elseif ($Sub -eq 'test') {
    & $NodeExe (Join-Path $RepoRoot.Path 'scripts\test.mjs') @Rest
} elseif ($Sub -eq 'vm') {
    & $NodeExe (Join-Path $RepoRoot.Path 'scripts\vm.mjs') @Rest
} else {
    & $NodeExe (Join-Path $RepoRoot.Path 'scripts\vm.mjs') @args
}
exit $LASTEXITCODE
