import { useId } from 'react'
import type { GameState } from '../game/types'

const trees = Array.from({ length: 135 }, (_, i) => {
  const x = ((i * 173.31) % 295), y = ((i * 119.37 + 15) % 301)
  return <circle key={i} cx={x} cy={y} r={2 + i % 5} fill={['#4f5d4e', '#606c54', '#78816a'][i % 3]} opacity=".8" />
})

export function SectorMap({ game, large = false }: { game: GameState; large?: boolean }) {
  const id = useId().replace(/:/g, '')
  const x = (game.x / 9) + 145, y = game.z / 9 + 186
  return <svg className="sector-map" viewBox={large ? '0 0 300 300' : `${x - 94} ${y - 94} 188 188`} aria-label="Coastal airfield map with your live position">
    <defs>
      <path id={`${id}land`} d="M-30-20h247l-8 36 13 19-7 16 12 18-1 18 17 11-5 17 16 8 1 23 20 17-7 18 11 14-6 26 12 20-4 67H-30z" />
      <clipPath id={`${id}coast`}><use href={`#${id}land`} /></clipPath>
      <pattern id={`${id}grid`} width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0v30" fill="none" stroke="#c5d2c1" strokeWidth=".45" opacity=".34" /></pattern>
      <filter id={`${id}grain`}><feTurbulence type="fractalNoise" baseFrequency=".35" numOctaves="2" stitchTiles="stitch" /></filter>
    </defs>
    <rect x="-300" y="-300" width="900" height="900" fill="#496b70" />
    <use href={`#${id}land`} fill="#778571" stroke="#a2aaa0" strokeWidth="9" />
    <g clipPath={`url(#${id}coast)`}>
      <g fill="none" stroke="#9da58f" strokeWidth=".9" opacity=".6">{Array.from({ length: 18 }, (_, i) => <path key={i} transform={`translate(${-i * 5.9} ${i * 2.8})`} d="M214-10q-29 37-11 58t11 38q24 16 8 33t26 34q-1 20 15 37t-1 46q26 56 8 82" />)}</g>
      {trees}
      <path d="m41 252 19-51 87-137 26-32 17 1-7 27 30 41 7 51-24 75-34 51z" fill="#929582" />
      <path d="m45 257 115-200 9 6L55 264z" fill="#575d59" stroke="#bec0b0" strokeWidth="1.3" />
      <path d="m51 257 113-196" stroke="#d6d8ca" strokeWidth="1" strokeDasharray="5 7" />
      <g stroke="#d0cdb9" strokeWidth="2.4" fill="none"><path d="m56 274 24-51 93-154 9-23M91 208l24 8 52-82-9-19m-27 57 29 13 31-64-24-10M5 238q39-19 54-58t61-67q15-33 5-61t15-62M174 307q-19-42 13-66t24-52q-4-26 11-49t-3-51" /><path d="m65 232 26 15 28-48-21-12m20-27 68 37m-48-72 54 30" /></g>
      <g transform="rotate(31 146 160)" stroke="#575f56" strokeWidth="1">{Array.from({ length: 22 }, (_, i) => <rect key={i} x={125 + (i % 3) * 18} y={61 + Math.floor(i / 3) * 25} width={9 + i % 6} height={12 + i % 4} fill={['#bdbfaf', '#a6aa9e', '#979e91'][i % 3]} />)}</g>
      <rect width="300" height="300" filter={`url(#${id}grain)`} opacity=".084" />
    </g>
    <rect width="300" height="300" fill={`url(#${id}grid)`} />
    <path d="m163 136 6 6-6 6-6-6z" fill="#ffc65b" stroke="#433c28" strokeWidth="1.5" />
    <path d="M163 139v6m-3-3h6" stroke="#5e4c2c" strokeWidth="1.2" />
    {game.enemies.map((d, i) => <circle key={i} cx={d.x / 9 + 145} cy={d.z / 9 + 186} r="3.7" fill="#ff8264" stroke="#623025" strokeWidth="1.3" />)}
    <g transform={`translate(${x} ${y}) rotate(${game.heading})`}>
      <path d="M0-30-14-4l28 0z" fill="#f3e5a7" opacity=".24" />
      <path d="m0-10 7 17-7-4-7 4z" fill="#fff9d7" stroke="#2a383a" strokeWidth="2.6" />
    </g>
  </svg>
}

export function Radar({ game, onClick }: { game: GameState; onClick: () => void }) {
  return <div className="location-hud">
    <button className="radar-button" onClick={onClick} aria-label="Open sector map" title="Sector map (M)">
      <span className="radar-north">N</span>
      <span className="radar-disc"><SectorMap game={game} /><span className="radar-sweep" /><span className="radar-inner-ring" /></span>
      <kbd className="map-key">M</kbd>
    </button>
    <div className="location-text"><div className="eyebrow location-eyebrow"><span />Current location</div><h2>Coastal Airfield</h2><p>WEST DISTRICT <i /> EARTH</p></div>
  </div>
}