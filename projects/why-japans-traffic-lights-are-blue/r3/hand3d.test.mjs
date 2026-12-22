// Geometry and pose invariants. No browser, WebGL context or frame export needed.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from './node_modules/three/build/three.module.js'
import { createHand3D } from './src/hand3d.js'

const V = (x, y, z) => new T.Vector3(x, y, z)
function near(actual, expected, tolerance = 1e-7) {
  assert.ok(
    actual.distanceTo(expected) < tolerance,
    `${actual.toArray()} should be near ${expected.toArray()}`,
  )
}
function fromMesh(mesh, i, attribute = 'position') {
  return V().fromBufferAttribute(mesh.geometry.attributes[attribute], i)
}

test('default sculpt retains the original silhouette, fingertip and double woven cuff', () => {
  const h = createHand3D()
  const { skin, cuff } = h
  assert.equal(skin.geometry.attributes.position.count, 19021)
  assert.equal(cuff.geometry.attributes.position.count, 576)
  skin.geometry.computeBoundingBox()
  near(skin.geometry.boundingBox.min, V(-0.02770218, 0, -0.02765674))
  near(skin.geometry.boundingBox.max, V(0.33698824, 0.18156464, 0.4879635))
  const { pad, tip, axis } = h.landmarks()
  near(pad, V(0, 0, 0))
  near(tip, V(-0.00692463, 0.01404616, -0.02183544))
  assert.ok(fromMesh(skin, h.tipIndex, 'normal').dot(axis) > 0.99)
  assert.ok(fromMesh(skin, h.padIndex, 'normal').y < -0.99)
  const bands = []
  for (let i = 0; i < 18; i++) {
    const color = new T.Color().fromBufferAttribute(cuff.geometry.attributes.color, i * 32)
    if (color.getHex() === 0xffcb56) bands.push(i)
  }
  assert.deepEqual(bands, [4, 5, 8, 9])
  h.dispose()
})

test('left and right hands have mirrored coordinates, outward normals and opposite winding', () => {
  const right = createHand3D(),
    left = createHand3D({ side: 'left' })
  for (const part of ['skin', 'cuff']) {
    const a = right[part].geometry,
      b = left[part].geometry
    assert.equal(a.attributes.position.count, b.attributes.position.count)
    const mirror = V(-1, 1, 1)
    for (let i = 0; i < a.attributes.position.count; i++) {
      near(fromMesh(right[part], i).multiply(mirror), fromMesh(left[part], i))
      const n = fromMesh(right[part], i, 'normal')
      assert.ok(Math.abs(n.length() - 1) < 1e-6)
      near(n.multiply(mirror), fromMesh(left[part], i, 'normal'), 1e-5)
    }
    for (let i = 0; i < a.index.count; i += 3) {
      assert.equal(a.index.getX(i), b.index.getX(i))
      assert.equal(a.index.getX(i + 1), b.index.getX(i + 2))
      assert.equal(a.index.getX(i + 2), b.index.getX(i + 1))
    }
  }
  right.dispose()
  left.dispose()
})

for (const side of ['left', 'right'])
  test(side + ' hand tracks a moving target and physically seats on tilted, moving controls', () => {
    const hand = createHand3D({ side, scale: 0.43 })
    const parent = new T.Group()
    parent.add(hand.root)
    parent.position.set(2, -0.8, 5)
    parent.rotation.set(-0.21, 0.44, 0.71)
    parent.scale.set(0.93, 1.7, 0.51)
    for (let i = 0; i < 5; i++) {
      const tip = V(0.33, 0.11 + i * 0.03, -1)
      const target = V(0.2 + i * 0.2, 0.71, 0.92)
      const pointed = hand.aim(tip, target.toArray(), 0.11 * i)
      near(pointed.tip, tip)
      near(pointed.tip, hand.skin.localToWorld(fromMesh(hand.skin, hand.tipIndex)))
      near(pointed.axis, target.clone().sub(tip).normalize())
      parent.position.y += 0.05
      const normal = V(i - 2, 2, 0.58).normalize()
      const top = V(0.14, 0.56, -0.09).addScaledVector(normal, -0.01 * i)
      const pose = hand.seat(top.toArray(), normal, 0.79 * i)
      near(pose.pad, top)
      near(pose.pad, hand.skin.localToWorld(fromMesh(hand.skin, hand.padIndex)))
      // A supporting plane of a triangular mesh need only be checked at vertices.
      // Include the thumb, the folded digits, wrist, sleeve and cuff.
      for (const mesh of [hand.skin, hand.cuff]) {
        mesh.updateWorldMatrix(true, false)
        let clearance = Infinity
        const p = V(),
          pos = mesh.geometry.attributes.position
        for (let k = 0; k < pos.count; k++) {
          p.fromBufferAttribute(pos, k).applyMatrix4(mesh.matrixWorld)
          clearance = Math.min(clearance, p.sub(top).dot(normal))
        }
        assert.ok(clearance >= -1e-8, 'contact plane penetrated')
        if (mesh === hand.skin) assert.ok(clearance < 1e-8)
      }
      // The reported pad follows independent displacement, not a cached target.
      parent.position.x += 0.047
      near(hand.landmarks().pad, top.clone().add(V(0.047, 0, 0)))
    }
    hand.dispose()
    assert.equal(parent.children.length, 0)
  })

test('color options, optional cuff, flat contact, and disposal are independent per actor', () => {
  const h = createHand3D({ gloveColor: '#55ccaa', cuff: false })
  assert.equal(h.skin.material.color.getHex(), 0x55ccaa)
  assert.equal(h.cuff, null)
  assert.equal(h.root.children.length, 1)
  near(h.seat([1, 2, 3]).pad, V(1, 2, 3))
  let disposed = 0
  h.skin.geometry.addEventListener('dispose', () => disposed++)
  h.skin.material.addEventListener('dispose', () => disposed++)
  h.dispose()
  assert.equal(disposed, 2)
  const k = createHand3D({ sleeveColor: 0x184447, bandColor: 0xacc017 })
  const color = k.cuff.geometry.attributes.color
  assert.equal(new T.Color().fromBufferAttribute(color, 32 * 4).getHex(), 0xacc017)
  assert.equal(new T.Color().fromBufferAttribute(color, 32 * 12).getHex(), 0x184447)
  k.dispose()
})

test('invalid transforms and zero-length directions fail before mutating the pose', () => {
  for (const scale of [-1, 0, Infinity, NaN]) assert.throws(() => createHand3D({ scale }))
  assert.throws(() => createHand3D({ side: 'either' }))
  assert.throws(() => createHand3D({ cuff: 123 }))
  const h = createHand3D()
  const { pad } = h.seat([1, 2, 3])
  assert.throws(() => h.aim([1, 1, 1], [1, 1, 1]))
  assert.throws(() => h.aim([0, 1, NaN], [0, 2, 3]))
  assert.throws(() => h.seat([0, 0, 1], [0, 0, 0]))
  assert.throws(() => h.seat([0, 0, 1], [1, 0, 0], Infinity))
  near(h.landmarks().pad, pad)
  const parent = new T.Group()
  parent.scale.x = 0
  parent.add(h.root)
  assert.throws(() => h.seat([0, 0, 1]))
  h.dispose()
})
