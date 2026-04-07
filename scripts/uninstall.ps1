[CmdletBinding()]
param(
  [string]$InstallDir
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Get-WorkspaceRoot {
  return Split-Path -Parent $PSScriptRoot
}

function Get-BuildManifest {
  param([string]$WorkspaceRoot)

  $manifestPath = Join-Path $WorkspaceRoot 'state\build-manifest.json'
  if (-not (Test-Path $manifestPath)) {
    return $null
  }

  return Get-Content $manifestPath -Raw -Encoding utf8 | ConvertFrom-Json
}

function Resolve-CursorInstallDir {
  param(
    [string]$WorkspaceRoot,
    [string]$RequestedInstallDir,
    $Manifest
  )

  $candidates = @()
  if ($RequestedInstallDir) {
    $candidates += [IO.Path]::GetFullPath($RequestedInstallDir)
  }
  if ($Manifest -and $Manifest.installDir) {
    $candidates += $Manifest.installDir
  }
  $candidates += Join-Path $WorkspaceRoot 'cursor'
  if ($env:LOCALAPPDATA) {
    $candidates += Join-Path $env:LOCALAPPDATA 'Programs\Cursor'
    $candidates += Join-Path $env:LOCALAPPDATA 'Programs\cursor'
  }

  foreach ($candidate in ($candidates | Where-Object { $_ } | Select-Object -Unique)) {
    if ((Test-Path (Join-Path $candidate 'resources\app\package.json')) -and (Test-Path (Join-Path $candidate 'Cursor.exe'))) {
      return $candidate
    }
  }

  throw 'No Cursor install directory was found for uninstall.'
}

function Get-BackupRoot {
  param(
    [string]$WorkspaceRoot,
    $Manifest
  )

  if ($Manifest -and $Manifest.backupDir -and (Test-Path $Manifest.backupDir)) {
    return $Manifest.backupDir
  }

  $backupRoot = Join-Path $WorkspaceRoot 'state\backups'
  if (-not (Test-Path $backupRoot)) {
    return $null
  }

  $latest = Get-ChildItem $backupRoot -Directory | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  return $latest.FullName
}

function Restore-FromBackup {
  param(
    [string]$BackupDir,
    [string]$RelativePath,
    [string]$TargetPath
  )

  if (-not $BackupDir) {
    return $false
  }

  $sourcePath = Join-Path $BackupDir $RelativePath
  if (-not (Test-Path $sourcePath)) {
    return $false
  }

  Copy-Item -LiteralPath $sourcePath -Destination $TargetPath -Force
  return $true
}

$workspaceRoot = Get-WorkspaceRoot
$manifest = Get-BuildManifest -WorkspaceRoot $workspaceRoot
$resolvedInstallDir = Resolve-CursorInstallDir -WorkspaceRoot $workspaceRoot -RequestedInstallDir $InstallDir -Manifest $manifest
$backupDir = Get-BackupRoot -WorkspaceRoot $workspaceRoot -Manifest $manifest

$packageJsonPath = Join-Path $resolvedInstallDir 'resources\app\package.json'
$nlsMessagesPath = Join-Path $resolvedInstallDir 'resources\app\out\nls.messages.json'
$translatorBootstrapPath = Join-Path $resolvedInstallDir 'resources\app\out\cursorTranslatorMain.js'
$mainTranslatedPath = Join-Path $resolvedInstallDir 'resources\app\out\main_translated.js'
$workbenchTranslatedPath = Join-Path $resolvedInstallDir 'resources\app\out\vs\workbench\workbench.desktop.main_translated.js'
$desktopShortcutPath = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Cursor 中文版.lnk'

$restoredPackage = Restore-FromBackup -BackupDir $backupDir -RelativePath 'resources\app\package.json' -TargetPath $packageJsonPath
$restoredNls = Restore-FromBackup -BackupDir $backupDir -RelativePath 'resources\app\out\nls.messages.json' -TargetPath $nlsMessagesPath

if (-not $restoredPackage -and (Test-Path $packageJsonPath)) {
  $packageJson = Get-Content $packageJsonPath -Raw -Encoding utf8 | ConvertFrom-Json
  if ($packageJson.main -ne './out/main.js') {
    $packageJson.main = './out/main.js'
    $packageJson | ConvertTo-Json -Depth 100 | Set-Content -Path $packageJsonPath -Encoding utf8
  }
}

foreach ($file in @($translatorBootstrapPath, $mainTranslatedPath, $workbenchTranslatedPath)) {
  if (Test-Path $file) {
    Remove-Item -LiteralPath $file -Force
  }
}

if (Test-Path $desktopShortcutPath) {
  Remove-Item -LiteralPath $desktopShortcutPath -Force
}

Write-Host '[Uninstall complete]'
Write-Host "  - Cursor path: $resolvedInstallDir"
Write-Host "  - Backup source: $backupDir"
Write-Host "  - package.json restored: $restoredPackage"
Write-Host "  - nls.messages.json restored: $restoredNls"
Write-Host '  - User data was not deleted.'
