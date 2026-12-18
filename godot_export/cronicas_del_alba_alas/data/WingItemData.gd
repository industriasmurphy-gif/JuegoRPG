@tool
class_name WingItemData
extends Resource
## Recurso de ítem para las alas de Reencarnación 1, 2 y 3 de Crónicas del Alba.
## Puedes editar las estadísticas, rareza o efectos directamente desde el Inspector de Godot.

@export var id: String = "alas_reencarnacion_1"
@export var display_name: String = "Reencarnación 1"
@export_range(1, 3) var tier: int = 1
@export_enum("raro", "epico", "mitico") var rarity: String = "raro"
@export_multiline var description: String = ""

@export_group("Estadísticas")
@export var hp: int = 90
@export var sp: int = 70
@export var atk: int = 40
@export var def: int = 38
@export var vel: int = 36

@export_group("Efectos Visuales y Pasivos")
@export var has_levitation: bool = true
@export var has_halo: bool = false
@export var has_pentagram: bool = false
@export var has_celestial_eyes: bool = false
@export var hover_height: float = 0.28


func get_active_effect_names() -> PackedStringArray:
	var list := PackedStringArray()
	if has_levitation:
		list.append("Levitación")
	if has_halo:
		list.append("Aureola")
	if has_pentagram:
		list.append("Pentagrama")
	if has_celestial_eyes:
		list.append("Ojos azul claro")
	return list
