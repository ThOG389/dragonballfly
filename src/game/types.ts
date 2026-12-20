export const TECHNIQUES = [
  { name: 'Kamehameha', kind: 'Energy wave', cost: 25, damage: 70, color: '#55daff', cooldown: 1.1 },
  { name: 'Ki Blast', kind: 'Rapid attack', cost: 5, damage: 24, color: '#ffcd52', cooldown: 0.3 },
  { name: 'Meteor Smash', kind: 'Strike attack', cost: 15, damage: 85, color: '#ff845b', cooldown: 1.25 },
  { name: 'Spirit Bomb', kind: 'Ultimate attack', cost: 60, damage: 150, color: '#9ba7ff', cooldown: 2.4 },
] as const

export type FlightState = 'Hovering' | 'Flying' | 'Boosting' | 'Charging' | 'Ascending' | 'Descending'
export type Mode = 'roam' | 'training'
export type Panel = 'pause' | 'controls' | 'map' | 'training' | 'result' | null

export interface Marker {
  x: number
  y: number
  visible: boolean
  distance: number
  health: number
  name: string
}

export interface GameState {
  ready: boolean
  hp: number
  ki: number
  altitude: number
  speed: number
  heading: number
  x: number
  z: number
  state: FlightState
  selected: number
  mode: Mode
  kills: number
  elapsed: number
  shots: number
  hits: number
  transformed: boolean
  marker: Marker
  enemies: { x: number; z: number }[]
}

export const INITIAL_STATE: GameState = {
  ready: false, hp: 1000, ki: 100, altitude: 75, speed: 0, heading: 0,
  x: 0, z: 0, state: 'Hovering', selected: 0, mode: 'roam', kills: 0,
  elapsed: 0, shots: 0, hits: 0, transformed: false, enemies: [],
  marker: { x: 70, y: 48, visible: false, distance: 420, health: 100, name: 'Training zone' },
}

export interface GameEvents {
  onUpdate: (snapshot: GameState) => void
  onNotice: (message: string) => void
  onPanel: (panel: Panel) => void
  onComplete: (won: boolean) => void
  onCast: (index: number) => void
}

export function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`
}