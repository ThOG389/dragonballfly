import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown, Gamepad2, Keyboard, Maximize, Minimize, Mouse, Pause, Volume2, VolumeX } from 'lucide-react'
import { FlightEngine } from './game/FlightEngine'
import { INITIAL_STATE, type GameState, type Panel } from './game/types'
import { Hud, TouchPad } from './components/Hud'
import { Dialogs } from './components/Dialogs'

function readSetting(key: string, fallback: string) {
  try { return localStorage.getItem(`flight-arena.${key}`) ?? fallback } catch { return fallback }
}
function saveSetting(key: string, value: string) {
  try { localStorage.setItem(`flight-arena.${key}`, value) } catch { /* Play normally without storage. */ }
}

export default function App() {
  const host = useRef<HTMLDivElement>(null)
  const engine = useRef<FlightEngine | null>(null)
  const [game, setGame] = useState<GameState>(INITIAL_STATE)
  const [panel, setPanel] = useState<Panel>(null)
  const panelRef = useRef<Panel>(null)
  const [notice, setNotice] = useState('')
  const [casting, setCasting] = useState<number | null>(null)
  const [sound, setSound] = useState(() => readSetting('audio', 'on') === 'on')
  const [quality, setQuality] = useState(() => readSetting('quality', 'high') === 'high')
  const [sensitivity, setSensitivityState] = useState(() => Math.max(0.4, Math.min(2, Number(readSetting('sensitivity', '1')) || 1)))
  const [fullscreen, setFullscreen] = useState(false)
  const [pad, setPad] = useState(false)
  const [won, setWon] = useState(false)
  const [best, setBest] = useState<number | null>(() => Number(readSetting('best', '0')) || null)
  const timers = useRef<{ notice?: ReturnType<typeof setTimeout>; cast?: ReturnType<typeof setTimeout> }>({})

  const showNotice = useCallback((text: string) => {
    clearTimeout(timers.current.notice)
    setNotice(text)
    timers.current.notice = setTimeout(() => setNotice(''), 3300)
  }, [])

  const openPanel = useCallback((next: Panel) => {
    panelRef.current = next
    setPanel(next)
    engine.current?.setPaused(next !== null)
    setPad(false)
  }, [])

  const reset = useCallback(() => { engine.current?.reset(); openPanel(null); setNotice(''); setCasting(null) }, [openPanel])
  const closePanel = useCallback(() => { if (panelRef.current === 'result') reset(); else openPanel(null) }, [openPanel, reset])
  const startTraining = useCallback(() => { openPanel(null); engine.current?.startTraining(); setCasting(null) }, [openPanel])

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!host.current) return
      const world = new FlightEngine(host.current, {
        onUpdate: setGame,
        onNotice: showNotice,
        onPanel: openPanel,
        onCast: index => {
          clearTimeout(timers.current.cast)
          setCasting(index)
          timers.current.cast = setTimeout(() => setCasting(null), 980)
        },
        onComplete: success => {
          setWon(success)
          if (success) {
            const seconds = engine.current?.state.elapsed ?? 0
            const old = Number(readSetting('best', '0'))
            const record = old > 0 ? Math.min(seconds, old) : seconds
            setBest(record); saveSetting('best', String(record))
          }
          openPanel('result')
        },
      })
      engine.current = world
      world.audio.enabled = readSetting('audio', 'on') === 'on'
      world.sensitivity = Number(readSetting('sensitivity', '1')) || 1
      world.setQuality(readSetting('quality', 'high') === 'high')
    }, 0)
    return () => { clearTimeout(timer); clearTimeout(timers.current.notice); clearTimeout(timers.current.cast); engine.current?.dispose(); engine.current = null }
  }, [openPanel, showNotice])

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) panelRef.current ? closePanel() : openPanel('pause'); return }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || panelRef.current === 'result') return
      if (e.code === 'KeyH' || e.code === 'KeyM') {
        e.preventDefault()
        if (!e.repeat) { const next = e.code === 'KeyH' ? 'controls' : 'map'; openPanel(panelRef.current === next ? null : next) }
        return
      }
      if (panelRef.current) return
      if (['Space', 'Tab', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault()
      engine.current?.keyDown(e.code, e.repeat)
    }
    const up = (e: KeyboardEvent) => engine.current?.keys.delete(e.code)
    const visibility = () => { if (document.hidden && !panelRef.current && engine.current?.state.ready) openPanel('pause') }
    const fs = () => setFullscreen(Boolean(document.fullscreenElement))
    window.addEventListener('keydown', down); window.addEventListener('keyup', up)
    document.addEventListener('visibilitychange', visibility); document.addEventListener('fullscreenchange', fs)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); document.removeEventListener('visibilitychange', visibility); document.removeEventListener('fullscreenchange', fs) }
  }, [closePanel, openPanel])

  const toggleSound = () => { const value = !sound; setSound(value); engine.current?.audio.setEnabled(value); saveSetting('audio', value ? 'on' : 'off') }
  const toggleQuality = () => { const value = !quality; setQuality(value); engine.current?.setQuality(value); saveSetting('quality', value ? 'high' : 'low') }
  const setSensitivity = (value: number) => { setSensitivityState(value); if (engine.current) engine.current.sensitivity = value; saveSetting('sensitivity', String(value)) }
  const toggleFullscreen = async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen() }
    catch { showNotice('Fullscreen is not available in this browser window.') }
  }

  return <div className={`flight-app ${panel ? 'has-dialog' : ''}`}>
    <header className="game-header">
      <div className="brand-lockup"><img className="brand-logo" src="/assets/dragon-ball-z.svg" alt="Dragon Ball Z" /><span className="brand-separator" /><span className="arena-title">Flight Arena</span></div>
      <div className="session-actions">
        <button className="mode-indicator" onClick={() => openPanel('training')} title="Choose game mode"><i className={game.mode === 'training' ? 'combat-dot' : ''} /><span>{game.mode === 'roam' ? 'Free roam' : 'Training'}</span><ChevronDown size={11} /></button>
        <span className="action-divider" />
        <button className="icon-action" onClick={toggleSound} aria-label={sound ? 'Mute audio' : 'Enable audio'} title={sound ? 'Mute audio' : 'Enable audio'}>{sound ? <Volume2 size={17} /> : <VolumeX size={17} />}</button>
        <button className="icon-action fullscreen-button" onClick={toggleFullscreen} aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'} title="Toggle fullscreen">{fullscreen ? <Minimize size={16} /> : <Maximize size={16} />}</button>
        <button className="pause-button" onClick={() => panel ? closePanel() : openPanel('pause')} aria-label="Pause game"><Pause size={13} fill="currentColor" /><span>Pause</span><kbd>ESC</kbd></button>
      </div>
    </header>
    <main className="world-stage" aria-label="Dragon Ball Z flight arena">
      <div className="scene-host" ref={host} data-ready={game.ready} aria-busy={!game.ready} />
      {!game.ready && <img className="boot-character" src="/assets/goku-flight.png" alt="Goku hovering over the airfield" />}
      <Hud game={game} cast={i => engine.current?.cast(i)} charge={() => engine.current?.toggleCharge()} transform={() => engine.current?.transform()} openMap={() => openPanel('map')} train={() => openPanel('training')} cycle={() => engine.current?.cycleTarget()} casting={casting} notice={notice} />
      {pad && <TouchPad held={code => engine.current?.keyDown(code)} release={code => engine.current?.keys.delete(code)} close={() => setPad(false)} />}
    </main>
    <footer className="controls-bar">
      <div className="input-type"><Keyboard size={16} /><span>Flight controls</span></div>
      <div className="quick-controls"><div><span className="key-cluster"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span><span>Move</span></div><div><kbd>SPACE</kbd><span>Ascend</span></div><div><kbd>SHIFT</kbd><span>Boost</span></div><div className="footer-charge"><kbd>R</kbd><span>Charge ki</span></div><div className="footer-look"><Mouse size={14} /><span>Drag to look</span></div></div>
      <button className={`pad-toggle ${pad ? 'active' : ''}`} onClick={() => setPad(!pad)} aria-pressed={pad}><Gamepad2 size={16} />Flight pad</button>
      <button className="guide-button" onClick={() => openPanel('controls')}><span className="guide-icon">?</span><span>Controls</span><kbd>H</kbd></button>
    </footer>
    {panel && <Dialogs key={panel} panel={panel} game={game} close={closePanel} open={openPanel} train={startTraining} reset={reset} won={won} best={best} sound={sound} toggleSound={toggleSound} quality={quality} toggleQuality={toggleQuality} sensitivity={sensitivity} setSensitivity={setSensitivity} />}
  </div>
}