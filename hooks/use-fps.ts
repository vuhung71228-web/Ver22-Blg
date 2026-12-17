"use client"

import { useEffect, useState } from "react"

// Shared singleton rAF sampler so multiple FPS badges never spawn duplicate loops
let _fps = 60
let _listeners = new Set<(fps: number) => void>()
let _rafId: number | null = null
let _frameCount = 0
let _lastSampleTime = 0

function tick(now: number) {
  if (_listeners.size === 0) {
    _rafId = null
    return
  }
  if (_lastSampleTime === 0) {
    _lastSampleTime = now
  }
  _frameCount++
  const elapsed = now - _lastSampleTime
  if (elapsed >= 500) {
    const measured = Math.max(1, Math.min(240, Math.round((_frameCount * 1000) / elapsed)))
    _frameCount = 0
    _lastSampleTime = now
    if (measured !== _fps) {
      _fps = measured
      for (const fn of _listeners) fn(_fps)
    }
  }
  _rafId = window.requestAnimationFrame(tick)
}

function startSampler() {
  if (typeof window === "undefined" || _rafId !== null) return
  _frameCount = 0
  _lastSampleTime = 0
  _rafId = window.requestAnimationFrame(tick)
}

function stopSamplerIfUnused() {
  if (_listeners.size > 0) return
  if (_rafId !== null && typeof window !== "undefined") {
    window.cancelAnimationFrame(_rafId)
  }
  _rafId = null
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (_rafId !== null && typeof window !== "undefined") {
        window.cancelAnimationFrame(_rafId)
        _rafId = null
      }
    } else if (_listeners.size > 0) {
      startSampler()
    }
  })
}

export function useFps(enabled = true): number {
  const [fps, setFps] = useState(_fps)

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return
    const listener = (val: number) => setFps(val)
    _listeners.add(listener)
    setFps(_fps)
    startSampler()
    return () => {
      _listeners.delete(listener)
      stopSamplerIfUnused()
    }
  }, [enabled])

  return fps
}
