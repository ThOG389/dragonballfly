import { useId } from 'react'

export function TechniqueArt({ index }: { index: number }) {
  const id = useId().replace(/:/g, '')
  const colors = [['#3ddcff', '#125594'], ['#ffdc66', '#a46716'], ['#ff8e5a', '#993e2d'], ['#c0baff', '#5a4daa']][index]
  return (
    <svg className="technique-art" viewBox="0 0 52 48" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}a`} cx="65%" cy="38%" r="77%"><stop stopColor={colors[1]} /><stop offset="1" stopColor="#141e2a" /></radialGradient>
        <radialGradient id={`${id}b`}><stop offset="0.22" stopColor="white" /><stop offset="0.5" stopColor="#edffff" /><stop offset="0.7" stopColor={colors[0]} /><stop offset="1" stopColor={colors[0]} stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}c`} x1="0" y1="1" x2="1" y2="0"><stop stopColor={colors[0]} stopOpacity="0.1" /><stop offset="1" stopColor="white" /></linearGradient>
      </defs>
      <rect width="52" height="48" fill={`url(#${id}a)`} />
      <g stroke={colors[0]} fill="none" opacity="0.5" strokeWidth="0.7"><path d="m-4 32 22-15M-3 43l29-23M11 51l27-29M29 49l14-26M3 18l17-8M34 5 48-2" /></g>
      {index === 0 && <>
        <path d="M-3 47 30 13l8 9-31 29z" fill={colors[0]} opacity="0.9" />
        <path d="M-2 48 32 15l3 5L4 50z" fill="#e7ffff" />
        <ellipse cx="34" cy="17" rx="15" ry="15" fill={`url(#${id}b)`} />
        <g fill="none" stroke="#c3faff" strokeWidth="1.3"><ellipse cx="29" cy="23" rx="5" ry="11" transform="rotate(-43 29 23)" /><path d="m20 7 11 5 7-10-1 9 12-2-9 7 11 2-12 2" /></g>
      </>}
      {index === 1 && <>
        <path d="m0 40 27-24 9 7-31 20 18-20z" fill={colors[0]} opacity="0.95" />
        <circle cx="33" cy="16" r="16" fill={`url(#${id}b)`} /><path d="m22 28-14 9 12-13" fill="#ffedaf" />
        <ellipse cx="15" cy="34" rx="12" ry="4" fill={`url(#${id}b)`} transform="rotate(-35 15 34)" /><path d="m33 2 1 7 8-4-5 7 9 2-8 3" fill={colors[0]} />
      </>}
      {index === 2 && <>
        <path d="M0 42 24 17 20 34l-9 8 4-9zm9 9 28-30-6 17-14 11z" fill="#ff6536" />
        <g transform="rotate(38 29 20)" stroke="#532a26" strokeWidth="1.4" strokeLinejoin="round"><path d="m16 18 1-10 4-2 3 1 1-4 5-1 3 3 4-1 3 4 1 11-6 9-2 5-13-3-1-7-6-3-1-8 3-1z" fill="#ffb38a" /><path d="m20 12 4 6 4-2 4 2 7-4M24 7l1 9m8-12v10m-13 9 8 2 8-5" fill="none" /><path d="m18 28 17 5-3 8-16-5z" fill="#304d79" /></g>
        <path d="m7 16 6 1-1-9 4 8m19 18 7-6-2 8 8-1" fill="none" stroke="#ffd27d" strokeWidth="1.5" />
      </>}
      {index === 3 && <>
        <circle cx="27" cy="23" r="21" fill={`url(#${id}b)`} /><circle cx="27" cy="23" r="11" fill="#cbecff" /><path d="M16 25q4-16 17-13-2 6-12 8 16-3 18 3-7 8-18 7z" fill="#ecffff" />
        <g fill="none" stroke={colors[0]} strokeWidth="1.3"><ellipse cx="27" cy="23" rx="22" ry="8" transform="rotate(-38 27 23)" /><path d="m2 14 8 3 1-9 6 3 5-7m6 37 3-7 8 2-1-7 9-3M4 32l8-3-1-5" /></g>
      </>}
      <path d="M0 0h52v48H0z" fill="none" stroke="white" strokeOpacity="0.15" strokeWidth="2" />
    </svg>
  )
}