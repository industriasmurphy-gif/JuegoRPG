@tool
class_name AlasReencarnacionController
extends Node3D
## Controlador maestro listo para arrastrar sobre cualquier personaje 3D en Godot 4.
## Maneja los 3 ítems de alas (Reencarnación 1, 2 y 3):
##   - Reencarnación 1: 1 ala de ángel izquierda + 1 ala de murciélago derecha + levitación.
##   - Reencarnación 2: 2 alas de ángel + 2 de murciélago + levitación + Aureola blanca/carmesí.
##   - Reencarnación 3: 3 alas de ángel + 3 de murciélago + levitación + Aureola + Pentagrama neón + bandera ojos celestes.

const TEX_ANGEL_WING := preload("res://textures/angel_wing.svg")
const TEX_BAT_WING := preload("res://textures/bat_wing.svg")

const ITEM_R1 := preload("res://data/reencarnacion_1.tres")
const ITEM_R2 := preload("res://data/reencarnacion_2.tres")
const ITEM_R3 := preload("res://data/reencarnacion_3.tres")

@export var equipped_item: WingItemData:
	set(value):
		equipped_item = value
		if value != null:
			reencarnacion_tier = value.tier
		_sync_visibility()

@export_range(0, 3) var reencarnacion_tier: int = 3:
	set(value):
		reencarnacion_tier = clampi(value, 0, 3)
		_sync_visibility()

@export_group("Posición en tu Personaje")
## Altura del punto de anclaje de las alas en la espalda (relativo a los pies del personaje).
@export var back_mount_position: Vector3 = Vector3(0.0, 1.24, -0.142):
	set(value):
		back_mount_position = value
		if _wings_mount:
			_wings_mount.position = value

## Altura de la aureola sobre la cabeza del personaje (relativo a los pies).
@export var halo_position: Vector3 = Vector3(0.0, 2.02, 0.0):
	set(value):
		halo_position = value
		if _aureola:
			_aureola.position = value

@export_group("Estado Dinámico")
@export_range(0.0, 1.5) var move_speed_normalized: float = 0.0
@export var halo_crimson: bool = false:
	set(value):
		halo_crimson = value
		if _aureola:
			_aureola.crimson_active = value
@export var studio_light_bg: bool = false:
	set(value):
		studio_light_bg = value
		if _aureola:
			_aureola.studio_light_bg = value

## Desplazamiento vertical de levitación calculado cada frame (úsalo para elevar la malla de tu personaje).
var current_hover_offset: float = 0.0
var has_celestial_eyes: bool = false

var _wings_mount: Node3D
var _angel_wings: Array[WingRig3D] = []
var _bat_wings: Array[WingRig3D] = []
var _aureola: Aureola3D
var _pentagrama: Pentagrama3D
var _wing_beat_phase: float = 0.0
var _elapsed: float = 0.0


func _ready() -> void:
	_build_rig()
	_sync_visibility()


func equip_tier(tier: int) -> void:
	match clampi(tier, 0, 3):
		1:
			equipped_item = ITEM_R1
		2:
			equipped_item = ITEM_R2
		3:
			equipped_item = ITEM_R3
		_:
			equipped_item = null
			reencarnacion_tier = 0


func trigger_enemy_kill_crimson(duration_sec: float = 30.0) -> void:
	if _aureola:
		_aureola.trigger_crimson_kill(duration_sec)


func get_active_item() -> WingItemData:
	if equipped_item != null:
		return equipped_item
	match reencarnacion_tier:
		1:
			return ITEM_R1
		2:
			return ITEM_R2
		3:
			return ITEM_R3
		_:
			return null


func _build_rig() -> void:
	for child in get_children():
		child.queue_free()
	_angel_wings.clear()
	_bat_wings.clear()

	# Materiales PBR fieles a Crónicas del Alba
	var angel_wing_mat := StandardMaterial3D.new()
	angel_wing_mat.albedo_texture = TEX_ANGEL_WING
	angel_wing_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
	angel_wing_mat.alpha_scissor_threshold = 0.14
	angel_wing_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	angel_wing_mat.roughness = 0.42
	angel_wing_mat.emission_enabled = true
	angel_wing_mat.emission = Color("#fff6e0")
	angel_wing_mat.emission_energy_multiplier = 0.25

	var bat_wing_mat := StandardMaterial3D.new()
	bat_wing_mat.albedo_texture = TEX_BAT_WING
	bat_wing_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
	bat_wing_mat.alpha_scissor_threshold = 0.14
	bat_wing_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	bat_wing_mat.roughness = 0.48
	bat_wing_mat.emission_enabled = true
	bat_wing_mat.emission = Color("#2d184d")
	bat_wing_mat.emission_energy_multiplier = 0.30

	var angel_bone_mat := StandardMaterial3D.new()
	angel_bone_mat.albedo_color = Color("#fff5e0")
	angel_bone_mat.emission_enabled = true
	angel_bone_mat.emission = Color("#ffe4a8")
	angel_bone_mat.emission_energy_multiplier = 0.35
	angel_bone_mat.roughness = 0.34
	angel_bone_mat.metallic = 0.22

	var gold_mat := StandardMaterial3D.new()
	gold_mat.albedo_color = Color("#f6c963")
	gold_mat.roughness = 0.24
	gold_mat.metallic = 0.86

	var bat_bone_mat := StandardMaterial3D.new()
	bat_bone_mat.albedo_color = Color("#3b2c52")
	bat_bone_mat.emission_enabled = true
	bat_bone_mat.emission = Color("#20103a")
	bat_bone_mat.emission_energy_multiplier = 0.35
	bat_bone_mat.roughness = 0.40
	bat_bone_mat.metallic = 0.42

	var bat_claw_mat := StandardMaterial3D.new()
	bat_claw_mat.albedo_color = Color("#e9defa")
	bat_claw_mat.roughness = 0.30
	bat_claw_mat.metallic = 0.28

	# Anclaje trasero de las 6 alas (3 ángel izquierda + 3 murciélago derecha)
	_wings_mount = Node3D.new()
	_wings_mount.name = "WingsMount"
	_wings_mount.position = back_mount_position
	add_child(_wings_mount)

	var angel_specs := [
		{"w": 1.55, "h": 0.92, "y": 0.09, "z": 0.000, "rz": -0.20, "ry": -0.24},
		{"w": 1.32, "h": 0.78, "y": -0.01, "z": -0.025, "rz": 0.04, "ry": -0.32},
		{"w": 1.06, "h": 0.64, "y": -0.11, "z": -0.050, "rz": 0.28, "ry": -0.40},
	]
	for i in range(angel_specs.size()):
		var spec: Dictionary = angel_specs[i]
		var wing := WingRig3D.new()
		wing.name = "AngelWing_%d" % (i + 1)
		_wings_mount.add_child(wing)
		wing.build_wing(spec["w"], spec["h"], spec["y"], spec["z"], spec["rz"], spec["ry"], true, angel_wing_mat, angel_bone_mat, gold_mat)
		_angel_wings.append(wing)

	var bat_specs := [
		{"w": 1.55, "h": 0.92, "y": 0.09, "z": 0.000, "rz": 0.20, "ry": 0.24},
		{"w": 1.32, "h": 0.78, "y": -0.01, "z": -0.025, "rz": -0.04, "ry": 0.32},
		{"w": 1.06, "h": 0.64, "y": -0.11, "z": -0.050, "rz": -0.28, "ry": 0.40},
	]
	for i in range(bat_specs.size()):
		var spec: Dictionary = bat_specs[i]
		var wing := WingRig3D.new()
		wing.name = "BatWing_%d" % (i + 1)
		_wings_mount.add_child(wing)
		wing.build_wing(spec["w"], spec["h"], spec["y"], spec["z"], spec["rz"], spec["ry"], false, bat_wing_mat, bat_bone_mat, bat_claw_mat)
		_bat_wings.append(wing)

	# Aureola (Reencarnación 2 y 3)
	_aureola = Aureola3D.new()
	_aureola.name = "Aureola3D"
	_aureola.position = halo_position
	_aureola.crimson_active = halo_crimson
	_aureola.studio_light_bg = studio_light_bg
	add_child(_aureola)

	# Pentagrama en el piso (Reencarnación 3)
	_pentagrama = Pentagrama3D.new()
	_pentagrama.name = "Pentagrama3D"
	_pentagrama.position = Vector3.ZERO
	add_child(_pentagrama)


func _sync_visibility() -> void:
	if _wings_mount == null:
		return

	var item := get_active_item()
	var tier := item.tier if item != null else reencarnacion_tier
	var show_halo := item.has_halo if item != null else (tier >= 2)
	var show_pentagram := item.has_pentagram if item != null else (tier >= 3)
	has_celestial_eyes = item.has_celestial_eyes if item != null else (tier >= 3)

	_wings_mount.visible = tier >= 1
	for i in range(_angel_wings.size()):
		_angel_wings[i].visible = i < tier
	for i in range(_bat_wings.size()):
		_bat_wings[i].visible = i < tier

	if _aureola:
		_aureola.visible = show_halo
	if _pentagrama:
		_pentagrama.visible = show_pentagram


func _process(delta: float) -> void:
	_elapsed += delta
	var item := get_active_item()
	var tier := item.tier if item != null else reencarnacion_tier
	var levitates := item.has_levitation if item != null else (tier >= 1)

	if levitates:
		var base_h := item.hover_height if item != null else 0.28
		current_hover_offset = base_h + sin(_elapsed * 2.8) * 0.045
	else:
		current_hover_offset = 0.0

	if _wings_mount:
		_wings_mount.position = back_mount_position + Vector3(0.0, current_hover_offset, 0.0)
	if _aureola:
		_aureola.position = halo_position + Vector3(0.0, current_hover_offset, 0.0)

	if tier >= 1:
		var spd := clampf(move_speed_normalized, 0.0, 1.5)
		_wing_beat_phase += delta * (4.8 + spd * 6.4)
		for i in range(_angel_wings.size()):
			if _angel_wings[i].visible:
				_angel_wings[i].animate_wing(_wing_beat_phase, i, spd)
		for i in range(_bat_wings.size()):
			if _bat_wings[i].visible:
				_bat_wings[i].animate_wing(_wing_beat_phase, i, spd)

	if _pentagrama and _pentagrama.visible:
		_pentagrama.move_speed_normalized = move_speed_normalized
