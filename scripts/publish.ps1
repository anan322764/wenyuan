# Publish this repository to GitHub and print the pull-request link.
#
# Usage:
#   .\scripts\publish.ps1 -RepoUrl https://github.com/<your-name>/wenyuan.git
#
# It configures origin, pushes main and the feature branch, then prints the
# URL for opening the pull request. ASCII only on purpose: Windows PowerShell
# 5.1 reads .ps1 files with the system ANSI code page.

param(
  [Parameter(Mandatory = $true)]
  [string]$RepoUrl,

  [string]$Branch = 'feat/report-summary'
)

$ErrorActionPreference = 'Stop'

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  throw 'git not found in PATH. Install Git for Windows first.'
}

$existing = & git remote 2>$null
if ($existing -contains 'origin') {
  & git remote set-url origin $RepoUrl
  Write-Host "origin updated -> $RepoUrl"
} else {
  & git remote add origin $RepoUrl
  Write-Host "origin added -> $RepoUrl"
}

& git push -u origin main
if ($LASTEXITCODE -ne 0) {
  throw 'push main failed: check the repository URL and your GitHub credentials'
}

& git push -u origin $Branch
if ($LASTEXITCODE -ne 0) {
  throw "push $Branch failed"
}

$base = $RepoUrl -replace '\.git$', ''

Write-Host ''
Write-Host 'Branches pushed. Next steps:' -ForegroundColor Green
Write-Host "1) Open: $base/compare/main...$Branch`?expand=1"
Write-Host '2) Title: refactor(report): extract testable report summary'
Write-Host '3) Body: paste the content of docs/PR-001-report.md'
Write-Host '4) Merge after CI turns green, then run: git checkout main; git pull'

if (Get-Command gh -ErrorAction SilentlyContinue) {
  Write-Host ''
  Write-Host 'gh CLI detected, you can also run:'
  Write-Host "gh pr create --base main --head $Branch --title 'refactor(report): extract testable report summary' --body-file docs/PR-001-report.md"
}
