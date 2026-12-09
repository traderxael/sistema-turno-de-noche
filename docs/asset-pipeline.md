# Pipeline de assets 3D

## Regla de publicación
Solo entran assets con licencia **CC0** o **CC-BY** verificable. Cada archivo debe quedar registrado en `CREDITS.md` con autor, fuente, URL, licencia, fecha y modificaciones antes de commitearse.

## Fuentes aprobadas para esta migración
- Quaternius — Universal Base Characters, Universal Animation Library 1/2, Downtown City MegaKit y props: CC0.
- Kenney — packs CC0 cuando el modelo exacto esté identificado.
- Poly Pizza — solo modelos con licencia CC0/CC-BY mostrada en la ficha.
- Poly Haven — texturas/HDRI/modelos CC0.

## Convenciones en este repo
- GLB en `public/models/<autor>/<asset>.glb`.
- Archivos de licencia originales junto al modelo cuando sea posible.
- Nada de ZIPs crudos enormes en el repo: extraer solo los GLB/texturas usados.
- En Blender: aplicar escala/origen, unificar paleta nocturna, revisar jerarquía/esqueleto y exportar GLB liviano.
- Antes de pushear: `pnpm build` y prueba rápida en `pnpm dev`.
