# Crónicas del Alba — Paquete de Alas de Reencarnación para Godot 4

Esta carpeta contiene **todo el sistema 3D de las alas, la Aureola, el Pentagrama neón y los 3 ítems (Reencarnación 1, 2 y 3)** ya convertido a **Godot 4 (GDScript + Recursos + Texturas SVG + Escena lista para probar)**.

---

## Contenido de la carpeta

```text
godot_export/cronicas_del_alba_alas/
├── project.godot                     # Ábrelo directo en Godot 4.2 / 4.3 / 4.4+
├── data/
│   ├── WingItemData.gd               # Clase Resource con stats y efectos de alas
│   ├── reencarnacion_1.tres          # Ítem Reencarnación 1 (1 par + levitación)
│   ├── reencarnacion_2.tres          # Ítem Reencarnación 2 (2 pares + levitación + aureola)
│   └── reencarnacion_3.tres          # Ítem Reencarnación 3 (3 pares + aureola + pentagrama + ojos celestes)
├── scripts/
│   ├── WingRig3D.gd                  # Ala articulada con esqueleto real de 3 huesos, huesos y garra
│   ├── Aureola3D.gd                  # Aureola blanca esculpida <-> rojo carmesí <-> contraste fondo blanco
│   ├── Pentagrama3D.gd               # Pentagrama rúnico giratorio + doble cortina neón ascendente
│   ├── AlasReencarnacionController.gd# Controlador maestro (@tool, se ve en vivo en el Editor)
│   └── DemoAlasViewer.gd             # Visor 360° interactivo de prueba
├── scenes/
│   ├── AlasReencarnacion.tscn        # Escena modular lista para pegar en cualquier personaje
│   └── DemoAlas.tscn                 # Escena de demostración (presiona F5 para probarla)
└── textures/
    ├── angel_wing.svg                # Ala de ángel (27 plumas en 3 capas + cresta dorada)
    ├── bat_wing.svg                  # Ala de murciélago (membrana violeta oscura + costillas + garra)
    ├── pentagram_magenta.svg         # Pentagrama rúnico con círculos y estrella de 5 puntas
    ├── halo_glow.svg                 # Aura radial de la aureola
    ├── upward_neon_glow.svg          # Cortina vertical de energía neón con 12 rayos
    └── sparkle.svg                   # Destello de 4 puntas y chispas
```

---

## Cómo usarlo en Godot 4

### Opción A — Probarlo en 10 segundos
1. Descarga o clona esta carpeta desde GitHub.
2. Abre **Godot 4** -> **Importar** -> selecciona `godot_export/cronicas_del_alba_alas/project.godot`.
3. Presiona **F5** para abrir `DemoAlas.tscn`.
   - Arrastra con el mouse para girar **360°** y usa la rueda para zoom.
   - Usa los botones inferiores para alternar entre **Reencarnación 1, 2 y 3**, activar la **Aureola Carmesí**, cambiar **Fondo Blanco / Oscuro** y probar el **Aleteo Rápido**.

### Opción B — Poner las alas en tu propio personaje 3D
1. Copia las carpetas `data/`, `scripts/`, `scenes/` y `textures/` dentro de tu proyecto de Godot 4.
2. Instancia `scenes/AlasReencarnacion.tscn` como hijo de tu personaje (`CharacterBody3D` o `Node3D`).
3. Ajusta `back_mount_position` (espalda) y `halo_position` (cabeza) desde el Inspector — gracias a `@tool`, verás los cambios **en vivo en el Editor 3D**.
4. Desde el script de tu personaje:

```gdscript
@onready var alas: AlasReencarnacionController = $AlasReencarnacion

func _process(_delta: float) -> void:
    # Eleva la malla visual de tu personaje cuando levita
    $ModeloVisual.position.y = alas.current_hover_offset
    # Acelera el aleteo según tu velocidad de movimiento (0.0 quieto -> 1.0 corriendo)
    alas.move_speed_normalized = velocity.length() / max_speed

func equipar_reencarnacion(nivel: int) -> void:
    alas.equip_tier(nivel) # 0 = sin alas, 1 = R1, 2 = R2, 3 = R3

func al_matar_enemigo() -> void:
    # Tiñe la aureola a rojo carmesí durante 30 segundos y vuelve suavemente a blanco
    alas.trigger_enemy_kill_crimson(30.0)
```

---

## Resumen de los 3 ítems incluidos

| Ítem | Alas | Estadísticas | Efectos |
| :--- | :--- | :--- | :--- |
| **Reencarnación 1** (`raro`) | 1 Ángel (izq.) + 1 Murciélago (der.) | HP +90 · SP +70 · ATK +40 · DEF +38 · VEL +36 | Levitación |
| **Reencarnación 2** (`épico`) | 2 Ángel (izq.) + 2 Murciélago (der.) | HP +170 · SP +130 · ATK +75 · DEF +70 · VEL +68 | Levitación + Aureola (blanca / roja al matar) |
| **Reencarnación 3** (`mítico`) | 3 Ángel (izq.) + 3 Murciélago (der.) | HP +255 · SP +195 · ATK +110 · DEF +103 · VEL +100 | Levitación + Aureola + Pentagrama neón + Ojos celestes |
