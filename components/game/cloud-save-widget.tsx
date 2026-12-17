"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { createPortal } from "react-dom"
import {
  Cloud,
  User,
  Save,
  LogOut,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { cn } from "@/lib/utils"
import type { CloudSaveStatus } from "@/lib/game/services/cloud-save"
import { useSound } from "@/hooks/use-sound"

interface Props {
  username: string
  status: CloudSaveStatus
  errorMsg: string
  onLogoutConfirm: () => Promise<void> | void
  onManualSave: () => void
}

export function CloudSaveWidget({
  username,
  status,
  errorMsg,
  onLogoutConfirm,
  onManualSave,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [popupStyle, setPopupStyle] = useState<React.CSSProperties>({})
  const [mounted, setMounted] = useState(false)
  const { playSound } = useSound()

  const btnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  const calcPosition = useCallback(() => {
    if (!btnRef.current) return
    const rect = btnRef.current.getBoundingClientRect()
    const vpW = window.innerWidth
    const popupW = Math.min(240, vpW - 16)

    let left = rect.right - popupW
    if (left < 8) left = 8

    setPopupStyle({
      position: "fixed",
      top: rect.bottom + 6,
      left,
      width: popupW,
      zIndex: 99999,
    })
  }, [])

  const toggleMenu = () => {
    playSound("ui_click")
    if (!menuOpen) calcPosition()
    setMenuOpen((v) => !v)
  }

  useEffect(() => {
    if (!menuOpen) return
    const handle = () => calcPosition()
    window.addEventListener("scroll", handle, { passive: true })
    window.addEventListener("resize", handle)
    return () => {
      window.removeEventListener("scroll", handle)
      window.removeEventListener("resize", handle)
    }
  }, [menuOpen, calcPosition])

  const displayName = username ? username : "Khách"

  const StatusIcon = () => {
    if (status === "saving" || status === "loading") {
      return <Loader2 className="size-3.5 animate-spin text-[#f8de7e]" />
    }
    if (status === "saved") {
      return <CheckCircle2 className="size-3.5 text-emerald-400" />
    }
    if (status === "error") {
      return <AlertCircle className="size-3.5 text-destructive" />
    }
    if (username) {
      return <Cloud className="size-3.5 text-[#f8de7e]" />
    }
    return <User className="size-3.5 text-[#d7cfc0]" />
  }

  const handleConfirmLogout = async () => {
    if (loggingOut) return
    playSound("ui_click")
    setLoggingOut(true)
    try {
      await onLogoutConfirm()
    } finally {
      setLoggingOut(false)
      setConfirmOpen(false)
    }
  }

  const popup = (
    <>
      <div
        className="fixed inset-0"
        style={{ zIndex: 99998 }}
        onClick={() => {
          playSound("ui_click")
          setMenuOpen(false)
        }}
      />

      <div
        style={popupStyle}
        className="rounded-xl border border-[#f1e5c6]/36 bg-[#182433]/92 backdrop-blur-md shadow-2xl shadow-black/65 p-3 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2 bg-[#111a26]/72 border border-[#f1e5c6]/20 rounded-lg px-2.5 py-2">
          <div className="min-w-0">
            <p className="text-[10px] text-[#b4bfcc] uppercase tracking-wider leading-none">
              {username ? "Tài khoản" : "Phiên chơi"}
            </p>
            <p className="font-mono text-xs font-bold text-[#f7ebd0] truncate mt-1">
              {displayName}
            </p>
          </div>
          <StatusIcon />
        </div>

        {username && status === "error" && errorMsg && (
          <p className="text-[11px] text-destructive flex items-center gap-1">
            <AlertCircle className="size-3 shrink-0" />
            <span className="truncate">{errorMsg}</span>
          </p>
        )}

        <div className="space-y-1.5">
          {username && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="w-full justify-start gap-2 text-xs border-[#f1e5c6]/30 bg-[#233245]/68 hover:bg-[#2d4057]/80 text-[#f6f0df]"
              onClick={() => {
                playSound("ui_click")
                onManualSave()
                setMenuOpen(false)
              }}
              disabled={status === "saving" || status === "loading"}
            >
              {status === "saving" ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Save className="size-3.5 text-[#f8de7e]" />
              )}
              <span>Lưu tiến trình</span>
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="w-full justify-start gap-2 text-xs text-[#f09e93] hover:text-[#ffd7d1] hover:bg-[#e05d4e]/15"
            onClick={() => {
              playSound("ui_click")
              setMenuOpen(false)
              setConfirmOpen(true)
            }}
          >
            <LogOut className="size-3.5" />
            <span>Đăng xuất</span>
          </Button>
        </div>
      </div>
    </>
  )

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={toggleMenu}
        title={`Tài khoản: ${displayName}`}
        aria-label={`Tài khoản ${displayName}`}
        className={cn(
          "header-icon-btn flex items-center gap-1.5 px-2.5 !h-7 cursor-pointer",
          username
            ? "border-[#f1e5c6]/45 bg-[#2a394c]/65 text-[#f9efd4] hover:bg-[#354860]/78"
            : "border-[#f1e5c6]/28 text-[#ede5d2] hover:text-[#fff9ea]"
        )}
        style={{ width: "auto" }}
      >
        <StatusIcon />
        <span className="text-[11px] sm:text-xs font-mono font-semibold truncate max-w-[5.2rem] sm:max-w-[7rem]">
          {displayName}
        </span>
        <ChevronDown className="size-3 opacity-70 shrink-0" />
      </button>

      {mounted && menuOpen && createPortal(popup, document.body)}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-fantasy">
              Bạn muốn đăng xuất không?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {username
                ? `Tiến trình của "${username}" sẽ được giữ an toàn trước khi trở lại màn hình đăng nhập.`
                : "Bạn sẽ thoát khỏi phiên chơi Khách hiện tại và trở lại màn hình đăng nhập."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={loggingOut}
              onClick={() => playSound("ui_click")}
            >
              Không
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={loggingOut}
              onClick={(e) => {
                e.preventDefault()
                void handleConfirmLogout()
              }}
            >
              {loggingOut ? (
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="size-3.5 animate-spin" />
                  Đang đăng xuất...
                </span>
              ) : (
                "Đăng xuất"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
