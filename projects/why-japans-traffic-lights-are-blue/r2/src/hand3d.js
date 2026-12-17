// Optional rigid, sculpted pointing glove. No DOM or world/scene dependency.
import * as T from '../node_modules/three/build/three.module.js'

const { PI, sin } = Math
const mix = (a, b, t) => a + (b - a) * t
function s(a, b, x) {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return u * u * (3 - 2 * u)
}

// Sculpt the glove as a continuous surface, including the webbing between digits.
// Work in millimetres to make the fingertip/contact point easy to inspect.
function gloveSkin() {
  const D = 5,
    nx = 102,
    ny = 62,
    nz = 128,
    strides = [1, nx, nx * ny],
    size = nx * ny * nz
  const field = new Float32Array(size).fill(100),
    ids = new Int32Array(size)
  function stroke(path, soft = 12, scaleX = 1, scaleY = 1) {
    for (let j = 1; j < path.length; j++) {
      const [x, y, z, r] = path[j - 1],
        [u, v, w, q] = path[j]
      const dx = (u - x) / scaleX,
        dy = (v - y) / scaleY,
        dz = w - z,
        den = dx * dx + dy * dy + dz * dz
      const pad = (Math.max(r, q) + soft + 10) * Math.max(scaleX, scaleY, 1)
      const l = Math.max(0, Math.floor((Math.min(x, u) + 80 - pad) / D)),
        h = Math.min(nx, Math.ceil((Math.max(x, u) + 80 + pad) / D))
      const b = Math.max(0, Math.floor((Math.min(y, v) + 50 - pad) / D)),
        a = Math.min(ny, Math.ceil((Math.max(y, v) + 50 + pad) / D))
      const f = Math.max(0, Math.floor((Math.min(z, w) + 60 - pad) / D)),
        e = Math.min(nz, Math.ceil((Math.max(z, w) + 60 + pad) / D))
      for (let k = f; k < e; k++)
        for (let m = b; m < a; m++)
          for (let i = l; i < h; i++) {
            const index = i + nx * (m + ny * k),
              X = (i * D - 80 - x) / scaleX,
              Y = (m * D - 50 - y) / scaleY,
              Z = k * D - 60 - z
            const t = Math.max(0, Math.min(1, (X * dx + Y * dy + Z * dz) / den))
            const sd = Math.sqrt((X - dx * t) ** 2 + (Y - dy * t) ** 2 + (Z - dz * t) ** 2) - mix(r, q, t)
            const prev = field[index],
              blend = Math.max(0, soft - Math.abs(sd - prev))
            field[index] = Math.min(sd, prev) - (blend * blend) / (4 * soft)
          }
    }
  }
  // Metacarpals, palm and wrist. The gathering folds are perpendicular to the forearm.
  stroke(
    [
      [160, 111, 226, 62],
      [175, 110, 273, 67],
      [196, 103, 330, 57],
      [228, 108, 398, 46],
      [248, 114, 436, 50],
    ],
    22,
    1.73,
    1.02,
  )
  stroke(
    [
      [216, 106, 372, 48],
      [224, 107, 391, 48],
      [230, 108, 403, 45],
      [237, 110, 416, 49],
      [247, 113, 433, 49],
    ],
    6,
    1.69,
    1.14,
  )
  // Slightly flexed index, tapering from the raised knuckle to a soft fingertip.
  stroke(
    [
      [0, 31, 0, 31],
      [11, 54, 40, 30],
      [35, 89, 99, 32],
      [63, 108, 166, 35],
      [83, 124, 215, 39],
      [122, 125, 268, 45],
    ],
    15,
  )
  // Three curled fingers. Their joints form a falling arc across the hand.
  for (let j = 0; j < 3; j++) {
    const x = 127 + 65 * j,
      z = [122, 141, 175][j],
      y = [116, 110, 96][j],
      r = [33, 32, 29][j]
    stroke(
      [
        [x + 17, y - 69, z + 64, r - 4],
        [x - 5, y - 63, z + 16, r - 2],
        [x - 6, y - 37, z, r],
        [x, y - 4, z + 7, r],
        [x + 21, y + 12, z + 60, r + 1],
        [x + 31, y + 8, z + 117, r + 5],
      ],
      10,
    )
  }
  // Relaxed opposed thumb and thenar eminence.
  stroke(
    [
      [46, 60, 166, 33],
      [37, 57, 209, 36],
      [65, 59, 258, 39],
      [107, 72, 301, 48],
      [150, 84, 323, 49],
    ],
    16,
  )
  // Surface nets. Each edge crossing contributes to one continuous indexed skin.
  const xyz = [],
    index = [],
    colors = [],
    dist = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1]
  for (let z = 1; z < nz - 2; z++)
    for (let y = 1; y < ny - 2; y++)
      for (let x = 1; x < nx - 2; x++) {
        const p = x + nx * (y + ny * z),
          inside = field[p] < 0
        let j = 1
        while (j < 8 && field[p + dist[j]] < 0 === inside) j++
        if (j === 8) continue
        const coord = [0, 0, 0],
          id = xyz.length / 3
        ids[p] = id
        let crosses = 0
        for (let axis = 0; axis < 3; axis++) {
          const bit = 1 << axis
          for (let c = 0; c < 8; c++) {
            if (c & bit) continue
            const a = field[p + dist[c]],
              b = field[p + dist[c + bit]]
            if (a < 0 === b < 0) continue
            crosses++
            coord[axis] += a / (a - b)
            for (let k = 0; k < 3; k++) coord[k] += (c >> k) & 1
          }
          if (field[p + strides[axis]] < 0 !== inside) {
            let b = strides[(axis + 1) % 3],
              c = strides[(axis + 2) % 3]
            if (!inside) [c, b] = [b, c]
            index.push(id, ids[p - b], ids[p - b - c], id, ids[p - b - c], ids[p - c])
          }
        }
        const X = (x + coord[0] / crosses) * D - 80,
          Y = (y + coord[1] / crosses) * D - 50,
          Z = (z + coord[2] / crosses) * D - 60
        xyz.push(X * 0.001, Y * 0.001, Z * 0.001)
        const crease = Z + 0.45 * (X - 225),
          gather = s(346, 384, crease) * (1 - s(434, 450, crease))
        const folds =
          0.075 * Math.exp(-((Y - 147) ** 2) / 170) * Math.exp(-((Z - 222 - 0.41 * (X - 150)) ** 2) / 280)
        const amount =
          folds +
          gather *
            (0.065 +
              0.16 * Math.exp(-((crease - 395) ** 2) / 20) +
              0.13 * Math.exp(-((crease - 414) ** 2) / 18))
        xyz[xyz.length - 2] += 0.0016 * gather * sin(0.27 * crease + 0.36 * sin(0.12 * X))
        colors.push(1 - amount, 1 - amount * 0.73, 1 - amount * 0.41)
      }
  // Relax high-frequency grid facets without removing the knuckle contours.
  const degree = new Float32Array(xyz.length),
    sum = new Float32Array(xyz.length)
  for (let pass = 0; pass < 5; pass++) {
    degree.fill(0)
    sum.fill(0)
    for (let i = 0; i < index.length; i += 3)
      for (let j = 0; j < 3; j++) {
        const a = 3 * index[i + j],
          b = 3 * index[i + ((j + 1) % 3)]
        for (let k = 0; k < 3; k++) {
          degree[a + k]++
          sum[a + k] += xyz[b + k]
        }
      }
    for (let i = 0; i < xyz.length; i++) if (degree[i]) xyz[i] = mix(xyz[i], sum[i] / degree[i], 0.54)
  }
  const skin = new T.BufferGeometry()
  skin.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  skin.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  skin.setIndex(index)
  skin.computeVertexNormals()
  // Register the real lowest point of the pad at the local origin.
  let bottom = 0
  for (let i = 3; i < xyz.length; i += 3) if (xyz[i + 1] < xyz[bottom + 1]) bottom = i
  skin.translate(-xyz[bottom], -xyz[bottom + 1], -xyz[bottom + 2])
  skin.userData.padIndex = bottom / 3
  return skin
}

function sleeve(sleeveColor, bandColor) {
  const rim = new T.Color(sleeveColor)
  if (rim.getHex() === 0x1d3148) rim.set('#131e35')
  else rim.multiplyScalar(0.5)
  // Rounded tailoring, with a continuous curved sleeve and two woven gold rings.
  const rings = [
    [233, 110, 416, 77, 61],
    [233, 110, 416, 94, 76],
    [235, 111, 420, 99, 80],
    [240, 112, 430, 100, 81],
    [241, 112, 431, 100, 81],
    [245, 114, 440, 100, 81],
    [246, 114, 441, 100, 81],
    [252, 116, 454, 101, 82],
    [253, 116, 455, 101, 82],
    [257, 117, 464, 102, 83],
    [258, 117, 465, 102, 83],
    [263, 119, 476, 102, 83],
    [282, 126, 510, 102, 85],
    [309, 136, 548, 104, 87],
    [348, 154, 589, 108, 91],
    [414, 184, 641, 114, 99],
    [540, 236, 735, 120, 109],
    [1320, 615, 1310, 135, 128],
  ]
  const xyz = [],
    index = [],
    colors = [],
    n = 32
  for (let i = 0; i < rings.length; i++) {
    const [x, y, z, a, b] = rings[i]
    const angle = i < 12 ? 0.465 : mix(0.465, 0.946, s(476, 660, z))
    const co = new T.Color(i === 4 || i === 5 || i === 8 || i === 9 ? bandColor : i < 2 ? rim : sleeveColor)
    for (let j = 0; j < n; j++) {
      const theta = (2 * PI * j) / n,
        rx = a * Math.cos(theta),
        ry = b * sin(theta)
      xyz.push(
        0.001 * (x + rx * Math.cos(angle)),
        0.001 * (y + ry),
        0.001 * (z - rx * sin(angle) - 0.13 * ry),
      )
      colors.push(co.r, co.g, co.b)
      if (i) {
        const u = i * n + j,
          v = i * n + ((j + 1) % n)
        index.push(u - n, v - n, v, u - n, v, u)
      }
    }
  }
  const cloth = new T.BufferGeometry()
  cloth.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  cloth.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  cloth.setIndex(index)
  cloth.computeVertexNormals()
  return cloth
}

// Keep Object3D transforms right-handed on both sides. Reflection reverses the
// winding of every triangle, so repair it before computing the normals.
function orient(geometry, side) {
  if (side === 'left') {
    geometry.scale(-1, 1, 1)
    const indices = geometry.index.array
    for (let i = 0; i < indices.length; i += 3) {
      const tmp = indices[i + 1]
      indices[i + 1] = indices[i + 2]
      indices[i + 2] = tmp
    }
    geometry.computeVertexNormals()
  }
  return geometry
}

function vector(value) {
  const coords = value?.isVector3 ? value.toArray() : value
  if (!Array.isArray(coords) || coords.length !== 3 || !coords.every(Number.isFinite))
    throw new TypeError('Expected a finite world point or vector')
  return new T.Vector3(...coords)
}

// Resolve the extended finger from the smoothed mesh. Its two narrow
// cross-sections are clear of the folded digits. Use the distal support vertex
// as the origin of the pointing ray, and the back section as its anchor.
function finger(geometry) {
  const positions = geometry.attributes.position
  const v = new T.Vector3()
  function section(z) {
    const center = new T.Vector3()
    let count = 0
    for (let i = 0; i < positions.count; i++) {
      v.fromBufferAttribute(positions, i)
      if (Math.abs(v.z - z) < 0.0075) {
        center.add(v)
        count++
      }
    }
    return center.divideScalar(count)
  }
  const base = section(0.068)
  const direction = section(0.023).sub(base).normalize()
  let extent = -Infinity,
    tipIndex = 0
  for (let i = 0; i < positions.count; i++) {
    v.fromBufferAttribute(positions, i)
    if (v.z > 0.025) continue
    const along = v.dot(direction)
    if (along > extent) {
      extent = along
      tipIndex = i
    }
  }
  return { base, tipIndex }
}

/**
 * Build once per actor. Add the returned root to the scene or an actor group.
 * All helper inputs are world-space THREE.Vector3 or [x,y,z], angles in radians.
 * The original stylized glove spans ~0.52 scene units from tip to wrist.
 * Set scale once at creation. Set cuff:false to attach your own forearm.
 * Leave skin and cuff transforms at identity; animate root or use the helpers.
 *
 * const h=createHand3D({side:'left',scale:0.4})
 * scene.add(h.root)
 * h.aim(tipPosition, movingTarget) // point from the actual visible fingertip
 * const {pad}=h.seat(keyTop, keyNormal, twist) // update as the key moves
 * // Check pad against the independently animated surface, e.g. contact(...).
 * h.dispose() // when the actor is no longer needed
 */
export function createHand3D({
  side = 'right',
  scale = 1,
  cuff: showCuff = true,
  gloveColor = '#fcf8f1',
  sleeveColor = '#1d3148',
  bandColor = '#ffcb56',
} = {}) {
  if (side !== 'left' && side !== 'right') throw new RangeError("side must be 'left' or 'right'")
  if (!Number.isFinite(scale) || scale <= 0) throw new RangeError('scale must be positive and finite')
  if (typeof showCuff !== 'boolean') throw new TypeError('cuff must be a boolean')
  const root = new T.Group()
  root.name = side + ' pointing hand'
  root.scale.setScalar(scale)
  const skin = new T.Mesh(
    orient(gloveSkin(), side),
    new T.MeshPhongMaterial({
      color: gloveColor,
      vertexColors: true,
      specular: 0x242431,
      shininess: 13,
    }),
  )
  skin.name = side + ' glove'
  root.add(skin)
  const cuff = showCuff
    ? new T.Mesh(
        orient(sleeve(sleeveColor, bandColor), side),
        new T.MeshPhongMaterial({ vertexColors: true, specular: 0x0a0c0e, shininess: 19 }),
      )
    : null
  if (cuff) {
    cuff.name = side + ' cuff and sleeve'
    root.add(cuff)
  }
  const { padIndex } = skin.geometry.userData
  const { base, tipIndex } = finger(skin.geometry)
  const vertex = (i) => new T.Vector3().fromBufferAttribute(skin.geometry.attributes.position, i)
  const up = new T.Vector3(0, 1, 0)
  const pointingAxis = vertex(tipIndex).sub(base).normalize()

  // Independent samples from the transformed geometry, never the caller's
  // requested target. This lets contact and sightline checks catch drift.
  function landmarks() {
    skin.updateWorldMatrix(true, false)
    const pad = vertex(padIndex).applyMatrix4(skin.matrixWorld)
    const tip = vertex(tipIndex).applyMatrix4(skin.matrixWorld)
    const axis = tip.clone().sub(base.clone().applyMatrix4(skin.matrixWorld)).normalize()
    return {
      pad,
      tip,
      axis,
      style: JSON.stringify(['mesh', side, showCuff, gloveColor, sleeveColor, bandColor]),
    }
  }
  function place(origin, desired, angle, index) {
    const seat = index === padIndex
    if (!Number.isFinite(angle)) throw new TypeError('Expected a finite angle in radians')
    if (root.parent) {
      root.parent.updateWorldMatrix(true, false)
      const parent = root.parent.matrixWorld
      if (!parent.determinant()) throw new RangeError('Parent transform must be invertible')
      const inverse = parent.clone().invert()
      origin.applyMatrix4(inverse)
      // Normals pull back by transpose, directions by inverse. This also
      // handles parent groups with nonuniform scaling.
      if (seat) desired.applyMatrix3(new T.Matrix3().setFromMatrix4(parent).transpose())
      else desired.applyMatrix4(inverse)
    }
    if (!seat) desired.sub(origin)
    if (desired.lengthSq() < 1e-20) throw new RangeError('Need a nonzero surface normal or pointing vector')
    desired.normalize()
    const axis = seat ? up : pointingAxis
    root.quaternion
      .setFromUnitVectors(axis, desired)
      .multiply(new T.Quaternion().setFromAxisAngle(axis, angle))
    const offset = vertex(index).multiply(root.scale).applyQuaternion(root.quaternion)
    root.position.copy(origin).sub(offset)
    return landmarks()
  }

  // aim pins the frontmost fingertip and rotates the whole hand to point
  // at target. Roll is axial. Interpolate the input points for moving shots.
  function aim(tipWorld, targetWorld, roll = 0) {
    return place(vector(tipWorld), vector(targetWorld), roll, tipIndex)
  }
  // seat pins the bottom pad, mapping +Y to the outward surface normal.
  // Twist leaves the pad fixed and all geometry above the contact plane.
  // Use the current top of the button, including its actual press travel.
  function seat(padWorld, normalWorld = [0, 1, 0], twist = 0) {
    return place(vector(padWorld), vector(normalWorld), twist, padIndex)
  }
  function dispose() {
    root.removeFromParent()
    for (const piece of [skin, cuff])
      if (piece) {
        piece.geometry.dispose()
        piece.material.dispose()
      }
  }
  return { root, skin, cuff, padIndex, tipIndex, landmarks, aim, seat, dispose }
}
