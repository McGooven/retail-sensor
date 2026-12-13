# Empaquetado del Analizer con wrappe (opcional)

[wrappe](https://github.com/Systemcluster/wrappe) empaqueta un Python standalone (python-build-standalone, obtenido con `uv python install`) más el paquete `analizer` instalado en un único ejecutable. En la máquina destino no hacen falta ni Python ni uv. El flujo de referencia sigue siendo `uv run analizer`.

El ejecutable corre `analizer.cli.main`; los argumentos del usuario se pasan tal cual. Contiene `db/schema.sql` y `analizer/resources/` (config y reglas), que `paths.py` localiza buscando `db/schema.sql` hacia arriba desde el paquete instalado, así que no hizo falta cambiar `src/`.

Al primer arranque wrappe descomprime el contenido en el directorio local del usuario (`--unpack-target local`, carpeta `analizer` vía `--unpack-directory`: sin ese flag se infiere del staging y chocaría con el ejecutable de la UI) y lo reutiliza después (el primer arranque es algo más lento). Con `--versioning replace` una nueva versión reemplaza a la anterior.

## Windows

Requisitos en la máquina de build: `uv` y `wrappe` (`cargo install wrappe`, que requiere [Rust](https://rustup.rs/); versión probada 1.0.7).

```powershell
powershell -File analizer/packaging/build-windows.ps1   # opcional: -PythonVersion 3.13
```

Salida: `analizer/dist/analizer.exe` (~18 MB; `dist/` está ignorado por git). El trabajo intermedio se hace en `%TEMP%\analizer-build` (ruta corta: el límite de 260 caracteres de Windows rompe la copia desde una ruta larga del repo) y se borra al terminar.

## Linux (o WSL) y macOS

Los mismos pasos, dentro de la distribución WSL, en cualquier Linux o en macOS, con `uv`, Rust y `wrappe` instalados allí:

```bash
cargo install wrappe
bash analizer/packaging/build-linux.sh   # opcional: argumento con la versión de Python
```

Salida: `analizer/dist/analizer`. El script `build-linux.sh` es el equivalente de `build-windows.ps1`; solo se verificó el de Windows (la WSL de desarrollo no tenía `uv` ni `cargo`). En macOS debería funcionar igual (el Python de uv usa el mismo esquema `bin/python3`), pero está pendiente de probar; un binario sin firmar puede requerir `xattr -d com.apple.quarantine analizer` al copiarlo a otro equipo.

Si se clona en Windows y se compila desde WSL sobre esa misma copia, `.gitattributes` mantiene los `.sh` con finales LF para que bash pueda ejecutarlos.

## Uso y verificación

```bash
analizer.exe --check-rules
analizer.exe --input csv --path lecturas_24h.csv --db alarmas.db
```

Salida esperada con `docs/resources/lecturas_24h.csv`:

```
EQ_04 | SIN_REPORTE | 2026-12-11 09:00:00 | 35
EQ_02 | TEMP_ALTA_SOSTENIDA | 2026-12-11 14:20:00 | 40
```

Para comprobar que no depende de Python ni uv, ejecutarlo desde un directorio fuera del repo con un PATH reducido (en Git Bash: `PATH=/c/WINDOWS/system32:/c/WINDOWS ./analizer.exe --check-rules`).

Notas:

- `--path` y `--db` relativos se resuelven contra el directorio actual; con `INPUT_PATH`/`DB_PATH` relativos se resuelven contra el directorio desempaquetado, por lo que conviene usar los flags o rutas absolutas.
- Para usar reglas propias junto al ejecutable: copiar `analizer/resources/` a una carpeta y pasar `--config <carpeta>/config.json` (los `query_file` son relativos a ese archivo).
