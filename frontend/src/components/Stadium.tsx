import { useLayoutEffect, useRef } from 'react'
import { Color, Object3D } from 'three'
import type { InstancedMesh } from 'three'
import type { Pitch } from '../types'

const tiers = 7
const seatColors = ['#3f5660', '#5b6971', '#68767b', '#859290', '#475b62', '#354b53']

/** One instanced mesh per stand keeps several thousand seats inexpensive during replay. */
function Stand({ span, roof }: { span: number; roof?: boolean }) {
  const seats = useRef<InstancedMesh>(null)
  const columns = Math.floor(span / .82)
  useLayoutEffect(() => {
    const mesh = seats.current
    if (!mesh) return
    const pose = new Object3D()
    const color = new Color()
    let count = 0
    for (let tier = 0; tier < tiers; tier++) {
      for (let column = 0; column < columns; column++) {
        if (column % 19 < 2) continue
        pose.position.set((column - (columns - 1) / 2) * .82, .76 + tier * .7, -tier * 1.08)
        pose.rotation.x = -.18
        pose.updateMatrix()
        mesh.setMatrixAt(count, pose.matrix)
        const shade = (column * 13 + tier * 7 + Math.floor(column / 7)) % seatColors.length
        mesh.setColorAt(count++, color.set(seatColors[shade]))
      }
    }
    mesh.count = count
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [columns])
  return <group>
    {Array.from({ length: tiers }, (_, t) => <mesh key={t} position={[0, .16 + t * .35, -t * 1.08]}>
      <boxGeometry args={[span, .42 + t * .7, 1.12]} /><meshStandardMaterial color="#303d43" />
    </mesh>)}
    <instancedMesh ref={seats} args={[undefined, undefined, columns * tiers]}>
      <boxGeometry args={[.59, .46, .53]} /><meshStandardMaterial roughness={.9} />
    </instancedMesh>
    <mesh position={[0, .46, 1.3]}><boxGeometry args={[span, .94, .23]} /><meshStandardMaterial color="#172831" /></mesh>
    <mesh position={[0, .87, 1.45]}><boxGeometry args={[span, .09, .06]} /><meshBasicMaterial color="#a9d77b" /></mesh>
    {roof && <group>
      {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[(i / 8 - .5) * (span - 1), 6.4, -7.2]}>
        <boxGeometry args={[.25, 5.4, .26]} /><meshStandardMaterial color="#59676d" />
      </mesh>)}
      <mesh position={[0, 9.2, -4.7]} rotation={[.08, 0, 0]}>
        <boxGeometry args={[span + 1, .32, 5.8]} /><meshStandardMaterial color="#36434b" metalness={.45} roughness={.65} />
      </mesh>
      <mesh position={[0, 9.04, -1.82]}><boxGeometry args={[span, .13, .18]} /><meshBasicMaterial color="#fff4cd" /></mesh>
    </group>}
  </group>
}

export function Stadium({ pitch: { length, width } }: { pitch: Pitch }) {
  return <group>
    <mesh position={[0, -.79, 0]}><boxGeometry args={[length + 32, 1, width + 32]} /><meshStandardMaterial color="#202a30" /></mesh>
    {[-1, 1].map(side => <group key={side}>
      <group position={[0, 0, side * (width / 2 + 6)]} rotation={[0, side === -1 ? 0 : Math.PI, 0]}>
        <Stand span={length + 8} roof={side === -1} />
      </group>
      <group position={[side * (length / 2 + 6), 0, 0]} rotation={[0, -side * Math.PI / 2, 0]}>
        <Stand span={width + 8} />
      </group>
      {[-1, 1].map(end => <group key={end} position={[side * (length / 2 + 6), 0, end * (width / 2 + 7)]}
        rotation={[0, Math.atan2(-side, -end), 0]}>
        <mesh position={[0, 6.5, 0]}><cylinderGeometry args={[.15, .38, 14, 6]} /><meshStandardMaterial color="#718081" /></mesh>
        <group position={[0, 13.65, 0]} rotation={[.25, 0, 0]}>
          <mesh><boxGeometry args={[4.3, 1.9, .44]} /><meshStandardMaterial color="#354047" /></mesh>
          {Array.from({ length: 8 }, (_, i) => <mesh key={i} position={[(i % 4 - 1.5) * 1.02, i < 4 ? .44 : -.44, .25]}>
            <planeGeometry args={[.83, .64]} /><meshBasicMaterial color="#fffce3" />
          </mesh>)}
        </group>
      </group>)}
    </group>)}
  </group>
}
