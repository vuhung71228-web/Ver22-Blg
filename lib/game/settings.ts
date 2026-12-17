"use client"

import { useCallback, useEffect, useState } from "react"

export type GraphicsQuality = "high" | "medium" | "low"

export interface GameSettings {
  graphicsQuality: GraphicsQuality
  vfxParticles: boolean
  screenShake: boolean
  animations: boolean
  combatSpeed: 1 | 2
  showFps: boolean
}

const SETTINGS_KEY = "aetheria-settings-v1"
const SETTINGS_EVENT = "aetheria-settings-changed"

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  graphicsQuality: "high",
  vfxParticles: true,
  screenShake: true,
  animations: true,
  combatSpeed: 1,
  showFps: true,
}

let _cachedSettings: GameSettings | null = null

function readFromStorage(): GameSettings {
  if (typeof window === "undefined") return { ...DEFAULT_GAME_SETTINGS }
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY)
    const legacyPerf = window.localStorage.getItem("aetheria-perf-mode") === "1"
    const legacySpeed = window.localStorage.getItem("aetheria-combat-speed") === "2" ? 2 : 1
    if (!raw) {
      return {
        ...DEFAULT_GAME_SETTINGS,
        graphicsQuality: legacyPerf ? "low" : "high",
        combatSpeed: legacySpeed,
        showFps: true,
      }
    }
    const parsed = JSON.parse(raw) as Partial<GameSettings>
    const quality: GraphicsQuality =
      parsed.graphicsQuality === "high" ||
      parsed.graphicsQuality === "medium" ||
      parsed.graphicsQuality === "low"
        ? parsed.graphicsQuality
        : legacyPerf
          ? "low"
          : "high"
    return {
      graphicsQuality: quality,
      vfxParticles: parsed.vfxParticles ?? true,
      screenShake: parsed.screenShake ?? true,
      animations: parsed.animations ?? true,
      combatSpeed: parsed.combatSpeed === 2 ? 2 : legacySpeed,
      showFps: parsed.showFps ?? true,
    }
  } catch {
    return { ...DEFAULT_GAME_SETTINGS }
  }
}

export function applyGraphicsClasses(s: GameSettings) {
  if (typeof document === "undefined") return
  const root = document.documentElement
  root.classList.toggle("perf-mode", s.graphicsQuality === "low")
  root.classList.toggle("gfx-medium", s.graphicsQuality === "medium")
  root.classList.toggle("reduced-motion", !s.animations)
  root.classList.toggle("no-vfx", !s.vfxParticles)
}

export function getGameSettings(): GameSettings {
  if (typeof window === "undefined") return DEFAULT_GAME_SETTINGS
  if (!_cachedSettings) {
    _cachedSettings = readFromStorage()
    applyGraphicsClasses(_cachedSettings)
  }
  return _cachedSettings
}

export function updateGameSettings(patch: Partial<GameSettings>): GameSettings {
  const current = getGameSettings()
  const next: GameSettings = { ...current, ...patch }
  _cachedSettings = next
  applyGraphicsClasses(next)
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
      window.localStorage.setItem("aetheria-perf-mode", next.graphicsQuality === "low" ? "1" : "0")
      window.localStorage.setItem("aetheria-combat-speed", String(next.combatSpeed))
    } catch { /* ignore */ }
    window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: next }))
  }
  return next
}

export function useGameSettings() {
  const [settings, setSettings] = useState<GameSettings>(() => getGameSettings())

  useEffect(() => {
    const sync = () => setSettings(getGameSettings())
    sync()
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<GameSettings>).detail
      if (detail) setSettings(detail)
      else sync()
    }
    window.addEventListener(SETTINGS_EVENT, onCustom)
    return () => window.removeEventListener(SETTINGS_EVENT, onCustom)
  }, [])

  const update = useCallback((patch: Partial<GameSettings>) => {
    const next = updateGameSettings(patch)
    setSettings(next)
    return next
  }, [])

  const resetDefaults = useCallback(() => {
    const next = updateGameSettings({ ...DEFAULT_GAME_SETTINGS })
    setSettings(next)
    return next
  }, [])

  return { settings, updateSettings: update, resetSettings: resetDefaults }
}
