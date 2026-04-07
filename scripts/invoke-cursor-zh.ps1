[CmdletBinding()]
param(
  [ValidateSet('apply', 'ensure', 'verify', 'start')]
  [string]$Command = 'verify',

  [switch]$Force,

  [switch]$NoShortcut,

  [string]$InstallDir
)

$ErrorActionPreference = 'Stop'

$scriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$workspaceRoot = Split-Path -Parent $scriptRoot
$toolPath = Join-Path $scriptRoot 'cursor-zh-tool.js'

if (-not $InstallDir) {
  $InstallDir = Join-Path $workspaceRoot 'cursor'
}

$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCommand) {
  throw 'Node.js was not found in PATH. Please install Node.js or add it to PATH first.'
}

$arguments = @($toolPath, $Command, '--install-dir', $InstallDir)

if ($Force) {
  $arguments += '--force'
}

if ($NoShortcut) {
  $arguments += '--no-shortcut'
}

& $nodeCommand.Source @arguments
$exitCode = $LASTEXITCODE

if ($exitCode -ne 0) {
  exit $exitCode
}
