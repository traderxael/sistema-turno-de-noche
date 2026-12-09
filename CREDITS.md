# Créditos y licencias

## Código del juego
- Código propio del proyecto.
- Licencia: MIT (ver `LICENSE`).

## Versión legacy 2D
- Arte procedural/pixel art generado por código dentro del proyecto.
- Fuentes **Press Start 2P** y **VT323** cargadas desde Google Fonts bajo licencia SIL Open Font License 1.1.

## Assets externos futuros (Three.js)
Cada modelo/textura/audio descargado se registrará acá antes de incorporarse, con: autor, fuente original, URL, licencia, fecha de descarga y modificaciones realizadas.

Licencias aceptadas para la migración 3D: **CC0** y **CC-BY** únicamente, salvo revisión explícita en contrario.

| Asset | Autor | Fuente | Licencia | Modificaciones |
|---|---|---|---|---|
| `female.glb` — Universal Base Characters (porción gratuita) | Quaternius | https://quaternius.com/packs/universalbasecharacters.html | CC0 1.0 | Optimizado (meshopt/WebP) en origen; en este proyecto: tinte por material en runtime. |
| `hair_long.glb` — Universal Base Characters | Quaternius | https://quaternius.com/packs/universalbasecharacters.html | CC0 1.0 | Optimizado (meshopt/WebP) en origen; sin cambios de geometría en este proyecto. |
| `anim1.glb` — Universal Animation Library (clips recortados) | Quaternius | https://quaternius.com/packs/universalanimationlibrary.html | CC0 1.0 | Selección de clips (idle/walk/jog/roll/golpes/hit/muerte) y compresión meshopt en origen. |
| `anim2.glb` — Universal Animation Library 2 (clips recortados) | Quaternius | https://quaternius.com/packs/universalanimationlibrary2.html | CC0 1.0 | Selección de clips (hook/hit knockback/fold arms) y compresión meshopt en origen. |

Archivos de licencia originales incluidos en `public/models/quaternius/`: `LICENSE_UBC.txt` y `LICENSE_UAL.txt` (ambos CC0 1.0). Los GLB de esta primera tanda se obtuvieron desde un espejo público que redistribuye los packs CC0 de Quaternius; la autoría y licencia corresponden a Quaternius.
