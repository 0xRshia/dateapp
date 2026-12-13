import { Sticker, themes } from './Stickers'

const colors = [
  '#ffdf72', '#ffacca', '#c4afff', '#9be0ca', '#ffdc72', '#ffab92',
  '#a6d9fc', '#ffacca', '#9be0ca', '#ffbe89', '#c4afff', '#a6d9fc',
]
const tilts = [-8, 10, 0, 9, -9, -22, 8, -8, 0, 0, -9, -10]

function Spark({ x, y, size, color }) {
  return (
    <path transform={`translate(${x} ${y}) scale(${size / 40})`} fill={color}
      strokeWidth="2.8" vectorEffect="non-scaling-stroke"
      d="M0-21Q3-3 17 0Q3 3 0 21Q-3 3-17 0Q-3-3 0-21Z" />
  )
}

export default function Wheel({ angle, spinning, onSpin, onStop, disabled }) {
  return (
    <button className="wheel" type="button" onClick={onSpin} aria-label="Spin for a date" disabled={disabled}>
      <WheelFace angle={angle} spinning={spinning} onStop={onStop}/>
    </button>
  )
}

export function WheelFace({ angle = 0, spinning, onStop }) {
  return (
      <svg viewBox="0 0 540 540" fill="none" stroke="var(--ink)" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
        <g className="wheel-doodles" strokeWidth="3.5">
          <Spark x="38" y="71" size="42" color="#ffdb59" />
          <Spark x="67" y="44" size="21" color="#ffabc4" />
          <Spark x="513" y="428" size="38" color="#ffdb59" />
          <Spark x="488" y="455" size="19" color="#ffabc4" />
          <path d="M489 93c-29-33 0-49 6-24 18-21 36 11-6 24Z" fill="#ff86ac" />
          <path d="M22 382 2 388m28 10L8 414m36-2-9 17" />
        </g>

        <circle cx="274" cy="277" r="261" fill="var(--ink)" strokeWidth="5" />
        <circle cx="270" cy="270" r="261" fill="#fffdf3" strokeWidth="5" />
        <g className={spinning ? 'rotor spinning' : 'rotor'}
          style={{ transform: `rotate(${angle}deg)`, '--counter-turn': `-${angle}deg` }}
          onTransitionEnd={event => {
            if (event.target === event.currentTarget) onStop?.()
          }}>
          {themes.map((name, i) => (
            <g key={name} transform={`rotate(${i * 30} 270 270)`}>
              <path d="M270 270 208.4 40.1A238 238 0 0 1 331.6 40.1Z" strokeWidth="3.5" fill={colors[i]}/>
              <g transform={`translate(270 104) rotate(${tilts[i] - i * 30})`}>
                <g className="sticker">
                  <Sticker name={name} width="70" height="70" x="-35" y="-35"/>
                </g>
              </g>
            </g>
          ))}
          <circle cx="270" cy="270" r="238" strokeWidth="4"/>
          {Array.from({ length: 24 }, (_, i) =>
            <circle key={i} cx="270" cy="20.5" r="3.5" fill="var(--ink)" transform={`rotate(${i * 15} 270 270)`} />
          )}
        </g>

        <g strokeWidth="4.5">
          <circle cx="272" cy="273" r="62" fill="var(--ink)"/>
          <circle cx="270" cy="270" r="62" fill="#fffcee"/>
          <path fill="#ff698f" d="M270 310C260 304 226 284 226 257C226 233 253 225 270 245C287 225 314 233 314 257C314 284 280 304 270 310Z"/>
          <path stroke="#ffdfdd" d="M235 255q1-9 10-12"/>
          <g fill="var(--ink)" stroke="none">
            <ellipse cx="255" cy="265" rx="3.4" ry="6.5"/>
            <ellipse cx="285" cy="265" rx="3.4" ry="6.5"/>
            <ellipse cx="247" cy="277" rx="6.2" ry="3.2" fill="#ff416a"/>
            <ellipse cx="293" cy="277" rx="6.2" ry="3.2" fill="#ff416a"/>
          </g>
          <path strokeWidth="3.6" d="M261 274Q270 287 279 274"/>
        </g>

        <g className="pointer" strokeWidth="4.5">
          <path d="M247 7a23 23 0 0 1 46 0q0 11-19 42-4 6-8 0Q247 18 247 7Z" fill="#ff6086"/>
          <circle cx="270" cy="7" r="8" fill="#fff9ed" strokeWidth="3.8"/>
        </g>
      </svg>
  )
}
