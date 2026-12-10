import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import type { ComponentRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei/core/OrbitControls.js'
import { CanvasTexture, SRGBColorSpace } from 'three'
import type { Group } from 'three'
import { frameAt } from '../playback'
import { useStudio } from '../store'
import type { Frame, Pitch, Player, Scenario } from '../types'
import { Stadium } from './Stadium'
import { markingDimensions, teamColor } from './Pitch'
import type { CameraPreset } from './PitchView'

/** Bake chalk, mowing stripes and light falloff once so replay frames only move the figures. */
function fieldTexture(length: number, width: number, goalWidth: number) {
  const surface = document.createElement('canvas')
  surface.width = 1536
  surface.height = Math.round(surface.width * width / length)
  const ctx = surface.getContext('2d')!
  ctx.scale(surface.width / length, surface.height / width)
  const light = ctx.createRadialGradient(length * .55, width * .45, 1, length / 2, width / 2, length * .6)
  light.addColorStop(0, '#427959')
  light.addColorStop(.75, '#336648')
  light.addColorStop(1, '#244c3c')
  ctx.fillStyle = light
  ctx.fillRect(0, 0, length, width)
  ctx.fillStyle = 'rgba(210,230,176,.10)'
  for (let i = 0; i < 14; i += 2) ctx.fillRect(i * length / 14, 0, length / 14, width)
  const edgeShade = ctx.createLinearGradient(0, 0, 0, width)
  edgeShade.addColorStop(0, 'rgba(8,21,25,.33)')
  edgeShade.addColorStop(.17, 'rgba(8,21,25,0)')
  edgeShade.addColorStop(.92, 'rgba(8,21,25,0)')
  edgeShade.addColorStop(1, 'rgba(8,21,25,.16)')
  ctx.fillStyle = edgeShade
  ctx.fillRect(0, 0, length, width)
  ctx.strokeStyle = ctx.fillStyle = '#e3ead7'
  ctx.lineWidth = .22
  ctx.strokeRect(.1, .1, length - .2, width - .2)
  ctx.beginPath()
  ctx.moveTo(length / 2, 0)
  ctx.lineTo(length / 2, width)
  ctx.stroke()
  const mid = width / 2
  const { centerRadius, penaltyDepth, penaltyHalfWidth, goalAreaDepth, goalAreaHalfWidth, spot } = markingDimensions({ length, width, goalWidth })
  function spotMark(x: number) {
    ctx.beginPath()
    ctx.arc(x, mid, .21, 0, 2 * Math.PI)
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(length / 2, mid, centerRadius, 0, 2 * Math.PI)
  ctx.stroke()
  spotMark(length / 2)
  for (const right of [false, true]) {
    ctx.save()
    if (right) {
      ctx.translate(length, 0)
      ctx.scale(-1, 1)
    }
    ctx.strokeRect(0, mid - penaltyHalfWidth, penaltyDepth, 2 * penaltyHalfWidth)
    ctx.strokeRect(0, mid - goalAreaHalfWidth, goalAreaDepth, 2 * goalAreaHalfWidth)
    const angle = Math.acos(Math.min(1, (penaltyDepth - spot) / centerRadius))
    ctx.beginPath()
    ctx.arc(spot, mid, centerRadius, -angle, angle)
    ctx.stroke()
    for (const y of [0, width]) {
      ctx.beginPath()
      ctx.arc(0, y, .8, y === 0 ? 0 : -Math.PI / 2, y === 0 ? Math.PI / 2 : 0)
      ctx.stroke()
    }
    spotMark(spot)
    ctx.restore()
  }
  const texture = new CanvasTexture(surface)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function Goal({ x, direction, width }: { x: number; direction: 1 | -1; width: number }) {
  const height = 1.95
  const depth = 1.65
  const net = useMemo(() => {
    const points: number[] = []
    for (let index = 0; index <= 8; index += 1) {
      const z = width * (index / 8 - .5)
      points.push(0, height, z, depth, height / 2, z, depth, height / 2, z, depth, 0, z)
    }
    for (let index = 0; index <= 4; index += 1) {
      const y = index * height / 8
      points.push(depth, y, -width / 2, depth, y, width / 2)
      points.push(depth, y, -width / 2, 0, 2 * y, -width / 2)
      points.push(depth, y, width / 2, 0, 2 * y, width / 2)
    }
    return new Float32Array(points)
  }, [width])
  return <group position={[x, 0, 0]} scale={[direction, 1, 1]}>
    {[-width / 2, width / 2].map(z => <mesh key={z} position={[0, height / 2, z]}>
      <boxGeometry args={[.09, height, .09]} /><meshStandardMaterial color="#d6f0df" />
    </mesh>)}
    <mesh position={[0, height, 0]}><boxGeometry args={[.09, .09, width + .09]} /><meshStandardMaterial color="#d6f0df" /></mesh>
    <lineSegments>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[net, 3]} /></bufferGeometry>
      <lineBasicMaterial color="#a2cbb4" transparent opacity={.55} />
    </lineSegments>
  </group>
}

function Field({ pitch }: { pitch: Pitch }) {
  const { length, width, goalWidth } = pitch
  const turf = useMemo(() => fieldTexture(length, width, goalWidth), [length, width, goalWidth])
  useEffect(() => () => turf.dispose(), [turf])
  return <group>
    <mesh position={[0, -.30, 0]}><boxGeometry args={[length + 7, .53, width + 7]} /><meshStandardMaterial color="#294d31" /></mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[length, width]} /><meshStandardMaterial map={turf} roughness={1} />
    </mesh>
    <Goal x={-length / 2} direction={-1} width={goalWidth} />
    <Goal x={length / 2} direction={1} width={goalWidth} />
  </group>
}

function ShirtNumber({ player }: { player: Player }) {
  const { number, team } = player
  const texture = useMemo(() => {
    const image = document.createElement('canvas')
    image.width = 80
    image.height = 64
    const context = image.getContext('2d')!
    context.beginPath()
    context.roundRect(0, 0, image.width, image.height, 16)
    context.fillStyle = teamColor[team]
    context.fill()
    context.font = 'bold 42px system-ui, sans-serif'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillStyle = '#111c20'
    context.fillText(String(number), 40, 34)
    const label = new CanvasTexture(image)
    label.colorSpace = SRGBColorSpace
    return label
  }, [number, team])
  useEffect(() => () => texture.dispose(), [texture])
  return <sprite position={[0, 2.72, 0]} scale={[1.9, 1.52, 1]}>
    <spriteMaterial map={texture} transparent depthWrite={false} />
  </sprite>
}

function Figure({ player, selected, numbered }: { player: Player; selected: boolean; numbered: boolean }) {
  const color = teamColor[player.team]
  return <>
    <mesh position={[0, .023, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[.65, 18]} /><meshBasicMaterial color="#061511" transparent opacity={.43} depthWrite={false} />
    </mesh>
    {selected && <mesh position={[0, .033, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[.69, .77, 26]} /><meshBasicMaterial color="#eaffbc" />
    </mesh>}
    <mesh position={[0, 1.16, 0]}><capsuleGeometry args={[.34, .48, 4, 9]} /><meshStandardMaterial color={color} /></mesh>
    <mesh position={[0, .8, 0]}><capsuleGeometry args={[.30, .08, 3, 8]} /><meshStandardMaterial color="#20303b" /></mesh>
    {numbered && <ShirtNumber player={player} />}
    <mesh position={[0, 1.91, .07]}><sphereGeometry args={[.25, 12, 8]} /><meshStandardMaterial color="#dfba96" /></mesh>
    {[-1, 1].map(side => <group key={side}>
      <mesh position={[side * .385, 1.13, .01]} rotation={[0, 0, side * .22]}>
        <capsuleGeometry args={[.11, .32, 3, 6]} /><meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[side * .16, .45, 0]}>
        <capsuleGeometry args={[.115, .45, 3, 6]} /><meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[side * .16, .105, .10]}>
        <boxGeometry args={[.22, .16, .35]} /><meshStandardMaterial color="#e8f2ec" />
      </mesh>
    </group>)}
  </>
}

export type ReplaySource = {
  read: () => Frame | undefined
  subscribe: (invalidate: () => void) => () => void
}

function Participants({ scenario, source }: { scenario: Scenario; source?: ReplaySource }) {
  const renderPlayers = useRef<(Group | null)[]>([])
  const renderBall = useRef<Group>(null)
  const selected = useStudio(state => source ? '' : state.selected)
  const halfLength = scenario.pitch.length / 2
  const halfWidth = scenario.pitch.width / 2
  const invalidate = useThree(state => state.invalidate)
  useEffect(() => source ? source.subscribe(invalidate) : useStudio.subscribe((current, previous) => {
    if (current.time !== previous.time || current.track !== previous.track || current.replay !== previous.replay || current.runs !== previous.runs) invalidate()
  }), [invalidate, source])

  useFrame(() => {
    const studio = useStudio.getState()
    const trace = studio.runs[studio.track]?.trace
    const frame = source ? source.read() : studio.replay && trace ? frameAt(trace.frames, studio.time) : undefined
    scenario.players.forEach((player, index) => {
      const figure = renderPlayers.current[index]
      const pose = frame?.players[index] ?? player
      if (!figure) return
      figure.position.set(pose.x - halfLength, 0, pose.y - halfWidth)
      figure.rotation.y = Math.hypot(pose.vx, pose.vy) > .15
        ? Math.atan2(pose.vx, pose.vy) : (Math.PI / 2) * scenario.direction * (player.team === 'A' ? 1 : -1)
    })
    const ball = frame?.ball ?? scenario.ball
    renderBall.current?.position.set(
      ball.x - halfLength + (ball.owner ? .62 * scenario.direction : 0), 0,
      ball.y - halfWidth + (ball.owner ? .52 : 0),
    )
  })

  return <>
    {scenario.players.map((player, index) => <group key={player.id} ref={mesh => { renderPlayers.current[index] = mesh }}>
      <Figure player={player} selected={selected === player.id} numbered={scenario.players.length > 10} />
    </group>)}
    <group ref={renderBall}>
      <mesh position={[0, .024, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[.34, 14]} /><meshBasicMaterial color="#081510" opacity={.5} transparent depthWrite={false} />
      </mesh>
      <mesh position={[0, .29, 0]}><sphereGeometry args={[.28, 12, 9]} /><meshStandardMaterial color="#fff3cc" /></mesh>
    </group>
  </>
}

function Camera({ preset, pitch }: { preset: CameraPreset; pitch: Pitch }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const camera = useThree(state => state.camera)
  const aspect = useThree(state => state.size.width / Math.max(1, state.size.height))
  const invalidate = useThree(state => state.invalidate)
  const span = Math.max(pitch.length, pitch.width * 1.3)
  useLayoutEffect(() => {
    const coordinates: Record<CameraPreset, [number, number, number]> = {
      Isometric: [.76, .90, .73],
      Overhead: [0, .96, .006],
      Broadcast: [-.16, .54, .92],
    }
    const [x, y, z] = coordinates[preset]
    const fit = span * Math.max(1, 1.55 / aspect)
    camera.position.set(x * fit, y * fit, z * fit)
    const targetOffset = preset === 'Isometric' ? .20 : preset === 'Broadcast' ? .10 : 0
    controls.current?.target.set(x * fit * targetOffset, 0, z * fit * targetOffset)
    controls.current?.update()
    invalidate()
  }, [preset, span, aspect, camera, invalidate])
  return <OrbitControls ref={controls} makeDefault enablePan={false} minDistance={span * .36}
    maxDistance={span * 2} maxPolarAngle={Math.PI * .46} />
}

function ContextListener({ onError }: { onError: () => void }) {
  const canvas = useThree(state => state.gl.domElement)
  useEffect(() => {
    canvas.addEventListener('webglcontextlost', onError)
    return () => canvas.removeEventListener('webglcontextlost', onError)
  }, [canvas, onError])
  return null
}

export default function ThreeReplay({ scenario, preset, onError, source }: {
  scenario: Scenario; preset: CameraPreset; onError: () => void; source?: ReplaySource
}) {
  return <div className="three-stage" data-testid="three-stage" aria-label="3D tactical replay">
    <div className="camera-caption">{preset} camera <span>Drag to orbit · Scroll to zoom</span></div>
    <Canvas dpr={[1, 1.5]} camera={{ fov: 45, near: .1, far: 350 }} frameloop="demand" gl={{ antialias: true }}>
      <color attach="background" args={['#111b23']} />
      <fog attach="fog" args={['#17242c', 150, 350]} />
      <Stadium pitch={scenario.pitch} />
      <hemisphereLight args={['#e7f6ed', '#607566', 2.1]} />
      <directionalLight position={[-22, 25, 14]} color="#f7ffe8" intensity={2.15} />
      <directionalLight position={[35, 19, -25]} color="#b8d8ff" intensity={.62} />
      <Field pitch={scenario.pitch} />
      <Participants scenario={scenario} source={source} />
      <Camera preset={preset} pitch={scenario.pitch} />
      <ContextListener onError={onError} />
    </Canvas>
  </div>
}
