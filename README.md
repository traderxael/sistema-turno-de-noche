# Sistema: Turno de Noche

Aventura de fantasía urbana: una repartidora nocturna de Madrid aparece en Vharen, recibe un Sistema de misiones y ventajas, y debe decidir si acepta el poder del Canciller Vor o vuelve a casa con sus recuerdos.

El repositorio incluye dos versiones jugables:

- **Versión 3D actual (Three.js)**: Plaza del Eclipse con movimiento/dash, combate, NPCs con rutinas y diálogo, comercio/economía, inventario, habilidades de **Ki** y reinos de cultivación, enemigos y misión de prueba.
- **Versión legacy 2D completa**: historia completa con 5 zonas, dos finales y jefe final, servida en `/legacy/`.

## Jugar en vivo

- **Versión 3D:** https://traderxael.github.io/sistema-turno-de-noche/
- **Versión legacy 2D completa:** https://traderxael.github.io/sistema-turno-de-noche/legacy/

### Desarrollo 3D

```bash
pnpm install
pnpm dev
```

La versión legacy 2D se sirve en `/legacy/` dentro del mismo build de Vite.

### Controles

- **WASD / flechas**: moverse
- **Shift**: correr · **Espacio**: dash (tras hablar con Kael)
- **J / clic**: atacar
- **E**: hablar / comerciar
- **I / Tab**: inventario
- **Q**: poción de vida · **F**: pan · **H**: píldora de Ki
- **Z**: Corte de Espada Qi · **X**: Palma Giratoria · **C**: Paso de Nubes · **V**: Lluvia de Espadas
- **M**: silenciar/activar audio · **R**: reiniciar guardado · **Esc**: cerrar menús

## Contenido

### Versión 3D actual

- Plaza del Eclipse con fuente animada, puestos, bancos, faroles, casas, eclipse y segunda luna.
- Más de 10 NPCs con rutinas, diálogos dinámicos y gato de plaza.
- Comercio con piedras espirituales: comprar/vender, stock, precios fluctuantes y restock.
- Inventario con consumibles, esencias, recuerdo, dash y stats de cultivación.
- Habilidades de Ki, reinos de cultivación y refinamiento en tiendas.
- Sombras enemigas con IA, XP/orbes, niveles con ventajas y misión de prueba de la grieta.

### Versión legacy 2D completa

- 5 zonas: Plaza del Eclipse, Barrio de Farolas Grises, Mercado Flotante, Puerto de la Grieta y Torre del Canciller.
- 20 NPCs con diálogos y rutinas, misiones principales/secundarias, fragmentos de memoria y arena de oleadas.
- Combate con combo/dash, jefe final y dos finales según la decisión ante el Canciller Vor.

## Roadmap

- [x] Prototipo 2D jugable
- [x] Publicación en GitHub Pages (legacy)
- [x] Vertical slice Three.js 3D/2.5D con plaza viva, comercio, inventario y Ki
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

