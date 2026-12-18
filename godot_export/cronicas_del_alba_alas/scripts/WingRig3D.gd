@tool
class_name WingRig3D
extends Node3D
## Ala 3D articulada con esqueleto real de 3 huesos (hombro -> medio -> punta),
## curvatura aerodinámica, membrana/plumas texturizadas, huesos estructurales y garra.
## Port fiel 1:1 del diseño de Crónicas del Alba para Godot 4.

var wing_width: float = 1.55
var wing_height: float = 0.92
var is_left_angel: bool = true
var base_rot_y: float = -0.24
var base_rot_z: float = -0.20

var _skeleton: Skeleton3D
var _mesh_instance: MeshInstance3D
var _rest_p0: Vector3
var _rest_p1_local: Vector3
var _rest_p2_local: Vector3


static func _smoothstep01(edge0: float, edge1: float, x: float) -> float:
	var t := clampf((x - edge0) / (edge1 - edge0), 0.0, 1.0)
	return t * t * (3.0 - 2.0 * t)


func build_wing(
	w: float,
	h: float,
	offset_y: float,
	offset_z: float,
	rz: float,
	ry: float,
	left_angel: bool,
	wing_mat: Material,
	strut_mat: Material,
	joint_mat: Material
) -> void:
	for child in get_children():
		child.queue_free()

	wing_width = w
	wing_height = h
	is_left_angel = left_angel
	base_rot_y = ry
	base_rot_z = rz

	var dir := -1.0 if left_angel else 1.0
	position = Vector3(dir * 0.065, offset_y, offset_z)
	rotation = Vector3(0.0, ry, rz)

	var root_y_offset := h * 0.14

	# Posiciones anatómicas de los 3 segmentos óseos del ala
	_rest_p0 = Vector3(0.0, h * 0.11 - root_y_offset, -0.014)
	var p1 := Vector3(
		dir * w * 0.34,
		h * 0.20 - root_y_offset + sin(0.34 * PI * 0.85) * 0.10,
		-pow(0.34, 1.55) * 0.34 - 0.018
	)
	var p2 := Vector3(
		dir * w * 0.68,
		h * 0.17 - root_y_offset + sin(0.68 * PI * 0.85) * 0.10,
		-pow(0.68, 1.55) * 0.34 - 0.018
	)
	var p3 := Vector3(dir * w * 0.96, h * 0.05 - root_y_offset, -0.34 - 0.018)

	_rest_p1_local = p1 - _rest_p0
	_rest_p2_local = p2 - p1

	# Esqueleto real de 3 huesos en cadena (0 -> 1 -> 2)
	_skeleton = Skeleton3D.new()
	_skeleton.name = "WingSkeleton"
	add_child(_skeleton)

	_skeleton.add_bone("WingRoot")
	_skeleton.set_bone_rest(0, Transform3D(Basis.IDENTITY, _rest_p0))

	_skeleton.add_bone("WingMid")
	_skeleton.set_bone_parent(1, 0)
	_skeleton.set_bone_rest(1, Transform3D(Basis.IDENTITY, _rest_p1_local))

	_skeleton.add_bone("WingTip")
	_skeleton.set_bone_parent(2, 1)
	_skeleton.set_bone_rest(2, Transform3D(Basis.IDENTITY, _rest_p2_local))

	_skeleton.reset_bone_poses()

	# Malla subdividida 21x7 con skinning suave entre los 3 huesos
	var mesh := _create_skinned_wing_mesh(w, h, root_y_offset, left_angel)
	var skin := Skin.new()
	skin.add_bind(0, Transform3D(Basis.IDENTITY, _rest_p0).affine_inverse())
	skin.add_bind(1, Transform3D(Basis.IDENTITY, p1).affine_inverse())
	skin.add_bind(2, Transform3D(Basis.IDENTITY, p2).affine_inverse())

	_mesh_instance = MeshInstance3D.new()
	_mesh_instance.name = "WingSurface"
	_mesh_instance.mesh = mesh
	_mesh_instance.material_override = wing_mat
	_mesh_instance.skin = skin
	_mesh_instance.extra_cull_margin = 2.0
	_skeleton.add_child(_mesh_instance)
	_mesh_instance.skeleton = NodePath("..")

	# Huesos estructurales, esferas articulares y costillas anclados a cada hueso
	var sc := w / 1.55
	var att0 := _make_bone_attachment("RootBoneAttach", "WingRoot")
	var att1 := _make_bone_attachment("MidBoneAttach", "WingMid")
	var att2 := _make_bone_attachment("TipBoneAttach", "WingTip")

	_add_strut(att0, _rest_p1_local, 0.021 * sc, 0.016 * sc, strut_mat, joint_mat, true)
	_add_strut(att1, _rest_p2_local, 0.016 * sc, 0.012 * sc, strut_mat, joint_mat, true)
	_add_strut(att2, p3 - p2, 0.013 * sc, 0.005 * sc, strut_mat, joint_mat, true)

	var mid_rib := Vector3(dir * w * 0.25, -h * 0.19, -0.06)
	var low_rib := Vector3(dir * w * 0.12, -h * 0.28, -0.02)
	_add_strut(att2, mid_rib, 0.008 * sc, 0.003 * sc, strut_mat, joint_mat, false)
	_add_strut(att2, low_rib, 0.007 * sc, 0.003 * sc, strut_mat, joint_mat, false)

	# Garra pálida afilada en el codo superior del ala de murciélago (lado derecho)
	if not left_angel:
		var claw := MeshInstance3D.new()
		var cone := CylinderMesh.new()
		cone.top_radius = 0.001
		cone.bottom_radius = 0.013 * sc
		cone.height = 0.068 * sc
		cone.radial_segments = 6
		claw.mesh = cone
		claw.material_override = joint_mat
		claw.position = Vector3(dir * 0.012, 0.034 * sc, 0.006)
		claw.rotation = Vector3(0.0, 0.0, -dir * 0.28)
		att2.add_child(claw)


func _make_bone_attachment(node_name: String, bone_name: String) -> BoneAttachment3D:
	var att := BoneAttachment3D.new()
	att.name = node_name
	att.bone_name = bone_name
	_skeleton.add_child(att)
	return att


func _add_strut(
	parent_node: Node3D,
	end_vec: Vector3,
	r_start: float,
	r_end: float,
	strut_mat: Material,
	joint_mat: Material,
	add_joint_orb: bool
) -> void:
	var length := end_vec.length()
	if length < 0.002:
		return

	if add_joint_orb:
		var orb := MeshInstance3D.new()
		var sphere := SphereMesh.new()
		sphere.radius = r_start * 1.35
		sphere.height = r_start * 2.7
		sphere.radial_segments = 8
		sphere.rings = 6
		orb.mesh = sphere
		orb.material_override = joint_mat
		parent_node.add_child(orb)

	var cyl := CylinderMesh.new()
	cyl.top_radius = r_end
	cyl.bottom_radius = r_start
	cyl.height = length
	cyl.radial_segments = 6

	var strut := MeshInstance3D.new()
	strut.mesh = cyl
	strut.material_override = strut_mat
	strut.position = end_vec * 0.5
	var dir_norm := end_vec.normalized()
	if absf(dir_norm.dot(Vector3.UP)) > 0.999:
		strut.quaternion = Quaternion.IDENTITY if dir_norm.y > 0.0 else Quaternion(Vector3.RIGHT, PI)
	else:
		strut.quaternion = Quaternion(Vector3.UP, dir_norm)
	parent_node.add_child(strut)


func _create_skinned_wing_mesh(w: float, h: float, root_y_offset: float, left_angel: bool) -> ArrayMesh:
	var seg_x := 21
	var seg_y := 7
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)

	var verts: Array[Vector3] = []
	var uvs: Array[Vector2] = []
	var bones_list: Array[PackedInt32Array] = []
	var weights_list: Array[PackedFloat32Array] = []

	for iy in range(seg_y + 1):
		var vy := float(iy) / float(seg_y)
		var py := (0.5 - vy) * h
		for ix in range(seg_x + 1):
			var vx := float(ix) / float(seg_x)
			var px := (vx - 0.5) * w
			var shifted_x := (px - w * 0.5) if left_angel else (px + w * 0.5)
			var t := absf(shifted_x) / w

			var camber_y := sin(t * PI * 0.85) * 0.10
			var arch_z := -pow(t, 1.55) * 0.34 - (py / h) * 0.05 * t

			verts.append(Vector3(shifted_x, py - root_y_offset + camber_y, arch_z))
			uvs.append(Vector2(vx, vy))

			var idx_a := 0
			var idx_b := 1
			var w_a := 1.0
			var w_b := 0.0
			if t <= 0.45:
				w_b = _smoothstep01(0.22, 0.45, t)
				w_a = 1.0 - w_b
				idx_a = 0
				idx_b = 1
			elif t <= 0.56:
				idx_a = 1
				idx_b = 2
				w_a = 1.0
				w_b = 0.0
			else:
				w_b = _smoothstep01(0.56, 0.79, t)
				w_a = 1.0 - w_b
				idx_a = 1
				idx_b = 2

			bones_list.append(PackedInt32Array([idx_a, idx_b, 0, 0]))
			weights_list.append(PackedFloat32Array([w_a, w_b, 0.0, 0.0]))

	var stride := seg_x + 1
	for iy in range(seg_y):
		for ix in range(seg_x):
			var a := iy * stride + ix
			var b := a + 1
			var c := (iy + 1) * stride + ix
			var d := c + 1
			for idx in [a, b, c, b, d, c]:
				st.set_uv(uvs[idx])
				st.set_bones(bones_list[idx])
				st.set_weights(weights_list[idx])
				st.add_vertex(verts[idx])

	st.generate_normals()
	return st.commit()


func animate_wing(wing_beat_phase: float, tier_idx: int, move_speed_norm: float) -> void:
	if _skeleton == null:
		return

	var spd := clampf(move_speed_norm, 0.0, 1.5)
	var inner_amp_z := 0.16 + spd * 0.11
	var mid_amp_z := 0.22 + spd * 0.14
	var tip_amp_z := 0.28 + spd * 0.18
	var inner_amp_y := 0.22 + spd * 0.14
	var mid_amp_y := 0.26 + spd * 0.18
	var tip_amp_y := 0.32 + spd * 0.22
	var sweep_back := spd * 0.16

	var phase := wing_beat_phase - float(tier_idx) * 0.45
	var s := 1.0 if is_left_angel else -1.0
	var ry_back_sign := -1.0 if is_left_angel else 1.0

	rotation = Vector3(
		0.24 + spd * 0.08,
		base_rot_y * 0.72 + ry_back_sign * sweep_back,
		base_rot_z
	)

	var stroke0 := sin(phase)
	var stroke1 := sin(phase - 0.62)
	var stroke2 := sin(phase - 1.24)

	var q0 := Quaternion.from_euler(Vector3(stroke0 * 0.12, s * stroke0 * inner_amp_y, s * stroke0 * inner_amp_z))
	var q1 := Quaternion.from_euler(Vector3(0.0, s * stroke1 * mid_amp_y, s * stroke1 * mid_amp_z))
	var q2 := Quaternion.from_euler(Vector3(0.0, s * stroke2 * tip_amp_y, s * stroke2 * tip_amp_z))

	_skeleton.set_bone_pose_rotation(0, q0)
	_skeleton.set_bone_pose_rotation(1, q1)
	_skeleton.set_bone_pose_rotation(2, q2)
