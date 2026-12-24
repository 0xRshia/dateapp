const paths = {
  user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/></>,
  lock: <><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 5v2"/></>,
  eye: <><path d="M2 12Q12-3 22 12 12 27 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
  eyeOff: <path d="M3 3l18 18M9 5q7-2 13 7l-3 4m-4 3Q8 21 2 12l3-4"/>,
  arrow: <path d="M4 12h16m-7-7 7 7-7 7"/>,
  bell: <path d="M5 10a7 7 0 0 1 14 0c0 3 1 5 2 7H3c1-2 2-4 2-7Zm5 10a2.5 2.5 0 0 0 4 0M12 2v1"/>,
  month: <><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7.5 3v4m9-4v4M3 10h18M8 14h.1m4 0h.1m4 0h.1M8 17.5h.1m4 0h.1"/></>,
  compass: <><circle cx="12" cy="12" r="10"/><path d="m17 7-3 7-7 3 3-7Z"/></>,
  pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  comment: <path d="M21 11a9 9 0 0 1-9 9 10 10 0 0 1-4-1l-5 2 1.5-5A9 9 0 1 1 21 11Z"/>,
  like: <path d="M7 10v11H3V10h4l4-5V2c4 0 4 3 3 7h5a2 2 0 0 1 2 2l-2 8a2 2 0 0 1-2 2H7"/>,
  wheel: <><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="2.3"/><path d="M12 2v7m0 6v7M2 12h7m6 0h7M5 5l5 5m4 4 5 5M5 19l5-5m4-4 5-5"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7.5 3v4m9-4v4M3 10h18m-13 5 3 3 5-5"/></>,
  food: <path d="M3 3v5a4 4 0 0 0 8 0V3M7 3v18m13 0V3c-3 0-5 5-5 11h5"/>,
  plus: <path d="M12 4v16M4 12h16"/>,
  close: <path d="m6 6 12 12M6 18 18 6"/>,
  check: <path d="m4 12 5 5L20 6"/>,
  down: <path d="m6 9 6 6 6-6"/>,
  left: <path d="m15 6-6 6 6 6"/>,
  right: <path d="m9 6 6 6-6 6"/>,
  category: <><rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/><path d="m17.5 2 4.5 4.5-4.5 4.5L13 6.5Z"/></>,
  sparkle: <path d="M9.6 3.5Q11 12 18 13q-7 1-8.4 9Q8 14 1 13q7-1 8.6-9.5ZM19 1v6m-3-3h6"/>,
  stack: <path d="m2 7 10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5"/>,
  heart: <path d="M12 21C10 19 2 14 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 6-8 11-10 13Z"/>,
  skip: <path d="m4 5 11 7-11 7Zm15 0v14"/>,
  delete: <path d="M3 6h18M9 6V3h6v3m-10 0 1 14q0 1 2 1h8q2 0 2-1l1-14m-9 5v6m4-6v6"/>,
  edit: <path d="M4 15 16 3q1-1 2 0l3 3q1 1 0 2L9 20l-6 1Zm10-9 4 4"/>,
  instagram: <><rect x="2.5" y="2.5" width="19" height="19" rx="5"/><circle cx="12" cy="12" r="4.5"/><path d="M17.5 6.5h.1"/></>,
  search: <><circle cx="10" cy="10" r="7"/><path d="m16 16 5 5"/></>,
  restore: <path d="M3 4v6h6m-6 0a9 9 0 1 1 2 8"/>,
  history: <path d="M3 4v6h6m-6 0a9 9 0 1 1 2 8M12 7v5l3 2"/>,
}

export default function Icon({ name, size = 20, fill = 'none' }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
  )
}
