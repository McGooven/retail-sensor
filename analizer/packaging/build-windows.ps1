<#
 Construye analizer/dist/analizer.exe (ejecutable único con wrappe, sin Python ni uv en destino).
 Requisitos en la máquina de build: uv y wrappe (cargo install wrappe).
 Uso (desde cualquier directorio): powershell -File analizer/packaging/build-windows.ps1 [-PythonVersion 3.13]
#>
param([string]$PythonVersion = "3.13")
$ErrorActionPreference = "Stop"

$analizer = Resolve-Path (Join-Path $PSScriptRoot "..")
$repo = Resolve-Path (Join-Path $analizer "..")
$dist = Join-Path $analizer "dist"
# El trabajo va a una ruta corta: Windows limita las rutas a 260 caracteres y el repo vive en una ruta larga.
$work = Join-Path $env:TEMP "analizer-build"
$stage = Join-Path $work "stage"

foreach ($tool in "uv", "wrappe") {
  if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "falta '$tool' en el PATH" }
}

if (Test-Path $work) { Remove-Item -Recurse -Force $work }
New-Item -ItemType Directory -Force $stage, $dist | Out-Null

# 1. Python standalone (python-build-standalone) gestionado por uv, copiado al staging.
$pyHome = Join-Path $work "uv-python"
$env:UV_PYTHON_INSTALL_DIR = $pyHome
uv python install --no-bin $PythonVersion
if ($LASTEXITCODE) { throw "uv python install falló" }
$pyDir = Get-ChildItem $pyHome -Directory | Where-Object { $_.Name -like "cpython-*" } | Select-Object -First 1
robocopy $pyDir.FullName (Join-Path $stage "python") /E /XD __pycache__ /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy falló" }
$py = Join-Path $stage "python\python.exe"

# 2. Paquete + dependencias dentro del site-packages del Python embebido.
#    El marcador EXTERNALLY-MANAGED se quita: este Python es una copia desechable.
Get-ChildItem (Join-Path $stage "python") -Recurse -Filter "EXTERNALLY-MANAGED" | Remove-Item -Force
uv pip install --python $py --no-cache $analizer
if ($LASTEXITCODE) { throw "uv pip install falló" }

# 3. Recursos que el código busca desde la raíz (paths.py): db/schema.sql y analizer/resources.
New-Item -ItemType Directory -Force (Join-Path $stage "db") | Out-Null
Copy-Item (Join-Path $repo "db\schema.sql") (Join-Path $stage "db\schema.sql")
Copy-Item -Recurse (Join-Path $analizer "resources") (Join-Path $stage "analizer\resources")

# 4. Empaquetado: la entrada ejecuta analizer.cli.main; los argumentos del usuario se agregan al final.
$out = Join-Path $dist "analizer.exe"
wrappe $stage "python\python.exe" $out --unpack-target local --unpack-directory analizer --versioning replace `
  --console always --show-information none -- "-c" "import sys; from analizer.cli import main; sys.exit(main())"
if ($LASTEXITCODE) { throw "wrappe falló" }

Remove-Item -Recurse -Force $work
"OK: $out ({0:N1} MB)" -f ((Get-Item $out).Length / 1MB)
