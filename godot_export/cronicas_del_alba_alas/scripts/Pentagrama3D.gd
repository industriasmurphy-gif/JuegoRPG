@tool
class_name Pentagrama3D
extends Node3D
## Pentagrama rúnico en el suelo + cortinas de energía neón ascendentes (exclusivo de Reencarnación 3).
## Port fiel de Crónicas del Alba para Godot 4.

const TEX_PENTAGRAM := preload("res://textures/pentagram_magenta.svg")
const TEX_UPWARD_NEON := preload("res://textures/upward_neon_glow.svg")

@export var move_speed_normalized: float = 0.0

var _main_disc: MeshInstance3D
var _glow_disc: MeshInstance3D
var _glow_mat: StandardMaterial3D
var _neon_outer: MeshInstance3D
var _neon_inner: MeshInstance3D
var _light: OmniLight3D

var _phase: float = 0.0
var _elapsed: float = 0.0


func _ready() -> void:
	_build_pentagram()


func _build_pentagram() -> void:
	for child in get_children():
		child.queue_free()

	# 1. Disco principal nítido del pentagrama (1.68 x 1.68)
	var main_mat := StandardMaterial3D.new()
	main_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	main_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	main_mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	main_mat.albedo_texture = TEX_PENTAGRAM
	main_mat.albedo_color = Color(1.0, 0.92, 1.0, 0.98)

	var main_plane := PlaneMesh.new()
	main_plane.size = Vector2(1.68, 1.68)
	_main_disc = MeshInstance3D.new()
	_main_disc.mesh = main_plane
	_main_disc.material_override = main_mat
	_main_disc.position.y = 0.038
	add_child(_main_disc)

	# 2. Capa de resplandor aditivo debajo del pentagrama (1.86 x 1.86)
	_glow_mat = StandardMaterial3D.new()
	_glow_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_glow_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_glow_mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	_glow_mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	_glow_mat.albedo_texture = TEX_PENTAGRAM
	_glow_mat.albedo_color = Color(1.0, 0.48, 0.90, 0.44)

	var glow_plane := PlaneMesh.new()
	glow_plane.size = Vector2(1.86, 1.86)
	_glow_disc = MeshInstance3D.new()
	_glow_disc.mesh = glow_plane
	_glow_disc.material_override = _glow_mat
	_glow_disc.position.y = 0.031
	add_child(_glow_disc)

	# 3. Cortina exterior de neón ascendente (cilindro sin tapas)
	var outer_mat := StandardMaterial3D.new()
	outer_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	outer_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	outer_mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	outer_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	outer_mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	outer_mat.albedo_texture = TEX_UPWARD_NEON
	outer_mat.albedo_color = Color(1.0, 0.36, 0.91, 0.32)

	var outer_cyl := CylinderMesh.new()
	outer_cyl.top_radius = 0.90
	outer_cyl.bottom_radius = 0.80
	outer_cyl.height = 1.38
	outer_cyl.radial_segments = 32
	outer_cyl.cap_top = false
	outer_cyl.cap_bottom = false

	_neon_outer = MeshInstance3D.new()
	_neon_outer.mesh = outer_cyl
	_neon_outer.material_override = outer_mat
	_neon_outer.position.y = 0.72
	add_child(_neon_outer)

	# 4. Cortina interior de neón rosado-lila contrarrotante
	var inner_mat := StandardMaterial3D.new()
	inner_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	inner_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	inner_mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	inner_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	inner_mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	inner_mat.albedo_texture = TEX_UPWARD_NEON
	inner_mat.albedo_color = Color(1.0, 0.72, 0.98, 0.22)

	var inner_cyl := CylinderMesh.new()
	inner_cyl.top_radius = 0.62
	inner_cyl.bottom_radius = 0.56
	inner_cyl.height = 0.88
	inner_cyl.radial_segments = 24
	inner_cyl.cap_top = false
	inner_cyl.cap_bottom = false

	_neon_inner = MeshInstance3D.new()
	_neon_inner.mesh = inner_cyl
	_neon_inner.material_override = inner_mat
	_neon_inner.position.y = 0.47
	add_child(_neon_inner)

	# 5. Luz magenta suave en el suelo
	_light = OmniLight3D.new()
	_light.position = Vector3(0.0, 0.35, 0.0)
	_light.light_color = Color("#ff6be0")
	_light.light_energy = 1.45
	_light.omni_range = 4.2
	add_child(_light)


func _process(delta: float) -> void:
	if not visible or _main_disc == null:
		return

	_elapsed += delta
	var spd := clampf(move_speed_normalized, 0.0, 1.5)
	_phase += delta * (0.48 + spd * 0.36)

	var pent_scale := 0.985 + sin(_elapsed * 2.6) * 0.015
	var neon_pulse := sin(_elapsed * 3.4)

	_main_disc.rotation.y = _phase
	_main_disc.scale = Vector3.ONE * pent_scale

	_glow_disc.rotation.y = _phase
	_glow_disc.scale = Vector3.ONE * (pent_scale * 1.02)
	_glow_mat.albedo_color = Color(1.0, 0.48, 0.90, 0.42 + neon_pulse * 0.10)

	_neon_outer.rotation.y = -_phase * 0.72
	_neon_outer.scale = Vector3(pent_scale, 1.0 + neon_pulse * 0.05, pent_scale)

	_neon_inner.rotation.y = _phase * 0.95
	_neon_inner.scale = Vector3(pent_scale, 1.0 - neon_pulse * 0.05, pent_scale)

	_light.light_energy = 1.45 + neon_pulse * 0.32
