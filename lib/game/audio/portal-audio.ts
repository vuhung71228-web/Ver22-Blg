"use client"

// ─────────────────────────────────────────────────────────────────────────────
//  Aetheria Portal Surround 3D Audio Engine
//  - Login BGM:      /audio/portal_login_bgm.mp3   (04 - Cổng Trời Khai Mở)
//  - Transition SFX: /audio/portal_login_sfx.mp3   (B  - Thánh Ca Triệu Hồi)
//  - Loading BGM:    /audio/portal_loading_bgm.mp3 (01 - Ngai Vàng Aetheria)
//
//  Shared singleton so "Thánh Ca Triệu Hồi" never cuts off when the portal
//  overlay unmounts during Login → Load, Load → Lobby, or Logout transitions,
//  and always waits strictly for `ended` before any subsequent music starts.
// ─────────────────────────────────────────────────────────────────────────────

const LOGIN_BGM_SRC = "/audio/portal_login_bgm.mp3"
const LOGIN_SFX_SRC = "/audio/portal_login_sfx.mp3"
const LOADING_BGM_SRC = "/audio/portal_loading_bgm.mp3"

const FALLBACK_SFX_DURATION_MS = 4800

export type PortalAudioPhase =
  | "idle"
  | "login"
  | "entering_sfx"
  | "transition_sfx"
  | "logout_sfx"
  | "loading"

type TransitionSfxPhase = "entering_sfx" | "transition_sfx" | "logout_sfx"

interface SurroundNodes {
  ctx: AudioContext
  bgmGain: GainNode
  sfxGain: GainNode
  masterGain: GainNode
}

export class PortalSurroundAudio {
  private bgmEl: HTMLAudioElement | null = null
  private sfxEl: HTMLAudioElement | null = null
  private preloadEl: HTMLAudioElement | null = null
  private nodes: SurroundNodes | null = null
  private seqId = 0
  private fadeTimer: ReturnType<typeof setTimeout> | null = null
  private sfxFallbackTimer: ReturnType<typeof setTimeout> | null = null
  private sfxCleanup: (() => void) | null = null
  private sfxDoneListeners = new Set<() => void>()
  private overrideAfterSfxWithLogin = false
  private muted = false
  private baseVolume = 0.65
  private phase: PortalAudioPhase = "idle"
  private disposed = false

  constructor(initialMuted: boolean, initialVolume: number) {
    this.muted = initialMuted
    this.baseVolume = Math.max(0, Math.min(1, initialVolume))
  }

  private getTargetMasterGain(): number {
    if (this.muted || this.baseVolume <= 0) return 0
    return Math.min(0.95, this.baseVolume * 1.18)
  }

  private ensureElements() {
    if (typeof window === "undefined" || this.disposed) return
    if (!this.bgmEl) {
      const a = new Audio()
      a.preload = "auto"
      a.loop = true
      a.crossOrigin = "anonymous"
      this.bgmEl = a
    }
    if (!this.sfxEl) {
      const s = new Audio(LOGIN_SFX_SRC)
      s.preload = "auto"
      s.loop = false
      s.crossOrigin = "anonymous"
      this.sfxEl = s
    }
  }

  // Mid/Side spatial widener (Side +3.8dB above 145Hz) + subtle dual Haas cathedral halo taps + safety limiter
  private ensureSurroundGraph(): SurroundNodes | null {
    if (typeof window === "undefined" || this.disposed) return null
    this.ensureElements()
    if (!this.bgmEl || !this.sfxEl) return null

    if (!this.nodes) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AC) return null

      const ctx = new AC()
      const bgmSrc = ctx.createMediaElementSource(this.bgmEl)
      const sfxSrc = ctx.createMediaElementSource(this.sfxEl)

      const bgmGain = ctx.createGain()
      bgmGain.gain.value = 0

      const sfxGain = ctx.createGain()
      sfxGain.gain.value = 1.06

      const preMix = ctx.createGain()
      bgmSrc.connect(bgmGain)
      sfxSrc.connect(sfxGain)
      bgmGain.connect(preMix)
      sfxGain.connect(preMix)

      // Mid / Side surround matrix (bass below 145 Hz anchored dead-center)
      const splitter = ctx.createChannelSplitter(2)
      const merger = ctx.createChannelMerger(2)
      preMix.connect(splitter)

      const midSum = ctx.createGain()
      const lToMid = ctx.createGain()
      const rToMid = ctx.createGain()
      lToMid.gain.value = 0.5
      rToMid.gain.value = 0.5
      splitter.connect(lToMid, 0)
      splitter.connect(rToMid, 1)
      lToMid.connect(midSum)
      rToMid.connect(midSum)

      const sideSum = ctx.createGain()
      const lToSide = ctx.createGain()
      const rToSide = ctx.createGain()
      lToSide.gain.value = 0.5
      rToSide.gain.value = -0.5
      splitter.connect(lToSide, 0)
      splitter.connect(rToSide, 1)
      lToSide.connect(sideSum)
      rToSide.connect(sideSum)

      const sideHP = ctx.createBiquadFilter()
      sideHP.type = "highpass"
      sideHP.frequency.value = 145
      sideHP.Q.value = 0.707

      const sideGain = ctx.createGain()
      sideGain.gain.value = 1.56
      sideSum.connect(sideHP)
      sideHP.connect(sideGain)

      // Subtle wrap-around Haas cathedral halo depth
      const haloDelayL = ctx.createDelay(0.05)
      const haloDelayR = ctx.createDelay(0.05)
      haloDelayL.delayTime.value = 0.011
      haloDelayR.delayTime.value = 0.017

      const haloGain = ctx.createGain()
      haloGain.gain.value = 0.16
      sideGain.connect(haloDelayL)
      sideGain.connect(haloDelayR)
      haloDelayL.connect(haloGain)
      haloDelayR.connect(haloGain)

      const sideInvert = ctx.createGain()
      sideInvert.gain.value = -1
      sideGain.connect(sideInvert)

      const haloInvert = ctx.createGain()
      haloInvert.gain.value = -0.85
      haloGain.connect(haloInvert)

      midSum.connect(merger, 0, 0)
      midSum.connect(merger, 0, 1)
      sideGain.connect(merger, 0, 0)
      sideInvert.connect(merger, 0, 1)
      haloGain.connect(merger, 0, 0)
      haloInvert.connect(merger, 0, 1)

      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -1.8
      limiter.knee.value = 5
      limiter.ratio.value = 6
      limiter.attack.value = 0.003
      limiter.release.value = 0.12

      const masterGain = ctx.createGain()
      masterGain.gain.value = this.getTargetMasterGain()

      merger.connect(limiter)
      limiter.connect(masterGain)
      masterGain.connect(ctx.destination)

      this.nodes = { ctx, bgmGain, sfxGain, masterGain }
    }

    if (this.nodes.ctx.state === "suspended") {
      this.nodes.ctx.resume().catch(() => {})
    }
    return this.nodes
  }

  private clearPendingTimers() {
    if (this.fadeTimer !== null) {
      clearTimeout(this.fadeTimer)
      this.fadeTimer = null
    }
    if (this.sfxFallbackTimer !== null) {
      clearTimeout(this.sfxFallbackTimer)
      this.sfxFallbackTimer = null
    }
    if (this.sfxCleanup) {
      this.sfxCleanup()
      this.sfxCleanup = null
    }
    this.overrideAfterSfxWithLogin = false
  }

  private flushSfxDoneListeners() {
    if (this.sfxDoneListeners.size === 0) return
    const listeners = Array.from(this.sfxDoneListeners)
    this.sfxDoneListeners.clear()
    for (const cb of listeners) {
      try {
        cb()
      } catch {
        // Ignore individual subscriber failure
      }
    }
  }

  /** Synchronously unlock AudioContext inside a user gesture before async auth calls */
  public primeOnGesture() {
    if (this.disposed) return
    const nodes = this.ensureSurroundGraph()
    if (nodes && nodes.ctx.state === "suspended") {
      nodes.ctx.resume().catch(() => {})
    }
  }

  public getPhase(): PortalAudioPhase {
    return this.phase
  }

  public isTransitionSfxPlaying(): boolean {
    return (
      !this.disposed &&
      (this.phase === "entering_sfx" ||
        this.phase === "transition_sfx" ||
        this.phase === "logout_sfx")
    )
  }

  /** Subscribe to run strictly after the active "Thánh Ca Triệu Hồi" transition SFX ends */
  public whenTransitionSfxDone(cb: () => void): () => void {
    if (!this.isTransitionSfxPlaying()) {
      cb()
      return () => {}
    }
    this.sfxDoneListeners.add(cb)
    return () => {
      this.sfxDoneListeners.delete(cb)
    }
  }

  public syncSettings(muted: boolean, volume: number) {
    this.muted = muted
    this.baseVolume = Math.max(0, Math.min(1, volume))
    if (this.nodes) {
      const now = this.nodes.ctx.currentTime
      this.nodes.masterGain.gain.cancelScheduledValues(now)
      this.nodes.masterGain.gain.setTargetAtTime(this.getTargetMasterGain(), now, 0.04)
    } else if (this.bgmEl && this.sfxEl) {
      const g = this.getTargetMasterGain()
      this.bgmEl.volume = g
      this.sfxEl.volume = g
    }
  }

  private async playLoopTrack(
    src: string,
    targetPhase: "login" | "loading",
    fadeInSec: number,
    expectedSeq: number
  ): Promise<boolean> {
    if (this.disposed || expectedSeq !== this.seqId) return false
    const nodes = this.ensureSurroundGraph()
    const bgm = this.bgmEl
    if (!bgm) return false

    this.phase = targetPhase
    const alreadySame = bgm.src.endsWith(src)
    if (!alreadySame) {
      bgm.pause()
      bgm.src = src
      bgm.currentTime = 0
      bgm.load()
    }
    bgm.loop = true

    if (nodes) {
      const now = nodes.ctx.currentTime
      nodes.masterGain.gain.cancelScheduledValues(now)
      nodes.masterGain.gain.setValueAtTime(this.getTargetMasterGain(), now)
      nodes.bgmGain.gain.cancelScheduledValues(now)
      if (!alreadySame || bgm.paused) {
        nodes.bgmGain.gain.setValueAtTime(0.001, now)
        nodes.bgmGain.gain.linearRampToValueAtTime(1.0, now + fadeInSec)
      } else {
        nodes.bgmGain.gain.setTargetAtTime(1.0, now, 0.15)
      }
    } else {
      bgm.volume = this.getTargetMasterGain()
    }

    try {
      await bgm.play()
      return expectedSeq === this.seqId
    } catch {
      return false
    }
  }

  private runSfxSequence(
    sfxPhase: TransitionSfxPhase,
    onDoneAfterEnd: (seq: number) => void,
    preloadLoadingBgm = false
  ) {
    if (this.disposed) return
    this.clearPendingTimers()
    // Drop listeners from any superseded transition so old music cues never leak onto the new one
    this.sfxDoneListeners.clear()
    const seq = ++this.seqId
    this.phase = sfxPhase

    const nodes = this.ensureSurroundGraph()
    const bgm = this.bgmEl
    const sfx = this.sfxEl

    // Fade out active portal BGM quickly so "Thánh Ca Triệu Hồi" rings out clearly
    if (bgm && !bgm.paused) {
      if (nodes) {
        const now = nodes.ctx.currentTime
        nodes.bgmGain.gain.cancelScheduledValues(now)
        nodes.bgmGain.gain.setValueAtTime(nodes.bgmGain.gain.value, now)
        nodes.bgmGain.gain.linearRampToValueAtTime(0.0001, now + 0.26)
        this.fadeTimer = setTimeout(() => {
          if (seq === this.seqId && this.phase === sfxPhase && this.bgmEl) {
            this.bgmEl.pause()
            this.bgmEl.currentTime = 0
          }
        }, 290)
      } else {
        bgm.pause()
        bgm.currentTime = 0
      }
    } else if (bgm) {
      bgm.currentTime = 0
    }

    // Pre-buffer Loading BGM quietly without starting playback until SFX finishes
    if (preloadLoadingBgm && typeof window !== "undefined" && !this.preloadEl) {
      const pre = new Audio(LOADING_BGM_SRC)
      pre.preload = "auto"
      this.preloadEl = pre
    }

    let finished = false
    const finishSequence = () => {
      if (finished || this.disposed || seq !== this.seqId) return
      finished = true
      if (this.sfxFallbackTimer !== null) {
        clearTimeout(this.sfxFallbackTimer)
        this.sfxFallbackTimer = null
      }
      if (this.sfxCleanup) {
        this.sfxCleanup()
        this.sfxCleanup = null
      }
      const goToLogin = this.overrideAfterSfxWithLogin
      this.overrideAfterSfxWithLogin = false
      this.phase = "idle"
      if (!goToLogin) {
        onDoneAfterEnd(seq)
      }
      this.flushSfxDoneListeners()
    }

    if (!sfx) {
      finishSequence()
      return
    }

    sfx.pause()
    if (!sfx.src.endsWith(LOGIN_SFX_SRC)) {
      sfx.src = LOGIN_SFX_SRC
    }
    sfx.currentTime = 0

    if (nodes) {
      const now = nodes.ctx.currentTime
      nodes.masterGain.gain.cancelScheduledValues(now)
      nodes.masterGain.gain.setValueAtTime(this.getTargetMasterGain(), now)
      nodes.sfxGain.gain.cancelScheduledValues(now)
      nodes.sfxGain.gain.setValueAtTime(1.06, now)
    } else {
      sfx.volume = this.getTargetMasterGain()
    }

    const onEnded = () => finishSequence()
    const onError = () => finishSequence()
    sfx.addEventListener("ended", onEnded, { once: true })
    sfx.addEventListener("error", onError, { once: true })
    this.sfxCleanup = () => {
      sfx.removeEventListener("ended", onEnded)
      sfx.removeEventListener("error", onError)
    }

    sfx
      .play()
      .then(() => {
        if (seq !== this.seqId || finished) return
        const durMs =
          Number.isFinite(sfx.duration) && sfx.duration > 0.5
            ? sfx.duration * 1000
            : FALLBACK_SFX_DURATION_MS
        // Safety fallback only if browser stalls without firing `ended`
        this.sfxFallbackTimer = setTimeout(finishSequence, durMs + 600)
      })
      .catch(() => {
        finishSequence()
      })
  }

  /** Start looping Login BGM (04 - Cổng Trời Khai Mở), deferring if a transition SFX is active */
  public startLoginMusic(): Promise<boolean> {
    if (this.disposed) return Promise.resolve(false)
    if (this.isTransitionSfxPlaying()) {
      const activeSeq = this.seqId
      this.overrideAfterSfxWithLogin = true
      return new Promise<boolean>((resolve) => {
        this.whenTransitionSfxDone(() => {
          if (this.disposed || this.seqId !== activeSeq || this.isTransitionSfxPlaying()) {
            resolve(false)
            return
          }
          const nextSeq = ++this.seqId
          void this.playLoopTrack(LOGIN_BGM_SRC, "login", 0.65, nextSeq).then(resolve)
        })
      })
    }
    this.clearPendingTimers()
    const seq = ++this.seqId
    if (this.sfxEl) {
      this.sfxEl.pause()
      this.sfxEl.currentTime = 0
    }
    return this.playLoopTrack(LOGIN_BGM_SRC, "login", 0.65, seq)
  }

  /** Login → Loading: play "Thánh Ca Triệu Hồi" completely, then fade in "Ngai Vàng Aetheria" */
  public triggerLoginEntrySequence() {
    this.runSfxSequence(
      "entering_sfx",
      (seq) => {
        void this.playLoopTrack(LOADING_BGM_SRC, "loading", 0.55, seq)
      },
      true
    )
  }

  /** Loading → Main Game: fade out Loading BGM and play "Thánh Ca Triệu Hồi" completely before lobby music starts */
  public triggerEnterLobbySequence() {
    this.runSfxSequence(
      "transition_sfx",
      (seq) => {
        if (seq === this.seqId) {
          this.phase = "idle"
        }
      },
      false
    )
  }

  /** Logout → Loading: play "Thánh Ca Triệu Hồi" completely, then fade in "Ngai Vàng Aetheria" */
  public triggerLogoutSequence() {
    this.runSfxSequence(
      "logout_sfx",
      (seq) => {
        void this.playLoopTrack(LOADING_BGM_SRC, "loading", 0.55, seq)
      },
      true
    )
  }

  /** Fade out portal looping BGM without cutting off an active transition SFX */
  public fadeOutBgmOnly(durationSec = 0.35) {
    if (this.isTransitionSfxPlaying()) return
    this.clearPendingTimers()
    const seq = ++this.seqId
    this.phase = "idle"
    const stopBgm = () => {
      if (this.bgmEl) {
        this.bgmEl.pause()
        this.bgmEl.currentTime = 0
      }
    }
    if (this.nodes && this.bgmEl && !this.bgmEl.paused && durationSec > 0.05) {
      const now = this.nodes.ctx.currentTime
      this.nodes.bgmGain.gain.cancelScheduledValues(now)
      this.nodes.bgmGain.gain.setValueAtTime(this.nodes.bgmGain.gain.value, now)
      this.nodes.bgmGain.gain.linearRampToValueAtTime(0.0001, now + durationSec)
      this.fadeTimer = setTimeout(() => {
        if (seq === this.seqId) stopBgm()
      }, Math.ceil(durationSec * 1000) + 40)
    } else {
      stopBgm()
    }
  }

  /** Immediate or faded stop of both BGM and SFX */
  public fadeOutAndStop(durationSec = 1.05) {
    this.clearPendingTimers()
    const seq = ++this.seqId
    this.phase = "idle"
    this.flushSfxDoneListeners()
    const stopNow = () => {
      if (this.bgmEl) {
        this.bgmEl.pause()
        this.bgmEl.currentTime = 0
      }
      if (this.sfxEl) {
        this.sfxEl.pause()
        this.sfxEl.currentTime = 0
      }
    }
    if (this.nodes && durationSec > 0.05) {
      const now = this.nodes.ctx.currentTime
      this.nodes.masterGain.gain.cancelScheduledValues(now)
      this.nodes.masterGain.gain.setValueAtTime(this.nodes.masterGain.gain.value, now)
      this.nodes.masterGain.gain.linearRampToValueAtTime(0.0001, now + durationSec)
      this.fadeTimer = setTimeout(() => {
        if (seq === this.seqId) stopNow()
      }, Math.ceil(durationSec * 1000) + 40)
    } else {
      stopNow()
    }
  }

  public dispose() {
    this.disposed = true
    this.clearPendingTimers()
    this.sfxDoneListeners.clear()
    if (this.bgmEl) {
      this.bgmEl.pause()
      this.bgmEl.src = ""
      this.bgmEl = null
    }
    if (this.sfxEl) {
      this.sfxEl.pause()
      this.sfxEl.src = ""
      this.sfxEl = null
    }
    if (this.preloadEl) {
      this.preloadEl.src = ""
      this.preloadEl = null
    }
    if (this.nodes) {
      this.nodes.ctx.close().catch(() => {})
      this.nodes = null
    }
  }
}

let sharedPortalAudio: PortalSurroundAudio | null = null

export function getSharedPortalAudio(): PortalSurroundAudio {
  if (!sharedPortalAudio) {
    sharedPortalAudio = new PortalSurroundAudio(false, 0.65)
  }
  return sharedPortalAudio
}

export function isPortalTransitionSfxPlaying(): boolean {
  return sharedPortalAudio ? sharedPortalAudio.isTransitionSfxPlaying() : false
}

export function whenPortalTransitionSfxDone(cb: () => void): () => void {
  if (!sharedPortalAudio) {
    cb()
    return () => {}
  }
  return sharedPortalAudio.whenTransitionSfxDone(cb)
}
