param(
  [string[]] $MavenArgs = @()
)

$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
  & mvn @MavenArgs quarkus:dev
  $mavenExit = $LASTEXITCODE
} finally {
  Pop-Location
}
exit $mavenExit
