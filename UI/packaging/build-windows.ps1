<#
 Construye UI/release/retail-ui.exe (ejecutable único con wrappe, sin Node ni npm en destino).
 Contiene el binario de Node usado en el build, server/ y el dist/ de Vite.
 Requisitos en la máquina de build: Node >= 22.13 (por node:sqlite), dependencias de UI instaladas
 (npm ci) y wrappe (cargo install wrappe).
 Uso (desde cualquier directorio): powershell -File UI/packaging/build-windows.ps1
#>
$ErrorActionPreference = "Stop"

$ui = Resolve-Path (Join-Path $PSScriptRoot "..")
$release = Join-Path $ui "release"
# Ruta corta: Windows limita las rutas a 260 caracteres y el repo vive en una ruta larga.
$work = Join-Path $env:TEMP "retail-ui-build"
$stage = Join-Path $work "stage"

foreach ($tool in "node", "npm", "wrappe") {
  if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "falta '$tool' en el PATH" }
}
$nodeExe = (Get-Command node).Source
$ver = (& $nodeExe -p "process.versions.node").Split(".") | ForEach-Object { [int]$_ }
if ($ver[0] -lt 22 -or ($ver[0] -eq 22 -and $ver[1] -lt 13)) { throw "se necesita Node >= 22.13 (hay $($ver -join '.'))" }

# 1. Build del frontend (UI/dist).
Push-Location $ui
try {
  npm run build
  if ($LASTEXITCODE) { throw "npm run build falló" }
} finally { Pop-Location }

# 2. Staging: node + servidor + dist + entrada. package.json marca los .js como ESM.
if (Test-Path $work) { Remove-Item -Recurse -Force $work }
New-Item -ItemType Directory -Force $stage, $release | Out-Null
Copy-Item $nodeExe (Join-Path $stage "node.exe")
Copy-Item -Recurse (Join-Path $ui "server") (Join-Path $stage "server")
Copy-Item -Recurse (Join-Path $ui "dist") (Join-Path $stage "dist")
Copy-Item (Join-Path $PSScriptRoot "entrada.mjs") (Join-Path $stage "entrada.mjs")
Set-Content -Encoding ascii (Join-Path $stage "package.json") '{ "type": "module" }'

# 3. Empaquetado. Node resuelve un script relativo contra el directorio actual, así que la entrada
#    se importa relativa a node.exe (el directorio desempaquetado). Los argumentos del usuario van tras "--".
$importar = "import { pathToFileURL } from 'node:url'; await import(new URL('entrada.mjs', pathToFileURL(process.execPath)));"
$out = Join-Path $release "retail-ui.exe"
wrappe $stage "node.exe" $out --unpack-target local --unpack-directory retail-ui --versioning replace `
  --console always --show-information none -- "--disable-warning=ExperimentalWarning" "--input-type=module" `
  "-e" "$importar" "--"
if ($LASTEXITCODE) { throw "wrappe falló" }

Remove-Item -Recurse -Force $work
"OK: $out ({0:N1} MB)" -f ((Get-Item $out).Length / 1MB)
