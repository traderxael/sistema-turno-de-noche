# Sistema: Turno de Noche

Aventura 2D top-down creada en un solo archivo HTML. Una repartidora nocturna de Madrid aparece en Vharen, una ciudad con eclipse permanente, recibe un sistema de misiones y ventajas, y debe decidir si acepta el poder del Canciller Vor o vuelve a casa con sus recuerdos.

> La versión 2D completa queda como legacy en `public/legacy/` y en GitHub Pages (`main`) mientras esta rama desarrolla la versión Three.js 3D/2.5D. La vertical slice 3D incluye la Plaza del Eclipse, movimiento/dash, combate, NPCs con diálogo, enemigos, XP/mejoras y una misión de prueba.

## Jugar

Entrá a GitHub Pages para la versión legacy, o ejecutá el proyecto 3D en desarrollo con los comandos de abajo.

### Desarrollo 3D (esta rama)

```bash
pnpm install
pnpm dev
```

La versión legacy 2D se sirve en `/legacy/` dentro del mismo build de Vite.

### Controles

- **WASD / flechas**: moverse
- **Shift**: correr
- **Espacio**: dash (después de hablar con Kael)
- **J**: atacar
- **E**: interactuar
- **M**: silenciar/activar audio
- **Esc**: pausa

## Contenido actual

- 5 zonas: Plaza del Eclipse, Barrio de Farolas Grises, Mercado Flotante, Puerto de la Grieta y Torre del Canciller.
- 20 NPCs con diálogos y rutinas.
- Misiones principales y secundarias, fragmentos de memoria y arena de oleadas.
- Sistema de niveles con elección de mejoras.
- Combate con combo, dash con invulnerabilidad breve y jefe final.
- Dos finales según la decisión ante el Canciller Vor.

## Roadmap

- [x] Prototipo 2D jugable
- [x] Publicación en GitHub Pages (legacy en `main`)
- [ ] Migración a Three.js con cámara oblicua 2.5D (vertical slice en esta rama)
- [x] Primeros personajes/animaciones GLB CC0 de Quaternius
- [ ] Resto del capítulo/lugares 3D completos
- [ ] Animaciones locomoción/combate/diálogo finales
- [ ] Capítulo extendido de 60-90 minutos

## Créditos y licencias

Ver `CREDITS.md`. El código de este repositorio se publica bajo licencia MIT; los assets externos conservan la licencia indicada en cada caso.

## Desarrollo local

Legacy 2D: no requiere servidor ni dependencias; abrí `public/legacy/index.html` o la URL de Pages.

Three.js 3D:

```bash
pnpm install
pnpm dev
pnpm build
```

