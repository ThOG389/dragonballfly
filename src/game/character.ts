import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

function bodyAxes(bones: Record<string, THREE.Bone>) {
  const at = (name: string) => bones[name].getWorldPosition(new THREE.Vector3())
  const up = at('Neck').sub(at('Hips')).normalize()
  const left = at('LeftArm').sub(at('RightArm')).projectOnPlane(up).normalize()
  const front = left.clone().cross(up).normalize()
  return { at, up, left, front }
}

async function addInsignia(body: THREE.SkinnedMesh, bones: Record<string, THREE.Bone>) {
  const { at, up, left, front } = bodyAxes(bones)
  const back = front.clone().negate(), across = left.clone().negate()
  const center = at('Spine1').lerp(at('Spine2'), 0.69)
  const vertices: number[] = [], uv: number[] = [], indices: number[] = []
  const ray = new THREE.Raycaster(), steps = 6
  const bone = bones.Spine2
  // Sample the animated shirt surface, then attach its curved patch to the spine.
  for (let y = 0; y <= steps; y++) {
    for (let x = 0; x <= steps; x++) {
      const base = center.clone().addScaledVector(across, (x / steps - 0.5) * 0.268).addScaledVector(up, (y / steps - 0.5) * 0.268)
      ray.set(base.clone().addScaledVector(back, 0.6), front)
      const hit = ray.intersectObject(body, false)[0]
      const point = bone.worldToLocal((hit?.point.clone() ?? base.addScaledVector(back, 0.14)).addScaledVector(back, 0.0045))
      vertices.push(point.x, point.y, point.z); uv.push(x / steps, y / steps)
      if (x < steps && y < steps) { const i = y * (steps + 1) + x; indices.push(i, i + 1, i + steps + 1, i + 1, i + steps + 2, i + steps + 1) }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setIndex(indices)
  const badge = await new THREE.TextureLoader().loadAsync('/assets/goku-emblem.svg')
  badge.colorSpace = THREE.SRGBColorSpace; badge.anisotropy = 4
  const material = new THREE.MeshBasicMaterial({ map: badge, color: 0xe0d7c8, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  bone.add(new THREE.Mesh(geometry, material))
}

export async function loadGoku() {
  const gltf = await new GLTFLoader().loadAsync('/assets/goku.glb')
  const model = gltf.scene
  model.updateMatrixWorld(true)
  const bounds = new THREE.Box3().setFromObject(model)
  const scale = 2.13 / bounds.getSize(new THREE.Vector3()).y
  model.scale.setScalar(scale)
  const mixer = new THREE.AnimationMixer(model)
  if (gltf.animations[0]) mixer.clipAction(gltf.animations[0]).play()
  mixer.update(0.3)

  const meshes: THREE.SkinnedMesh[] = []
  const bones: Record<string, THREE.Bone> = {}
  const hair: THREE.MeshStandardMaterial[] = []
  model.traverse(child => {
    if (child instanceof THREE.Bone) bones[child.name.replace(/^mixamorig:?/, '').replace(/_\d+$/, '')] = child
    if (child instanceof THREE.SkinnedMesh) meshes.push(child)
  })
  const ink = new THREE.MeshBasicMaterial({ color: 0x231a16, side: THREE.BackSide })
  for (const mesh of meshes) {
    mesh.frustumCulled = false
    const isHair = gltf.parser.associations.get(mesh)?.meshes === 2
    if (isHair) mesh.material = (mesh.material as THREE.MeshStandardMaterial).clone()
    const material = mesh.material as THREE.MeshStandardMaterial
    material.metalness = 0
    material.roughness = 1
    material.envMapIntensity = 0
    if (material.map) material.map.anisotropy = 4
    if (material.name === 'tex3.png') material.color.setRGB(1.19, 0.76, 0.73)
    if (isHair) hair.push(material)

    // A skinned, inverted hull keeps the original hand-inked silhouette in motion.
    const g = mesh.geometry.clone()
    g.computeBoundingBox()
    const size = g.boundingBox!.getSize(new THREE.Vector3()).length()
    const pos = g.getAttribute('position'), norm = g.getAttribute('normal')
    if (norm) {
      const thickness = size * 0.0027
      for (let i = 0; i < pos.count; i++) pos.setXYZ(i,
        pos.getX(i) + norm.getX(i) * thickness,
        pos.getY(i) + norm.getY(i) * thickness,
        pos.getZ(i) + norm.getZ(i) * thickness)
      const outline = new THREE.SkinnedMesh(g, ink)
      outline.bind(mesh.skeleton, mesh.bindMatrix)
      outline.position.copy(mesh.position)
      outline.quaternion.copy(mesh.quaternion)
      outline.scale.copy(mesh.scale)
      outline.frustumCulled = false
      mesh.parent?.add(outline)
    }
  }
  model.updateMatrixWorld(true)
  const shirt = meshes.find(mesh => (mesh.material as THREE.Material).name === 'tex3.png')
  if (shirt) await addInsignia(shirt, bones)
  const limbNames = ['RightUpLeg', 'RightLeg', 'RightFoot', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightArm', 'RightForeArm', 'LeftArm', 'LeftForeArm']
  const original = limbNames.map(n => bones[n].quaternion.clone())
  const updatePose = (dt: number, cast = 0, technique = 0, boost = false) => {
    limbNames.forEach((name, i) => bones[name].quaternion.copy(original[i]))
    mixer.update(dt * 0.72)
    limbNames.forEach((name, i) => original[i].copy(bones[name].quaternion))
    model.updateWorldMatrix(true, true)
    const { at, left, up, front } = bodyAxes(bones)
    const aim = (name: string, child: string, lateral: number, vertical: number, forward: number) => {
      const b = bones[name]
      const current = at(child).sub(at(name)).normalize()
      const desired = left.clone().multiplyScalar(lateral).addScaledVector(up, vertical).addScaledVector(front, forward).normalize()
      const rotation = new THREE.Quaternion().setFromUnitVectors(current, desired).multiply(b.getWorldQuaternion(new THREE.Quaternion()))
      b.quaternion.copy(b.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(rotation))
      b.updateWorldMatrix(false, true)
    }
    aim('RightUpLeg', 'RightLeg', -0.24, boost ? -0.9 : -0.48, boost ? -0.3 : 0.84)
    aim('RightLeg', 'RightFoot', -0.05, -0.78, -0.56)
    aim('LeftUpLeg', 'LeftLeg', 0.22, -0.94, -0.08)
    aim('LeftLeg', 'LeftFoot', 0.04, -0.88, -0.47)
    aim('RightFoot', 'RightToeBase', -0.1, -0.55, 0.8)
    aim('LeftFoot', 'LeftToeBase', 0.08, -0.65, 0.75)
    const lift = technique === 3 ? cast * 2.1 : cast * 0.9
    aim('RightArm', 'RightForeArm', -0.51 + cast * 0.42, -0.81 + lift, 0.06 + cast * 0.85)
    aim('RightForeArm', 'RightHand', -0.04, 0.61 + (technique === 3 ? cast * 0.38 : -cast * 0.51), 0.81)
    aim('LeftArm', 'LeftForeArm', 0.35 - cast * 0.26, -0.91 + lift, 0.16 + cast * 0.8)
    aim('LeftForeArm', 'LeftHand', 0.05, 0.4 + (technique === 3 ? cast * 0.6 : -cast * 0.35), 0.91)
  }
  updatePose(0)
  return { model, mixer, bones, hair, updatePose }
}

export type Character = Awaited<ReturnType<typeof loadGoku>>