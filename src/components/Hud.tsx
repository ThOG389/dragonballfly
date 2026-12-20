import { useState } from 'react'
import { Activity, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronDown, ChevronUp, ChevronsUp, Crosshair, Flame, Focus, Minus, Navigation, Plus, ScanLine, Star, Zap } from 'lucide-react'
import { TECHNIQUES, formatTime, type GameState } from '../game/types'
import { TechniqueArt } from './TechniqueArt'
import { Radar } from './Radar'

export function Compass({ heading }: { heading: number }) {
  const nearest = Math.round(heading / 15) * 15
  const cardinals: Record<number, string> = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }
  return <div className="compass" aria-label={`Heading ${Math.round(heading)} degrees`}>
    <div className="compass-scale" style={{ transform: `translateX(${(nearest - heading) * 2.8}px)` }}>
      {[-3, -2, -1, 0, 1, 2, 3].map(i => {
        const v = (nearest + i * 15 + 360) % 360
        return <div key={i} className={`compass-mark ${cardinals[v] ? 'cardinal' : ''}`}><span>{cardinals[v] || v}</span><i /></div>
      })}
    </div><div className="compass-pointer" />
  </div>
}

function PlayerHud({ game, transform }: { game: GameState; transform: () => void }) {
  return <section className="player-hud" aria-label="Player status">
    <div className={`avatar-frame ${game.transformed ? 'super-avatar' : ''}`}><img src="/assets/goku-avatar.webp" alt="Goku" /><span>P1</span></div>
    <div className="player-info">
      <div className="player-name"><h1>GOKU</h1><button onClick={transform} className="form-button" title="Toggle Super Saiyan transformation (T)"><ChevronsUp size={11} />{game.transformed ? 'Super Saiyan' : 'Base form'}</button></div>
      <div className="resource-row hp"><span>HP</span><div className="resource-track" role="progressbar" aria-label="Health" aria-valuenow={game.hp} aria-valuemin={0} aria-valuemax={1000}><i style={{ width: `${game.hp / 10}%` }} /></div><b>{game.hp.toLocaleString('en-US')}</b></div>
      <div className="resource-row ki"><span>KI</span><div className="resource-track" role="progressbar" aria-label="Ki energy" aria-valuenow={Math.floor(game.ki)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${game.ki}%` }} /></div><b>{Math.floor(game.ki)}</b></div>
      <div className="player-designation"><span className="designation-lines" />Saiyan warrior</div>
    </div>
  </section>
}

function CombatPalette({ game, cast, charge, casting }: { game: GameState; cast: (i: number) => void; charge: () => void; casting: number | null }) {
  const [collapsed, setCollapsed] = useState(false)
  return <section className={`combat-palette ${collapsed ? 'collapsed' : ''}`} aria-label="Combat techniques">
    <button className="palette-heading" onClick={() => setCollapsed(!collapsed)} aria-expanded={!collapsed} title={collapsed ? 'Expand techniques' : 'Collapse techniques'}><Crosshair size={15} /><span>Combat techniques</span>{collapsed ? <Plus size={13} /> : <Minus size={13} />}</button>
    {!collapsed && <><div className="technique-list">{TECHNIQUES.map((tech, i) => <button key={tech.name} onClick={() => cast(i)} className={`technique ${game.selected === i ? 'selected' : ''} ${casting === i ? 'casting' : ''} ${game.ki < tech.cost ? 'low-ki' : ''}`} aria-label={`Cast ${tech.name}, ${tech.cost} ki`} title={`${tech.name}: ${tech.cost} ki. Click or press ${i + 1} to cast.`}>
      <TechniqueArt index={i} /><span className="technique-name"><strong>{tech.name}</strong><small>{tech.kind}</small></span><kbd>{i + 1}</kbd>
    </button>)}</div><button onClick={charge} className={`charge-button ${game.state === 'Charging' ? 'charging' : ''}`} title="Click to charge, or hold R"><Zap size={12} /><span>{game.state === 'Charging' ? 'Charging ki' : 'Charge ki'}</span><kbd>R</kbd></button></>}
  </section>
}

function ThreatHud({ game }: { game: GameState }) {
  return <div className="threat-hud"><div className="eyebrow">Threat level</div><div className="threat-stars">{[0, 1, 2, 3, 4].map(i => <Star key={i} className={game.mode === 'training' && i < 3 - game.kills ? 'active' : ''} size={23} strokeWidth={1.6} />)}</div>
    {game.mode === 'training' && <div className="training-progress"><span><Focus size={12} /> Drones cleared</span><strong>{game.kills} / 3</strong><small>{formatTime(game.elapsed)}</small></div>}
  </div>
}

function Telemetry({ game }: { game: GameState }) {
  return <section className="telemetry" aria-label="Flight telemetry">
    <div className="telemetry-heading"><Activity size={13} /><span>Flight telemetry</span><i /></div>
    <div className="telemetry-values"><div><small>Altitude</small><p><strong>{String(game.altitude).padStart(3, '0')}</strong><span>M</span></p></div><i /><div><small>Speed</small><p><strong>{String(game.speed).padStart(3, '0')}</strong><span>KM/H</span></p></div></div>
    <div className="telemetry-status"><span className={game.state === 'Charging' ? 'charge-dot' : ''} />{game.state}<i /><i /><i /></div>
  </section>
}

export function TouchPad({ held, release, close }: { held: (key: string) => void; release: (key: string) => void; close: () => void }) {
  const keys = [['KeyW', 'Forward', <ArrowUp size={16} />], ['KeyA', 'Left', <ArrowLeft size={16} />], ['KeyS', 'Backward', <ArrowDown size={16} />], ['KeyD', 'Right', <ArrowRight size={16} />], ['Space', 'Ascend', <ChevronUp size={16} />], ['KeyC', 'Descend', <ChevronDown size={16} />], ['ShiftLeft', 'Boost', <ChevronsUp size={16} />]] as const
  return <div className="touch-pad"><div className="touch-title">Flight pad<button onClick={close} aria-label="Close flight pad"><Minus size={12} /></button></div><div className="touch-keys">{keys.map(([code, title, icon]) => <button key={code} className={`touch-${code}`} aria-label={title} title={title} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); held(code) }} onPointerUp={() => release(code)} onPointerCancel={() => release(code)}>{icon}<small>{title}</small></button>)}</div></div>
}

interface HudProps {
  game: GameState; cast: (i: number) => void; charge: () => void; transform: () => void
  openMap: () => void; train: () => void; cycle: () => void; casting: number | null; notice: string
}

export function Hud({ game, cast, charge, transform, openMap, train, cycle, casting, notice }: HudProps) {
  return <div className="hud-layer">
    <div className="scene-vignette" />
    <PlayerHud game={game} transform={transform} />
    <Compass heading={game.heading} />
    <ThreatHud game={game} />
    <CombatPalette game={game} cast={cast} charge={charge} casting={casting} />
    <div className="aim-reticle" aria-hidden="true"><i /><i /><i /><i /><b /></div>
    {game.marker.visible && <button className={`world-marker ${game.mode === 'training' ? 'hostile' : ''}`} onClick={game.mode === 'training' ? cycle : train} style={{ left: `${game.marker.x}%`, top: `${game.marker.y}%` }} title={game.mode === 'training' ? 'Switch locked target (Tab)' : 'Enter the training zone'}>
      <span className="marker-diamond">{game.mode === 'training' ? <ScanLine size={15} /> : <Crosshair size={14} />}</span>
      <span className="marker-text"><strong>{game.marker.name}</strong><small>{game.marker.distance} m</small>{game.mode === 'training' && <i><b style={{ width: `${game.marker.health}%` }} /></i>}</span>
    </button>}
    <Radar game={game} onClick={openMap} />
    <Telemetry game={game} />
    {casting !== null && <div className="cast-announcement" key={`${casting}`}><span><Flame size={11} />Technique activated</span><strong>{TECHNIQUES[casting].name}</strong></div>}
    {notice && <div className="game-notice" role="status"><Navigation size={12} />{notice}</div>}
    {!game.ready && <div className="loading-line" role="status" aria-label="Initializing 3D flight systems" />}
    <span className="visually-hidden">Drag the landscape to look around. Press H for the flight manual.</span>
  </div>
}