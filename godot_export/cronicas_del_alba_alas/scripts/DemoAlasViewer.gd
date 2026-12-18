extends Node3D
## Escena interactiva de prueba en Godot 4 para inspeccionar las Alas de Reencarnación 1, 2 y 3,
## la Aureola (blanca, roja carmesí y modo fondo blanco) y el Pentagrama neón en 360°.

@onready var alas: AlasReencarnacionController = $AlasReencarnacion
@onready var dummy_body: Node3D = $DummyCharacter
@onready var eye_left: MeshInstance3D = $DummyCharacter/EyeLeft
@onready var eye_right: MeshInstance3D = $DummyCharacter/EyeRight
@onready var camera_pivot: Node3D = $CameraPivot
@onready var camera: Camera3D = $CameraPivot/Camera3D
@onready var world_env: WorldEnvironment = $WorldEnvironment
@onready var floor_mesh: MeshInstance3D = $Floor
@onready var info_label: Label = $CanvasLayer/Panel/VBox/InfoLabel

var _yaw: float = 0.0
var _pitch: float = 0.22
var _distance: float = 4.6
var _dragging: bool = false
var _fast_flight: bool = false
var _white_studio: bool = false

var _eye_normal_mat: StandardMaterial3D
var _eye_celestial_mat: StandardMaterial3D
var _floor_dark_mat: StandardMaterial3D
var _floor_white_mat: StandardMaterial3D


func _ready() -> void:
	_eye_normal_mat = StandardMaterial3D.new()
	_eye_normal_mat.albedo_color = Color("#1e1b2e")

	_eye_celestial_mat = StandardMaterial3D.new()
	_eye_celestial_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_eye_celestial_mat.albedo_color = Color("#7dd3fc")

	_floor_dark_mat = StandardMaterial3D.new()
	_floor_dark_mat.albedo_color = Color("#141926")
	_floor_dark_mat.roughness = 0.85

	_floor_white_mat = StandardMaterial3D.new()
	_floor_white_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_floor_white_mat.albedo_color = Color("#ffffff")

	_apply_backdrop(false)
	_select_tier(3)


func _select_tier(tier: int) -> void:
	alas.equip_tier(tier)
	var item := alas.get_active_item()
	if item:
		var effects := ", ".join(item.get_active_effect_names())
		info_label.text = "%s (%s) · HP +%d · SP +%d · ATK +%d · DEF +%d · VEL +%d\nEfectos: %s" % [
			item.display_name,
			item.rarity.to_upper(),
			item.hp,
			item.sp,
			item.atk,
			item.def,
			item.vel,
			effects,
		]
	else:
		info_label.text = "Sin alas equipadas"

	var eye_mat := _eye_celestial_mat if alas.has_celestial_eyes else _eye_normal_mat
	eye_left.material_override = eye_mat
	eye_right.material_override = eye_mat


func _apply_backdrop(white_mode: bool) -> void:
	_white_studio = white_mode
	alas.studio_light_bg = white_mode
	floor_mesh.material_override = _floor_white_mat if white_mode else _floor_dark_mat
	if world_env.environment:
		world_env.environment.background_mode = Environment.BG_COLOR
		world_env.environment.background_color = Color("#ffffff") if white_mode else Color("#0b0f1c")
		world_env.environment.ambient_light_color = Color("#ffffff") if white_mode else Color("#93b4ff")
		world_env.environment.ambient_light_energy = 1.0 if white_mode else 0.45


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_LEFT:
			_dragging = mb.pressed
		elif mb.button_index == MOUSE_BUTTON_WHEEL_UP and mb.pressed:
			_distance = clampf(_distance * 0.90, 2.0, 9.5)
		elif mb.button_index == MOUSE_BUTTON_WHEEL_DOWN and mb.pressed:
			_distance = clampf(_distance * 1.10, 2.0, 9.5)
	elif event is InputEventMouseMotion and _dragging:
		var mm := event as InputEventMouseMotion
		_yaw -= mm.relative.x * 0.0075
		_pitch = clampf(_pitch + mm.relative.y * 0.0055, -0.25, 1.15)


func _process(delta: float) -> void:
	alas.move_speed_normalized = 1.0 if _fast_flight else 0.0
	dummy_body.position.y = alas.current_hover_offset

	camera_pivot.position = Vector3(0.0, 1.25 + alas.current_hover_offset, 0.0)
	camera_pivot.rotation = Vector3(-_pitch, _yaw, 0.0)
	camera.position = Vector3(0.0, 0.0, _distance)


func _on_btn_r1_pressed() -> void:
	_select_tier(1)


func _on_btn_r2_pressed() -> void:
	_select_tier(2)


func _on_btn_r3_pressed() -> void:
	_select_tier(3)


func _on_btn_crimson_pressed() -> void:
	alas.halo_crimson = not alas.halo_crimson


func _on_btn_studio_pressed() -> void:
	_apply_backdrop(not _white_studio)


func _on_btn_flight_pressed() -> void:
	_fast_flight = not _fast_flight
