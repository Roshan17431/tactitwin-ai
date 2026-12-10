import type { Formation, Player, Role, Scenario, Team } from './types'

export const formationNames = ['4-3-3', '4-4-2', '3-5-2', '4-2-3-1'] as const

export function hasFullLineup(players: Pick<Player, 'team' | 'role'>[]): boolean {
  return players.length === 22 && (['A', 'B'] as const).every(team => {
    const lineup = players.filter(player => player.team === team)
    return lineup.length === 11 && lineup.filter(player => player.role === 'Keeper').length === 1
  })
}

interface Line { attackDepth: number; defenceDepth: number; roles: Role[] }
const flatFour: Line = { attackDepth: .43, defenceDepth: .16, roles: ['Fullback', 'Centre Back', 'Centre Back', 'Fullback'] }
const attackingThree: Line = { attackDepth: .75, defenceDepth: .40, roles: ['Wing', 'Striker', 'Wing'] }
const twoStrikers: Line = { attackDepth: .76, defenceDepth: .42, roles: ['Striker', 'Striker'] }

const templates: Record<Formation, Line[]> = {
  '4-3-3': [
    flatFour, { attackDepth: .62, defenceDepth: .28, roles: ['Midfield', 'Midfield', 'Midfield'] }, attackingThree,
  ],
  '4-4-2': [
    flatFour, { attackDepth: .62, defenceDepth: .28, roles: ['Wing', 'Midfield', 'Midfield', 'Wing'] }, twoStrikers,
  ],
  '3-5-2': [
    { attackDepth: .43, defenceDepth: .16, roles: ['Centre Back', 'Centre Back', 'Centre Back'] },
    { attackDepth: .61, defenceDepth: .26, roles: ['Wing', 'Midfield', 'Midfield', 'Midfield', 'Wing'] },
    twoStrikers,
  ],
  '4-2-3-1': [
    flatFour,
    { attackDepth: .55, defenceDepth: .23, roles: ['Midfield', 'Midfield'] },
    { attackDepth: .68, defenceDepth: .35, roles: ['Wing', 'Midfield', 'Wing'] },
    { attackDepth: .79, defenceDepth: .44, roles: ['Striker'] },
  ],
}

export function formTeam(scenario: Scenario, team: Team, formation: Formation): Scenario {
  const outfield = scenario.players.filter(player => player.team === team && player.role !== 'Keeper')
  if (!scenario.formations || outfield.length !== 10 || scenario.formations[team] === formation) return scenario
  const { length, width } = scenario.pitch
  const anchors = templates[formation].flatMap(line => line.roles.map((role, index) => {
    const progress = team === 'A' ? line.attackDepth : 1 - line.defenceDepth
    const x = length * (scenario.direction === 1 ? progress : 1 - progress)
    const y = width * ((index + 1) / (line.roles.length + 1))
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), role }
  }))
  const moved = new Map<string, Player>()
  outfield.forEach((player, index) => moved.set(player.id, { ...player, ...anchors[index], vx: 0, vy: 0 }))
  const owner = scenario.ball.owner ? moved.get(scenario.ball.owner) : undefined
  return {
    ...scenario,
    formations: { ...scenario.formations, [team]: formation },
    players: scenario.players.map(player => moved.get(player.id) ?? player),
    ball: owner ? { x: owner.x, y: owner.y, owner: owner.id } : scenario.ball,
  }
}
