import { avatars } from './avatars.js'
import Icon from './Icon'

export default function Avatar({ name, size = 32 }) {
  if (!name) return null
  return <img className="portrait" src={`/avatars/${name}.svg`} alt="" width={size} height={size}/>
}

export function AvatarPicker({ current, disabled }) {
  return (
    <fieldset className="avatar-picker" disabled={disabled}>
      <legend>Choose your avatar</legend>
      <div className="avatar-grid">
        {avatars.map(name => {
          const label = name[0].toUpperCase() + name.slice(1)
          return (
            <label key={name} title={label}>
              <input type="radio" name="avatar" value={name} aria-label={label} required
                defaultChecked={current === name} autoFocus={current === name}/>
              <Avatar name={name} size={80}/>
              <Icon name="check" size={20}/>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
