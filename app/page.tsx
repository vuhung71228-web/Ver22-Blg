"use client"

import { Component, type ReactNode, useCallback, useEffect, useRef, useState } from "react"
import { GameProvider } from "@/lib/game/state/store"
import { GameShell } from "@/components/game/game-shell"
import { GameLoadingScreen } from "@/components/game/game-loading-screen"

class GameErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode }) {
    super(props)
    this.state = { hasError: false }
  }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh flex flex-col items-center justify-center gap-3 bg-[#090b12] text-[#f5eedc] p-6 text-center">
          <p className="aetheria-logo text-xl uppercase">Aetheria</p>
          <p className="font-fantasy text-base font-bold text-[#e2b154]">
            Gặp sự cố hiển thị tạm thời
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-gold px-5 py-2 rounded-lg text-sm cursor-pointer"
          >
            Tải lại game
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

export default function Page() {
  const [portalMounted, setPortalMounted] = useState(true)
  const [portalVisible, setPortalVisible] = useState(true)
  const [portalMode, setPortalMode] = useState<"entry" | "logout">("entry")
  const [portalKey, setPortalKey] = useState(0)

  const [gameMounted, setGameMounted] = useState(false)
  const [gameVisible, setGameVisible] = useState(false)

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const logoutWaitingBackdropRef = useRef(false)

  const clearTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout)
    timersRef.current = []
  }, [])

  useEffect(() => clearTimers, [clearTimers])

  const beginLogoutDissolve = useCallback(() => {
    if (!logoutWaitingBackdropRef.current) return
    logoutWaitingBackdropRef.current = false
    clearTimers()

    requestAnimationFrame(() => {
      setPortalVisible(true)
      setGameVisible(false)

      const unmountGameTimer = setTimeout(() => {
        setGameMounted(false)
      }, 1180)
      timersRef.current.push(unmountGameTimer)
    })
  }, [clearTimers])

  const handlePortalComplete = useCallback(() => {
    if (portalMode === "logout") {
      setPortalMode("entry")
      return
    }

    clearTimers()
    setGameMounted(true)

    // Let GameShell finish initial hydration/layout paint off-screen before cross-dissolving
    const revealTimer = setTimeout(() => {
      requestAnimationFrame(() => {
        setGameVisible(true)
        setPortalVisible(false)

        const unmountTimer = setTimeout(() => {
          setPortalMounted(false)
        }, 1220)
        timersRef.current.push(unmountTimer)
      })
    }, 180)

    timersRef.current.push(revealTimer)
  }, [portalMode, clearTimers])

  const handleRequestLogout = useCallback(() => {
    clearTimers()
    logoutWaitingBackdropRef.current = true
    setPortalMode("logout")
    setPortalKey((k) => k + 1)
    setPortalVisible(false)
    setPortalMounted(true)

    // Fallback safety timer in case backdrop readiness callback arrives late
    const fallbackTimer = setTimeout(() => {
      beginLogoutDissolve()
    }, 220)

    timersRef.current.push(fallbackTimer)
  }, [clearTimers, beginLogoutDissolve])

  return (
    <GameErrorBoundary>
      <div className="relative w-full h-dvh overflow-hidden bg-[#080a10]">
        {gameMounted && (
          <div
            className="w-full h-dvh"
            style={{
              opacity: gameVisible ? 1 : 0,
              transform: gameVisible ? "scale(1)" : "scale(0.985)",
              transition:
                "opacity 1.15s cubic-bezier(0.22, 1, 0.36, 1), transform 1.15s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <GameProvider>
              <GameShell onRequestLogout={handleRequestLogout} />
            </GameProvider>
          </div>
        )}

        {portalMounted && (
          <GameLoadingScreen
            key={portalKey}
            mode={portalMode}
            visibleOverlay={portalVisible}
            onComplete={handlePortalComplete}
            onBackdropReady={beginLogoutDissolve}
          />
        )}
      </div>
    </GameErrorBoundary>
  )
}
