[CmdletBinding()]
param(
  [string]$InstallDir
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

  return (Test-Path (Join-Path $Path 'Cursor.exe')) -and (Test-Path (Join-Path $Path 'resources\app\package.json'))
}

function Resolve-CursorInstallDir {
  param(
    [string]$WorkspaceRoot,
    [string]$RequestedInstallDir
  )

  $candidates = @()
  if ($RequestedInstallDir) {
    $candidates += [IO.Path]::GetFullPath($RequestedInstallDir)
  }

  $manifestPath = Join-Path $WorkspaceRoot 'state\build-manifest.json'
  if ((Test-Path $manifestPath) -and -not $RequestedInstallDir) {
    try {
      $manifest = Get-Content $manifestPath -Raw -Encoding utf8 | ConvertFrom-Json
      if ($manifest.installDir) {
        $candidates += $manifest.installDir
      }
    } catch {
    }
  }

  $candidates += Join-Path $WorkspaceRoot 'cursor'
  if ($env:LOCALAPPDATA) {
    $candidates += Join-Path $env:LOCALAPPDATA 'Programs\Cursor'
    $candidates += Join-Path $env:LOCALAPPDATA 'Programs\cursor'
  }

  foreach ($candidate in ($candidates | Where-Object { $_ } | Select-Object -Unique)) {
    if (Test-CursorInstallDir -Path $candidate) {
      return $candidate
    }
  }

  throw 'No supported Cursor install directory was found.'
}

$workspaceRoot = Get-WorkspaceRoot
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  throw 'Node.js was not found in PATH. Please install Node.js first.'
}

$resolvedInstallDir = Resolve-CursorInstallDir -WorkspaceRoot $workspaceRoot -RequestedInstallDir $InstallDir

Write-Host '[Environment]'
Write-Host "  - Workspace root: $workspaceRoot"
Write-Host "  - Cursor path: $resolvedInstallDir"
Write-Host "  - Node path: $($node.Source)"
Write-Host ''

& $node.Source (Join-Path $PSScriptRoot 'cursor-zh-tool.js') verify --install-dir $resolvedInstallDir
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}
