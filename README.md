# Crónicas del Alba — RPG de Acción 3D Web

Videojuego **RPG de acción 3D en tiempo real** construido con **React, TypeScript, Three.js y Tailwind CSS**, jugable tanto en navegador de escritorio como en dispositivos móviles con controles táctiles. Todo el progreso se guarda localmente (sin backend obligatorio ni costes de nube).

---

## Vista Previa

<p align="center">
  <a href="./docs/media/elid-vista-previa.mp4">
    <img src="./docs/media/elid-vista-previa.gif" alt="Vista previa 360° de Elid con Alas de Reencarnación, Aureola y Pentagrama" width="320" />
  </a>
</p>

<p align="center">
  <sub>Vista 360° de <strong>Elid</strong> en el Estudio Blanco — <a href="./docs/media/elid-vista-previa.mp4">Ver / descargar video completo en HD (MP4, 17s)</a></sub>
</p>

---

## Características Principales Implementadas

### 1. Personaje 3D Articulado (Elid) y Sistema de Equipamiento
- Rig 3D procedural completo con física de cabello por resorte, animaciones de caminar/correr, salto, patada alta, ataque con armas de mano, arco de dos manos, rifle con retroceso, envainado automático y levitación.
- **11 ranuras de equipo**: Alas, Casco, Collar, Pechera, Guantes, Grebas, Botas, Manilla 1, Manilla 2, Arma 1 (Principal) y Arma 2 (Secundaria).
- **Ítems universales equipables por todas las clases**:
  - **Capucha Sombría de Calavera** (`gold_trimmed_skull_hood`): capucha negra con franjas doradas/amarillas en el contorno del rostro, hombros y espalda, más calavera tallada en el hombro derecho.
  - **Corona del Rey Arturo** (+15% a todas las estadísticas) y **Corona Imperial Carmesí** (+18% a todas las estadísticas).
  - **Set Futurista Aegis Vanguardia** (Armería de Comandante Nova) y reliquia **Corazón del Centinela**.
  - **Alas de Reencarnación 1, 2 y 3**: levitación, aureola blanca que cambia a rojo carmesí al derrotar enemigos, pentagrama rúnico en el suelo y ojos azul celeste luminosos.

### 2. Clases, Subclases, Habilidades y Reencarnaciones
- **5 clases jugables**: **Caballero**, **Tanque**, **Mago**, **Arquero** y **Armero**, con pruebas de clase guiadas por el Maestro **Valerius** y vendedores especializados para cada clase.
- **3 subclases avanzadas**:
  - *Paladín del Juramento* (Caballero: Espada + Escudo simultáneos).
  - *Maestro de Hojas Gemelas* (Caballero: Doble Espada).
  - *Titán de la Espada* (Tanque: Gran Espada + Escudo).
- **Sistema de habilidades activas**: 3 Libros de Habilidad por clase (Buff de crítico +20%, Lentitud y Triple ataque incendiario con quemadura escalada al crítico) + **4.ª Habilidad Definitiva** (*Juicio del Eclipse*) al completar Reencarnación 3.
- **Progresión de Nivel (Nv. 1 a 100)**: experiencia por monstruos y jefes, puntos de atributo repartibles y sistema de **Gemas hasta Nv. 15** (forja, combinación y hasta 3–4 engarces por objeto con auras y rayos visuales en armas).

### 3. Bloqueo Activo con Escudo Escalado por Defensa (`DEF`)
- Cuando el personaje sostiene un **escudo** en cualquiera de las dos manos, **esa mano nunca ataca**.
- Al activar el escudo (botón circular **Escudo** en el HUD o teclas `Q` / `Shift`), el personaje adopta postura de guardia con barrera energética frontal.
- Si un enemigo golpea durante la guardia, el escudo bloquea el daño en función de la **Defensa (`DEF`) total** del personaje:
  - Si `DEF >= daño entrante`: bloqueo perfecto (0 daño recibido, retroceso y sonido metálico).
  - Si `DEF < daño entrante`: el escudo absorbe una cantidad igual a `DEF` y solo pasa el daño restante.

### 4. Mundo 3D y Zonas Jugables
- **Cementerio del Alba** (zona central con NPCs, tiendas, forja de gemas, portales y guardián de práctica).
- **Cripta de Pruebas** (misiones de clase y subclase con botín de armas).
- **Arena de Rescate** (misión del Comandante Rowan para proteger al Escudero Aldric).
- **Arena del Jefe Raid** (Coloso Ignis Nv. 45 con Fase 2 y medidor de DPS en tiempo real).
- **Arenas de Reencarnación 1, 2 y 3** (oleadas progresivas con recompensas de alas míticas).
- **Santuario Secreto de Pruebas (`secret_vault`)**: arena oculta desbloqueable por código con muñeco central golpeable y 8 NPCs con todo el catálogo gratuito para pruebas.

### 5. Santuario Secreto de Pruebas (Cómo Entrar)
- **Ubicación en el mapa**: Esquina **Sureste del Cementerio del Alba**, justo detrás del vendedor de **Armero** y junto al árbol seco retorcido del sureste (`x: 14.8, z: 16.4`).
- Acércate al **Altar Rúnico Oculto** e interactúa (`E` o botón en pantalla) e ingresa:
  - **Código**: `1994`
  - **Palabra secreta (en MAYÚSCULAS)**: `MURPHYGAMES`
- Al validar el sello aparecerá el portal dorado hacia el **Santuario Secreto**, donde encontrarás:
  - **Muñeco de Pruebas** en el centro `(0, 0, 0)` para probar golpes, críticos y habilidades.
  - **Guardiana de Alas** (todas las alas), **Maestro de Armas** (todas las armas y escudos), **Custodio Universal** (incluyendo la Capucha Sombría de Calavera) y **5 NPCs de Archivo** (uno por cada clase: Caballero, Tanque, Mago, Arquero y Armero) con cambio rápido de clase/subclase.

### 6. Accesibilidad y Mejoras de Interfaz
- **Modo Daltónico (`Daltónico` en la esquina superior derecha)**:
  - Filtros SVG de daltonización en tiempo real para **Deuteranopía**, **Protanopía**, **Tritanopía** y **Alto Contraste**.
  - Barras de vida con paleta segura **Okabe-Ito** (azul / ámbar / naranja), trama diagonal en barras enemigas y prefijo de símbolo `[▲]` en objetivos enemigos.
- **Notificaciones sin solapamiento**: los avisos de portal, combate y bloqueo se muestran en la zona inferior central con botón `X` de cierre para que nunca tapen el nombre ni la barra de vida de los enemigos.
- **Guardado local persistente**: almacenamiento dual en `localStorage` + `IndexedDB`, con exportación e importación de respaldo en archivo `.json`.

---

## Controles

| Acción | Teclado (PC) | Móvil / Táctil |
| --- | --- | --- |
| Mover personaje | `W` `A` `S` `D` / Flechas | Joystick virtual (izquierda) |
| Saltar | `Espacio` | Botón **Saltar** |
| Atacar con arma | `J` / `Z` | Botón **Arma** |
| Patada alta | `K` / `X` / `F` | Botón **Patada** |
| Bloquear con escudo | `Q` / `Shift` | Botón **Escudo** (al llevar escudo) |
| Habilidades 1–4 | `1` `2` `3` `4` | Botones circulares de habilidad |
| Interactuar (NPC/Portal) | `E` o clic en el NPC | Botón contextual central |
| Inventario y Equipo | `I` | Botón **Equipo** |
| Cerrar ventanas | `Esc` | Botón `X` |
| Rotar cámara | Arrastrar ratón | Arrastrar sobre la pantalla |

---

## Arquitectura del Proyecto

```text
docs/
└── media/
    ├── elid-vista-previa.mp4     # Video oficial en HD (17s) de Elid en Estudio Blanco
    └── elid-vista-previa.gif     # Vista previa animada embebida en GitHub README
godot_export/
└── cronicas_del_alba_alas/       # Exportación de Alas Reencarnación 1–3, Aureola y Pentagrama para Godot 4
src/
├── App.tsx                       # Estado principal, HUD, guardado local, Modo Daltónico y flujo de zonas
├── index.css                     # Estilos Tailwind CSS v4 y filtros de daltonización
├── types/game.ts                 # Tipos TypeScript de ítems, clases, HUD, zonas y accesibilidad
├── data/
│   ├── items.ts                  # Equipo inicial, alas, coronas, capucha universal y reglas de ranuras
│   ├── classShops.ts             # Catálogo completo de armaduras, joyas y armas por clase
│   ├── futuristicShop.ts         # Set futurista Aegis Vanguardia
│   ├── gems.ts                   # Catálogo de gemas Nv. 1–15, stats y perfiles de brillo 3D
│   ├── leveling.ts               # Curvas de EXP, niveles 1–100 y mitigación por DEF
│   ├── quests.ts                 # Pruebas de clase y subclase
│   ├── reincarnationQuests.ts    # Definición de oleadas de Reencarnación 1, 2 y 3
│   └── skills.ts                 # 15 habilidades de clase + 4.ª habilidad definitiva Eclipse
├── game/
│   ├── character.ts              # Rig 3D de Elid, animaciones, bloqueo con escudo y VFX
│   ├── world.ts                  # Cementerio del Alba y altar rúnico secreto
│   ├── physics.ts                # Colisiones, altura de suelo y física de movimiento
│   ├── portalAndTrialRealm.ts    # Portales dimensionales, altar secreto y Cripta de Pruebas
│   ├── photoStudioArena.ts       # Estudio Blanco de 2 zonas (Soporte de Armadura + Solo Elid 360°)
│   ├── secretVaultArena.ts       # Arena 3D del Santuario Secreto (carga diferida/lazy)
│   ├── bossArena.ts              # Arena del Jefe Coloso Ignis
│   ├── rescueArena.ts            # Arena de rescate del Escudero Aldric
│   ├── reincarnationArena.ts     # Arena de oleadas de Reencarnación
│   ├── trainingNpc.ts            # Muñeco / Guardián de Pruebas golpeable
│   ├── textures.ts               # Texturas procedurales en Canvas 2D
│   └── audio.ts                  # Sintetizador Web Audio API (efectos y música de combate)
├── components/
│   ├── GameCanvas.tsx            # Bucle principal Three.js, cámara, captura PNG/video y combate
│   ├── ArmorStandModal.tsx       # Selector Modo Creativo para vestir el Soporte de Armadura
│   ├── SecretVaultModals.tsx     # Modales con carga diferida (Portal Secreto, NPCs y Modo Daltónico)
│   ├── EquipmentInventoryModal.tsx
│   ├── CharacterStatsModal.tsx
│   ├── MerchantModal.tsx
│   ├── ClassMasterModal.tsx
│   ├── ClassVendorModal.tsx
│   ├── TechVendorModal.tsx
│   ├── ReincarnationModal.tsx
│   ├── MissionModal.tsx
│   ├── ItemIcon.tsx
│   └── VirtualJoystick.tsx
└── services/
    └── localSaveDb.ts            # Persistencia en IndexedDB y exportación/importación JSON
```

---

## Instalación y Desarrollo Local

Requisitos: **Node.js 18+** y **npm**.

```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar servidor de desarrollo (puerto 3000)
npm run dev

# 3. Verificar tipos TypeScript
npm run lint

# 4. Compilar para producción
npm run build
```

---
## Vista Previa del personaje



## Cómo Contribuir

¡Las contribuciones de la comunidad son bienvenidas! Algunas áreas ideales para colaborar:
1. Nuevos enemigos, jefes raid o mapas adicionales con carga diferida (`import()` dinámico).
2. Nuevos sets cosméticos y armas 3D en `src/data/` y `src/game/character.ts`.
3. Balanceo de combate, curvas de daño/DEF y habilidades adicionales.
4. Optimización de geometrías instanciadas y soporte para mando (Gamepad API).

Para colaborar, haz un fork del repositorio, crea una rama con tu mejora (`git checkout -b feat/mi-mejora`), asegúrate de que `npm run lint` y `npm run build` pasen sin errores y abre un Pull Request.
