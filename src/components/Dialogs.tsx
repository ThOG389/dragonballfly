import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, Check, ChevronRight, Crosshair, ExternalLink, Flag, Gamepad2, Globe2, Keyboard, Map, Navigation, Play, Radio, RotateCcw, SlidersHorizontal, Trophy, Volume2, VolumeX, X, Zap } from 'lucide-react'
import { formatTime, type GameState, type Panel } from '../game/types'
import { SectorMap } from './Radar'

interface DialogProps {
  panel: Exclude<Panel, null>; game: GameState; close: () => void; open: (panel: Panel) => void
  train: () => void; reset: () => void; won: boolean; best: number | null
  sound: boolean; toggleSound: () => void; quality: boolean; toggleQuality: () => void
  sensitivity: number; setSensitivity: (value: number) => void
}

function DialogShell({ title, eyebrow, icon, close, children, extra = '' }: { title: string; eyebrow: string; icon: ReactNode; close: () => void; children: ReactNode; extra?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const items = ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input, [tabindex="0"]')
      if (!items?.length) return
      if (e.shiftKey && (document.activeElement === items[0] || document.activeElement === ref.current)) { e.preventDefault(); items[items.length - 1].focus() }
      else if (!e.shiftKey && document.activeElement === items[items.length - 1]) { e.preventDefault(); items[0].focus() }
    }
    const el = ref.current; el?.addEventListener('keydown', trap)
    return () => { el?.removeEventListener('keydown', trap); previous?.focus() }
  }, [])
  return <div className="dialog-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) close() }}>
    <div className={`game-dialog ${extra}`} ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="dialog-title">
      <div className="dialog-accent" /><button className="dialog-close" aria-label="Close menu" onClick={close}><X size={19} /></button>
      <div className="dialog-eyebrow">{icon}{eyebrow}</div><h2 id="dialog-title">{title}</h2>{children}
    </div>
  </div>
}

const FLIGHT_KEYS = [
  ['Move through the air', ['W', 'A', 'S', 'D']], ['Ascend / descend', ['SPACE', 'C']],
  ['Boost flight', ['SHIFT']], ['Look around', ['DRAG']], ['Orbit with keyboard', ['ARROWS']],
  ['Open sector map', ['M']], ['Pause / resume', ['ESC']],
] as const
const COMBAT_KEYS = [
  ['Kamehameha', ['1']], ['Ki Blast', ['2']], ['Meteor Smash', ['3']], ['Spirit Bomb', ['4']],
  ['Repeat last technique', ['CLICK', 'or', 'F']], ['Charge ki', ['HOLD R']], ['Switch target', ['TAB']], ['Transform / power down', ['T']],
] as const

export function Dialogs(props: DialogProps) {
  const { panel, game, close, open, train, reset, won, best, sound, toggleSound, quality, toggleQuality, sensitivity, setSensitivity } = props
  const [tab, setTab] = useState<'flight' | 'combat'>('flight')
  const [mode, setMode] = useState<'roam' | 'training'>('training')
  const [settings, setSettings] = useState(false)
  if (panel === 'controls') return <DialogShell title="Flight manual" eyebrow="Pilot reference" icon={<Keyboard size={14} />} close={close}>
    <p className="dialog-description">Your controls for the airspace and the arena.</p>
    <div className="dialog-tabs" role="tablist" aria-label="Control category"><button role="tab" aria-selected={tab === 'flight'} onClick={() => setTab('flight')}><Navigation size={13} />Flight</button><button role="tab" aria-selected={tab === 'combat'} onClick={() => setTab('combat')}><Crosshair size={13} />Combat</button></div>
    <div className="key-guide" role="tabpanel">{(tab === 'flight' ? FLIGHT_KEYS : COMBAT_KEYS).map(([label, keys]) => <div key={label}><span>{label}</span><span>{keys.map(k => k === 'or' ? <i key={k}>or</i> : <kbd key={k}>{k}</kbd>)}</span></div>)}</div>
    <p className="manual-note"><Gamepad2 size={15} />On touch screens, open the flight pad to move. Tap a technique to cast it.</p>
    <button className="primary-action" onClick={close}>Return to flight<ArrowRight size={16} /></button>
  </DialogShell>

  if (panel === 'map') return <DialogShell title="Sector map" eyebrow="Navigation system / 04" icon={<Map size={14} />} close={close} extra="map-dialog">
    <div className="expanded-map"><SectorMap game={game} large /><span className="map-n">N <Navigation size={12} /></span><span className="map-scale">0 <i /> 250 m</span><span className="map-sector-label">WEST DISTRICT</span></div>
    <div className="map-location"><div><small>Current region</small><h3>Coastal Airfield</h3></div><span><Globe2 size={14} />Earth</span></div>
    <div className="map-legend"><span><Navigation size={11} fill="currentColor" />Your position</span><span><i />Training zone</span></div>
    <div className="dialog-actions"><button className="secondary-action" onClick={() => open('training')}><Crosshair size={14} />Training zone</button><button className="primary-action" onClick={close}>Return to flight<ArrowRight size={15} /></button></div>
  </DialogShell>

  if (panel === 'training') return <DialogShell title="Flight session" eyebrow="Arena configuration" icon={<Radio size={14} />} close={close}>
    <p className="dialog-description">Choose how you take on the Coastal Airfield.</p>
    <div className="mode-options">
      <button className={mode === 'roam' ? 'chosen' : ''} onClick={() => setMode('roam')}><span className="mode-symbol"><Navigation size={22} /></span><span><strong>Free roam</strong><small>Open skies. Explore at your own pace.</small></span><i>{mode === 'roam' && <Check size={12} />}</i></button>
      <button className={mode === 'training' ? 'chosen' : ''} onClick={() => setMode('training')}><span className="mode-symbol"><Crosshair size={23} /></span><span><strong>Combat training</strong><small>Test your techniques against three drones.</small></span><i>{mode === 'training' && <Check size={12} />}</i></button>
    </div>
    <div className="briefing"><span className="eyebrow">{mode === 'training' ? 'Mission briefing' : 'Flight briefing'}</span><p>{mode === 'training' ? 'Clear all three training drones. Your attacks track the locked target. Keep moving to dodge incoming energy, and recharge your ki between attacks.' : 'Fly above the runway, orbit the coastline, and practice your signature techniques. Visit the training beacon whenever you are ready for combat.'}</p></div>
    <button className="primary-action" onClick={mode === 'training' ? train : game.mode === 'roam' ? close : reset}>{mode === 'training' ? 'Start training' : 'Enter free roam'}<ArrowRight size={16} /></button>
  </DialogShell>

  if (panel === 'result') return <DialogShell title={won ? 'Training complete' : 'Training ended'} eyebrow="Session debrief" icon={<Flag size={14} />} close={() => reset()}>
    <div className="result-emblem"><Trophy size={38} strokeWidth={1.4} /></div>
    <p className="result-message">{won ? 'Airspace clear. Nice work, Saiyan.' : 'Every battle is a chance to grow. Recharge and try again.'}</p>
    <div className="result-stats"><div><small>Targets cleared</small><strong>{game.kills} / 3</strong></div><div><small>Session time</small><strong>{formatTime(game.elapsed)}</strong></div><div><small>Accuracy</small><strong>{game.shots ? Math.min(100, Math.round(game.hits / game.shots * 100)) : 0}%</strong></div></div>
    {best !== null && <div className="personal-best"><Trophy size={13} />Personal best <strong>{formatTime(best)}</strong></div>}
    <button className="primary-action" onClick={train}>Train again<RotateCcw size={15} /></button><button className="text-action" onClick={reset}>Return to free roam<ChevronRight size={14} /></button>
  </DialogShell>

  return <DialogShell title={settings ? 'Flight settings' : 'Game paused'} eyebrow="Session suspended" icon={<span className="pause-bars" />} close={close}>
    <p className="dialog-description">Coastal Airfield <span className="inline-dot" /> {game.mode === 'training' ? 'Combat training' : 'Free roam'}</p>
    {!settings ? <>
      <button className="primary-action resume-action" onClick={close}><Play size={15} fill="currentColor" /><span>Resume flight</span><kbd>ESC</kbd></button>
      <div className="pause-menu">
        <button onClick={() => open('controls')}><Keyboard size={17} /><span>Flight manual</span><kbd>H</kbd></button>
        <button onClick={() => open('map')}><Map size={17} /><span>Sector map</span><kbd>M</kbd></button>
        <button onClick={() => open('training')}><Crosshair size={17} /><span>Change game mode</span><ChevronRight size={15} /></button>
        <button onClick={() => setSettings(true)}><SlidersHorizontal size={17} /><span>Flight settings</span><ChevronRight size={15} /></button>
      </div>
      <div className="pause-bottom"><button onClick={reset}><RotateCcw size={12} />Restart flight</button><a href="/assets/CREDITS.txt" target="_blank" rel="noreferrer">Credits<ExternalLink size={11} /></a></div>
    </> : <>
      <div className="settings-row"><span>{sound ? <Volume2 size={16} /> : <VolumeX size={16} />}Game audio</span><button role="switch" aria-checked={sound} aria-label="Game audio" className={`toggle ${sound ? 'on' : ''}`} onClick={toggleSound}><i /></button></div>
      <div className="settings-row"><span><Zap size={16} />High-resolution rendering</span><button role="switch" aria-checked={quality} aria-label="High-resolution rendering" className={`toggle ${quality ? 'on' : ''}`} onClick={toggleQuality}><i /></button></div>
      <label className="sensitivity-setting"><span>Camera sensitivity<strong>{sensitivity.toFixed(1)}x</strong></span><input aria-label="Camera sensitivity" type="range" min="0.4" max="2" step="0.1" value={sensitivity} onChange={e => setSensitivity(Number(e.target.value))} /></label>
      <button className="primary-action" onClick={() => setSettings(false)}>Back to pause menu<ArrowRight size={15} /></button>
    </>}
  </DialogShell>
}