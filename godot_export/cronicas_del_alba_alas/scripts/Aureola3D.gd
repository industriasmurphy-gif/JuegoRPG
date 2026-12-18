@tool
class_name Aureola3D
extends Node3D
## Aureola celestial esculpida de Crónicas del Alba (Reencarnación 2 y 3).
## - Por defecto: blanco celestial con borde esculpido nítido, aura radial, destello y 12 chispas orbitando.
## - Al derrotar un enemigo: transiciona suavemente a rojo carmesí ardiente (vuelve a blanco tras 30s).
## - En fondo blanco (studio_light_bg = true): cambia automáticamente al borde dorado-celeste de alto contraste.

@export var crimson_active: bool = false
@export var studio_light_bg: bool = false:
	set(value):
		studio_light_bg = value
		_apply_blend_mode()
@export var base_height_offset: float = 0.0

const TEX_HALO_GLOW := preload("res://textures/halo_glow.svg")
const TEX_SPARKLE := preload("res://textures/sparkle.svg")

const WHITE_CORE := Color("#ffffff")
const RED_CORE := Color("#ffccd6")
const WHITE_RIM := Color("#bce0ff")
const WHITE_GLOW := Color("#dceeff")
const RED_GLOW := Color("#ff1436")
const WHITE_DISC := Color("#f4f9ff")
const RED_DISC := Color("#ff1f42")
const WHITE_SPARK := Color("#f5f9ff")
const RED_SPARK := Color("#ff4264")
const WHITE_LIGHT := Color("#edf5ff")
const RED_LIGHT := Color("#ff1a3c")

const STUDIO_CORE := Color("#fffbeb")
const STUDIO_RIM_GOLD := Color("#d97706")
const STUDIO_RIM_RED := Color("#b91c1c")
const STUDIO_GLOW := Color("#f59e0b")
const STUDIO_DISC := Color("#38bdf8")
const STUDIO_SPARK := Color("#eab308")

var _pivot: Node3D
var _core_mat: StandardMaterial3D
var _rim_mat: StandardMaterial3D
var _outer_glow_mat: StandardMaterial3D
var _aura_disc_mat: StandardMaterial3D
var _outer_glow_mesh: MeshInstance3D
var _aura_disc_mesh: MeshInstance3D
var _flare_sprite: Sprite3D
var _sparkles: Array[Sprite3D] = []
var _light: OmniLight3D

var _elapsed: float = 0.0
var _crimson_blend: float = 0.0
var _crimson_timer: float = 0.0


func _ready() -> void:
	_build_halo()
	_apply_blend_mode()


func trigger_crimson_kill(duration_sec: float = 30.0) -> void:
	_crimson_timer = maxf(_crimson_timer, duration_sec)


func _build_halo() -> void:
	for child in get_children():
		child.queue_free()
	_sparkles.clear()

	_pivot = Node3D.new()
	_pivot.name = "HaloPivot"
	add_child(_pivot)

	# 1. Núcleo incandescente principal (toroide radio 0.215, tubo 0.018)
	_core_mat = StandardMaterial3D.new()
	_core_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_core_mat.albedo_color = WHITE_CORE

	var core_torus := TorusMesh.new()
	core_torus.inner_radius = 0.197
	core_torus.outer_radius = 0.233
	core_torus.rings = 40
	core_torus.ring_segments = 14

	var core_mesh := MeshInstance3D.new()
	core_mesh.mesh = core_torus
	core_mesh.material_override = _core_mat
	_pivot.add_child(core_mesh)

	# 2. Borde esculpido (inverted-hull CULL_FRONT, tubo 0.028) visible permanentemente
	_rim_mat = StandardMaterial3D.new()
	_rim_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_rim_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_rim_mat.cull_mode = BaseMaterial3D.CULL_FRONT
	_rim_mat.no_depth_test = false
	_rim_mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	_rim_mat.albedo_color = Color(WHITE_RIM.r, WHITE_RIM.g, WHITE_RIM.b, 0.94)

	var rim_torus := TorusMesh.new()
	rim_torus.inner_radius = 0.187
	rim_torus.outer_radius = 0.243
	rim_torus.rings = 40
	rim_torus.ring_segments = 14

	var rim_mesh := MeshInstance3D.new()
	rim_mesh.mesh = rim_torus
	rim_mesh.material_override = _rim_mat
	_pivot.add_child(rim_mesh)

	# 3. Halo exterior suave (toroide radio 0.215, tubo 0.044)
	_outer_glow_mat = StandardMaterial3D.new()
	_outer_glow_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_outer_glow_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_outer_glow_mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	_outer_glow_mat.albedo_color = Color(WHITE_GLOW.r, WHITE_GLOW.g, WHITE_GLOW.b, 0.42)

	var outer_torus := TorusMesh.new()
	outer_torus.inner_radius = 0.171
	outer_torus.outer_radius = 0.259
	outer_torus.rings = 40
	outer_torus.ring_segments = 14

	_outer_glow_mesh = MeshInstance3D.new()
	_outer_glow_mesh.mesh = outer_torus
	_outer_glow_mesh.material_override = _outer_glow_mat
	_pivot.add_child(_outer_glow_mesh)

	# 4. Disco radial de aura luminosa
	_aura_disc_mat = StandardMaterial3D.new()
	_aura_disc_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_aura_disc_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_aura_disc_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	_aura_disc_mat.depth_draw_mode = BaseMaterial3D.DEPTH_DRAW_DISABLED
	_aura_disc_mat.albedo_texture = TEX_HALO_GLOW
	_aura_disc_mat.albedo_color = Color(WHITE_DISC.r, WHITE_DISC.g, WHITE_DISC.b, 0.58)

	var disc_plane := PlaneMesh.new()
	disc_plane.size = Vector2(0.92, 0.92)
	_aura_disc_mesh = MeshInstance3D.new()
	_aura_disc_mesh.mesh = disc_plane
	_aura_disc_mesh.material_override = _aura_disc_mat
	_pivot.add_child(_aura_disc_mesh)

	# 5. Destello billboard central
	_flare_sprite = Sprite3D.new()
	_flare_sprite.texture = TEX_SPARKLE
	_flare_sprite.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	_flare_sprite.pixel_size = 0.0068
	_flare_sprite.shaded = false
	_flare_sprite.no_depth_test = false
	_flare_sprite.scale = Vector3(1.0, 0.64, 1.0)
	_pivot.add_child(_flare_sprite)

	# 6. 12 chispas luminosas orbitando alrededor de la aureola
	for i in range(12):
		var sp := Sprite3D.new()
		sp.texture = TEX_SPARKLE
		sp.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		sp.pixel_size = 0.0011
		sp.shaded = false
		_pivot.add_child(sp)
		_sparkles.append(sp)

	# 7. Luz dinámica celestial
	_light = OmniLight3D.new()
	_light.position = Vector3(0.0, 0.08, 0.04)
	_light.light_color = WHITE_LIGHT
	_light.light_energy = 1.8
	_light.omni_range = 4.8
	_pivot.add_child(_light)


func _apply_blend_mode() -> void:
	if _outer_glow_mat == null:
		return
	var bm := BaseMaterial3D.BLEND_MODE_MIX if studio_light_bg else BaseMaterial3D.BLEND_MODE_ADD
	_outer_glow_mat.blend_mode = bm
	_aura_disc_mat.blend_mode = bm


func _process(delta: float) -> void:
	if not visible or _pivot == null:
		return

	_elapsed += delta
	if _crimson_timer > 0.0:
		_crimson_timer = maxf(0.0, _crimson_timer - delta)

	var target_red := 1.0 if (crimson_active or _crimson_timer > 0.0) else 0.0
	_crimson_blend = lerpf(_crimson_blend, target_red, 1.0 - exp(-5.2 * delta))

	var pulse := sin(_elapsed * 4.0)
	_pivot.position.y = base_height_offset + sin(_elapsed * 3.6) * 0.022
	_pivot.rotation.y = _elapsed * 1.3

	var core_c: Color
	var rim_c: Color
	var glow_c: Color
	var disc_c: Color
	var spark_c: Color

	if studio_light_bg:
		core_c = STUDIO_CORE.lerp(RED_CORE, _crimson_blend)
		rim_c = STUDIO_RIM_GOLD.lerp(STUDIO_RIM_RED, _crimson_blend)
		glow_c = STUDIO_GLOW.lerp(RED_GLOW, _crimson_blend)
		disc_c = STUDIO_DISC.lerp(RED_DISC, _crimson_blend)
		spark_c = STUDIO_SPARK.lerp(RED_SPARK, _crimson_blend)
	else:
		core_c = WHITE_CORE.lerp(RED_CORE, _crimson_blend)
		rim_c = WHITE_RIM.lerp(STUDIO_RIM_RED, _crimson_blend)
		glow_c = WHITE_GLOW.lerp(RED_GLOW, _crimson_blend)
		disc_c = WHITE_DISC.lerp(RED_DISC, _crimson_blend)
		spark_c = WHITE_SPARK.lerp(RED_SPARK, _crimson_blend)

	_core_mat.albedo_color = core_c
	_rim_mat.albedo_color = Color(rim_c.r, rim_c.g, rim_c.b, 0.94)

	var outer_alpha := (0.44 if studio_light_bg else 0.42) + pulse * 0.12
	_outer_glow_mat.albedo_color = Color(glow_c.r, glow_c.g, glow_c.b, clampf(outer_alpha, 0.1, 1.0))
	_outer_glow_mesh.scale = Vector3.ONE * (1.0 + pulse * 0.07)

	var disc_alpha := (0.42 + pulse * 0.10) if studio_light_bg else (0.58 + pulse * 0.14)
	_aura_disc_mat.albedo_color = Color(disc_c.r, disc_c.g, disc_c.b, clampf(disc_alpha, 0.1, 1.0))
	_aura_disc_mesh.scale = Vector3.ONE * (1.0 + pulse * 0.08)

	var flare_alpha := (0.36 + pulse * 0.10) if studio_light_bg else (0.34 + pulse * 0.10)
	_flare_sprite.modulate = Color(glow_c.r, glow_c.g, glow_c.b, clampf(flare_alpha, 0.1, 1.0))
	_flare_sprite.scale = Vector3(0.95 + pulse * 0.10, 0.60 + pulse * 0.08, 1.0)

	_light.light_color = WHITE_LIGHT.lerp(RED_LIGHT, _crimson_blend)
	_light.light_energy = 1.7 + _crimson_blend * 0.6 + pulse * 0.35

	for i in range(_sparkles.size()):
		var a := (float(i) / float(_sparkles.size())) * TAU + _elapsed * 1.4
		var r := 0.22 + sin(_elapsed * 3.0 + float(i) * 1.7) * 0.05
		var sp := _sparkles[i]
		sp.position = Vector3(cos(a) * r, sin(_elapsed * 4.5 + float(i) * 2.1) * 0.035, sin(a) * r)
		sp.modulate = Color(spark_c.r, spark_c.g, spark_c.b, 0.96)
