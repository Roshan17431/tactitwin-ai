import { useState } from 'react'
import { attribute, minimumFor, profileAttributes, profileFields, profiles } from '../profiles'
import { useStudio } from '../store'
import type { Player, ProfileAttribute } from '../types'
import { NumberField } from './NumberField'

const sources = { assumed: 'Model defaults', archetype: 'Assumed archetype', manual: 'Manually set' }

export function ProfileEditor({ player }: { player: Player }) {
  const original = useStudio(state => state.baseline?.players.find(item => item.id === player.id))
  const write = useStudio(state => state.setProfile)
  const reset = useStudio(state => state.resetProfile)
  const evaluate = useStudio(state => state.compareAttribute)
  const busy = useStudio(state => state.busy)
  const [key, setKey] = useState<ProfileAttribute>('maxSpeed')
  const from = original && attribute(original, key)
  const to = attribute(player, key)
  const valid = from != null && from !== to && (key !== 'maxSpeed' || from >= Math.hypot(player.vx, player.vy))
  return <details className="panel inspector-panel profile-editor">
    <summary>Player profile <span className="tag">{sources[player.profileSource ?? 'assumed']}</span></summary>
    <label className="number-label policy-select">Generic archetype
      <select className="entity-select" value="" onChange={event => {
        const choice = profiles[event.target.value]
        if (choice) write(player.id, choice, 'archetype')
      }}>
        <option value="">Choose a profile</option>
        {Object.keys(profiles).map(name => <option key={name}>{name}</option>)}
      </select>
    </label>
    <div className="input-row formation-inputs">
      {profileAttributes.map(attributeKey => {
        const field = profileFields[attributeKey]
        return <NumberField key={`${player.id}-${attributeKey}`} label={field.label}
          value={attribute(player, attributeKey)} low={minimumFor(player, attributeKey)} high={field.high} step={field.step}
          update={value => write(player.id, { [attributeKey]: value }, 'manual')} />
      })}
    </div>
    <p className="hint profile-note">Skill values are simulation assumptions. Recorded positions do not establish a player's maximum speed or skill.</p>
    <label className="number-label policy-select">Sensitivity attribute
      <select className="entity-select" value={key} onChange={event => setKey(event.target.value as ProfileAttribute)}>
        {profileAttributes.map(item => <option key={item} value={item}>{profileFields[item].label}</option>)}
      </select>
    </label>
    <div className="tracking-actions profile-note">
      <button className="button compact" onClick={() => reset(player.id)}>Reset profile</button>
      <button className="button compact" disabled={!valid || !!busy} onClick={() => void evaluate(player.id, key)}>Test this attribute</button>
    </div>
    <p className="hint profile-note">{from === to ? 'Edit the selected attribute to test it.' : `Baseline ${from} → current ${to} · other inputs held fixed`}</p>
  </details>
}
