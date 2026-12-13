# Empaquetado de la UI con wrappe (opcional)

[wrappe](https://github.com/Systemcluster/wrappe) empaqueta en un único ejecutable el binario de Node de la máquina de build, `server/` y el `dist/` de Vite. En la máquina destino no hacen falta ni Node ni npm (el servidor no tiene dependencias en runtime y `node:sqlite` viene con Node). El flujo de referencia sigue siendo `npm run build && npm start`.

El ejecutable corre `packaging/entrada.mjs`, que acepta `--db` y `--port` y luego arranca `server/server.js` sin cambios. Al primer arranque wrappe descomprime el contenido en el directorio local del usuario (`%LOCALAPPDATA%\retail-ui` en Windows, `--unpack-directory retail-ui`) y lo reutiliza después; con `--versioning replace` una nueva versión reemplaza a la anterior.

wrappe no compila de forma cruzada: cada sistema operativo se construye en sí mismo, con su propio Node.

## Windows

Requisitos en la máquina de build: Node ≥ 22.13 (por `node:sqlite`), dependencias de `UI/` instaladas (`npm ci`) y `wrappe` (`cargo install wrappe`, que requiere [Rust](https://rustup.rs/); versión probada 1.0.7).

```powershell
powershell -File UI/packaging/build-windows.ps1
```

Salida: `UI/release/retail-ui.exe` (~29 MB; `release/` está ignorado por git). El script corre `npm run build` y arma el staging en `%TEMP%\retail-ui-build` (ruta corta por el límite de 260 caracteres de Windows), que borra al terminar.

## Linux (o WSL) y macOS

Los mismos pasos, con Node, npm, Rust y wrappe instalados en ese sistema (y `npm ci` en `UI/` hecho allí: las dependencias de Windows no sirven en Linux/macOS):

```bash
cargo install wrappe
(cd UI && npm ci)
bash UI/packaging/build-unix.sh
```

Salida: `UI/release/retail-ui`. Solo se verificó el build de Windows; Linux y macOS quedan pendientes de probar. En macOS, un binario sin firmar puede requerir quitar la cuarentena (`xattr -d com.apple.quarantine retail-ui`) al copiarlo a otro equipo.

## Uso y verificación

```bash
retail-ui.exe --db alarmas.db --port 3000
retail-ui.exe --help
```

También lee `DB_PATH` y `PORT` del entorno. `--db` y `DB_PATH` relativos se resuelven contra el directorio actual. Sin BD la UI arranca igual y la API responde 503 hasta que el Analizer la cree.

Prueba de punta a punta con ambos ejecutables, fuera del repo y con un PATH sin Node ni Python (Git Bash):

```bash
PATH=/c/WINDOWS/system32:/c/WINDOWS ./analizer.exe --input csv --path lecturas_24h.csv --db alarmas.db
PATH=/c/WINDOWS/system32:/c/WINDOWS ./retail-ui.exe --db alarmas.db --port 3917
curl localhost:3917/api/alarmas   # EQ_04 SIN_REPORTE y EQ_02 TEMP_ALTA_SOSTENIDA
```

y abrir `http://localhost:3917`.
