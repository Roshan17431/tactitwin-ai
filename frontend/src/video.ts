import type { Pitch, Point, Role, Team } from './types'

export const maxVideoBytes = 40 * 1024 * 1024
export const maxVideoSeconds = 30
export const cornerNames = ['Top left (0, 0)', 'Top right (L, 0)', 'Bottom right (L, W)', 'Bottom left (0, W)']
const unitCorners = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }]

function homography(from: Point[], to: Point[]) {
  const rows = from.flatMap(({ x, y }, i) => {
    const { x: u, y: v } = to[i]
    return [[x, y, 1, 0, 0, 0, -x * u, -y * u, u], [0, 0, 0, x, y, 1, -x * v, -y * v, v]]
  })
  for (let column = 0; column < 8; column++) {
    let pivot = column
    for (let row = column + 1; row < 8; row++) {
      if (Math.abs(rows[row][column]) > Math.abs(rows[pivot][column])) pivot = row
    }
    if (Math.abs(rows[pivot][column]) < 1e-6) throw new Error('Calibration points are too close or nearly collinear.')
    const previous = rows[column]
    rows[column] = rows[pivot]
    rows[pivot] = previous
    const scale = rows[column][column]
    rows[column] = rows[column].map(value => value / scale)
    for (let row = 0; row < 8; row++) {
      if (column === row) continue
      const factor = rows[row][column]
      rows[row] = rows[row].map((value, i) => value - factor * rows[column][i])
    }
  }
  const [a, b, c, d, e, f, g, h] = rows.map(row => row[8])
  const depth = (point: Point) => 1 + g * point.x + h * point.y
  if (from.some(point => depth(point) < .02)) throw new Error('Calibration crosses or approaches the camera horizon.')
  return ({ x, y }: Point): Point => {
    const w = depth({ x, y })
    return { x: (a * x + b * y + c) / w, y: (d * x + e * y + f) / w }
  }
}

export function calibrateGround(corners: Point[], pitch: Pitch) {
  if (corners.length !== 4 || corners.some(p => !inBounds(p, 1, 1))) throw new Error('Mark all four pitch corners.')
  for (let i = 0; i < 4; i++) {
    const [a, b, c] = [corners[i], corners[(i + 1) % 4], corners[(i + 2) % 4]]
    if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < .002) {
      throw new Error('Mark a visible, convex pitch clockwise from the top-left video corner.')
    }
  }
  const forward = homography(corners, unitCorners)
  const inverse = homography(unitCorners, corners)
  return {
    map: (point: Point) => {
      const p = forward(point)
      return { x: p.x * pitch.length, y: p.y * pitch.width }
    },
    project: (point: Point) => inverse({ x: point.x / pitch.length, y: point.y / pitch.width }),
  }
}

export function inBounds(point: Point, length: number, width: number) {
  return point.x >= 0 && point.y >= 0 && point.x <= length && point.y <= width
}

export function groundError(calibration: ReturnType<typeof calibrateGround>, click: Point, ground: Point, width: number, height: number) {
  const mapped = calibration.map(click)
  const expected = calibration.project(ground)
  const metres = Math.hypot(mapped.x - ground.x, mapped.y - ground.y)
  const pixels = Math.hypot((click.x - expected.x) * width, (click.y - expected.y) * height)
  return { metres, pixels, passed: metres <= 2.5 && pixels <= .025 * Math.hypot(width, height) }
}

export type VideoTrack = { id: string; team: Team; role: Role }
export type VideoFrameMarks = { marks: Record<string, Point>; check?: Point }

export function eligibleVideoFrame(tracks: VideoTrack[], frame: VideoFrameMarks, calibration: ReturnType<typeof calibrateGround>, pitch: Pitch) {
  const marked = tracks.filter(track => Object.hasOwn(frame.marks, track.id))
  const teams = ['A', 'B'] as const
  if (teams.some(team => {
    const lineup = marked.filter(track => track.team === team)
    return lineup.length < 2 || lineup.filter(track => track.role === 'Keeper').length !== 1
  })) return null
  const positions = marked.map(track => ({ ...track, ...calibration.map(frame.marks[track.id]) }))
  return positions.every(point => inBounds(point, pitch.length, pitch.width)) ? positions : null
}
