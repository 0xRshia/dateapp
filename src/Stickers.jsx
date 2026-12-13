const stickers = {
  popcorn: <>
    <path fill="#fff5c9" d="M12 32q-10-6-3-13-1-8 8-8 2-9 10-5 7-7 12 1 11-2 12 8 9 2 6 11l-4 9Z"/>
    <path d="M19 19q-4-6 2-8m6 11q3-6 7-2m4-6q4-3 6 2" fill="none" stroke="#dc912e" strokeWidth="2.5"/>
    <path fill="#ff5964" d="M9 26q23-5 46 0l-7 32q-16 5-32 0Z"/>
    <path fill="#fff9ef" stroke="none" d="m18 26 6-1 4 34-6-1Zm22-1 6 1-4 32-6 1Z"/>
    <ellipse cx="32" cy="41" rx="14" ry="9.5" fill="#fff4cc" strokeWidth="2.4"/>
    <path fill="#ff5964" stroke="none" d="M32 47q-10-5-6-9 3-3 6 1 3-4 6-1 4 4-6 9"/>
  </>,
  camera: <>
    <path fill="#8281ad" d="M10 24V12h9v12m5-4 4-11h14l4 11"/>
    <rect x="4" y="17" width="56" height="38" rx="7" fill="#aae3f3"/>
    <path fill="#fff8e6" d="M4 28h56v17H4z"/>
    <circle cx="34" cy="36" r="15" fill="#fff8e6"/>
    <circle cx="34" cy="36" r="10" fill="#635e86"/>
    <path d="M29 36q0-4 4-5" stroke="white" fill="none"/>
    <circle fill="#ff6866" strokeWidth="2" cx="12" cy="23" r="2.5"/>
    <path d="M49 23h5"/>
  </>,
  planet: <>
    <circle cx="32" cy="32" r="20" fill="#ff9476"/>
    <path d="M21 21q4-4 9-4" fill="none" stroke="#ffefd7" strokeWidth="4"/>
    <path fill="#ffdf68" d="M46 18C74 3 65 29 36 42S-7 49 12 32l1 5C2 48 59 20 50 22Z"/>
    <path stroke="none" d="M32 47q8-2 15-8-3 8-15 8" fill="#d94a61"/>
    <path d="M11 4q0 7 6 7-6 1-6 7-1-6-7-7 6 0 7-7ZM54 44q0 6 6 7-6 0-6 7-1-7-6-7 6-1 6-7Z" strokeWidth="2.3" fill="#fff9e6"/>
  </>,
  cocktail: <>
    <circle cx="46" cy="19" r="13" fill="#ffd65d"/>
    <path d="m46 19 5-6m-5 6-2-8m2 8 8 2" stroke="#fff9de" strokeWidth="2"/>
    <path d="M11 5h8l10 28M30 37v20m-11 0h22" fill="none"/>
    <path d="M6 17h48L30 42Z" fill="#fff9e6"/>
    <path d="M13 24h34L30 42Z" fill="#ff7396"/>
    <path d="m21 25 8 8" stroke="#ffdbdb" strokeWidth="2.3"/>
    <circle cx="29" cy="20" r="5" fill="#fc5166" strokeWidth="2.3"/>
  </>,
  skate: <>
    <circle cx="19" cy="54" r="6" fill="#bf9af8"/><circle cx="48" cy="54" r="6" fill="#bf9af8"/>
    <path d="M11 39h48v6q0 4-4 4H15q-4 0-4-4Z" fill="#fff9e9"/>
    <path d="M11 8h23l3 15q1 5 13 7 11 2 9 13H10Q7 34 10 26Z" fill="#ff8cb4"/>
    <rect x="8" y="5" width="28" height="9" rx="4" fill="#faf6e9"/>
    <path d="m29 20 6-1m-4 8 7-3m-2 9 7-5"/>
    <path d="M15 27q1-5 5-1 4-4 5 1 0 4-5 7-5-3-5-7" fill="#fff3c8" strokeWidth="1.8"/>
  </>,
  pizza: <>
    <path fill="#ffdc58" d="M9 18Q27 5 55 15L37 57l-3 2-2-2-10-15v5q-4 5-6 0v-14Z"/>
    <path fill="#ffa55b" d="M6 16Q30-2 56 10c6 4 3 13-4 10q-22-9-40 5c-5 4-12-4-6-9Z"/>
    <g fill="#ff5c59" strokeWidth="2.3">
      <circle cx="25" cy="29" r="5"/><circle cx="42" cy="23.5" r="4.3"/><circle cx="35" cy="42" r="5"/>
    </g>
    <path d="m35 30 1 2m-5-11h1"/>
  </>,
  game: <>
    <path d="M31 19q-5-9 5-10l4-1q4-1 1-6" fill="none"/>
    <path fill="#b5a1f7" d="M23 17H16Q7 17 4 42c-3 18 7 20 17 4h22c10 16 20 14 17-4q-3-25-12-25Z"/>
    <path d="M15 26h6v5h5v6h-5v5h-6v-5h-5v-6h5z" fill="#fff8ec" strokeWidth="2.4"/>
    <circle cx="42" cy="36" r="4" fill="#ff6574" strokeWidth="2.5"/>
    <circle cx="51" cy="29" r="4" fill="#ffde66" strokeWidth="2.5"/>
    <path d="M29 41h5" strokeWidth="2.4"/>
  </>,
  flower: <>
    <path d="M31 39q6 10-2 22" fill="none"/>
    <path d="M32 54Q19 56 13 44q15-2 19 10Zm1-3q17-1 19-12-14-2-19 12Z" fill="#7cca81"/>
    <path d="M23 14C20 0 42 0 40 14c14-8 21 14 6 14 10 12-10 21-14 8-5 13-25 3-14-8-16 0-9-21 5-14Z" fill="#fffbeb"/>
    <circle cx="32" cy="23" r="9" fill="#ffcc47"/>
  </>,
  mountains: <>
    <circle cx="43" cy="17" r="10" fill="#ffb951"/>
    <path fill="#84c589" d="m21 51 24-25q2-3 4 1l13 24Z"/>
    <path fill="#83bfee" d="M2 51 23 14q2-4 5 0l21 37Z"/>
    <path fill="#fffef0" d="m15 28 8-14q2-4 5 0l8 14-7-2-5 5-4-5Z"/>
    <path d="M13 57h35"/>
  </>,
  palette: <>
    <path d="M53 37c-14-4-16 5-14 11 4 12-12 15-23 7C-4 40 5 9 29 6c28-4 40 34 24 31Z" fill="#fff7df"/>
    <circle cx="29" cy="46" r="5" fill="#ffbd89"/>
    <g strokeWidth="2.3">
      <circle cx="16" cy="36" r="4.7" fill="#78c894"/>
      <circle cx="19" cy="22" r="4.7" fill="#88bffa"/>
      <circle cx="32" cy="16" r="4.7" fill="#ff7083"/>
      <circle cx="46" cy="21" r="4.7" fill="#ffd643"/>
    </g>
  </>,
  cafe: <>
    <path d="M46 27c22-5 16 20-2 17" fill="#fff7e2"/>
    <path d="M8 24h41q-2 28-21 28Q10 51 8 24Z" fill="#fffcf0"/>
    <path d="M5 51h50l-5 6H11Z" fill="#ff9884"/>
    <path d="M20 17c5-5-6-6 1-12m8 12c6-6-6-9 1-15m8 15c5-5-6-6 1-12" fill="none" strokeWidth="2.6"/>
    <path d="M28 44c-16-9-5-17 0-11 6-6 16 2 0 11" fill="#ff5b73" strokeWidth="2"/>
  </>,
  letter: <>
    <rect x="5" y="14" width="54" height="37" rx="4" fill="#fff8e5"/>
    <path d="m7 49 18-16h14l18 16M7 16l25 23 25-23" fill="none"/>
    <path d="M32 42c-22-13-8-25 0-16 8-9 22 3 0 16Z" fill="#ff667f" strokeWidth="2.6"/>
  </>,
}

export const themes = Object.keys(stickers)

export function Sticker({ name, ...props }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="var(--ink)"
      strokeWidth="3.1" strokeLinejoin="round" strokeLinecap="round" {...props}>
      {stickers[name]}
    </svg>
  )
}
