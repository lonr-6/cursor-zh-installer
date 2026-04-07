[CmdletBinding()]
param(
  [string]$InstallDir,
  [switch]$Force,
  [switch]$NoShortcut
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Get-WorkspaceRoot {
  return Split-Path -Parent $PSScriptRoot
}

function Test-CursorInstallDir {
  param([string]$Path)

  if ([string]::IsNullOrWhiteSpace($Path)) {
    return $false
  }

  $cursorExe = Join-Path $Path 'Cursor.exe'
  $packageJson = Join-Path $Path 'resources\app\package.json'
  return (Test-Path $cursorExe) -and (Test-Path $packageJson)
}

function Get-CursorInstallCandidates {
  param(
    [string]$WorkspaceRoot,
    [string]$RequestedInstallDir
  )

  $items = New-Object System.Collections.Generic.List[string]

  if ($RequestedInstallDir) {
    [void]$items.Add([IO.Path]::GetFullPath($RequestedInstallDir))
  }

  [void]$items.Add((Join-Path $WorkspaceRoot 'cursor'))

  if ($env:LOCALAPPDATA) {
    [void]$items.Add((Join-Path $env:LOCALAPPDATA 'Programs\Cursor'))
    [void]$items.Add((Join-Path $env:LOCALAPPDATA 'Programs\cursor'))
  }

  if ($env:ProgramFiles) {
    [void]$items.Add((Join-Path $env:ProgramFiles 'Cursor'))
  }

  if (${env:ProgramFiles(x86)}) {
    [void]$items.Add((Join-Path ${env:ProgramFiles(x86)} 'Cursor'))
  }

  return $items | Where-Object { $_ } | Select-Object -Unique
}

function Resolve-CursorInstallDir {
  param(
    [string]$WorkspaceRoot,
    [string]$RequestedInstallDir
  )

  foreach ($candidate in Get-CursorInstallCandidates -WorkspaceRoot $WorkspaceRoot -RequestedInstallDir $RequestedInstallDir) {
    if (Test-CursorInstallDir -Path $candidate) {
      return $candidate
    }
  }

  throw 'No supported Cursor install directory was found. Re-run with -InstallDir "<Cursor install path>".'
}

function Ensure-Node {
  $node = Get-Command node -ErrorAction SilentlyContinue
  if (-not $node) {
    throw 'Node.js was not found in PATH. Please install Node.js first.'
  }

  return $node.Source
}

function Ensure-RootWrapperFiles {
  param([string]$WorkspaceRoot)

  $templateRoot = Join-Path $WorkspaceRoot 'templates'
  $names = @(
    'apply-cursor-zh.cmd',
    'ensure-cursor-zh.cmd',
    'verify-cursor-zh.cmd',
    'start-cursor-zh.cmd'
  )

  foreach ($name in $names) {
    $templatePath = Join-Path $templateRoot $name
    $targetPath = Join-Path $WorkspaceRoot $name

    if (-not (Test-Path $templatePath)) {
      continue
    }

    Copy-Item -LiteralPath $templatePath -Destination $targetPath -Force
  }
}

$workspaceRoot = Get-WorkspaceRoot
$resolvedInstallDir = Resolve-CursorInstallDir -WorkspaceRoot $workspaceRoot -RequestedInstallDir $InstallDir
$nodePath = Ensure-Node

New-Item -ItemType Directory -Force -Path (Join-Path $workspaceRoot 'state') | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $workspaceRoot 'translations\cache') | Out-Null
Ensure-RootWrapperFiles -WorkspaceRoot $workspaceRoot

$toolArgs = @(
  (Join-Path $PSScriptRoot 'cursor-zh-tool.js'),
  'apply',
  '--install-dir',
  $resolvedInstallDir
)

if ($Force) {
  $toolArgs += '--force'
}

if ($NoShortcut) {
  $toolArgs += '--no-shortcut'
}

& $nodePath @toolArgs
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

Write-Host ''
Write-Host '[Install complete]'
Write-Host "  - Workspace root: $workspaceRoot"
Write-Host "  - Cursor path: $resolvedInstallDir"
Write-Host '  - Verify command: powershell -ExecutionPolicy Bypass -File .\scripts\doctor.ps1'
Write-Host '  - Start command: .\start-cursor-zh.cmd'
