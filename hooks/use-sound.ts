"use client"

import { useCallback, useEffect, useState } from "react"
import {
  isPortalTransitionSfxPlaying,
  whenPortalTransitionSfxDone,
} from "@/lib/game/audio/portal-audio"

// ═══════════════════════════════════════════════════════════════════════════════
//  AETHERIA — STUDIO AUDIO ENGINE v6
//
//  Kiến trúc mới loại bỏ hoàn toàn lỗi rè & ù ù:
//  1. Mastering Chain: Sub-Rumble Guard (HP 34Hz) + Mud Cut (190Hz -2.5dB)
//     + Transparent Compressor + Soft-Clipper Safety Limiter (peak <= 0.88)
//     → Không bao giờ bị clip/rè dù nhiều kỹ năng AOE nổ cùng lúc.
//  2. Reverb Chuẩn Hóa RMS: Tách riêng sfxReverb & musicReverb, IR có damping
//     mượt và High-Pass 160Hz để bass không làm ù đuôi vang.
//  3. Zero-Click Envelopes & Filtered Oscillators: Mọi sawtooth/square đều đi qua
//     Lowpass/Bandpass Filter phù hợp, mọi âm thanh có attack/release mượt.
//  4. Polyphony & Retrigger Guard: Giới hạn tần suất phát cùng 1 SFX (45–180ms)
//     và tự động duck nhạc nền nhẹ khi Ulti bùng nổ.
//  5. Multi-Track Sequencer Thống Nhất: 1 bộ đếm mẫu chính xác, 9 bản nhạc nền
//     hoàn toàn mới (A/B 8–16 ô nhịp, chuyển hợp âm thật, nhạc cụ đa dạng).
// ═══════════════════════════════════════════════════════════════════════════════

export type SoundName =
  | "attack" | "attack_heavy" | "crit"
  | "bite" | "claw" | "bow" | "slash" | "cannon"
  | "skill" | "skill_dark" | "skill_fire" | "skill_ice" | "skill_lightning" | "skill_holy"
  | "boss_skill" | "raid_gong"
  | "heal" | "miss" | "death" | "death_boss"
  | "victory" | "defeat"
  | "buy" | "coin" | "levelup" | "ui_click"
  | "dot" | "dot_burn" | "dot_bleed" | "dot_poison"
  | "shield_block" | "shield_break" | "stun" | "freeze"
  | "boss_appear" | "buff" | "debuff" | "charge"
  | "treasure" | "quest_complete" | "item_equip" | "summon"
  | "tavern_step" | "card_slide" | "card_place"
  | "gacha_meteor" | "gacha_burst" | "gacha_rare"
  | "dig_pickaxe" | "dig_found" | "dig_empty"
  | "event_notify"
  | "ult_thunder" | "ult_eclipse" | "ult_ice" | "ult_dragon"
  | "ult_inferno" | "ult_fortress"
  | "ult_starfall" | "ult_divine" | "ult_railgun" | "ult_singularity"
  | "ult_blade" | "ult_naval" | "ult_tsunami" | "ult_nature"
  | "ult_plague" | "ult_reaper" | "ult_cosmic" | "ult_beast"
  | "ult_arrow" | "ult_sniper" | "ult_sanctuary" | "ult_prism"
  | "ult_shadow" | "ult_tempest" | "ult_axe"

export type MusicMode =
  | "lobby"
  | "sanctuary"
  | "tavern"
  | "tower"
  | "battle"
  | "boss"
  | "raid"

export type SfxChannel = "combat" | "ui"

// ─────────────────────────────────────────────────────────────────────────────
//  SINGLETON AUDIO CONTEXT & MASTERING GRAPH
// ─────────────────────────────────────────────────────────────────────────────
let _sharedCtx: AudioContext | null = null

interface MasterGraph {
  ctx: AudioContext
  sfxPreMix: GainNode
  ultPreMix: GainNode
  combatSfxBus: GainNode
  ultSfxBus: GainNode
  uiSfxBus: GainNode
  musicBus: GainNode
  musicDuck: GainNode
  combatRevReturn: GainNode
  ultRevReturn: GainNode
  uiRevReturn: GainNode
  musicRevReturn: GainNode
}

let _graph: MasterGraph | null = null
let _noiseBuf: AudioBuffer | null = null
let _brownNoiseBuf: AudioBuffer | null = null
let _pinkNoiseBuf: AudioBuffer | null = null
let _softClipCurves = new Map<string, Float32Array<ArrayBuffer>>()
let _lastPointerUiClickAt = 0

let _resumeBound = false
function bindAutoResume() {
  if (_resumeBound || typeof window === "undefined") return
  _resumeBound = true
  const wake = () => {
    if (_sharedCtx && _sharedCtx.state === "suspended") {
      _sharedCtx.resume().catch(() => {})
    }
  }
  const handlePointerDown = (e: PointerEvent) => {
    wake()
    if (_uiMuted || _uiVolume <= 0) return
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return
    const target = e.target as HTMLElement | null
    if (!target || typeof target.closest !== "function") return
    const interactive = target.closest(
      'button:not(:disabled):not([aria-disabled="true"]), [role="button"]:not([aria-disabled="true"]), [role="tab"]:not([aria-disabled="true"])'
    ) as HTMLElement | null
    if (!interactive || interactive.dataset.muteClick === "true") return
    const now = typeof performance !== "undefined" ? performance.now() : Date.now()
    if (now - _lastPointerUiClickAt < 28) return
    _lastPointerUiClickAt = now
    _lastSfxTime.set("ui_click", now)
    dispatchSoundDirect("ui_click", 1)
  }
  window.addEventListener("pointerdown", handlePointerDown, { capture: true, passive: true })
  window.addEventListener("keydown", wake, { capture: true, passive: true })
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) wake()
  })
}

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null
  bindAutoResume()
  if (!_sharedCtx || _sharedCtx.state === "closed") {
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      try {
        // "balanced" keeps clicks snappy (<15ms) while giving the audio thread ample buffer headroom during heavy combat frames
        _sharedCtx = new AC({ latencyHint: "balanced" })
      } catch {
        _sharedCtx = new AC()
      }
      _graph = null
      _noiseBuf = null
      _brownNoiseBuf = null
      _pinkNoiseBuf = null
    } catch {
      return null
    }
  }
  if (_sharedCtx.state === "suspended") {
    _sharedCtx.resume().catch(() => {})
  }
  return _sharedCtx
}

function getGraph(): MasterGraph | null {
  const ctx = getCtx()
  if (!ctx) return null
  if (_graph && _graph.ctx === ctx) return _graph

  // Final output stage: clean transparent limiter + strict zero-clip safety ceiling (<= 0.89)
  const masterSum = ctx.createGain()
  masterSum.gain.value = 1.0

  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -2.4
  limiter.knee.value = 6
  limiter.ratio.value = 4.5
  limiter.attack.value = 0.003
  limiter.release.value = 0.16

  const masterCeiling = ctx.createWaveShaper()
  masterCeiling.curve = getSoftClipCurve(0.72, 0.89)

  masterSum.connect(limiter)
  limiter.connect(masterCeiling)
  masterCeiling.connect(ctx.destination)

  // 1) Normal Combat + UI SFX Bus -> Transparent glue + pre-sum ceiling (prevents SFX from choking BGM)
  const sfxPreMix = ctx.createGain()
  sfxPreMix.gain.value = 0.86

  const sfxSubHP = ctx.createBiquadFilter()
  sfxSubHP.type = "highpass"
  sfxSubHP.frequency.value = 38
  sfxSubHP.Q.value = 0.707

  const sfxMudCut = ctx.createBiquadFilter()
  sfxMudCut.type = "peaking"
  sfxMudCut.frequency.value = 195
  sfxMudCut.Q.value = 1.1
  sfxMudCut.gain.value = -2.0

  const sfxComp = ctx.createDynamicsCompressor()
  sfxComp.threshold.value = -12
  sfxComp.knee.value = 10
  sfxComp.ratio.value = 2.5
  sfxComp.attack.value = 0.004
  sfxComp.release.value = 0.12

  const sfxSafeClip = ctx.createWaveShaper()
  sfxSafeClip.curve = getSoftClipCurve(0.62, 0.84)

  sfxPreMix.connect(sfxSubHP)
  sfxSubHP.connect(sfxMudCut)
  sfxMudCut.connect(sfxComp)
  sfxComp.connect(sfxSafeClip)
  sfxSafeClip.connect(masterSum)

  // Dedicated Combat SFX Bus
  const combatSfxBus = ctx.createGain()
  combatSfxBus.gain.value = _combatMuted ? 0 : _combatVolume * 0.76

  const combatAirSoft = ctx.createBiquadFilter()
  combatAirSoft.type = "lowpass"
  combatAirSoft.frequency.value = 5000
  combatAirSoft.Q.value = 0.65

  combatSfxBus.connect(combatAirSoft)
  combatAirSoft.connect(sfxPreMix)

  const combatRevReturn = ctx.createGain()
  combatRevReturn.gain.value = 0

  // 2) Dedicated Ultimate Powerhouse Mastering Bus (deep chest punch, silk highs, zero clipping)
  const ultPreMix = ctx.createGain()
  ultPreMix.gain.value = 1.0

  const ultSfxBus = ctx.createGain()
  ultSfxBus.gain.value = _combatMuted ? 0 : _combatVolume * 0.92

  const ultSubHP = ctx.createBiquadFilter()
  ultSubHP.type = "highpass"
  ultSubHP.frequency.value = 38
  ultSubHP.Q.value = 0.707

  const ultSubWarmth = ctx.createBiquadFilter()
  ultSubWarmth.type = "lowshelf"
  ultSubWarmth.frequency.value = 110
  ultSubWarmth.gain.value = 2.0

  const ultBodyPresence = ctx.createBiquadFilter()
  ultBodyPresence.type = "peaking"
  ultBodyPresence.frequency.value = 720
  ultBodyPresence.Q.value = 0.75
  ultBodyPresence.gain.value = 1.2

  const ultSilkHighShelf = ctx.createBiquadFilter()
  ultSilkHighShelf.type = "highshelf"
  ultSilkHighShelf.frequency.value = 2900
  ultSilkHighShelf.gain.value = -4.2

  const ultTopCap = ctx.createBiquadFilter()
  ultTopCap.type = "lowpass"
  ultTopCap.frequency.value = 5600
  ultTopCap.Q.value = 0.7

  const ultSoftComp = ctx.createDynamicsCompressor()
  ultSoftComp.threshold.value = -10
  ultSoftComp.knee.value = 14
  ultSoftComp.ratio.value = 2.2
  ultSoftComp.attack.value = 0.006
  ultSoftComp.release.value = 0.16

  const ultDryTrim = ctx.createGain()
  ultDryTrim.gain.value = 0.92

  const ultWarmClip = ctx.createWaveShaper()
  ultWarmClip.curve = getSoftClipCurve(0.66, 0.85)

  ultSfxBus.connect(ultSubHP)
  ultSubHP.connect(ultSubWarmth)
  ultSubWarmth.connect(ultBodyPresence)
  ultBodyPresence.connect(ultSilkHighShelf)
  ultSilkHighShelf.connect(ultTopCap)
  ultTopCap.connect(ultSoftComp)
  ultSoftComp.connect(ultDryTrim)
  ultDryTrim.connect(ultPreMix)
  ultPreMix.connect(ultWarmClip)
  ultWarmClip.connect(masterSum)

  // Parallel stereo arena convolution reverb (normalize = false prevents +16dB gain explosion, routes cleanly into ultPreMix)
  const ultRevReturn = ctx.createGain()
  ultRevReturn.gain.value = 0.56

  const ultRevPreDelay = ctx.createDelay(0.1)
  ultRevPreDelay.delayTime.value = 0.024

  const ultRevHP = ctx.createBiquadFilter()
  ultRevHP.type = "highpass"
  ultRevHP.frequency.value = 135
  ultRevHP.Q.value = 0.7

  const ultRevLP = ctx.createBiquadFilter()
  ultRevLP.type = "lowpass"
  ultRevLP.frequency.value = 2100
  ultRevLP.Q.value = 0.65

  const ultRevGain = ctx.createGain()
  ultRevGain.gain.value = 0.42

  const ultConvolver = ctx.createConvolver()
  ultConvolver.normalize = false
  try {
    const irLen = Math.floor(ctx.sampleRate * 1.15)
    const irBuf = ctx.createBuffer(2, irLen, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = irBuf.getChannelData(ch)
      let lp = 0
      // Independent L/R filtered noise with smooth 48-sample fade-in & exponential arena decay
      for (let i = 0; i < irLen; i++) {
        const fadeIn = i < 48 ? i / 48 : 1
        const env = Math.pow(1 - i / irLen, 3.0) * fadeIn
        const white = Math.random() * 2 - 1
        lp = lp * 0.62 + white * 0.38
        d[i] = lp * env * 0.24
      }
    }
    ultConvolver.buffer = irBuf
  } catch { /* fallback handled by direct bypass */ }

  ultRevReturn.connect(ultRevPreDelay)
  ultRevPreDelay.connect(ultRevHP)
  ultRevHP.connect(ultConvolver)
  ultConvolver.connect(ultRevLP)
  ultRevLP.connect(ultRevGain)
  ultRevGain.connect(ultPreMix)

  // Dedicated UI / Button SFX Bus (crisp, zero-lag tactile response)
  const uiSfxBus = ctx.createGain()
  uiSfxBus.gain.value = _uiMuted ? 0 : _uiVolume * 0.84
  uiSfxBus.connect(sfxPreMix)

  const uiDelay = ctx.createDelay(0.1)
  uiDelay.delayTime.value = 0.026
  const uiDelayLP = ctx.createBiquadFilter()
  uiDelayLP.type = "lowpass"
  uiDelayLP.frequency.value = 3200
  const uiRevReturn = ctx.createGain()
  uiRevReturn.gain.value = 0.18
  uiRevReturn.connect(uiDelay)
  uiDelay.connect(uiDelayLP)
  uiDelayLP.connect(uiSfxBus)

  // 3) Dedicated Music Bus -> Gentle safety bus before masterSum (immune to SFX overload/cutouts)
  const musicDuck = ctx.createGain()
  musicDuck.gain.value = 1.0
  const musicBus = ctx.createGain()
  musicBus.gain.value = _musicMuted ? 0 : _musicVolume * 0.56
  const musicSafeComp = ctx.createDynamicsCompressor()
  musicSafeComp.threshold.value = -6
  musicSafeComp.knee.value = 8
  musicSafeComp.ratio.value = 2.0
  musicSafeComp.attack.value = 0.008
  musicSafeComp.release.value = 0.16
  musicDuck.connect(musicBus)
  musicBus.connect(musicSafeComp)
  musicSafeComp.connect(masterSum)

  const musicDelay = ctx.createDelay(0.12)
  musicDelay.delayTime.value = 0.042
  const musicDelayLP = ctx.createBiquadFilter()
  musicDelayLP.type = "lowpass"
  musicDelayLP.frequency.value = 2300
  const musicRevReturn = ctx.createGain()
  musicRevReturn.gain.value = 0.22
  musicRevReturn.connect(musicDelay)
  musicDelay.connect(musicDelayLP)
  musicDelayLP.connect(musicDuck)

  _graph = {
    ctx,
    sfxPreMix,
    ultPreMix,
    combatSfxBus,
    ultSfxBus,
    uiSfxBus,
    musicBus,
    musicDuck,
    combatRevReturn,
    ultRevReturn,
    uiRevReturn,
    musicRevReturn,
  }
  return _graph
}

function crossfadeNoiseLoopEdges(d: Float32Array, fadeSamples = 256) {
  const n = Math.min(fadeSamples, Math.floor(d.length * 0.1))
  if (n <= 1) return
  for (let i = 0; i < n; i++) {
    const t = i / n
    const head = d[i]
    const tailIdx = d.length - n + i
    const tail = d[tailIdx]
    const blended = head * t + tail * (1 - t)
    d[i] = blended
    d[tailIdx] = blended
  }
}

function getNoiseBuf(): AudioBuffer | null {
  const ctx = getCtx()
  if (!ctx) return null
  if (_noiseBuf && _noiseBuf.sampleRate === ctx.sampleRate) return _noiseBuf
  const len = ctx.sampleRate * 4
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  crossfadeNoiseLoopEdges(d, 256)
  _noiseBuf = buf
  return buf
}

function getBrownNoiseBuf(): AudioBuffer | null {
  const ctx = getCtx()
  if (!ctx) return null
  if (_brownNoiseBuf && _brownNoiseBuf.sampleRate === ctx.sampleRate) return _brownNoiseBuf
  const len = ctx.sampleRate * 4
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  let last = 0
  let peak = 0.001
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1
    last = (last + 0.042 * w) / 1.042
    d[i] = last
    const a = Math.abs(last)
    if (a > peak) peak = a
  }
  const scale = 0.85 / peak
  for (let i = 0; i < len; i++) d[i] *= scale
  crossfadeNoiseLoopEdges(d, 512)
  _brownNoiseBuf = buf
  return buf
}

function getPinkNoiseBuf(): AudioBuffer | null {
  const ctx = getCtx()
  if (!ctx) return null
  if (_pinkNoiseBuf && _pinkNoiseBuf.sampleRate === ctx.sampleRate) return _pinkNoiseBuf
  const len = ctx.sampleRate * 4
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
  let peak = 0.001
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1
    b0 = 0.99886 * b0 + w * 0.0555179
    b1 = 0.99332 * b1 + w * 0.0750759
    b2 = 0.96900 * b2 + w * 0.1538520
    b3 = 0.86650 * b3 + w * 0.3104856
    b4 = 0.55000 * b4 + w * 0.5329522
    b5 = -0.7616 * b5 - w * 0.0168980
    const v = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362
    b6 = w * 0.115926
    d[i] = v
    const a = Math.abs(v)
    if (a > peak) peak = a
  }
  const scale = 0.82 / peak
  for (let i = 0; i < len; i++) d[i] *= scale
  crossfadeNoiseLoopEdges(d, 384)
  _pinkNoiseBuf = buf
  return buf
}

function getSoftClipCurve(linKnee: number, ceiling: number): Float32Array<ArrayBuffer> {
  const key = `${linKnee}:${ceiling}`
  const existing = _softClipCurves.get(key)
  if (existing) return existing
  const n = 1024
  const curve = new Float32Array(new ArrayBuffer(n * 4))
  const headroom = Math.max(0.05, ceiling - linKnee)
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1
    const ax = Math.abs(x)
    if (ax <= linKnee) {
      curve[i] = x
    } else {
      const y = linKnee + headroom * Math.tanh((ax - linKnee) / headroom)
      curve[i] = x < 0 ? -y : y
    }
  }
  _softClipCurves.set(key, curve)
  return curve
}

// ─────────────────────────────────────────────────────────────────────────────
//  SFX BUS & ENVELOPE PRIMITIVES (CLICK-FREE, GROUNDED FOLEY, ANTI-CLIP)
// ─────────────────────────────────────────────────────────────────────────────
let _activeDispatchChannel: SfxChannel = "combat"
let _activeSoundGainScale = 1

let _cachedFastCombatSpeed: boolean | null = null
if (typeof window !== "undefined") {
  const refreshSpeed = () => {
    try {
      _cachedFastCombatSpeed = window.localStorage.getItem("aetheria-combat-speed") === "2"
    } catch {
      _cachedFastCombatSpeed = false
    }
  }
  window.addEventListener("aetheria-settings-changed", refreshSpeed)
  window.addEventListener("storage", (e) => {
    if (e.key === "aetheria-combat-speed" || e.key === "aetheria-settings-v1") refreshSpeed()
  })
}

function isFastCombatSpeed(): boolean {
  if (typeof window === "undefined") return false
  if (_cachedFastCombatSpeed === null) {
    try {
      _cachedFastCombatSpeed = window.localStorage.getItem("aetheria-combat-speed") === "2"
    } catch {
      _cachedFastCombatSpeed = false
    }
  }
  return _cachedFastCombatSpeed
}

function safeTime(ctx: AudioContext, target: number, minAhead = 0.001): number {
  return Math.max(ctx.currentTime + minAhead, target)
}

function safeFreq(hz: number, minHz = 24, maxHz = 18000): number {
  return Math.max(minHz, Math.min(maxHz, hz))
}

function holdAndCancelParam(param: AudioParam, t: number, fallbackFloor?: number) {
  const ext = param as AudioParam & { cancelAndHoldAtTime?: (cancelTime: number) => AudioParam }
  if (typeof ext.cancelAndHoldAtTime === "function") {
    ext.cancelAndHoldAtTime(t)
  } else {
    const val = fallbackFloor !== undefined ? Math.max(fallbackFloor, param.value) : param.value
    param.cancelScheduledValues(t)
    param.setValueAtTime(val, t)
  }
}

function makeSfxBus(dryVol: number, wetVol: number, channel: SfxChannel = _activeDispatchChannel) {
  const g = getGraph()
  if (!g) return null
  const scale = channel === "combat" ? _activeSoundGainScale : 1
  const dry = g.ctx.createGain()
  dry.gain.value = dryVol * scale * 0.92
  dry.connect(channel === "combat" ? g.combatSfxBus : g.uiSfxBus)

  // Only allocate/wire wet send when reverberant UI channel has non-zero wetVol
  const wet = g.ctx.createGain()
  if (wetVol > 0 && channel === "ui") {
    wet.gain.value = wetVol * scale * 0.92
    wet.connect(g.uiRevReturn)
  } else {
    wet.gain.value = 0
  }

  return { ctx: g.ctx, dry, wet }
}

function makeUltBus(dryVol: number, wetVol: number) {
  const g = getGraph()
  if (!g) return null
  const dry = g.ctx.createGain()
  dry.gain.value = dryVol * 0.86 * _activeSoundGainScale
  dry.connect(g.ultSfxBus)

  const wet = g.ctx.createGain()
  if (wetVol > 0) {
    wet.gain.value = wetVol * 0.78 * _activeSoundGainScale
    wet.connect(g.ultRevReturn)
  } else {
    wet.gain.value = 0
  }

  return { ctx: g.ctx, dry, wet }
}

function pj(amount = 0.07): number {
  return 1 + (Math.random() * 2 - 1) * amount
}

let _duckWatchdog: ReturnType<typeof setTimeout> | null = null
function duckMusicForUlt(durSec = 1.0) {
  const g = getGraph()
  if (!g) return
  const t = safeTime(g.ctx, g.ctx.currentTime)
  const param = g.musicDuck.gain
  const holdDur = Math.min(0.85, durSec * 0.55)
  try {
    holdAndCancelParam(param, t, 0.80)
    // Gentle -1.5dB theatrical dip instead of crushing BGM down to 30%
    param.linearRampToValueAtTime(0.84, t + 0.08)
    param.setValueAtTime(0.84, t + holdDur)
    param.linearRampToValueAtTime(1.0, t + holdDur + 0.55)
  } catch { /* ignore */ }
  if (_duckWatchdog) clearTimeout(_duckWatchdog)
  _duckWatchdog = setTimeout(() => {
    const cur = getGraph()
    if (!cur) return
    try {
      const now = safeTime(cur.ctx, cur.ctx.currentTime)
      holdAndCancelParam(cur.musicDuck.gain, now, 0.84)
      cur.musicDuck.gain.linearRampToValueAtTime(1.0, now + 0.15)
    } catch { /* ignore */ }
  }, Math.round((holdDur + 0.7) * 1000))
}

function shapeGain(
  g: GainNode,
  t: number,
  peak: number,
  dur: number,
  attack = 0.004,
) {
  const ctx = _sharedCtx
  const start = ctx ? safeTime(ctx, t, 0.0005) : t
  const safeDur = Math.max(0.016, dur)
  const safePeak = Math.max(0.0005, Math.min(peak, 0.95))
  const atk = Math.max(0.001, Math.min(attack, safeDur * 0.35))
  const decayEnd = Math.max(start + atk + 0.010, start + safeDur)
  g.gain.setValueAtTime(0.0001, start)
  g.gain.linearRampToValueAtTime(safePeak, start + atk)
  g.gain.exponentialRampToValueAtTime(0.0008, decayEnd)
  g.gain.linearRampToValueAtTime(0, decayEnd + 0.015)
}

function thump(out: AudioNode, fStart: number, peak: number, dur: number, delay = 0, fEnd?: number) {
  const ctx = getCtx()
  if (!ctx) return
  const t = safeTime(ctx, ctx.currentTime + delay)
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = "sine"
  osc.frequency.setValueAtTime(safeFreq(fStart), t)
  osc.frequency.exponentialRampToValueAtTime(safeFreq(fEnd ?? fStart * 0.22, 22), t + Math.max(0.02, dur * 0.85))
  shapeGain(g, t, peak, dur, 0.004)
  osc.connect(g)
  g.connect(out)
  osc.start(t)
  osc.stop(t + dur + 0.035)
}

function noiseBurst(
  out: AudioNode,
  dur: number,
  peak: number,
  lpFreq: number,
  hpFreq: number,
  delay = 0,
  attack = 0.005,
) {
  const ctx = getCtx()
  const buf = getNoiseBuf()
  if (!ctx || !buf) return
  const t = safeTime(ctx, ctx.currentTime + delay)
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = dur > 2.8
  src.playbackRate.value = 0.96 + Math.random() * 0.12

  const hp = ctx.createBiquadFilter()
  hp.type = "highpass"
  hp.frequency.value = Math.max(24, hpFreq)

  const lp = ctx.createBiquadFilter()
  lp.type = "lowpass"
  lp.frequency.value = Math.min(18000, Math.max(lpFreq, hpFreq + 40))

  const g = ctx.createGain()
  shapeGain(g, t, peak, dur, attack)

  src.connect(hp)
  hp.connect(lp)
  lp.connect(g)
  g.connect(out)

  src.start(t, Math.random() * 0.7)
  src.stop(t + Math.min(dur + 0.045, 3.0))
}

function swoosh(
  out: AudioNode,
  fStart: number,
  fEnd: number,
  peak: number,
  dur: number,
  delay = 0,
  q = 2.6,
) {
  const ctx = getCtx()
  const buf = getNoiseBuf()
  if (!ctx || !buf) return
  const t = safeTime(ctx, ctx.currentTime + delay)
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = dur > 2.8
  src.playbackRate.value = 0.95 + Math.random() * 0.1

  const bp = ctx.createBiquadFilter()
  bp.type = "bandpass"
  bp.Q.value = q
  bp.frequency.setValueAtTime(safeFreq(fStart, 40), t)
  bp.frequency.exponentialRampToValueAtTime(safeFreq(fEnd, 40), t + Math.max(0.02, dur))

  const g = ctx.createGain()
  shapeGain(g, t, peak, dur, Math.min(0.04, dur * 0.28))

  src.connect(bp)
  bp.connect(g)
  g.connect(out)

  src.start(t, Math.random() * 0.7)
  src.stop(t + Math.min(dur + 0.045, 3.0))
}

function metalRing(out: AudioNode, freq: number, peak: number, dur: number, delay = 0) {
  const ctx = getCtx()
  if (!ctx) return
  const t = safeTime(ctx, ctx.currentTime + delay)
  ;[1, 2.756, 5.404].forEach((r, idx) => {
    const f = Math.min(16500, freq * r)
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = "sine"
    osc.frequency.value = f
    const d = dur / Math.sqrt(r)
    shapeGain(g, t, peak / (idx * 1.4 + 1), d, 0.004)
    osc.connect(g)
    g.connect(out)
    osc.start(t)
    osc.stop(t + d + 0.035)
  })
}

// Warm filtered brass/dark chord stab (NEVER raw unfiltered sawtooth)
function filteredStab(
  out: AudioNode,
  root: number,
  peak: number,
  dur: number,
  delay = 0,
  lpStart = 1200,
  lpEnd = 260,
  ratios: number[] = [1, 1.189, 1.498],
  wetOut?: AudioNode,
) {
  const ctx = getCtx()
  if (!ctx) return
  const t = safeTime(ctx, ctx.currentTime + delay)
  const lp = ctx.createBiquadFilter()
  lp.type = "lowpass"
  lp.Q.value = 1.2
  lp.frequency.setValueAtTime(safeFreq(lpStart, 80), t)
  lp.frequency.exponentialRampToValueAtTime(safeFreq(lpEnd, 80), t + Math.max(0.03, dur))

  const bus = ctx.createGain()
  shapeGain(bus, t, peak, dur, 0.018)
  lp.connect(bus)
  bus.connect(out)
  if (wetOut) {
    const wg = ctx.createGain()
    wg.gain.value = 0.45
    bus.connect(wg)
    wg.connect(wetOut)
  }

  ratios.forEach((r, i) => {
    const osc = ctx.createOscillator()
    const og = ctx.createGain()
    osc.type = i === 0 ? "triangle" : "sawtooth"
    osc.frequency.value = safeFreq(root * r)
    og.gain.value = 1 / (i + 1.2)
    osc.connect(og)
    og.connect(lp)
    osc.start(t)
    osc.stop(t + dur + 0.045)
  })
}

// Formant vocal/beast roar synthesis (warm triangle carrier + octave-down chest sub, zero sawtooth aliasing buzz)
function beastRoar(
  out: AudioNode,
  fStart: number,
  fEnd: number,
  peak: number,
  dur: number,
  delay = 0,
  formant1 = 420,
  formant2 = 960,
  wetOut?: AudioNode,
) {
  const ctx = getCtx()
  if (!ctx) return
  const t = safeTime(ctx, ctx.currentTime + delay)

  // FM growl modulator clamped so carrier instantaneous frequency never goes negative (zero phase-flip clicks)
  const safeFStart = safeFreq(fStart, 40)
  const safeFEnd = safeFreq(fEnd, 38)
  const maxFmStart = Math.max(8, Math.min(safeFStart * 0.22, safeFEnd * 0.58))
  const maxFmEnd = Math.max(6, Math.min(12, safeFEnd * 0.32))
  const mod = ctx.createOscillator()
  const modG = ctx.createGain()
  mod.type = "sine"
  mod.frequency.setValueAtTime(34, t)
  mod.frequency.linearRampToValueAtTime(22, t + dur)
  modG.gain.setValueAtTime(maxFmStart, t)
  modG.gain.exponentialRampToValueAtTime(maxFmEnd, t + Math.max(0.02, dur))

  const car = ctx.createOscillator()
  car.type = "triangle"
  car.frequency.setValueAtTime(safeFStart, t)
  car.frequency.exponentialRampToValueAtTime(safeFEnd, t + Math.max(0.02, dur))
  mod.connect(modG)
  modG.connect(car.frequency)

  // Warm octave-down sub-chest oscillator for massive beast weight
  const sub = ctx.createOscillator()
  const subG = ctx.createGain()
  sub.type = "sine"
  sub.frequency.setValueAtTime(safeFreq(safeFStart * 0.5, 34), t)
  sub.frequency.exponentialRampToValueAtTime(safeFreq(safeFEnd * 0.5, 30), t + Math.max(0.02, dur))
  subG.gain.value = 0.42

  // Parallel throat formants
  const fA = ctx.createBiquadFilter()
  fA.type = "bandpass"
  fA.Q.value = 2.4
  fA.frequency.setValueAtTime(safeFreq(formant1, 80), t)
  fA.frequency.exponentialRampToValueAtTime(safeFreq(formant1 * 1.45, 80), t + Math.max(0.02, dur * 0.25))
  fA.frequency.exponentialRampToValueAtTime(safeFreq(formant1 * 0.65, 80), t + Math.max(0.03, dur))

  const fB = ctx.createBiquadFilter()
  fB.type = "bandpass"
  fB.Q.value = 2.8
  fB.frequency.setValueAtTime(safeFreq(formant2, 120), t)
  fB.frequency.exponentialRampToValueAtTime(safeFreq(formant2 * 0.6, 120), t + Math.max(0.03, dur))

  const mix = ctx.createGain()
  shapeGain(mix, t, peak, dur, 0.035)

  car.connect(fA)
  car.connect(fB)
  fA.connect(mix)
  fB.connect(mix)
  sub.connect(subG)
  subG.connect(mix)
  mix.connect(out)
  if (wetOut) {
    const wg = ctx.createGain()
    wg.gain.value = 0.45
    mix.connect(wg)
    wg.connect(wetOut)
  }

  mod.start(t)
  car.start(t)
  sub.start(t)
  mod.stop(t + dur + 0.045)
  car.stop(t + dur + 0.045)
  sub.stop(t + dur + 0.045)

  // Breathy throat air noise layered into the roar
  swoosh(out, formant1 * 0.9, formant2 * 1.1, peak * 0.45, dur * 0.9, delay + 0.01, 1.5)
}

function toneVoice(
  out: AudioNode,
  type: OscillatorType,
  freq: number,
  peak: number,
  dur: number,
  delay = 0,
  attack = 0.012,
  lpCutoff = 4500,
) {
  const ctx = getCtx()
  if (!ctx) return
  const t = safeTime(ctx, ctx.currentTime + delay)
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = type
  osc.frequency.value = safeFreq(freq)
  shapeGain(g, t, peak, dur, attack)

  if (type === "sawtooth" || type === "square") {
    const lp = ctx.createBiquadFilter()
    lp.type = "lowpass"
    lp.frequency.value = lpCutoff
    osc.connect(lp)
    lp.connect(g)
  } else {
    osc.connect(g)
  }

  g.connect(out)
  osc.start(t)
  osc.stop(t + dur + 0.035)
}

// ── Cinematic Anime / Realism Ult Primitives (JoJo Bass-Drop, Haki Wave, Jet Boom) ──

function brownBurst(
  out: AudioNode,
  dur: number,
  peak: number,
  lpFreq: number,
  hpFreq: number,
  delay = 0,
  attack = 0.008,
  wetOut?: AudioNode,
) {
  const ctx = getCtx()
  const buf = getBrownNoiseBuf()
  if (!ctx || !buf) return
  const t = safeTime(ctx, ctx.currentTime + delay)
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = dur > 2.8
  src.playbackRate.value = 0.94 + Math.random() * 0.12

  const lp = ctx.createBiquadFilter()
  lp.type = "lowpass"
  lp.frequency.value = Math.min(8000, Math.max(lpFreq, hpFreq + 40))

  const g = ctx.createGain()
  shapeGain(g, t, peak * 0.86, dur, attack)

  if (hpFreq > 95) {
    const hp = ctx.createBiquadFilter()
    hp.type = "highpass"
    hp.frequency.value = hpFreq
    src.connect(hp)
    hp.connect(lp)
  } else {
    src.connect(lp)
  }
  lp.connect(g)
  g.connect(out)
  if (wetOut) {
    const wg = ctx.createGain()
    wg.gain.value = 0.48
    g.connect(wg)
    wg.connect(wetOut)
  }
  src.start(t, Math.random() * 0.7)
  src.stop(t + Math.min(dur + 0.05, 3.0))
}

function pinkSwoosh(
  out: AudioNode,
  fStart: number,
  fEnd: number,
  peak: number,
  dur: number,
  delay = 0,
  q = 2.0,
  wetOut?: AudioNode,
) {
  const ctx = getCtx()
  const buf = getPinkNoiseBuf()
  if (!ctx || !buf) return
  const t = safeTime(ctx, ctx.currentTime + delay)
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = dur > 2.8
  src.playbackRate.value = 0.95 + Math.random() * 0.1

  const bp = ctx.createBiquadFilter()
  bp.type = "bandpass"
  bp.Q.value = q
  bp.frequency.setValueAtTime(safeFreq(fStart, 45), t)
  bp.frequency.exponentialRampToValueAtTime(safeFreq(fEnd, 45), t + Math.max(0.02, dur))

  const g = ctx.createGain()
  shapeGain(g, t, peak * 0.88, dur, Math.min(0.045, dur * 0.28))

  src.connect(bp)
  bp.connect(g)
  g.connect(out)
  if (wetOut) {
    const wg = ctx.createGain()
    wg.gain.value = 0.48
    g.connect(wg)
    wg.connect(wetOut)
  }
  src.start(t, Math.random() * 0.7)
  src.stop(t + Math.min(dur + 0.05, 3.0))
}

// JoJo "ZA WARUDO" style heavy warm sub-bass gravity drop (clean dual-osc synthesis into ultWarmClip, zero stacked saturation)
function subDrop(
  out: AudioNode,
  fStart: number,
  fEnd: number,
  peak: number,
  dur: number,
  delay = 0,
  wetOut?: AudioNode,
) {
  const ctx = getCtx()
  if (!ctx) return
  const t = safeTime(ctx, ctx.currentTime + delay)

  const lp = ctx.createBiquadFilter()
  lp.type = "lowpass"
  lp.Q.value = 1.15
  lp.frequency.setValueAtTime(safeFreq(Math.max(240, fStart * 2.8), 110), t)
  lp.frequency.exponentialRampToValueAtTime(safeFreq(Math.max(85, fEnd * 2.2), 80), t + Math.max(0.04, dur * 0.85))

  const g = ctx.createGain()
  shapeGain(g, t, peak * 0.80, dur, 0.012)

  lp.connect(g)
  g.connect(out)
  if (wetOut) {
    const wg = ctx.createGain()
    wg.gain.value = 0.40
    g.connect(wg)
    wg.connect(wetOut)
  }

  // Dual detuned sub + body oscillators give massive chest weight with zero intermodulation crackle
  ;[1, 1.007].forEach((det, i) => {
    const osc = ctx.createOscillator()
    const og = ctx.createGain()
    osc.type = i === 0 ? "triangle" : "sine"
    osc.frequency.setValueAtTime(safeFreq(fStart * det, 34), t)
    osc.frequency.exponentialRampToValueAtTime(safeFreq(fEnd * det, 32), t + Math.max(0.04, dur * 0.82))
    og.gain.value = i === 0 ? 0.40 : 0.46
    osc.connect(og)
    og.connect(lp)
    osc.start(t)
    osc.stop(t + dur + 0.045)
  })
}

// One Piece Conqueror's Haki shockwave pulse: deep infrasonic pressure wave + air displacement blast
function hakiPulse(
  out: AudioNode,
  peak: number,
  dur: number,
  delay = 0,
  wetOut?: AudioNode,
) {
  const ctx = getCtx()
  const brown = getBrownNoiseBuf()
  if (!ctx || !brown) return
  const t = safeTime(ctx, ctx.currentTime + delay)

  // Deep throbbing pressure core (clean sub + gentle AM pulse)
  const sub = ctx.createOscillator()
  const am = ctx.createOscillator()
  const amDepth = ctx.createGain()
  const subG = ctx.createGain()

  sub.type = "sine"
  sub.frequency.setValueAtTime(92, t)
  sub.frequency.exponentialRampToValueAtTime(38, t + Math.max(0.06, dur * 0.85))

  am.type = "sine"
  am.frequency.setValueAtTime(18, t)
  am.frequency.linearRampToValueAtTime(9, t + dur)
  amDepth.gain.value = 0.14
  subG.gain.value = 0.54

  const envG = ctx.createGain()
  shapeGain(envG, t, peak * 0.76, dur, 0.008)

  am.connect(amDepth)
  amDepth.connect(subG.gain)
  sub.connect(subG)
  subG.connect(envG)
  envG.connect(out)
  if (wetOut) {
    const wg = ctx.createGain()
    wg.gain.value = 0.42
    envG.connect(wg)
    wg.connect(wetOut)
  }

  sub.start(t)
  am.start(t)
  sub.stop(t + dur + 0.04)
  am.stop(t + dur + 0.04)

  // Single atmospheric shockwave blast routed cleanly to dry + wet
  brownBurst(out, dur * 0.88, peak * 0.48, 760, 38, delay, 0.005, wetOut)
}

// Jet Fighter afterburner & supersonic sonic-boom sweep (massive realistic turbine thrust -> twin boom)
function jetBoom(
  out: AudioNode,
  fStart: number,
  fEnd: number,
  peak: number,
  dur: number,
  delay = 0,
  wetOut?: AudioNode,
) {
  const ctx = getCtx()
  const brown = getBrownNoiseBuf()
  const pink = getPinkNoiseBuf()
  if (!ctx || !brown || !pink) return
  const t = safeTime(ctx, ctx.currentTime + delay)

  const bSrc = ctx.createBufferSource()
  bSrc.buffer = brown
  bSrc.loop = dur > 2.8
  const bLp = ctx.createBiquadFilter()
  bLp.type = "lowpass"
  bLp.Q.value = 1.6
  bLp.frequency.setValueAtTime(safeFreq(fStart, 65), t)
  bLp.frequency.exponentialRampToValueAtTime(safeFreq(fEnd, 65), t + Math.max(0.04, dur * 0.78))
  const bG = ctx.createGain()
  shapeGain(bG, t, peak * 0.66, dur, Math.min(0.06, dur * 0.25))

  bSrc.connect(bLp)
  bLp.connect(bG)
  bG.connect(out)
  if (wetOut) {
    const wg = ctx.createGain()
    wg.gain.value = 0.44
    bG.connect(wg)
    wg.connect(wetOut)
  }

  // Turbine whistling Doppler air core (warm pink air, not shrill)
  const pSrc = ctx.createBufferSource()
  pSrc.buffer = pink
  pSrc.loop = dur > 2.8
  const pBp = ctx.createBiquadFilter()
  pBp.type = "bandpass"
  pBp.Q.value = 2.2
  pBp.frequency.setValueAtTime(safeFreq(fStart * 1.4, 90), t)
  pBp.frequency.exponentialRampToValueAtTime(safeFreq(fEnd * 1.5, 90), t + Math.max(0.04, dur * 0.8))
  const pG = ctx.createGain()
  shapeGain(pG, t, peak * 0.36, dur * 0.9, Math.min(0.05, dur * 0.22))

  pSrc.connect(pBp)
  pBp.connect(pG)
  pG.connect(out)
  if (wetOut) {
    const pwg = ctx.createGain()
    pwg.gain.value = 0.42
    pG.connect(pwg)
    pwg.connect(wetOut)
  }

  bSrc.start(t, Math.random() * 0.7)
  pSrc.start(t, Math.random() * 0.7)
  bSrc.stop(t + Math.min(dur + 0.05, 3.0))
  pSrc.stop(t + Math.min(dur + 0.05, 3.0))

  // Supersonic twin N-wave chest boom near climax
  const boomAt = delay + Math.max(0.04, dur * 0.42)
  thump(out, 118, peak * 0.66, 0.34, boomAt, 34)
  thump(out, 70, peak * 0.56, 0.48, boomAt + 0.055, 32)
}

// Damped resonant space-lock / clockwork chimes (lean 2-partial sine chimes for low CPU overhead)
function clockFreeze(out: AudioNode, count = 4, delay = 0, wetOut?: AudioNode) {
  const ctx = getCtx()
  if (!ctx) return
  for (let i = 0; i < count; i++) {
    const d = delay + i * 0.085
    const f = 980 - i * 85
    const t = safeTime(ctx, ctx.currentTime + d)
    ;[1, 2.756].forEach((r, idx) => {
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = "sine"
      osc.frequency.value = Math.min(12000, f * r)
      const peak = (0.14 - i * 0.012) / (idx * 1.6 + 1)
      const dur = 0.16 / Math.sqrt(r)
      shapeGain(g, t, peak, dur, 0.004)
      osc.connect(g)
      g.connect(out)
      if (wetOut && idx === 0) {
        const wg = ctx.createGain()
        wg.gain.value = 0.48
        g.connect(wg)
        wg.connect(wetOut)
      }
      osc.start(t)
      osc.stop(t + dur + 0.03)
    })
  }
}

// Grounded physical weapon/body Foley primitives (warm, punchy, ZERO clanging bell ring)
function bladeSlice(out: AudioNode, peak: number, dur: number, brightHz = 2100, delay = 0, wetOut?: AudioNode) {
  const ctx = getCtx()
  const buf = getNoiseBuf()
  if (!ctx || !buf) return
  const t = safeTime(ctx, ctx.currentTime + delay)
  const j = pj(0.08)

  const src = ctx.createBufferSource()
  src.buffer = buf
  src.playbackRate.value = 0.94 + Math.random() * 0.14

  const bp = ctx.createBiquadFilter()
  bp.type = "bandpass"
  bp.Q.value = 1.65
  bp.frequency.setValueAtTime(safeFreq(brightHz * 0.52 * j, 240), t)
  bp.frequency.exponentialRampToValueAtTime(Math.min(3400, safeFreq(brightHz * j, 280)), t + Math.max(0.015, dur * 0.42))
  bp.frequency.exponentialRampToValueAtTime(safeFreq(brightHz * 0.34 * j, 260), t + Math.max(0.025, dur))

  const g = ctx.createGain()
  shapeGain(g, t, peak, dur, Math.min(0.014, dur * 0.22))

  src.connect(bp)
  bp.connect(g)
  g.connect(out)
  if (wetOut) {
    const wg = ctx.createGain()
    wg.gain.value = 0.45
    g.connect(wg)
    wg.connect(wetOut)
  }
  src.start(t, Math.random() * 0.5)
  src.stop(t + dur + 0.035)
}

function fleshArmorHit(out: AudioNode, peak: number, weight = 1.0, delay = 0) {
  const ctx = getCtx()
  if (!ctx) return
  const t = safeTime(ctx, ctx.currentTime + delay)
  const j = pj(0.07)

  // Low chest/body punch
  const sub = ctx.createOscillator()
  const subG = ctx.createGain()
  sub.type = "sine"
  sub.frequency.setValueAtTime(safeFreq(148 * weight * j, 55), t)
  sub.frequency.exponentialRampToValueAtTime(safeFreq(42 * weight, 28), t + 0.095)
  shapeGain(subG, t, peak * 0.85, 0.115, 0.003)
  sub.connect(subG)
  subG.connect(out)
  sub.start(t)
  sub.stop(t + 0.135)

  // Warm muted armor/leather knock (triangle through lowpass, zero metallic ring)
  const knock = ctx.createOscillator()
  const knockLP = ctx.createBiquadFilter()
  const knockG = ctx.createGain()
  knock.type = "triangle"
  knock.frequency.setValueAtTime(safeFreq(245 * weight * j, 60), t)
  knock.frequency.exponentialRampToValueAtTime(68, t + 0.048)
  knockLP.type = "lowpass"
  knockLP.frequency.value = 920
  shapeGain(knockG, t, peak * 0.52, 0.055, 0.002)
  knock.connect(knockLP)
  knockLP.connect(knockG)
  knockG.connect(out)
  knock.start(t)
  knock.stop(t + 0.075)

  // Short crisp leather/cloth snap
  noiseBurst(out, 0.036, peak * 0.40, 2200, 320, delay, 0.002)
}

function woodShieldThud(out: AudioNode, peak: number, delay = 0) {
  const ctx = getCtx()
  if (!ctx) return
  const t = safeTime(ctx, ctx.currentTime + delay)
  const j = pj(0.06)

  const body = ctx.createOscillator()
  const lp = ctx.createBiquadFilter()
  const g = ctx.createGain()
  body.type = "triangle"
  body.frequency.setValueAtTime(safeFreq(205 * j, 60), t)
  body.frequency.exponentialRampToValueAtTime(62, t + 0.085)
  lp.type = "lowpass"
  lp.frequency.value = 980
  shapeGain(g, t, peak * 0.70, 0.10, 0.003)
  body.connect(lp)
  lp.connect(g)
  g.connect(out)
  body.start(t)
  body.stop(t + 0.125)

  noiseBurst(out, 0.04, peak * 0.34, 1550, 220, delay, 0.002)
}

function heartbeat(out: AudioNode, delay = 0) {
  thump(out, 62, 0.42, 0.13, delay, 32)
  thump(out, 48, 0.26, 0.18, delay + 0.11, 28)
  thump(out, 62, 0.34, 0.13, delay + 0.40, 32)
  thump(out, 48, 0.20, 0.18, delay + 0.51, 28)
}

// ─────────────────────────────────────────────────────────────────────────────
//  SFX CHANNEL ROUTING & COOLDOWN GUARD (Prevents 2x AI & AOE noise stacking)
// ─────────────────────────────────────────────────────────────────────────────
const SOUND_CHANNEL: Record<SoundName, SfxChannel> = {
  attack: "combat",
  attack_heavy: "combat",
  crit: "combat",
  bite: "combat",
  claw: "combat",
  bow: "combat",
  slash: "combat",
  cannon: "combat",
  skill: "combat",
  skill_dark: "combat",
  skill_fire: "combat",
  skill_ice: "combat",
  skill_lightning: "combat",
  skill_holy: "combat",
  boss_skill: "combat",
  raid_gong: "combat",
  heal: "combat",
  miss: "combat",
  death: "combat",
  death_boss: "combat",
  dot: "combat",
  dot_burn: "combat",
  dot_bleed: "combat",
  dot_poison: "combat",
  shield_block: "combat",
  shield_break: "combat",
  stun: "combat",
  freeze: "combat",
  boss_appear: "combat",
  buff: "combat",
  debuff: "combat",
  charge: "combat",
  ult_thunder: "combat",
  ult_eclipse: "combat",
  ult_ice: "combat",
  ult_dragon: "combat",
  ult_inferno: "combat",
  ult_fortress: "combat",
  ult_starfall: "combat",
  ult_divine: "combat",
  ult_railgun: "combat",
  ult_singularity: "combat",
  ult_blade: "combat",
  ult_naval: "combat",
  ult_tsunami: "combat",
  ult_nature: "combat",
  ult_plague: "combat",
  ult_reaper: "combat",
  ult_cosmic: "combat",
  ult_beast: "combat",
  ult_arrow: "combat",
  ult_sniper: "combat",
  ult_sanctuary: "combat",
  ult_prism: "combat",
  ult_shadow: "combat",
  ult_tempest: "combat",
  ult_axe: "combat",
  ui_click: "ui",
  victory: "ui",
  defeat: "ui",
  buy: "ui",
  coin: "ui",
  levelup: "ui",
  treasure: "ui",
  quest_complete: "ui",
  item_equip: "ui",
  summon: "ui",
  tavern_step: "ui",
  card_slide: "ui",
  card_place: "ui",
  gacha_meteor: "ui",
  gacha_burst: "ui",
  gacha_rare: "ui",
  dig_pickaxe: "ui",
  dig_found: "ui",
  dig_empty: "ui",
  event_notify: "ui",
}

const RAPID_HIT_SET = new Set<SoundName>([
  "attack", "attack_heavy", "crit", "bite", "claw", "bow", "slash",
  "shield_block", "dot", "dot_burn", "dot_bleed", "dot_poison",
])

const _lastSfxTime = new Map<SoundName, number>()
let _lastCombatHitTime = 0
let _burstWindowStart = 0
let _burstCount = 0
let _lastUltTime = 0
let _ultWindowStart = 0
let _ultBurstCount = 0

function getCooldownMs(name: SoundName, fastMode: boolean): number {
  if (name.startsWith("ult_")) return 240
  if (name === "ui_click") return 22
  if (name === "tavern_step") return 140
  if (name === "card_slide" || name === "card_place") return 80
  if (name === "boss_appear" || name === "victory" || name === "defeat" || name === "raid_gong") return 260
  if (name === "dot" || name === "dot_burn" || name === "dot_bleed" || name === "dot_poison" || name === "buff" || name === "debuff" || name === "heal" || name === "miss") {
    return fastMode ? 115 : 95
  }
  if (RAPID_HIT_SET.has(name)) {
    return fastMode ? 75 : 65
  }
  return fastMode ? 85 : 70
}

// ─────────────────────────────────────────────────────────────────────────────
//  SFX DEFINITIONS (Impactful Physical Weight, Zero Musical Instrument Notes)
// ─────────────────────────────────────────────────────────────────────────────
const SOUNDS: Record<SoundName, () => void> = {
  attack: () => {
    const b = makeSfxBus(0.74, 0); if (!b) return
    bladeSlice(b.dry, 0.36, 0.068, 1900)
    fleshArmorHit(b.dry, 0.72, 1.0, 0.018)
    thump(b.dry, 138 * pj(0.06), 0.56, 0.14, 0.018, 40)
  },
  attack_heavy: () => {
    const b = makeSfxBus(0.76, 0); if (!b) return
    swoosh(b.dry, 320, 1250, 0.42, 0.09)
    fleshArmorHit(b.dry, 0.78, 0.80, 0.04)
    thump(b.dry, 96 * pj(0.06), 0.68, 0.25, 0.04, 28)
    noiseBurst(b.dry, 0.08, 0.28, 1550, 120, 0.045)
  },
  crit: () => {
    const b = makeSfxBus(0.78, 0); if (!b) return
    bladeSlice(b.dry, 0.42, 0.056, 2350)
    fleshArmorHit(b.dry, 0.84, 0.85, 0.024)
    thump(b.dry, 165 * pj(0.05), 0.78, 0.23, 0.024, 30)
    noiseBurst(b.dry, 0.075, 0.58, 2400, 260, 0.026, 0.002)
  },
  skill: () => {
    const b = makeSfxBus(0.70, 0); if (!b) return
    swoosh(b.dry, 240, 1650, 0.48, 0.16)
    swoosh(b.dry, 1400, 380, 0.28, 0.16, 0.06)
    noiseBurst(b.dry, 0.12, 0.46, 2100, 180, 0.06, 0.006)
    thump(b.dry, 145, 0.64, 0.21, 0.06, 36)
  },
  skill_dark: () => {
    const b = makeSfxBus(0.68, 0); if (!b) return
    swoosh(b.dry, 780, 180, 0.36, 0.28, 0)
    noiseBurst(b.dry, 0.18, 0.44, 920, 85, 0.02, 0.015)
    thump(b.dry, 78, 0.64, 0.32, 0.02, 28)
    filteredStab(b.dry, 65.4, 0.18, 0.38, 0.02, 620, 140)
  },
  skill_fire: () => {
    const b = makeSfxBus(0.70, 0); if (!b) return
    swoosh(b.dry, 240, 1950, 0.48, 0.15)
    noiseBurst(b.dry, 0.07, 0.44, 2600, 520, 0.02)
    noiseBurst(b.dry, 0.20, 0.30, 1350, 110, 0.05, 0.015)
    thump(b.dry, 132, 0.64, 0.23, 0.05, 34)
  },
  skill_ice: () => {
    const b = makeSfxBus(0.70, 0); if (!b) return
    swoosh(b.dry, 2200, 540, 0.40, 0.15)
    noiseBurst(b.dry, 0.055, 0.50, 3800, 1100, 0.02, 0.002)
    noiseBurst(b.dry, 0.05, 0.32, 3200, 900, 0.065, 0.002)
    thump(b.dry, 115, 0.62, 0.21, 0.025, 34)
  },
  skill_lightning: () => {
    const b = makeSfxBus(0.72, 0); if (!b) return
    const ctx = b.ctx, t = ctx.currentTime
    const zap = ctx.createOscillator(), zG = ctx.createGain(), lp = ctx.createBiquadFilter()
    zap.type = "sawtooth"; lp.type = "lowpass"; lp.frequency.value = 1800
    zap.frequency.setValueAtTime(620, t); zap.frequency.exponentialRampToValueAtTime(110, t + 0.055)
    shapeGain(zG, t, 0.28, 0.06, 0.002)
    zap.connect(lp); lp.connect(zG); zG.connect(b.dry); zap.start(t); zap.stop(t + 0.075)
    noiseBurst(b.dry, 0.055, 0.62, 4200, 260, 0, 0.002)
    noiseBurst(b.dry, 0.16, 0.34, 1900, 100, 0.025, 0.005)
    thump(b.dry, 168, 0.66, 0.20, 0, 34)
  },
  skill_holy: () => {
    const b = makeSfxBus(0.68, 0); if (!b) return
    swoosh(b.dry, 320, 1650, 0.44, 0.18)
    noiseBurst(b.dry, 0.16, 0.34, 2400, 380, 0.03, 0.015)
    filteredStab(b.dry, 110, 0.18, 0.28, 0.02, 780, 200, [1, 1.498])
    thump(b.dry, 130, 0.62, 0.23, 0.03, 36)
  },
  heal: () => {
    const b = makeSfxBus(0.56, 0); if (!b) return
    swoosh(b.dry, 320, 980, 0.26, 0.20)
    const ctx = b.ctx, t = ctx.currentTime
    ;[0.02, 0.09].forEach((d, idx) => {
      const osc = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter()
      osc.type = "sine"; lp.type = "lowpass"; lp.frequency.value = 900
      osc.frequency.setValueAtTime(220 + idx * 60, t + d)
      osc.frequency.exponentialRampToValueAtTime(380 + idx * 70, t + d + 0.06)
      shapeGain(g, t + d, 0.14, 0.08, 0.008)
      osc.connect(lp); lp.connect(g); g.connect(b.dry); osc.start(t + d); osc.stop(t + d + 0.10)
    })
    thump(b.dry, 96, 0.24, 0.16, 0.02, 54)
  },
  miss: () => {
    const b = makeSfxBus(0.60, 0); if (!b) return
    swoosh(b.dry, 1400 * pj(0.08), 380, 0.34, 0.11)
  },
  death: () => {
    const b = makeSfxBus(0.58, 0); if (!b) return
    noiseBurst(b.dry, 0.09, 0.48, 1900, 90, 0)
    thump(b.dry, 105, 0.48, 0.28, 0, 34)
    thump(b.dry, 70, 0.44, 0.42, 0.14, 28)
    const ctx = b.ctx, t = ctx.currentTime
    const br = ctx.createOscillator(), bG = ctx.createGain()
    br.type = "sine"; br.frequency.setValueAtTime(125, t + 0.22); br.frequency.exponentialRampToValueAtTime(52, t + 0.85)
    shapeGain(bG, t + 0.22, 0.14, 0.72, 0.08)
    br.connect(bG); bG.connect(b.dry); br.start(t + 0.22); br.stop(t + 0.98)
  },
  death_boss: () => {
    const b = makeSfxBus(0.66, 0); if (!b) return
    heartbeat(b.dry, 0)
    noiseBurst(b.dry, 0.24, 0.68, 2800, 60, 0.36, 0.01)
    thump(b.dry, 125, 0.75, 0.55, 0.36, 30)
    thump(b.dry, 58, 0.58, 1.0, 0.42, 26)
    filteredStab(b.dry, 65.4, 0.26, 1.4, 0.44, 780, 140)
  },
  victory: () => {
    const b = makeSfxBus(0.56, 0.26); if (!b) return
    noiseBurst(b.dry, 0.08, 0.42, 3800, 180, 0)
    thump(b.dry, 140, 0.48, 0.24, 0)
    metalRing(b.dry, 920, 0.14, 0.75, 0.02)
    ;[
      [293.66, 0.08, 0.22],
      [369.99, 0.20, 0.22],
      [440.00, 0.32, 0.22],
      [587.33, 0.46, 0.75],
    ].forEach(([f, d, dur]) => {
      toneVoice(b.dry, "sawtooth", f, 0.16, dur + 0.22, d, 0.02, 2100)
      toneVoice(b.dry, "triangle", f * 0.5, 0.11, dur + 0.22, d, 0.02)
    })
    ;[293.66, 440.0, 587.33, 739.99].forEach((f, i) => {
      toneVoice(b.wet, "triangle", f, 0.14 / (i * 0.3 + 1), 1.4, 0.72, 0.05)
    })
    metalRing(b.wet, 1174.66, 0.15, 1.5, 0.72)
  },
  defeat: () => {
    const b = makeSfxBus(0.50, 0.28); if (!b) return
    heartbeat(b.dry, 0)
    ;[329.63, 293.66, 261.63, 220.0, 196.0, 164.81].forEach((f, i) => {
      toneVoice(b.dry, "triangle", f, 0.13, 0.68, 0.35 + i * 0.22, 0.04)
    })
    filteredStab(b.wet, 73.42, 0.22, 1.8, 1.35, 520, 140, [1, 1.189, 1.498])
  },
  buy: () => {
    const b = makeSfxBus(0.54, 0); if (!b) return
    ;[1568, 1975, 2349].forEach((f, i) => metalRing(b.dry, f, 0.12, 0.32, i * 0.045))
    thump(b.dry, 190, 0.18, 0.12, 0.01)
  },
  levelup: () => {
    const b = makeSfxBus(0.54, 0.26); if (!b) return
    swoosh(b.dry, 240, 4200, 0.30, 0.32, 0)
    ;[293.66, 369.99, 440.0, 587.33, 739.99].forEach((f, i) => {
      toneVoice(b.dry, i < 2 ? "triangle" : "sine", f, 0.15 / (i * 0.25 + 1), 0.80, 0.18 + i * 0.055, 0.02)
    })
    metalRing(b.wet, 1174.66, 0.16, 1.2, 0.36)
  },
  ui_click: () => {
    const b = makeSfxBus(0.76, 0.08, "ui"); if (!b) return
    const ctx = b.ctx, t = safeTime(ctx, ctx.currentTime, 0.0005)
    // Crisp high mechanical/crystal tick (1ms onset -> immediately snappy)
    const snap = ctx.createOscillator(), snapG = ctx.createGain()
    snap.type = "triangle"
    snap.frequency.setValueAtTime(1380, t)
    snap.frequency.exponentialRampToValueAtTime(440, t + 0.018)
    shapeGain(snapG, t, 0.42, 0.022, 0.001)
    snap.connect(snapG); snapG.connect(b.dry); snapG.connect(b.wet)
    snap.start(t); snap.stop(t + 0.032)

    // Warm tactile body thock
    const body = ctx.createOscillator(), bodyG = ctx.createGain()
    body.type = "sine"
    body.frequency.setValueAtTime(310, t)
    body.frequency.exponentialRampToValueAtTime(132, t + 0.022)
    shapeGain(bodyG, t, 0.34, 0.026, 0.001)
    body.connect(bodyG); bodyG.connect(b.dry)
    body.start(t); body.stop(t + 0.035)

    // Micro air transient for crisp press feel
    noiseBurst(b.dry, 0.009, 0.24, 3800, 1100, 0, 0.001)
  },
  dot: () => {
    const b = makeSfxBus(0.46, 0); if (!b) return
    noiseBurst(b.dry, 0.05, 0.24, 1800, 380, 0)
    thump(b.dry, 88, 0.24, 0.09)
  },
  dot_burn: () => {
    const b = makeSfxBus(0.50, 0); if (!b) return
    noiseBurst(b.dry, 0.055, 0.30, 2600, 680, 0)
    thump(b.dry, 130, 0.24, 0.08, 0.01)
  },
  dot_bleed: () => {
    const b = makeSfxBus(0.46, 0); if (!b) return
    noiseBurst(b.dry, 0.05, 0.26, 1200, 180, 0)
    thump(b.dry, 72, 0.28, 0.11)
  },
  dot_poison: () => {
    const b = makeSfxBus(0.44, 0); if (!b) return
    noiseBurst(b.dry, 0.06, 0.24, 1250, 240, 0)
    thump(b.dry, 84, 0.22, 0.10, 0.01)
  },
  shield_block: () => {
    const b = makeSfxBus(0.64, 0); if (!b) return
    woodShieldThud(b.dry, 0.72, 0)
    thump(b.dry, 165 * pj(0.05), 0.60, 0.16, 0, 46)
    noiseBurst(b.dry, 0.04, 0.38, 1350, 180, 0, 0.002)
  },
  shield_break: () => {
    const b = makeSfxBus(0.68, 0); if (!b) return
    noiseBurst(b.dry, 0.075, 0.56, 3000, 320, 0)
    noiseBurst(b.dry, 0.06, 0.32, 2200, 260, 0.03)
    thump(b.dry, 148, 0.64, 0.21, 0, 34)
  },
  stun: () => {
    const b = makeSfxBus(0.62, 0); if (!b) return
    fleshArmorHit(b.dry, 0.66, 0.84, 0)
    thump(b.dry, 112, 0.62, 0.25, 0.01, 30)
    noiseBurst(b.dry, 0.10, 0.20, 620, 90, 0.03)
  },
  freeze: () => {
    const b = makeSfxBus(0.62, 0); if (!b) return
    noiseBurst(b.dry, 0.05, 0.46, 3600, 950, 0)
    noiseBurst(b.dry, 0.04, 0.30, 2800, 750, 0.035)
    thump(b.dry, 96, 0.52, 0.18, 0.015, 32)
  },
  boss_appear: () => {
    const b = makeUltBus(0.92, 0.54); if (!b) return
    duckMusicForUlt(1.25)
    subDrop(b.dry, 130, 32, 0.92, 0.95, 0, b.wet)
    hakiPulse(b.dry, 0.82, 0.72, 0.06, b.wet)
    filteredStab(b.dry, 55.0, 0.44, 1.55, 0.18, 760, 160, [1, 1.498, 1.78], b.wet)
    heartbeat(b.dry, 0.48)
  },
  buff: () => {
    const b = makeSfxBus(0.56, 0); if (!b) return
    swoosh(b.dry, 200, 1450, 0.36, 0.16)
    thump(b.dry, 118, 0.42, 0.18, 0.03, 44)
  },
  debuff: () => {
    const b = makeSfxBus(0.56, 0); if (!b) return
    swoosh(b.dry, 1150, 190, 0.34, 0.16)
    thump(b.dry, 90, 0.44, 0.18, 0.02, 32)
  },
  charge: () => {
    const b = makeUltBus(0.86, 0.44); if (!b) return
    duckMusicForUlt(0.60)
    // Concise vacuum air-inhale + tight JoJo time-stop gravity bass drop + space-lock ticks (clears cleanly before Ult impact)
    pinkSwoosh(b.dry, 180, 1350, 0.44, 0.30, 0, 1.8, b.wet)
    subDrop(b.dry, 195, 36, 0.82, 0.30, 0.04, b.wet)
    clockFreeze(b.dry, 3, 0.02, b.wet)
  },
  treasure: () => {
    const b = makeSfxBus(0.52, 0.26); if (!b) return
    thump(b.dry, 130, 0.34, 0.18, 0.05)
    ;[1975, 1760, 2349, 2093, 2637].forEach((f, i) => metalRing(b.dry, f, 0.12, 0.48, 0.08 + i * 0.055))
    ;[523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      toneVoice(b.wet, "sine", f, 0.12 / (i * 0.3 + 1), 0.65, 0.14 + i * 0.045, 0.02)
    })
  },
  quest_complete: () => {
    const b = makeSfxBus(0.52, 0.26); if (!b) return
    ;[392.0, 523.25, 659.25, 783.99].forEach((f, i) => {
      toneVoice(b.dry, "triangle", f, 0.18, 0.42, i * 0.13, 0.02)
    })
    metalRing(b.wet, 1046.5, 0.18, 1.3, 0.40)
    thump(b.dry, 155, 0.32, 0.22, 0.40)
  },
  item_equip: () => {
    const b = makeSfxBus(0.54, 0); if (!b) return
    noiseBurst(b.dry, 0.035, 0.34, 3800, 1200, 0)
    toneVoice(b.dry, "triangle", 520, 0.13, 0.14, 0, 0.003)
    toneVoice(b.dry, "sine", 780, 0.11, 0.18, 0.025, 0.003)
    thump(b.dry, 165, 0.26, 0.12, 0.015)
  },
  summon: () => {
    const b = makeSfxBus(0.52, 0.30); if (!b) return
    swoosh(b.dry, 200, 3200, 0.36, 0.68, 0)
    ;[523.25, 659.25, 783.99, 987.77, 1318.5].forEach((f, i) => {
      metalRing(b.wet, f, 0.14, 1.0, 0.68 + i * 0.05)
    })
    thump(b.dry, 96, 0.62, 0.48, 0.68, 32)
    filteredStab(b.dry, 98.0, 0.20, 1.0, 0.68, 1200, 300)
  },
  // ── Combat Weapon / Beast / Boss SFX (Dry, Tight, Heavy Punch) ─────────────
  bite: () => {
    const b = makeSfxBus(0.74, 0); if (!b) return
    beastRoar(b.dry, 155 * pj(0.06), 62, 0.34, 0.14, 0, 350, 740)
    noiseBurst(b.dry, 0.038, 0.58, 2400, 360, 0.048, 0.002)
    fleshArmorHit(b.dry, 0.72, 0.94, 0.052)
  },
  claw: () => {
    const b = makeSfxBus(0.72, 0); if (!b) return
    ;[0, 0.044, 0.088].forEach((d, idx) => {
      bladeSlice(b.dry, 0.36, 0.058, 1950 + idx * 220, d)
      fleshArmorHit(b.dry, 0.48, 1.0, d + 0.012)
    })
  },
  bow: () => {
    const b = makeSfxBus(0.74, 0); if (!b) return
    const ctx = b.ctx, t = safeTime(ctx, ctx.currentTime)
    const j = pj(0.06)
    const tw = ctx.createOscillator(), twG = ctx.createGain(), lp = ctx.createBiquadFilter()
    tw.type = "triangle"; tw.frequency.setValueAtTime(safeFreq(210 * j), t); tw.frequency.exponentialRampToValueAtTime(88, t + 0.09)
    lp.type = "lowpass"; lp.frequency.value = 1350
    shapeGain(twG, t, 0.36, 0.11, 0.003)
    tw.connect(lp); lp.connect(twG); twG.connect(b.dry); tw.start(t); tw.stop(t + 0.13)
    swoosh(b.dry, 2100 * j, 780, 0.30, 0.085, 0.015)
    fleshArmorHit(b.dry, 0.68, 1.02, 0.072)
  },
  slash: () => {
    const b = makeSfxBus(0.74, 0); if (!b) return
    bladeSlice(b.dry, 0.40, 0.072, 2250)
    fleshArmorHit(b.dry, 0.72, 1.02, 0.02)
    thump(b.dry, 142 * pj(0.05), 0.56, 0.14, 0.02, 42)
  },
  cannon: () => {
    const b = makeSfxBus(0.68, 0); if (!b) return
    noiseBurst(b.dry, 0.16, 0.58, 1400, 62, 0, 0.004)
    thump(b.dry, 96, 0.66, 0.32, 0, 26)
    thump(b.dry, 52, 0.36, 0.40, 0.035, 24)
    swoosh(b.dry, 1050, 220, 0.22, 0.14, 0.04)
  },
  boss_skill: () => {
    const b = makeSfxBus(0.70, 0); if (!b) return
    thump(b.dry, 82, 0.68, 0.42, 0, 28)
    filteredStab(b.dry, 65.4, 0.24, 0.68, 0.03, 760, 180)
    swoosh(b.dry, 200, 1650, 0.34, 0.20, 0.02)
    noiseBurst(b.dry, 0.16, 0.44, 2100, 80, 0.05)
    beastRoar(b.dry, 145, 58, 0.26, 0.40, 0.04, 340, 720)
  },
  raid_gong: () => {
    const b = makeUltBus(0.92, 0.62); if (!b) return
    subDrop(b.dry, 120, 30, 0.90, 0.92, 0, b.wet)
    ;[196, 294, 392].forEach((f, i) => {
      toneVoice(b.dry, i === 0 ? "triangle" : "sine", f, 0.26 / (i * 0.45 + 1), 1.65, i * 0.015, 0.006)
      toneVoice(b.wet, "sine", f, 0.22 / (i * 0.4 + 1), 1.75, i * 0.015, 0.01)
    })
    brownBurst(b.dry, 0.32, 0.62, 1350, 48, 0, 0.004)
  },
  // ── Economy, Gacha, Excavation & Event SFX ────────────────────────────────
  coin: () => {
    const b = makeSfxBus(0.56, 0); if (!b) return
    ;[2200, 2850, 3420].forEach((f, i) => metalRing(b.dry, f, 0.12, 0.24, i * 0.048))
    thump(b.dry, 240, 0.14, 0.08, 0)
  },
  tavern_step: () => {
    const b = makeSfxBus(0.46, 0.08); if (!b) return
    const j = pj(0.08)
    thump(b.dry, 86 * j, 0.34, 0.12, 0, 34)
    brownBurst(b.dry, 0.085, 0.28, 380, 36, 0.004, 0.006, b.wet)
  },
  card_slide: () => {
    const b = makeSfxBus(0.52, 0.10); if (!b) return
    pinkSwoosh(b.dry, 950, 2350, 0.36, 0.18, 0, 1.8, b.wet)
    noiseBurst(b.dry, 0.14, 0.22, 3400, 950, 0.02, 0.012)
  },
  card_place: () => {
    const b = makeSfxBus(0.60, 0.14); if (!b) return
    woodShieldThud(b.dry, 0.48, 0)
    thump(b.dry, 132, 0.44, 0.13, 0, 42)
    noiseBurst(b.dry, 0.032, 0.36, 3600, 880, 0, 0.002)
    metalRing(b.wet, 1480, 0.05, 0.35, 0.015)
  },
  gacha_meteor: () => {
    const b = makeSfxBus(0.54, 0.24); if (!b) return
    const ctx = b.ctx, t = ctx.currentTime
    swoosh(b.dry, 240, 4200, 0.38, 0.56, 0)
    const gl = ctx.createOscillator(), gG = ctx.createGain()
    gl.type = "sine"; gl.frequency.setValueAtTime(220, t); gl.frequency.exponentialRampToValueAtTime(1180, t + 0.65)
    shapeGain(gG, t, 0.18, 0.68, 0.08)
    gl.connect(gG); gG.connect(b.wet); gl.start(t); gl.stop(t + 0.72)
    ;[660, 880, 1100].forEach((f, i) => metalRing(b.dry, f, 0.09, 0.6, 0.22 + i * 0.09))
  },
  gacha_burst: () => {
    const b = makeSfxBus(0.62, 0.24); if (!b) return
    thump(b.dry, 115, 0.72, 0.40, 0, 32)
    noiseBurst(b.dry, 0.16, 0.56, 5000, 140, 0)
    ;[523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => metalRing(b.wet, f, 0.14, 1.0, 0.03 + i * 0.04))
  },
  gacha_rare: () => {
    const b = makeSfxBus(0.54, 0.28); if (!b) return
    thump(b.dry, 98, 0.68, 0.45, 0, 30)
    ;[523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
      toneVoice(b.dry, i % 2 === 0 ? "triangle" : "sine", f, 0.15, 0.95, i * 0.065, 0.025)
    })
    metalRing(b.wet, 2093, 0.16, 1.3, 0.22)
  },
  dig_pickaxe: () => {
    const b = makeSfxBus(0.72, 0); if (!b) return
    metalRing(b.dry, 2750, 0.16, 0.18, 0)
    metalRing(b.dry, 1980, 0.12, 0.14, 0.015)
    noiseBurst(b.dry, 0.08, 0.54, 2500, 180, 0.01)
    thump(b.dry, 135, 0.44, 0.14, 0.005)
  },
  dig_found: () => {
    const b = makeSfxBus(0.56, 0.24); if (!b) return
    ;[587.33, 783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => {
      toneVoice(b.dry, "sine", f, 0.15, 0.62, i * 0.055, 0.02)
    })
    metalRing(b.wet, 1960, 0.15, 0.9, 0.10)
  },
  dig_empty: () => {
    const b = makeSfxBus(0.64, 0); if (!b) return
    thump(b.dry, 90, 0.38, 0.16, 0)
    noiseBurst(b.dry, 0.10, 0.36, 950, 90, 0.01)
  },
  event_notify: () => {
    const b = makeSfxBus(0.54, 0.22); if (!b) return
    ;[392.0, 493.88, 587.33, 783.99].forEach((f, i) => {
      toneVoice(b.dry, i === 0 ? "triangle" : "sine", f, 0.14, 0.72, i * 0.08, 0.025)
    })
    metalRing(b.wet, 1567.98, 0.13, 0.9, 0.18)
  },

  // ═══════════════════════════════════════════════════════════════════════════
  //  CINEMATIC THEATRE ULTIMATE SFX (Sub Drop, Haki Shockwave, Jet Sonic Boom, Arena Reverb)
  // ═══════════════════════════════════════════════════════════════════════════

  // 1. SÉT / BÃO TỐ — Gió xoáy tĩnh điện -> Cú sét đánh xé trời -> Sấm rền vọng cả đấu trường
  ult_thunder: () => {
    const b = makeUltBus(0.96, 0.62); if (!b) return
    duckMusicForUlt(1.30)
    pinkSwoosh(b.dry, 260, 1950, 0.58, 0.20, 0, 1.5)
    // Sharp natural thunderclap (single source routed to dry + wet arena reverb)
    brownBurst(b.dry, 0.14, 0.88, 2500, 75, 0.15, 0.002, b.wet)
    hakiPulse(b.dry, 0.88, 0.78, 0.15, b.wet)
    subDrop(b.dry, 165, 28, 0.92, 1.12, 0.16, b.wet)
    brownBurst(b.dry, 1.05, 0.74, 680, 34, 0.20, 0.025, b.wet)
  },

  // 2. THÚ / CẮN / CUỒNG NỘ — Tiếng GẦM uy hiếp đấu trường + 3 nhát CÀO nặng lực + VỒ ĐẬP Haki
  ult_beast: () => {
    const b = makeUltBus(0.96, 0.54); if (!b) return
    duckMusicForUlt(1.25)
    beastRoar(b.dry, 195, 46, 0.84, 0.58, 0, 360, 780, b.wet)
    subDrop(b.dry, 135, 30, 0.86, 0.48, 0, b.wet)
    ;[0.18, 0.26, 0.34].forEach((d, idx) => {
      bladeSlice(b.dry, 0.56, 0.078, 1550 + idx * 170, d)
      fleshArmorHit(b.dry, 0.78, 0.88, d + 0.01)
    })
    hakiPulse(b.dry, 0.90, 0.64, 0.42, b.wet)
    brownBurst(b.dry, 0.22, 0.78, 1550, 65, 0.42, 0.003)
  },

  // 3. SÓNG THẦN / HẢI TRIỀU — Thủy triều dâng + Tù và đại dương + Đại sóng ập xuống rung chuyển
  ult_tsunami: () => {
    const b = makeUltBus(0.95, 0.66); if (!b) return
    duckMusicForUlt(1.30)
    pinkSwoosh(b.dry, 95, 1150, 0.64, 0.36, 0, 1.1)
    filteredStab(b.dry, 61.74, 0.46, 0.76, 0.03, 520, 140, [1, 1.498], b.wet)
    subDrop(b.dry, 125, 28, 0.92, 0.86, 0.22, b.wet)
    pinkSwoosh(b.dry, 1550, 160, 0.68, 0.72, 0.24, 0.95)
    brownBurst(b.dry, 0.96, 0.78, 1250, 42, 0.24, 0.03, b.wet)
  },

  // 4. LONG TỘC / CỰ LONG — Rồng Gầm Trầm Hùng + Phun Hỏa Lực Phản Lực Nổ Tung
  ult_dragon: () => {
    const b = makeUltBus(0.96, 0.62); if (!b) return
    duckMusicForUlt(1.30)
    beastRoar(b.dry, 142, 38, 0.86, 0.80, 0, 290, 680, b.wet)
    subDrop(b.dry, 140, 28, 0.90, 0.68, 0.02, b.wet)
    jetBoom(b.dry, 180, 1650, 0.82, 0.64, 0.22, b.wet)
    hakiPulse(b.dry, 0.78, 0.56, 0.36, b.wet)
  },

  // 5. HỎA NGỤC / THIÊN THẠCH — Thiên thạch phản lực rít lao xuống -> Siêu nổ dung nham + Sóng xung kích
  ult_inferno: () => {
    const b = makeUltBus(0.96, 0.62); if (!b) return
    duckMusicForUlt(1.30)
    jetBoom(b.dry, 1650, 120, 0.86, 0.42, 0, b.wet)
    hakiPulse(b.dry, 0.92, 0.84, 0.21, b.wet)
    subDrop(b.dry, 155, 26, 0.94, 0.92, 0.22, b.wet)
    brownBurst(b.dry, 0.46, 0.84, 1750, 48, 0.22, 0.004, b.wet)
  },

  // 6. HỘ VỆ / PHÁO ĐÀI / ĐỊA CHẤN — Tù và chiến trận + Khiên khổng lồ giáng địa chấn Haki
  ult_fortress: () => {
    const b = makeUltBus(0.96, 0.58); if (!b) return
    duckMusicForUlt(1.25)
    filteredStab(b.dry, 87.31, 0.46, 0.72, 0, 640, 165, [1, 1.498], b.wet)
    hakiPulse(b.dry, 0.92, 0.72, 0.14, b.wet)
    subDrop(b.dry, 138, 28, 0.94, 0.82, 0.14, b.wet)
    fleshArmorHit(b.dry, 0.88, 0.70, 0.14)
    brownBurst(b.dry, 0.42, 0.74, 1050, 42, 0.15, 0.004)
  },

  // 7. HƯ VÔ / NHẬT THỰC — Hút chân không JoJo -> Ngưng đọng -> Vụ nổ vực thẳm
  ult_eclipse: () => {
    const b = makeUltBus(0.96, 0.66); if (!b) return
    duckMusicForUlt(1.30)
    filteredStab(b.dry, 65.4, 0.40, 0.98, 0, 640, 130)
    subDrop(b.dry, 185, 28, 0.88, 0.46, 0, b.wet)
    pinkSwoosh(b.dry, 1650, 135, 0.64, 0.24, 0.24, 1.8)
    hakiPulse(b.dry, 0.92, 0.88, 0.36, b.wet)
    subDrop(b.dry, 128, 26, 0.94, 0.92, 0.36, b.wet)
    brownBurst(b.dry, 0.38, 0.80, 1150, 40, 0.36, 0.004)
  },

  // 8. BĂNG GIÁ / KỶ BĂNG HÀ — Bão tuyết cuộn -> Trụ băng trồi lên -> Vỡ băng chấn động
  ult_ice: () => {
    const b = makeUltBus(0.95, 0.60); if (!b) return
    duckMusicForUlt(1.20)
    pinkSwoosh(b.dry, 1950, 360, 0.62, 0.32, 0, 1.3, b.wet)
    ;[0.08, 0.18, 0.28].forEach((d, idx) => {
      pinkSwoosh(b.dry, 2400 - idx * 220, 620, 0.56, 0.09, d, 2.2)
      thump(b.dry, 126 - idx * 12, 0.78, 0.22, d, 28)
    })
    hakiPulse(b.dry, 0.84, 0.64, 0.34, b.wet)
    brownBurst(b.dry, 0.28, 0.74, 2100, 140, 0.34, 0.003)
    subDrop(b.dry, 122, 30, 0.90, 0.65, 0.34, b.wet)
  },

  // 9. SAO BĂNG / BÃO TIỄN — 4 quả thiên thạch phản lực rít lao xuống nổ liên hoàn
  ult_starfall: () => {
    const b = makeUltBus(0.95, 0.58); if (!b) return
    duckMusicForUlt(1.25)
    ;[0.02, 0.16, 0.30, 0.44].forEach((d, i) => {
      pinkSwoosh(b.dry, 1850 - i * 160, 190, 0.62, 0.15, d, 1.5)
      thump(b.dry, 138 - i * 10, 0.88, 0.36, d + 0.09, 25)
      brownBurst(b.dry, 0.18, 0.74, 1750, 55, d + 0.09, 0.003, i === 3 ? undefined : b.wet)
      if (i === 3) hakiPulse(b.dry, 0.84, 0.62, d + 0.09, b.wet)
    })
  },

  // 10. THẦN THÁNH / ÁNH SÁNG — Đại hợp âm thánh uy nghiêm vọng đấu trường + Cú giáng thiên lôi
  ult_divine: () => {
    const b = makeUltBus(0.95, 0.68); if (!b) return
    duckMusicForUlt(1.30)
    pinkSwoosh(b.dry, 240, 1650, 0.60, 0.30, 0, 1.2)
    filteredStab(b.dry, 146.83, 0.44, 0.98, 0.05, 860, 210, [1, 1.498, 2], b.wet)
    hakiPulse(b.dry, 0.88, 0.72, 0.20, b.wet)
    subDrop(b.dry, 145, 30, 0.92, 0.82, 0.20, b.wet)
    brownBurst(b.dry, 0.30, 0.74, 1850, 90, 0.20, 0.005)
  },

  // 11. CYBER / RAILGUN — Khóa ngắm -> Nạp động cơ phản lực -> Siêu pháo thanh âm nổ vỡ không khí
  ult_railgun: () => {
    const b = makeUltBus(0.96, 0.56); if (!b) return
    duckMusicForUlt(1.25)
    ;[0, 0.065, 0.13].forEach((d) => {
      pinkSwoosh(b.dry, 1800, 680, 0.42, 0.04, d, 2.5)
      thump(b.dry, 220, 0.44, 0.05, d, 95)
    })
    const ctx = b.ctx, t = safeTime(ctx, ctx.currentTime + 0.08)
    const ch = ctx.createOscillator(), cG = ctx.createGain(), lp = ctx.createBiquadFilter()
    ch.type = "sawtooth"; lp.type = "lowpass"; lp.frequency.value = 1600
    ch.frequency.setValueAtTime(125, t); ch.frequency.exponentialRampToValueAtTime(1120, t + 0.24)
    shapeGain(cG, t, 0.38, 0.26, 0.04)
    ch.connect(lp); lp.connect(cG); cG.connect(b.dry); ch.start(t); ch.stop(t + 0.28)
    jetBoom(b.dry, 1950, 140, 0.90, 0.46, 0.30, b.wet)
    hakiPulse(b.dry, 0.86, 0.64, 0.31, b.wet)
  },

  // 12. THỜI KHÔNG / KỲ DỊ — Chuẩn JoJo "ZA WARUDO": Đồng hồ khóa nhịp -> Bass drop bẻ cong thời gian -> Nổ kỳ dị
  ult_singularity: () => {
    const b = makeUltBus(0.96, 0.68); if (!b) return
    duckMusicForUlt(1.30)
    clockFreeze(b.dry, 4, 0, b.wet)
    subDrop(b.dry, 360, 26, 0.94, 0.52, 0.20, b.wet)
    pinkSwoosh(b.dry, 1500, 110, 0.62, 0.24, 0.20, 2.0)
    hakiPulse(b.dry, 0.94, 0.86, 0.38, b.wet)
    subDrop(b.dry, 115, 24, 0.94, 0.88, 0.38, b.wet)
    brownBurst(b.dry, 0.40, 0.72, 1050, 40, 0.38, 0.01)
  },

  // 13. VẠN KIẾM / SÁT THỦ — Rút kiếm xé gió phản lực -> 6 nhát trảm đứt không khí -> Chấn động kết liễu
  ult_blade: () => {
    const b = makeUltBus(0.95, 0.52); if (!b) return
    duckMusicForUlt(1.20)
    pinkSwoosh(b.dry, 680, 2350, 0.60, 0.12, 0, 1.8)
    ;[0.10, 0.16, 0.22, 0.28, 0.34, 0.40].forEach((d, i) => {
      bladeSlice(b.dry, 0.54, 0.068, 1650 + i * 130, d, i % 2 === 0 ? b.wet : undefined)
      fleshArmorHit(b.dry, 0.68, 0.94, d + 0.01)
    })
    hakiPulse(b.dry, 0.88, 0.58, 0.45, b.wet)
    subDrop(b.dry, 138, 30, 0.90, 0.58, 0.45, b.wet)
  },

  // 14. HẢI CHIẾN / PHÁO HẠM — Còi tàu chiến trầm hùng + 4 loạt đại bác nổ vang mặt biển
  ult_naval: () => {
    const b = makeUltBus(0.96, 0.62); if (!b) return
    duckMusicForUlt(1.30)
    filteredStab(b.dry, 87.31, 0.48, 0.60, 0, 500, 190, [1, 1.498], b.wet)
    ;[0.18, 0.31, 0.44, 0.56].forEach((d, i) => {
      brownBurst(b.dry, 0.25, 0.80, 1350, 45, d, 0.004, b.wet)
      thump(b.dry, 108 - i * 6, 0.90, 0.46, d, 24)
      pinkSwoosh(b.dry, 1050, 180, 0.42, 0.16, d + 0.03, 1.5)
    })
  },

  // 15. TỰ NHIÊN / THẾ GIỚI THỤ — Bão lá rừng & Rễ cổ thụ trồi đập địa chấn
  ult_nature: () => {
    const b = makeUltBus(0.95, 0.58); if (!b) return
    duckMusicForUlt(1.20)
    pinkSwoosh(b.dry, 320, 1550, 0.58, 0.34, 0, 1.2)
    ;[0.08, 0.17, 0.26].forEach((d, idx) => {
      fleshArmorHit(b.dry, 0.72, 0.82 - idx * 0.05, d)
      brownBurst(b.dry, 0.10, 0.52, 1450, 130, d)
    })
    hakiPulse(b.dry, 0.86, 0.66, 0.31, b.wet)
    subDrop(b.dry, 118, 28, 0.90, 0.64, 0.31, b.wet)
  },

  // 16. DỊCH HẠCH / ĐỘC TỐ — Vạc độc sục sôi áp suất -> Vụ nổ khí độc trầm vang
  ult_plague: () => {
    const b = makeUltBus(0.95, 0.56); if (!b) return
    duckMusicForUlt(1.20)
    ;[0.02, 0.08, 0.14].forEach((d, i) => {
      const ctx = b.ctx, t = safeTime(ctx, ctx.currentTime + d)
      const osc = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter()
      osc.type = "sine"; lp.type = "lowpass"; lp.frequency.value = 460
      osc.frequency.setValueAtTime(106 + i * 22, t); osc.frequency.exponentialRampToValueAtTime(175 + i * 24, t + 0.07)
      shapeGain(g, t, 0.36, 0.12, 0.008)
      osc.connect(lp); lp.connect(g); g.connect(b.dry); osc.start(t); osc.stop(t + 0.15)
    })
    pinkSwoosh(b.dry, 280, 1450, 0.58, 0.24, 0.14, 1.4)
    brownBurst(b.dry, 0.55, 0.68, 1500, 120, 0.18, 0.02, b.wet)
    subDrop(b.dry, 115, 28, 0.90, 0.60, 0.19, b.wet)
  },

  // 17. TỬ THẦN / LIỄM HỒN — Lưỡi hái phản lực rít gió -> Hồn oan gào -> Bổ đứt không gian
  ult_reaper: () => {
    const b = makeUltBus(0.96, 0.60); if (!b) return
    duckMusicForUlt(1.25)
    jetBoom(b.dry, 1750, 180, 0.78, 0.28, 0.01, b.wet)
    beastRoar(b.dry, 210, 74, 0.52, 0.54, 0.10, 350, 760)
    fleshArmorHit(b.dry, 0.88, 0.78, 0.18)
    hakiPulse(b.dry, 0.90, 0.66, 0.18, b.wet)
    subDrop(b.dry, 120, 28, 0.92, 0.70, 0.18, b.wet)
  },

  // 18. VŨ TRỤ / TINH VÂN — Rạn nứt không gian -> Siêu tân tinh nổ tung sóng Haki
  ult_cosmic: () => {
    const b = makeUltBus(0.96, 0.68); if (!b) return
    duckMusicForUlt(1.30)
    pinkSwoosh(b.dry, 1450, 150, 0.60, 0.22, 0, 1.4)
    clockFreeze(b.dry, 2, 0.04, b.wet)
    hakiPulse(b.dry, 0.92, 0.84, 0.21, b.wet)
    subDrop(b.dry, 145, 26, 0.94, 0.94, 0.22, b.wet)
    filteredStab(b.dry, 73.42, 0.42, 0.88, 0.23, 740, 140, [1, 1.498], b.wet)
  },

  // 19. XẠ TIỄN / BÃO CUNG — Dây cung nặng rung uy lực -> Loạt tên siêu thanh xé gió -> Chấn động nổ
  ult_arrow: () => {
    const b = makeUltBus(0.95, 0.54); if (!b) return
    duckMusicForUlt(1.20)
    const ctx = b.ctx, t0 = safeTime(ctx, ctx.currentTime)
    const tw = ctx.createOscillator(), twG = ctx.createGain(), lp = ctx.createBiquadFilter()
    tw.type = "triangle"; tw.frequency.setValueAtTime(220, t0); tw.frequency.exponentialRampToValueAtTime(72, t0 + 0.15)
    lp.type = "lowpass"; lp.frequency.value = 1280
    shapeGain(twG, t0, 0.60, 0.17, 0.003)
    tw.connect(lp); lp.connect(twG); twG.connect(b.dry); tw.start(t0); tw.stop(t0 + 0.19)
    thump(b.dry, 122, 0.78, 0.26, 0, 32)
    ;[0.02, 0.11, 0.20, 0.29].forEach((d, i) => {
      pinkSwoosh(b.dry, 2100 - i * 160, 520, 0.56, 0.13, d, 1.4)
      fleshArmorHit(b.dry, 0.74, 0.96 - i * 0.04, d + 0.07)
    })
    hakiPulse(b.dry, 0.84, 0.52, 0.34, b.wet)
    brownBurst(b.dry, 0.18, 0.64, 1650, 95, 0.34, 0.003)
  },

  // 20. XẠ THỦ / BÁCH PHÁT — Khóa ngắm chuẩn -> Đại bác siêu thanh (Jet Boom + Armor Crack)
  ult_sniper: () => {
    const b = makeUltBus(0.96, 0.58); if (!b) return
    duckMusicForUlt(1.25)
    toneVoice(b.dry, "sine", 840, 0.22, 0.07, 0, 0.002)
    toneVoice(b.dry, "sine", 1120, 0.24, 0.08, 0.07, 0.002)
    jetBoom(b.dry, 2100, 190, 0.92, 0.36, 0.15, b.wet)
    hakiPulse(b.dry, 0.86, 0.58, 0.16, b.wet)
    ;[0.24, 0.34].forEach((d, idx) => {
      metalRing(b.wet, 1550 + idx * 320, 0.18, 0.26, d)
      fleshArmorHit(b.dry, 0.72, 0.94, d)
    })
  },

  // 21. THÁNH VỰC / HỒI PHỤC — Đại hợp âm thánh đường vang rền ấm áp + Làn gió uy nghi
  ult_sanctuary: () => {
    const b = makeUltBus(0.94, 0.70); if (!b) return
    duckMusicForUlt(1.30)
    pinkSwoosh(b.dry, 240, 1350, 0.52, 0.40, 0, 1.1)
    filteredStab(b.dry, 130.81, 0.44, 1.0, 0.04, 780, 220, [1, 1.498, 2], b.wet)
    ;[392.0, 523.25, 659.25, 783.99].forEach((f, i) => {
      toneVoice(b.wet, "triangle", f, 0.28 / (i * 0.22 + 1), 1.05, 0.05 + i * 0.055, 0.02)
    })
    metalRing(b.wet, 1046.5, 0.22, 1.35, 0.22)
    subDrop(b.dry, 118, 32, 0.84, 0.62, 0.14, b.wet)
  },

  // 22. LĂNG KÍNH / ẢO ẢNH — Chuỗi pha lê vang thánh đường + Vỡ không gian uy lực
  ult_prism: () => {
    const b = makeUltBus(0.94, 0.64); if (!b) return
    duckMusicForUlt(1.20)
    ;[820, 1080, 1320, 1620].forEach((f, i) => {
      metalRing(b.wet, f, 0.20, 0.56, i * 0.055)
    })
    pinkSwoosh(b.dry, 520, 2100, 0.56, 0.24, 0.10, 1.5)
    brownBurst(b.dry, 0.22, 0.76, 2200, 280, 0.25, 0.002)
    hakiPulse(b.dry, 0.82, 0.56, 0.25, b.wet)
    subDrop(b.dry, 132, 30, 0.88, 0.58, 0.25, b.wet)
  },

  // 23. ẢNH SÁT / ÁM SÁT — Lướt gió phản lực cực nhanh -> Song trảm xé không khí -> Bóng tối nổ khép
  ult_shadow: () => {
    const b = makeUltBus(0.95, 0.54); if (!b) return
    duckMusicForUlt(1.20)
    pinkSwoosh(b.dry, 1850, 190, 0.64, 0.16, 0, 1.5)
    bladeSlice(b.dry, 0.60, 0.072, 1950, 0.10)
    bladeSlice(b.dry, 0.64, 0.078, 2200, 0.19)
    fleshArmorHit(b.dry, 0.80, 0.90, 0.11)
    fleshArmorHit(b.dry, 0.88, 0.82, 0.20)
    hakiPulse(b.dry, 0.88, 0.60, 0.22, b.wet)
    subDrop(b.dry, 128, 28, 0.92, 0.62, 0.22, b.wet)
  },

  // 24. CUỒNG PHONG / LỐC XOÁY — Động cơ bão phản lực gào xoáy -> Sấm sét & Sóng xung kích
  ult_tempest: () => {
    const b = makeUltBus(0.96, 0.62); if (!b) return
    duckMusicForUlt(1.30)
    jetBoom(b.dry, 240, 1950, 0.82, 0.42, 0, b.wet)
    pinkSwoosh(b.dry, 1850, 250, 0.66, 0.40, 0.22, 1.1)
    brownBurst(b.dry, 0.78, 0.72, 1650, 75, 0.08, 0.025)
    hakiPulse(b.dry, 0.90, 0.68, 0.26, b.wet)
    subDrop(b.dry, 130, 28, 0.92, 0.72, 0.26, b.wet)
  },

  // 25. CHIẾN PHỦ / ĐẠI ĐAO BỔ ĐẤT — Vung rìu xé không khí -> Bổ nứt mặt đất uy lực Haki tuyệt đối
  ult_axe: () => {
    const b = makeUltBus(0.96, 0.60); if (!b) return
    duckMusicForUlt(1.30)
    pinkSwoosh(b.dry, 780, 150, 0.66, 0.19, 0, 1.3)
    bladeSlice(b.dry, 0.64, 0.105, 1480, 0.11)
    fleshArmorHit(b.dry, 0.92, 0.72, 0.14)
    hakiPulse(b.dry, 0.94, 0.76, 0.14, b.wet)
    subDrop(b.dry, 145, 26, 0.95, 0.82, 0.14, b.wet)
    brownBurst(b.dry, 0.36, 0.76, 1250, 48, 0.15, 0.004)
  },
}

// ═══════════════════════════════════════════════════════════════════════════════
//  UNIFIED MULTI-TRACK SOUNDTRACK COMPOSER v6
//  Mỗi soundtrack gồm 64 step (8 ô nhịp, lưới nốt móc đơn 8th-note),
//  có chord progression rõ ràng, melody, counter-arpeggio, bassline & drums.
// ═══════════════════════════════════════════════════════════════════════════════

type InstrumentKind = "harp" | "flute" | "celesta" | "lute" | "pizz" | "spiccato" | "bell" | "strings" | "brass" | "choir" | "bass"

interface Soundtrack {
  id: string
  title: string
  bpm: number
  steps: number // grid length
  stepsPerBeat?: 2 | 4 // 2 = 8th-note grid (default), 4 = 16th-note high-tension grid
  chordInst: InstrumentKind
  chordVol: number
  chords: Record<number, number[]> // step -> chord freqs
  leadInst: InstrumentKind
  leadVol: number
  lead: number[] // step -> freq (0 = rest)
  arpInst?: InstrumentKind
  arpVol?: number
  arp?: number[] // step -> freq (0 = rest)
  bassVol: number
  bass: number[] // step -> freq (0 = rest)
  drumVol: number
  kick: number[]   // 0..1
  snare: number[]  // 0..1
  hat: number[]    // 0=off, 1=closed, 2=open, 3=shaker/tamb
  timpani?: number[] // 0..1
  crashAt?: number[] // steps to trigger soft cymbal crash
}

// Note frequency helpers (clean equal-tempered Hz)
const N = {
  D2: 73.42, Eb2: 77.78, E2: 82.41, F2: 87.31, Fs2: 92.50, G2: 98.00, Ab2: 103.83, A2: 110.00, Bb2: 116.54, B2: 123.47,
  C3: 130.81, Cs3: 138.59, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.00, G3: 196.00,
  Ab3: 207.65, A3: 220.00, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00,
  Ab4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99,
  Ab5: 830.61, A5: 880.00, Bb5: 932.33, B5: 987.77,
  C6: 1046.50, Cs6: 1108.73, D6: 1174.66, E6: 1318.51,
}

// ── 1. LOBBY TRACK A: "Biên Niên Sử Aetheria" (F Major / D Minor — 94 BPM) ────
const TRACK_LOBBY_A: Soundtrack = {
  id: "lobby_chronicle",
  title: "Biên Niên Sử Aetheria",
  bpm: 94,
  steps: 64,
  chordInst: "strings",
  chordVol: 0.085,
  chords: {
    0:  [N.F3, N.A3, N.C4],
    8:  [N.C3, N.G3, N.E4],
    16: [N.D3, N.A3, N.F4],
    24: [N.Bb3, N.D4, N.F4],
    32: [N.G3, N.Bb3, N.D4],
    40: [N.D3, N.A3, N.F4],
    48: [N.Bb3, N.D4, N.F4],
    56: [N.C3, N.G3, N.E4],
  },
  leadInst: "flute",
  leadVol: 0.115,
  lead: [
    N.C5, 0, N.D5, N.E5,  N.F5, 0, N.C5, 0,
    N.G5, 0, N.E5, N.C5,  N.D5, 0, 0, 0,
    N.A4, 0, N.C5, N.D5,  N.F5, 0, N.E5, 0,
    N.D5, 0, N.C5, N.Bb4, N.C5, 0, 0, 0,
    N.D5, 0, N.E5, N.F5,  N.G5, 0, N.D5, 0,
    N.A5, 0, N.F5, N.D5,  N.E5, 0, N.F5, 0,
    N.G5, 0, N.F5, N.E5,  N.D5, 0, N.C5, N.D5,
    N.E5, 0, N.G5, 0,     N.C5, 0, 0, 0,
  ],
  arpInst: "harp",
  arpVol: 0.075,
  arp: [
    N.F4, N.A4, N.C5, N.A4, N.F4, N.C5, N.A4, N.C5,
    N.E4, N.G4, N.C5, N.G4, N.E4, N.C5, N.G4, N.C5,
    N.D4, N.F4, N.A4, N.F4, N.D4, N.A4, N.F4, N.A4,
    N.Bb3, N.D4, N.F4, N.D4, N.Bb3, N.F4, N.D4, N.F4,
    N.G4, N.Bb4, N.D5, N.Bb4, N.G4, N.D5, N.Bb4, N.D5,
    N.D4, N.F4, N.A4, N.F4, N.D4, N.A4, N.F4, N.A4,
    N.Bb3, N.D4, N.F4, N.D4, N.Bb3, N.F4, N.D4, N.F4,
    N.C4, N.E4, N.G4, N.E4, N.C4, N.G4, N.E4, N.G4,
  ],
  bassVol: 0.14,
  bass: [
    N.F2, 0, 0, N.F2, 0, 0, N.C3, 0,
    N.C3, 0, 0, N.G2, 0, 0, N.C3, 0,
    N.D3, 0, 0, N.A2, 0, 0, N.D3, 0,
    N.Bb2, 0, 0, N.F2, 0, 0, N.Bb2, 0,
    N.G2, 0, 0, N.D3, 0, 0, N.G2, 0,
    N.D3, 0, 0, N.A2, 0, 0, N.D3, 0,
    N.Bb2, 0, 0, N.F2, 0, 0, N.Bb2, 0,
    N.C3, 0, 0, N.G2, N.C3, 0, N.G2, 0,
  ],
  drumVol: 0.22,
  kick:  [0.7, 0, 0, 0, 0.35, 0, 0.55, 0,  0.7, 0, 0, 0, 0.35, 0, 0.5, 0],
  snare: [0, 0, 0, 0, 0.45, 0, 0, 0,       0, 0, 0, 0, 0.45, 0, 0, 0.25],
  hat:   [3, 0, 1, 0, 3, 0, 1, 1,          3, 0, 1, 0, 3, 0, 1, 0],
  crashAt: [0, 32],
}

// ── 2. LOBBY TRACK B: "Ánh Sao Thành Cổ" (G Major — 88 BPM) ───────────────────
const TRACK_LOBBY_B: Soundtrack = {
  id: "lobby_citadel",
  title: "Ánh Sao Thành Cổ",
  bpm: 88,
  steps: 64,
  chordInst: "strings",
  chordVol: 0.08,
  chords: {
    0:  [N.G3, N.B3, N.D4],
    8:  [N.D3, N.A3, N.Fs4],
    16: [N.E3, N.B3, N.G4],
    24: [N.C3, N.G3, N.E4],
    32: [N.A3, N.C4, N.E4],
    40: [N.E3, N.B3, N.G4],
    48: [N.C3, N.G3, N.E4],
    56: [N.D3, N.A3, N.Fs4],
  },
  leadInst: "celesta",
  leadVol: 0.115,
  lead: [
    N.D5, 0, N.G5, 0, N.Fs5, N.G5, N.D5, 0,
    N.A5, 0, N.Fs5, 0, N.D5, 0, 0, 0,
    N.B4, 0, N.E5, 0, N.D5, N.E5, N.B4, 0,
    N.G5, 0, N.E5, 0, N.C5, 0, 0, 0,
    N.E5, 0, N.A5, 0, N.G5, N.Fs5, N.E5, 0,
    N.B5, 0, N.G5, 0, N.E5, 0, 0, 0,
    N.G5, 0, N.E5, N.C5, N.D5, 0, N.G5, 0,
    N.Fs5, 0, N.D5, 0, N.A4, 0, 0, 0,
  ],
  arpInst: "lute",
  arpVol: 0.08,
  arp: [
    N.G3, N.D4, N.B4, N.D4, N.G3, N.D4, N.B4, N.D4,
    N.D4, N.A4, N.Fs5, N.A4, N.D4, N.A4, N.Fs5, N.A4,
    N.E3, N.B3, N.G4, N.B3, N.E3, N.B3, N.G4, N.B3,
    N.C4, N.G4, N.E5, N.G4, N.C4, N.G4, N.E5, N.G4,
    N.A3, N.E4, N.C5, N.E4, N.A3, N.E4, N.C5, N.E4,
    N.E3, N.B3, N.G4, N.B3, N.E3, N.B3, N.G4, N.B3,
    N.C4, N.G4, N.E5, N.G4, N.C4, N.G4, N.E5, N.G4,
    N.D4, N.A4, N.Fs5, N.A4, N.D4, N.A4, N.D5, 0,
  ],
  bassVol: 0.13,
  bass: [
    N.G2, 0, 0, N.D3, 0, 0, N.G2, 0,
    N.D3, 0, 0, N.A2, 0, 0, N.D3, 0,
    N.E2, 0, 0, N.B2, 0, 0, N.E3, 0,
    N.C3, 0, 0, N.G2, 0, 0, N.C3, 0,
    N.A2, 0, 0, N.E3, 0, 0, N.A2, 0,
    N.E2, 0, 0, N.B2, 0, 0, N.E3, 0,
    N.C3, 0, 0, N.G2, 0, 0, N.C3, 0,
    N.D3, 0, 0, N.A2, N.D3, 0, 0, 0,
  ],
  drumVol: 0.18,
  kick:  [0.6, 0, 0, 0, 0, 0, 0.45, 0,  0.6, 0, 0, 0, 0, 0, 0.45, 0],
  snare: [0, 0, 0, 0, 0.35, 0, 0, 0,    0, 0, 0, 0, 0.35, 0, 0, 0],
  hat:   [3, 0, 1, 0, 3, 0, 1, 0,       3, 0, 1, 0, 3, 0, 1, 3],
  crashAt: [0],
}

// ── 3. SANCTUARY: "Thánh Đường Triệu Hồi" (A Dorian — 82 BPM) ─────────────────
const TRACK_SANCTUARY: Soundtrack = {
  id: "sanctuary_astral",
  title: "Thánh Đường Triệu Hồi",
  bpm: 82,
  steps: 64,
  chordInst: "choir",
  chordVol: 0.085,
  chords: {
    0:  [N.A3, N.C4, N.E4, N.G4],
    8:  [N.F3, N.A3, N.C4, N.E4],
    16: [N.G3, N.B3, N.D4, N.Fs4],
    24: [N.E3, N.G3, N.B3, N.D4],
    32: [N.F3, N.A3, N.C4, N.E4],
    40: [N.G3, N.B3, N.D4],
    48: [N.A3, N.C4, N.E4],
    56: [N.E3, N.Ab3, N.B3, N.E4],
  },
  leadInst: "celesta",
  leadVol: 0.115,
  lead: [
    N.E5, 0, N.A5, 0, N.G5, 0, N.Fs5, 0,
    N.E5, 0, N.C5, 0, N.A4, 0, 0, 0,
    N.D5, 0, N.G5, 0, N.Fs5, 0, N.D5, 0,
    N.E5, 0, N.B4, 0, N.G4, 0, 0, 0,
    N.C5, 0, N.E5, 0, N.A5, 0, N.G5, 0,
    N.Fs5, 0, N.D5, 0, N.B4, 0, 0, 0,
    N.A4, 0, N.C5, N.E5, N.A5, 0, N.E5, 0,
    N.Ab5, 0, N.E5, 0, N.B4, 0, 0, 0,
  ],
  arpInst: "harp",
  arpVol: 0.08,
  arp: [
    N.A4, N.C5, N.E5, N.G5, N.E5, N.C5, N.A4, N.E5,
    N.F4, N.A4, N.C5, N.E5, N.C5, N.A4, N.F4, N.C5,
    N.G4, N.B4, N.D5, N.Fs5, N.D5, N.B4, N.G4, N.D5,
    N.E4, N.G4, N.B4, N.D5, N.B4, N.G4, N.E4, N.B4,
    N.F4, N.A4, N.C5, N.E5, N.C5, N.A4, N.F4, N.C5,
    N.G4, N.B4, N.D5, N.G5, N.D5, N.B4, N.G4, N.D5,
    N.A4, N.C5, N.E5, N.A5, N.E5, N.C5, N.A4, N.E5,
    N.E4, N.Ab4, N.B4, N.E5, N.B4, N.Ab4, N.E4, 0,
  ],
  bassVol: 0.12,
  bass: [
    N.A2, 0, 0, 0, N.E3, 0, 0, 0,
    N.F2, 0, 0, 0, N.C3, 0, 0, 0,
    N.G2, 0, 0, 0, N.D3, 0, 0, 0,
    N.E2, 0, 0, 0, N.B2, 0, 0, 0,
    N.F2, 0, 0, 0, N.C3, 0, 0, 0,
    N.G2, 0, 0, 0, N.D3, 0, 0, 0,
    N.A2, 0, 0, 0, N.E3, 0, 0, 0,
    N.E2, 0, 0, 0, N.B2, 0, 0, 0,
  ],
  drumVol: 0.14,
  kick:  [0.5, 0, 0, 0, 0, 0, 0, 0,  0.5, 0, 0, 0, 0, 0, 0.35, 0],
  snare: [0, 0, 0, 0, 0, 0, 0, 0,    0, 0, 0, 0, 0, 0, 0, 0],
  hat:   [3, 0, 0, 0, 1, 0, 0, 0,    3, 0, 0, 0, 1, 0, 3, 0],
  crashAt: [0],
}

// ── 4. TAVERN / BAZAAR: "Quán Trọ Hoàng Hôn" (G Mixolydian — 108 BPM) ────────
const TRACK_TAVERN: Soundtrack = {
  id: "tavern_bazaar",
  title: "Quán Trọ Hoàng Hôn",
  bpm: 108,
  steps: 64,
  chordInst: "lute",
  chordVol: 0.08,
  chords: {
    0:  [N.G3, N.B3, N.D4],
    8:  [N.F3, N.A3, N.C4],
    16: [N.C3, N.E3, N.G3],
    24: [N.G3, N.B3, N.D4],
    32: [N.D3, N.F3, N.A3],
    40: [N.F3, N.A3, N.C4],
    48: [N.C3, N.E3, N.G3],
    56: [N.D3, N.Fs3, N.A3],
  },
  leadInst: "flute",
  leadVol: 0.12,
  lead: [
    N.D5, N.E5, N.G5, 0, N.D5, 0, N.B4, 0,
    N.C5, N.D5, N.F5, 0, N.C5, 0, N.A4, 0,
    N.E5, N.G5, N.C5, 0, N.G4, N.A4, N.C5, 0,
    N.D5, 0, N.B4, N.A4, N.G4, 0, 0, 0,
    N.F5, N.E5, N.D5, 0, N.A4, 0, N.D5, 0,
    N.C5, N.D5, N.F5, 0, N.A5, 0, N.F5, 0,
    N.E5, N.D5, N.C5, 0, N.G4, N.C5, N.E5, 0,
    N.D5, 0, N.Fs5, 0, N.D5, 0, 0, 0,
  ],
  arpInst: "pizz",
  arpVol: 0.075,
  arp: [
    N.G4, 0, N.B4, N.D5, N.G4, 0, N.D5, N.B4,
    N.F4, 0, N.A4, N.C5, N.F4, 0, N.C5, N.A4,
    N.E4, 0, N.G4, N.C5, N.E4, 0, N.C5, N.G4,
    N.G4, 0, N.B4, N.D5, N.G4, 0, N.D5, 0,
    N.D4, 0, N.F4, N.A4, N.D4, 0, N.A4, N.F4,
    N.F4, 0, N.A4, N.C5, N.F4, 0, N.C5, N.A4,
    N.C4, 0, N.E4, N.G4, N.C4, 0, N.G4, N.E4,
    N.D4, 0, N.Fs4, N.A4, N.D4, 0, N.A4, 0,
  ],
  bassVol: 0.14,
  bass: [
    N.G2, 0, N.D3, 0, N.G2, 0, N.D3, 0,
    N.F2, 0, N.C3, 0, N.F2, 0, N.C3, 0,
    N.C3, 0, N.G2, 0, N.C3, 0, N.G2, 0,
    N.G2, 0, N.D3, 0, N.G2, N.A2, N.B2, 0,
    N.D3, 0, N.A2, 0, N.D3, 0, N.A2, 0,
    N.F2, 0, N.C3, 0, N.F2, 0, N.C3, 0,
    N.C3, 0, N.G2, 0, N.C3, 0, N.G2, 0,
    N.D3, 0, N.A2, 0, N.D3, 0, N.A2, 0,
  ],
  drumVol: 0.24,
  kick:  [0.75, 0, 0, 0.4, 0.65, 0, 0, 0,  0.75, 0, 0, 0.4, 0.65, 0, 0.45, 0],
  snare: [0, 0, 0.55, 0, 0, 0, 0.55, 0,    0, 0, 0.55, 0, 0, 0, 0.55, 0.3],
  hat:   [3, 1, 3, 1, 3, 1, 3, 1,          3, 1, 3, 1, 3, 1, 3, 2],
  crashAt: [0, 32],
}

// ── 5. TOWER / EXPEDITION: "Tháp Vô Tận" (C Minor — 114 BPM) ──────────────────
const TRACK_TOWER: Soundtrack = {
  id: "tower_ascent",
  title: "Tháp Vô Tận",
  bpm: 114,
  steps: 64,
  chordInst: "strings",
  chordVol: 0.085,
  chords: {
    0:  [N.C3, N.Eb3, N.G3],
    8:  [N.Ab2, N.Eb3, N.C4],
    16: [N.F3, N.Ab3, N.C4],
    24: [N.G3, N.B3, N.D4],
    32: [N.C3, N.Eb3, N.G3],
    40: [N.Bb2, N.F3, N.D4],
    48: [N.Ab2, N.Eb3, N.C4],
    56: [N.G3, N.B3, N.D4],
  },
  leadInst: "celesta",
  leadVol: 0.11,
  lead: [
    N.G5, 0, N.Eb5, 0, N.C5, 0, N.D5, N.Eb5,
    N.F5, 0, N.Eb5, 0, N.C5, 0, 0, 0,
    N.Ab5, 0, N.G5, 0, N.F5, 0, N.Eb5, 0,
    N.D5, 0, N.B4, 0, N.G4, 0, 0, 0,
    N.C5, 0, N.Eb5, N.G5, N.C6, 0, N.G5, 0,
    N.Bb5, 0, N.F5, 0, N.D5, 0, N.F5, 0,
    N.Eb5, 0, N.C5, 0, N.Ab4, 0, N.C5, 0,
    N.D5, 0, N.G5, 0, N.B4, 0, 0, 0,
  ],
  arpInst: "harp",
  arpVol: 0.085,
  arp: [
    N.C4, N.G4, N.Eb5, N.G4, N.C4, N.G4, N.Eb5, N.G4,
    N.Ab3, N.Eb4, N.C5, N.Eb4, N.Ab3, N.Eb4, N.C5, N.Eb4,
    N.F3, N.C4, N.Ab4, N.C4, N.F3, N.C4, N.Ab4, N.C4,
    N.G3, N.D4, N.B4, N.D4, N.G3, N.D4, N.B4, N.D4,
    N.C4, N.G4, N.Eb5, N.G4, N.C4, N.G4, N.Eb5, N.G4,
    N.Bb3, N.F4, N.D5, N.F4, N.Bb3, N.F4, N.D5, N.F4,
    N.Ab3, N.Eb4, N.C5, N.Eb4, N.Ab3, N.Eb4, N.C5, N.Eb4,
    N.G3, N.D4, N.B4, N.D4, N.G3, N.D4, N.G4, 0,
  ],
  bassVol: 0.145,
  bass: [
    N.C3, 0, N.C3, 0, N.G2, 0, N.C3, 0,
    N.Ab2, 0, N.Ab2, 0, N.Eb3, 0, N.Ab2, 0,
    N.F2, 0, N.F2, 0, N.C3, 0, N.F2, 0,
    N.G2, 0, N.G2, 0, N.D3, 0, N.G2, 0,
    N.C3, 0, N.C3, 0, N.G2, 0, N.C3, 0,
    N.Bb2, 0, N.Bb2, 0, N.F2, 0, N.Bb2, 0,
    N.Ab2, 0, N.Ab2, 0, N.Eb3, 0, N.Ab2, 0,
    N.G2, 0, N.G2, 0, N.D3, 0, N.G2, 0,
  ],
  drumVol: 0.25,
  kick:    [0.8, 0, 0, 0.35, 0.65, 0, 0.4, 0,  0.8, 0, 0, 0.35, 0.65, 0, 0.5, 0],
  snare:   [0, 0, 0.5, 0, 0, 0, 0.55, 0,      0, 0, 0.5, 0, 0, 0.35, 0.65, 0],
  hat:     [1, 0, 1, 1, 1, 0, 2, 0,           1, 0, 1, 1, 1, 0, 2, 1],
  timpani: [0.65, 0, 0, 0, 0, 0, 0, 0,        0.55, 0, 0, 0, 0.45, 0, 0.5, 0],
  crashAt: [0, 32],
}

// ── 6. BATTLE TRACK A: "Vây Hãm Nghẹt Thở" (E Phrygian — 132 BPM, 16th-note tension) ──
const TRACK_BATTLE_A: Soundtrack = {
  id: "battle_siege",
  title: "Vây Hãm Nghẹt Thở",
  bpm: 132,
  steps: 128,
  stepsPerBeat: 4,
  chordInst: "strings",
  chordVol: 0.085,
  chords: {
    0:   [N.E3, N.G3, N.B3],
    16:  [N.F3, N.A3, N.C4],     // Phrygian bII suspense
    32:  [N.D3, N.F3, N.A3],
    48:  [N.E3, N.G3, N.B3],
    56:  [N.F3, N.Ab3, N.D4],    // Half-bar diminished tension
    64:  [N.E3, N.G3, N.B3],
    80:  [N.F3, N.A3, N.C4],
    96:  [N.G3, N.Bb3, N.D4],
    112: [N.B2, N.Eb3, N.Fs3, N.A3], // Urgent V7 turnaround
  },
  leadInst: "brass",
  leadVol: 0.135,
  lead: [
    // Bar 1-2: Ominous stalking motif (E -> F half-step tension)
    N.E5, 0, 0, 0,   N.F5, 0, 0, 0,   N.E5, 0, N.B4, 0,  N.E5, 0, N.F5, 0,
    N.G5, 0, 0, 0,   N.F5, 0, N.E5, 0, N.D5, 0, 0, 0,    0, 0, 0, 0,
    // Bar 3-4: Urgent rising stabs
    N.D5, 0, N.F5, 0, N.A5, 0, 0, 0,  N.G5, 0, N.F5, 0,  N.E5, 0, 0, 0,
    N.F5, 0, N.E5, 0, N.D5, 0, N.B4, 0, N.E5, 0, 0, 0,   0, 0, N.B4, 0,
    // Bar 5-6: High-tension surge
    N.E5, 0, N.G5, 0, N.B5, 0, 0, 0,  N.A5, 0, N.G5, 0,  N.F5, 0, 0, 0,
    N.F5, 0, N.A5, 0, N.C6, 0, 0, 0,  N.B5, 0, N.A5, 0,  N.G5, 0, N.F5, 0,
    // Bar 7-8: Breathless climax & turnaround
    N.G5, 0, N.Bb5, 0, N.D6, 0, 0, 0, N.C6, 0, N.Bb5, 0, N.A5, 0, N.G5, 0,
    N.Fs5, 0, N.Eb5, 0, N.B4, 0, N.Fs5, 0, N.Eb5, 0, 0, 0, 0, 0, 0, 0,
  ],
  arpInst: "spiccato",
  arpVol: 0.09,
  arp: [
    // Relentless 16th-note spiccato string ostinato
    N.E4, N.E4, N.B4, N.E4, N.E4, N.B4, N.E4, N.G4, N.E4, N.E4, N.B4, N.E4, N.E4, N.G4, N.B4, N.E4,
    N.F4, N.F4, N.C5, N.F4, N.F4, N.C5, N.F4, N.A4, N.F4, N.F4, N.C5, N.F4, N.F4, N.A4, N.C5, N.F4,
    N.D4, N.D4, N.A4, N.D4, N.D4, N.A4, N.D4, N.F4, N.D4, N.D4, N.A4, N.D4, N.D4, N.F4, N.A4, N.D4,
    N.E4, N.E4, N.B4, N.E4, N.E4, N.B4, N.G4, N.E4, N.F4, N.F4, N.Ab4, N.D5, N.F4, N.Ab4, N.D5, 0,
    N.E4, N.E4, N.B4, N.E4, N.G4, N.B4, N.E5, N.B4, N.E4, N.E4, N.B4, N.E4, N.G4, N.B4, N.E5, N.B4,
    N.F4, N.F4, N.C5, N.F4, N.A4, N.C5, N.F5, N.C5, N.F4, N.F4, N.C5, N.F4, N.A4, N.C5, N.F5, N.C5,
    N.G4, N.G4, N.D5, N.G4, N.Bb4, N.D5, N.G5, N.D5, N.G4, N.G4, N.D5, N.G4, N.Bb4, N.D5, N.G5, N.D5,
    N.B3, N.Eb4, N.Fs4, N.B4, N.Eb5, N.Fs5, N.B4, N.Eb5, N.Fs5, N.B4, N.Eb5, N.Fs5, N.A5, 0, 0, 0,
  ],
  bassVol: 0.17,
  bass: [
    N.E2, 0, N.E2, 0, N.E2, 0, N.B2, 0, N.E2, 0, N.E2, 0, N.G2, 0, N.F2, 0,
    N.F2, 0, N.F2, 0, N.F2, 0, N.C3, 0, N.F2, 0, N.F2, 0, N.A2, 0, N.G2, 0,
    N.D2, 0, N.D2, 0, N.D2, 0, N.A2, 0, N.D2, 0, N.D2, 0, N.F2, 0, N.D2, 0,
    N.E2, 0, N.E2, 0, N.E2, 0, N.B2, 0, N.F2, 0, N.F2, 0, N.Ab2, 0, N.D3, 0,
    N.E2, N.E2, 0, N.E2, N.E2, 0, N.B2, N.E2, N.E2, N.E2, 0, N.E2, N.G2, 0, N.B2, 0,
    N.F2, N.F2, 0, N.F2, N.F2, 0, N.C3, N.F2, N.F2, N.F2, 0, N.F2, N.A2, 0, N.C3, 0,
    N.G2, N.G2, 0, N.G2, N.G2, 0, N.D3, N.G2, N.G2, N.G2, 0, N.G2, N.Bb2, 0, N.D3, 0,
    N.B2, 0, N.B2, 0, N.Fs2, 0, N.B2, 0, N.B2, N.B2, 0, N.B2, N.Eb3, 0, N.Fs3, 0,
  ],
  drumVol: 0.36,
  // 16-step per bar heartbeat double-kick & tight war snare
  kick:    [1.0, 0, 0, 0.72, 0, 0, 0.85, 0, 1.0, 0, 0, 0.72, 0.55, 0, 0.88, 0],
  snare:   [0, 0, 0, 0, 0.86, 0, 0, 0.32,   0, 0, 0.4, 0, 0.90, 0, 0.38, 0.52],
  hat:     [1, 1, 1, 1, 1, 1, 2, 1,         1, 1, 1, 1, 1, 1, 2, 1],
  timpani: [0.8, 0, 0, 0, 0, 0, 0, 0,       0.65, 0, 0, 0, 0, 0, 0.75, 0],
  crashAt: [0, 64],
}

// ── 7. BATTLE TRACK B: "Lưỡi Kiếm Sinh Tử" (C Minor Chromatic — 138 BPM, 16th-note chase) ──
const TRACK_BATTLE_B: Soundtrack = {
  id: "battle_chase",
  title: "Lưỡi Kiếm Sinh Tử",
  bpm: 138,
  steps: 128,
  stepsPerBeat: 4,
  chordInst: "strings",
  chordVol: 0.085,
  chords: {
    0:   [N.C3, N.Eb3, N.G3],
    16:  [N.Ab2, N.Eb3, N.C4],
    32:  [N.Fs2, N.C3, N.Eb3, N.A3], // Tritone diminished tension!
    48:  [N.G2, N.D3, N.B3],
    64:  [N.C3, N.Eb3, N.G3],
    80:  [N.F3, N.Ab3, N.C4],
    96:  [N.Ab2, N.Eb3, N.C4],
    112: [N.G2, N.D3, N.B3],
  },
  leadInst: "bell",
  leadVol: 0.13,
  lead: [
    // Sharp suspenseful chimes + chromatic descent
    N.C5, 0, N.G5, 0,  N.Fs5, 0, N.G5, 0,  N.Eb5, 0, 0, 0,  N.D5, 0, N.Eb5, 0,
    N.Ab5, 0, 0, 0,    N.G5, 0, N.Eb5, 0,  N.C5, 0, 0, 0,   0, 0, N.G4, 0,
    N.Fs5, 0, N.A5, 0, N.C6, 0, 0, 0,      N.Eb5, 0, N.Fs5, 0, N.A5, 0, 0, 0,
    N.G5, 0, 0, 0,     N.F5, 0, N.D5, 0,   N.B4, 0, 0, 0,   N.G4, 0, N.B4, 0,
    N.C6, 0, N.B5, 0,  N.C6, 0, N.G5, 0,   N.Eb5, 0, N.G5, 0, N.C6, 0, 0, 0,
    N.F5, 0, N.Ab5, 0, N.C6, 0, N.Ab5, 0,  N.F5, 0, 0, 0,   N.D5, 0, 0, 0,
    N.Eb5, 0, N.G5, 0, N.C6, 0, N.Ab5, 0,  N.G5, 0, N.Eb5, 0, N.C5, 0, 0, 0,
    N.B5, 0, N.G5, 0,  N.D5, 0, N.B4, 0,   N.G5, 0, 0, 0,   0, 0, 0, 0,
  ],
  arpInst: "spiccato",
  arpVol: 0.09,
  arp: [
    N.C4, N.Eb4, N.G4, N.Eb4, N.C4, N.G4, N.Fs4, N.G4, N.C4, N.Eb4, N.G4, N.Eb4, N.C5, N.B4, N.G4, N.Eb4,
    N.Ab3, N.C4, N.Eb4, N.C4, N.Ab3, N.Eb4, N.D4, N.Eb4, N.Ab3, N.C4, N.Eb4, N.C4, N.Ab4, N.G4, N.Eb4, N.C4,
    N.Fs3, N.A3, N.C4, N.A3, N.Eb4, N.C4, N.A3, N.Fs3, N.Fs3, N.A3, N.C4, N.Eb4, N.Fs4, N.A4, N.C5, N.Eb5,
    N.G3, N.B3, N.D4, N.B3, N.G3, N.D4, N.F4, N.D4, N.G3, N.B3, N.D4, N.G4, N.B4, N.G4, N.D4, 0,
    N.C4, N.Eb4, N.G4, N.C5, N.Eb5, N.C5, N.G4, N.Eb4, N.C4, N.Eb4, N.G4, N.C5, N.Eb5, N.C5, N.G4, N.Eb4,
    N.F4, N.Ab4, N.C5, N.Ab4, N.F4, N.C5, N.Ab4, N.F4, N.F4, N.Ab4, N.C5, N.Ab4, N.D5, N.C5, N.Ab4, N.F4,
    N.Ab3, N.C4, N.Eb4, N.Ab4, N.C5, N.Ab4, N.Eb4, N.C4, N.Ab3, N.C4, N.Eb4, N.Ab4, N.C5, N.Ab4, N.Eb4, N.C4,
    N.G3, N.B3, N.D4, N.G4, N.B4, N.G4, N.D4, N.B3, N.G4, N.B4, N.D5, N.G5, N.F5, N.D5, N.B4, 0,
  ],
  bassVol: 0.165,
  bass: [
    N.C3, N.C3, 0, N.C3, N.G2, 0, N.C3, 0, N.C3, N.C3, 0, N.Eb3, N.G2, 0, N.B2, 0,
    N.Ab2, N.Ab2, 0, N.Ab2, N.Eb2, 0, N.Ab2, 0, N.Ab2, N.Ab2, 0, N.C3, N.Eb2, 0, N.Ab2, 0,
    N.Fs2, N.Fs2, 0, N.Fs2, N.C3, 0, N.Fs2, 0, N.Fs2, N.Fs2, 0, N.A2, N.C3, 0, N.Eb3, 0,
    N.G2, N.G2, 0, N.G2, N.D3, 0, N.G2, 0, N.G2, 0, N.A2, 0, N.B2, 0, N.G2, 0,
    N.C3, N.C3, 0, N.C3, N.G2, 0, N.C3, 0, N.C3, N.C3, 0, N.Eb3, N.G2, 0, N.C3, 0,
    N.F2, N.F2, 0, N.F2, N.C3, 0, N.F2, 0, N.F2, N.F2, 0, N.Ab2, N.C3, 0, N.F2, 0,
    N.Ab2, N.Ab2, 0, N.Ab2, N.Eb2, 0, N.Ab2, 0, N.Ab2, N.Ab2, 0, N.C3, N.Eb2, 0, N.Ab2, 0,
    N.G2, N.G2, 0, N.G2, N.D3, 0, N.G2, 0, N.G2, N.G2, N.D3, N.G2, N.B2, 0, N.D3, 0,
  ],
  drumVol: 0.36,
  kick:    [1.0, 0, 0.45, 0, 0, 0.78, 0, 0.5, 1.0, 0, 0.45, 0, 0.65, 0, 0.85, 0.35],
  snare:   [0, 0, 0, 0, 0.88, 0, 0.35, 0,    0, 0, 0, 0.45, 0.90, 0, 0.45, 0.58],
  hat:     [1, 1, 1, 1, 2, 1, 1, 1,          1, 1, 1, 1, 2, 1, 2, 1],
  timpani: [0.75, 0, 0, 0, 0, 0, 0, 0,       0.75, 0, 0, 0, 0.6, 0, 0.8, 0],
  crashAt: [0, 32, 64, 96],
}

// ── 8. BOSS TRACK A: "Cơn Ác Mộng Hắc Ám" (D Phrygian Dominant — 144 BPM, 16th-note dread) ──
const TRACK_BOSS_A: Soundtrack = {
  id: "boss_nightmare",
  title: "Cơn Ác Mộng Hắc Ám",
  bpm: 144,
  steps: 128,
  stepsPerBeat: 4,
  chordInst: "choir",
  chordVol: 0.11,
  chords: {
    0:   [N.D3, N.F3, N.A3, N.D4],
    16:  [N.Eb3, N.G3, N.Bb3, N.Eb4], // Neapolitan dread!
    32:  [N.Cs3, N.E3, N.G3, N.Bb3],  // Diminished 7th doom
    48:  [N.A2, N.E3, N.A3, N.Cs4],
    64:  [N.D3, N.F3, N.A3, N.D4],
    80:  [N.G2, N.D3, N.G3, N.Bb3],
    96:  [N.Eb3, N.G3, N.Bb3, N.D4],
    112: [N.A2, N.E3, N.A3, N.Cs4],
  },
  leadInst: "bell",
  leadVol: 0.14,
  lead: [
    // Haunting doom bell tolling over dark choir & racing strings
    N.D5, 0, 0, 0,    N.Eb5, 0, 0, 0,   N.D5, 0, N.A4, 0,   N.F5, 0, 0, 0,
    N.Eb5, 0, 0, 0,   N.G5, 0, 0, 0,    N.Bb5, 0, N.G5, 0,  N.Eb5, 0, 0, 0,
    N.E5, 0, N.G5, 0, N.Bb5, 0, 0, 0,   N.Cs6, 0, N.Bb5, 0, N.G5, 0, N.E5, 0,
    N.A5, 0, 0, 0,    N.G5, 0, N.E5, 0, N.Cs5, 0, 0, 0,    N.A4, 0, 0, 0,
    N.D6, 0, 0, 0,    N.Cs6, 0, N.D6, 0, N.A5, 0, N.F5, 0, N.D5, 0, 0, 0,
    N.G5, 0, N.Bb5, 0, N.D6, 0, 0, 0,   N.C6, 0, N.Bb5, 0,  N.G5, 0, 0, 0,
    N.Eb5, 0, N.G5, 0, N.Bb5, 0, N.D6, 0, N.Bb5, 0, N.G5, 0, N.Eb5, 0, 0, 0,
    N.Cs5, 0, N.E5, 0, N.A5, 0, 0, 0,   N.Cs6, 0, 0, 0,    N.A5, 0, 0, 0,
  ],
  arpInst: "spiccato",
  arpVol: 0.095,
  arp: [
    N.D4, N.D4, N.A4, N.D4, N.F4, N.A4, N.D5, N.A4, N.D4, N.D4, N.A4, N.D4, N.F4, N.A4, N.D5, N.A4,
    N.Eb4, N.Eb4, N.Bb4, N.Eb4, N.G4, N.Bb4, N.Eb5, N.Bb4, N.Eb4, N.Eb4, N.Bb4, N.Eb4, N.G4, N.Bb4, N.Eb5, N.Bb4,
    N.Cs4, N.E4, N.G4, N.Bb4, N.Cs5, N.Bb4, N.G4, N.E4, N.Cs4, N.E4, N.G4, N.Bb4, N.Cs5, N.Bb4, N.G4, N.E4,
    N.A3, N.Cs4, N.E4, N.A4, N.Cs5, N.A4, N.E4, N.Cs4, N.A3, N.Cs4, N.E4, N.A4, N.Cs5, N.E5, N.A5, 0,
    N.D4, N.F4, N.A4, N.D5, N.F5, N.D5, N.A4, N.F4, N.D4, N.F4, N.A4, N.D5, N.F5, N.D5, N.A4, N.F4,
    N.G4, N.Bb4, N.D5, N.G5, N.D5, N.Bb4, N.G4, N.D4, N.G4, N.Bb4, N.D5, N.G5, N.D5, N.Bb4, N.G4, N.D4,
    N.Eb4, N.G4, N.Bb4, N.Eb5, N.Bb4, N.G4, N.Eb4, N.Bb3, N.Eb4, N.G4, N.Bb4, N.Eb5, N.Bb4, N.G4, N.Eb4, N.Bb3,
    N.A3, N.Cs4, N.E4, N.A4, N.Cs5, N.E5, N.A5, N.E5, N.Cs5, N.A4, N.E4, N.Cs4, N.A4, N.Cs5, N.E5, 0,
  ],
  bassVol: 0.18,
  bass: [
    N.D2, N.D2, 0, N.D2, N.D2, 0, N.A2, N.D2, N.D2, N.D2, 0, N.D2, N.F2, 0, N.A2, 0,
    N.Eb2, N.Eb2, 0, N.Eb2, N.Eb2, 0, N.Bb2, N.Eb2, N.Eb2, N.Eb2, 0, N.Eb2, N.G2, 0, N.Bb2, 0,
    N.Cs3, N.Cs3, 0, N.Cs3, N.G2, 0, N.Bb2, 0, N.Cs3, N.Cs3, 0, N.E2, N.G2, 0, N.Bb2, 0,
    N.A2, N.A2, 0, N.A2, N.E3, 0, N.A2, 0, N.A2, 0, N.Cs3, 0, N.E3, 0, N.A2, 0,
    N.D2, N.D2, 0, N.D2, N.A2, 0, N.D2, 0, N.D2, N.D2, 0, N.F2, N.A2, 0, N.D3, 0,
    N.G2, N.G2, 0, N.G2, N.D3, 0, N.G2, 0, N.G2, N.G2, 0, N.Bb2, N.D3, 0, N.G2, 0,
    N.Eb2, N.Eb2, 0, N.Eb2, N.Bb2, 0, N.Eb2, 0, N.Eb2, N.Eb2, 0, N.G2, N.Bb2, 0, N.Eb3, 0,
    N.A2, N.A2, 0, N.A2, N.E3, 0, N.A2, 0, N.A2, N.Cs3, N.E3, N.A2, N.Cs3, 0, N.E3, 0,
  ],
  drumVol: 0.38,
  kick:    [1.0, 0, 0, 0.78, 0, 0, 0.90, 0, 1.0, 0, 0.5, 0.78, 0, 0.55, 0.92, 0.4],
  snare:   [0, 0, 0, 0, 0.92, 0, 0, 0.35,   0, 0, 0, 0.4, 0.94, 0, 0.55, 0.65],
  hat:     [1, 1, 1, 1, 2, 1, 1, 1,         1, 1, 1, 1, 2, 1, 2, 1],
  timpani: [0.92, 0, 0, 0, 0, 0, 0.7, 0,    0.92, 0, 0, 0, 0.75, 0, 0.88, 0],
  crashAt: [0, 32, 64, 96],
}

// ── 9. BOSS TRACK B / RAID: "Khúc Ca Tận Thế" (F# Phrygian — 150 BPM, max suspense & intensity) ──
const TRACK_BOSS_B: Soundtrack = {
  id: "boss_apocalypse",
  title: "Khúc Ca Tận Thế",
  bpm: 150,
  steps: 128,
  stepsPerBeat: 4,
  chordInst: "choir",
  chordVol: 0.11,
  chords: {
    0:   [N.Fs3, N.A3, N.Cs4],
    16:  [N.G3, N.B3, N.D4],      // Phrygian bII clash!
    32:  [N.E3, N.G3, N.B3],
    48:  [N.Cs3, N.Ab3, N.F4],    // Dominant V dread
    64:  [N.Fs3, N.A3, N.Cs4],
    80:  [N.B2, N.Fs3, N.D4],
    96:  [N.G3, N.B3, N.D4],
    112: [N.Cs3, N.Ab3, N.F4],
  },
  leadInst: "brass",
  leadVol: 0.14,
  lead: [
    N.Fs5, 0, 0, 0,    N.G5, 0, 0, 0,    N.Fs5, 0, N.Cs5, 0,  N.A5, 0, 0, 0,
    N.G5, 0, 0, 0,     N.B5, 0, 0, 0,    N.D6, 0, N.B5, 0,    N.G5, 0, 0, 0,
    N.E5, 0, N.G5, 0,  N.B5, 0, 0, 0,    N.A5, 0, N.G5, 0,    N.E5, 0, 0, 0,
    N.F5, 0, N.Ab5, 0, N.Cs6, 0, 0, 0,   N.B5, 0, N.Ab5, 0,   N.F5, 0, 0, 0,
    N.Fs5, 0, N.A5, 0, N.Cs6, 0, 0, 0,   N.D6, 0, N.Cs6, 0,   N.A5, 0, N.Fs5, 0,
    N.B5, 0, N.D6, 0,  N.B5, 0, N.Fs5, 0, N.D5, 0, 0, 0,      N.B4, 0, 0, 0,
    N.G5, 0, N.B5, 0,  N.D6, 0, 0, 0,    N.Cs6, 0, N.B5, 0,   N.G5, 0, 0, 0,
    N.Ab5, 0, N.F5, 0, N.Cs5, 0, N.Ab5, 0, N.Cs6, 0, 0, 0,    0, 0, 0, 0,
  ],
  arpInst: "spiccato",
  arpVol: 0.095,
  arp: [
    N.Fs4, N.Fs4, N.Cs5, N.Fs4, N.A4, N.Cs5, N.Fs5, N.Cs5, N.Fs4, N.Fs4, N.Cs5, N.Fs4, N.G4, N.A4, N.Cs5, N.A4,
    N.G4, N.G4, N.D5, N.G4, N.B4, N.D5, N.G5, N.D5, N.G4, N.G4, N.D5, N.G4, N.B4, N.D5, N.G5, N.D5,
    N.E4, N.E4, N.B4, N.E4, N.G4, N.B4, N.E5, N.B4, N.E4, N.E4, N.B4, N.E4, N.G4, N.B4, N.E5, N.B4,
    N.Cs4, N.F4, N.Ab4, N.Cs5, N.F5, N.Cs5, N.Ab4, N.F4, N.Cs4, N.F4, N.Ab4, N.Cs5, N.F5, N.Ab5, N.Cs6, 0,
    N.Fs4, N.A4, N.Cs5, N.Fs5, N.A5, N.Fs5, N.Cs5, N.A4, N.Fs4, N.A4, N.Cs5, N.Fs5, N.A5, N.Fs5, N.Cs5, N.A4,
    N.B3, N.D4, N.Fs4, N.B4, N.D5, N.B4, N.Fs4, N.D4, N.B3, N.D4, N.Fs4, N.B4, N.D5, N.B4, N.Fs4, N.D4,
    N.G4, N.B4, N.D5, N.G5, N.D5, N.B4, N.G4, N.D4, N.G4, N.B4, N.D5, N.G5, N.D5, N.B4, N.G4, N.D4,
    N.Cs4, N.F4, N.Ab4, N.Cs5, N.F5, N.Cs5, N.Ab4, N.F4, N.Cs4, N.F4, N.Ab4, N.Cs5, N.F5, N.Ab5, 0, 0,
  ],
  bassVol: 0.18,
  bass: [
    N.Fs2, N.Fs2, 0, N.Fs2, N.Cs3, 0, N.Fs2, 0, N.Fs2, N.Fs2, 0, N.A2, N.G2, 0, N.Cs3, 0,
    N.G2, N.G2, 0, N.G2, N.D3, 0, N.G2, 0, N.G2, N.G2, 0, N.B2, N.D3, 0, N.G2, 0,
    N.E2, N.E2, 0, N.E2, N.B2, 0, N.E2, 0, N.E2, N.E2, 0, N.G2, N.B2, 0, N.E3, 0,
    N.Cs3, N.Cs3, 0, N.Cs3, N.Ab2, 0, N.Cs3, 0, N.Cs3, N.Cs3, 0, N.F2, N.Ab2, 0, N.Cs3, 0,
    N.Fs2, N.Fs2, 0, N.Fs2, N.Cs3, 0, N.Fs2, 0, N.Fs2, N.Fs2, 0, N.A2, N.Cs3, 0, N.Fs2, 0,
    N.B2, N.B2, 0, N.B2, N.Fs2, 0, N.B2, 0, N.B2, N.B2, 0, N.D3, N.Fs2, 0, N.B2, 0,
    N.G2, N.G2, 0, N.G2, N.D3, 0, N.G2, 0, N.G2, N.G2, 0, N.B2, N.D3, 0, N.G2, 0,
    N.Cs3, N.Cs3, 0, N.Cs3, N.Ab2, 0, N.Cs3, 0, N.Cs3, N.F2, N.Ab2, N.Cs3, N.F3, 0, N.Cs3, 0,
  ],
  drumVol: 0.39,
  kick:    [1.0, 0, 0.5, 0.78, 0, 0, 0.90, 0, 1.0, 0, 0.5, 0.78, 0.6, 0, 0.92, 0.45],
  snare:   [0, 0, 0, 0, 0.92, 0, 0.35, 0,   0, 0, 0.42, 0, 0.95, 0, 0.55, 0.7],
  hat:     [1, 1, 1, 1, 2, 1, 1, 1,         1, 1, 1, 1, 2, 1, 2, 1],
  timpani: [0.95, 0, 0, 0, 0, 0, 0.75, 0,   0.95, 0, 0, 0, 0.8, 0, 0.9, 0],
  crashAt: [0, 16, 32, 64, 96],
}

const PLAYLISTS: Record<MusicMode, Soundtrack[]> = {
  lobby:     [TRACK_LOBBY_A, TRACK_LOBBY_B],
  sanctuary: [TRACK_SANCTUARY, TRACK_LOBBY_B],
  tavern:    [TRACK_TAVERN, TRACK_LOBBY_A],
  tower:     [TRACK_TOWER, TRACK_BATTLE_B],
  battle:    [TRACK_BATTLE_A, TRACK_BATTLE_B],
  boss:      [TRACK_BOSS_A, TRACK_BOSS_B],
  raid:      [TRACK_BOSS_B, TRACK_BOSS_A],
}

// ─────────────────────────────────────────────────────────────────────────────
//  MUSIC INSTRUMENT & DRUM SYNTHS (Clean, Filtered, Zero-Hum)
// ─────────────────────────────────────────────────────────────────────────────
interface MusicFilterPool {
  bassLP: BiquadFilterNode
  pizzLP: BiquadFilterNode
  pizzRevLP: BiquadFilterNode
  stringsLP: BiquadFilterNode
  spiccatoLP: BiquadFilterNode
  spiccatoRevSend: GainNode
  harpLP: BiquadFilterNode
  harpRevSend: GainNode
  luteLP: BiquadFilterNode
  brassLP: BiquadFilterNode
  choirBP: BiquadFilterNode
  snareHP: BiquadFilterNode
  snareLP: BiquadFilterNode
  hatTightHP: BiquadFilterNode
  hatOpenHP: BiquadFilterNode
  crashHP: BiquadFilterNode
  crashLP: BiquadFilterNode
}

function createMusicFilterPool(ctx: AudioContext, dryOut: AudioNode, revOut: AudioNode): MusicFilterPool {
  const bassLP = ctx.createBiquadFilter()
  bassLP.type = "lowpass"; bassLP.frequency.value = 440
  bassLP.connect(dryOut)

  const pizzLP = ctx.createBiquadFilter()
  pizzLP.type = "lowpass"; pizzLP.frequency.value = 1800
  pizzLP.connect(dryOut)

  const pizzRevLP = ctx.createBiquadFilter()
  pizzRevLP.type = "lowpass"; pizzRevLP.frequency.value = 1800
  pizzRevLP.connect(revOut)

  const stringsLP = ctx.createBiquadFilter()
  stringsLP.type = "lowpass"; stringsLP.frequency.value = 1350
  stringsLP.connect(dryOut); stringsLP.connect(revOut)

  const spiccatoLP = ctx.createBiquadFilter()
  spiccatoLP.type = "lowpass"; spiccatoLP.frequency.value = 1450; spiccatoLP.Q.value = 1.0
  spiccatoLP.connect(dryOut)
  const spiccatoRevSend = ctx.createGain()
  spiccatoRevSend.gain.value = 0.25
  spiccatoLP.connect(spiccatoRevSend); spiccatoRevSend.connect(revOut)

  const harpLP = ctx.createBiquadFilter()
  harpLP.type = "lowpass"; harpLP.frequency.value = 1900
  harpLP.connect(dryOut)
  const harpRevSend = ctx.createGain()
  harpRevSend.gain.value = 0.35
  harpLP.connect(harpRevSend); harpRevSend.connect(revOut)

  const luteLP = ctx.createBiquadFilter()
  luteLP.type = "lowpass"; luteLP.frequency.value = 1400
  luteLP.connect(dryOut)

  const brassLP = ctx.createBiquadFilter()
  brassLP.type = "lowpass"; brassLP.frequency.value = 1400; brassLP.Q.value = 0.9
  brassLP.connect(dryOut); brassLP.connect(revOut)

  const choirBP = ctx.createBiquadFilter()
  choirBP.type = "bandpass"; choirBP.frequency.value = 780; choirBP.Q.value = 1.0
  choirBP.connect(dryOut); choirBP.connect(revOut)

  const snareHP = ctx.createBiquadFilter()
  snareHP.type = "highpass"; snareHP.frequency.value = 1750
  const snareLP = ctx.createBiquadFilter()
  snareLP.type = "lowpass"; snareLP.frequency.value = 6800
  const snareRevG = ctx.createGain()
  snareRevG.gain.value = 0.45
  snareHP.connect(snareLP)
  snareLP.connect(dryOut)
  snareLP.connect(snareRevG); snareRevG.connect(revOut)

  const hatTightHP = ctx.createBiquadFilter()
  hatTightHP.type = "highpass"; hatTightHP.frequency.value = 7600
  hatTightHP.connect(dryOut)

  const hatOpenHP = ctx.createBiquadFilter()
  hatOpenHP.type = "highpass"; hatOpenHP.frequency.value = 5200
  hatOpenHP.connect(dryOut)

  const crashHP = ctx.createBiquadFilter()
  crashHP.type = "highpass"; crashHP.frequency.value = 3400
  const crashLP = ctx.createBiquadFilter()
  crashLP.type = "lowpass"; crashLP.frequency.value = 9000
  crashHP.connect(crashLP)
  crashLP.connect(revOut)

  return {
    bassLP,
    pizzLP,
    pizzRevLP,
    stringsLP,
    spiccatoLP,
    spiccatoRevSend,
    harpLP,
    harpRevSend,
    luteLP,
    brassLP,
    choirBP,
    snareHP,
    snareLP,
    hatTightHP,
    hatOpenHP,
    crashHP,
    crashLP,
  }
}

function playMusicNote(
  inst: InstrumentKind,
  freq: number,
  rawWhen: number,
  dur: number,
  vol: number,
  dryOut: AudioNode,
  revOut: AudioNode,
  pool?: MusicFilterPool,
) {
  const ctx = getCtx()
  if (!ctx || freq <= 0) return
  const when = safeTime(ctx, rawWhen)
  const safeVol = Math.max(0.001, Math.min(0.45, vol))

  if (inst === "harp" || inst === "lute") {
    const osc = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    const g = ctx.createGain()

    osc.type = inst === "harp" ? "triangle" : "sawtooth"
    osc.frequency.value = safeFreq(freq)
    osc2.type = "sine"
    osc2.frequency.value = safeFreq(freq * 2)

    const g2 = ctx.createGain()
    g2.gain.value = inst === "harp" ? 0.22 : 0.14

    const noteDur = Math.max(0.28, dur * 1.5)
    shapeGain(g, when, safeVol, noteDur, 0.004)

    osc.connect(g)
    osc2.connect(g2); g2.connect(g)

    if (pool) {
      g.connect(inst === "harp" ? pool.harpLP : pool.luteLP)
    } else {
      const lp = ctx.createBiquadFilter()
      lp.type = "lowpass"
      lp.frequency.setValueAtTime(inst === "harp" ? 3200 : 2200, when)
      lp.frequency.exponentialRampToValueAtTime(620, when + Math.max(0.05, dur * 1.4))
      g.connect(lp); lp.connect(dryOut)
      if (dur > 0.22) lp.connect(revOut)
    }

    osc.start(when); osc2.start(when)
    osc.stop(when + noteDur + 0.03); osc2.stop(when + noteDur + 0.03)
    return
  }

  if (inst === "celesta") {
    ;[1, 2].forEach((r, idx) => {
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = "sine"
      osc.frequency.value = safeFreq(freq * r)
      const noteDur = dur * (idx === 0 ? 1.65 : 0.72)
      shapeGain(g, when, safeVol / (idx * 2.2 + 1), noteDur, 0.004)
      osc.connect(g)
      g.connect(dryOut)
      if (idx === 0) g.connect(revOut)
      osc.start(when); osc.stop(when + noteDur + 0.03)
    })
    return
  }

  if (inst === "flute") {
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = "sine"
    osc.frequency.value = safeFreq(freq)

    const vib = ctx.createOscillator(), vibG = ctx.createGain()
    vib.frequency.value = 5.2
    vibG.gain.setValueAtTime(0, when)
    vibG.gain.linearRampToValueAtTime(freq * 0.008, when + 0.12)
    vib.connect(vibG); vibG.connect(osc.frequency)

    const noteDur = Math.max(0.22, dur * 1.15)
    shapeGain(g, when, safeVol, noteDur, 0.028)
    osc.connect(g); g.connect(dryOut); g.connect(revOut)
    osc.start(when); vib.start(when)
    osc.stop(when + noteDur + 0.03); vib.stop(when + noteDur + 0.03)
    return
  }

  if (inst === "pizz") {
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = "triangle"
    osc.frequency.value = safeFreq(freq)
    const noteDur = Math.min(0.22, Math.max(0.08, dur * 0.9))
    shapeGain(g, when, safeVol, noteDur, 0.005)
    osc.connect(g)
    if (pool) {
      g.connect(pool.pizzLP)
      if (dur > 0.18) g.connect(pool.pizzRevLP)
    } else {
      const lp = ctx.createBiquadFilter()
      lp.type = "lowpass"; lp.frequency.value = 1800
      g.connect(lp); lp.connect(dryOut)
      if (dur > 0.18) lp.connect(revOut)
    }
    osc.start(when); osc.stop(when + noteDur + 0.03)
    return
  }

  if (inst === "spiccato") {
    const osc1 = ctx.createOscillator()
    const g = ctx.createGain()
    osc1.type = "sawtooth"; osc1.frequency.value = safeFreq(freq)
    const noteDur = Math.min(0.14, Math.max(0.075, dur * 0.85))
    shapeGain(g, when, safeVol, noteDur, 0.003)
    if (pool) {
      osc1.connect(g); g.connect(pool.spiccatoLP)
    } else {
      const lp = ctx.createBiquadFilter()
      lp.type = "lowpass"; lp.Q.value = 1.15
      lp.frequency.setValueAtTime(2600, when)
      lp.frequency.exponentialRampToValueAtTime(640, when + 0.11)
      osc1.connect(lp); lp.connect(g); g.connect(dryOut)
      if (dur > 0.16) g.connect(revOut)
    }
    osc1.start(when); osc1.stop(when + noteDur + 0.03)
    return
  }

  if (inst === "bell") {
    ;[
      { ratio: 1, gain: 1.0, decay: Math.max(0.42, dur * 1.5) },
      { ratio: 2, gain: 0.32, decay: Math.max(0.24, dur * 0.85) },
    ].forEach((p, idx) => {
      const osc = ctx.createOscillator(), g = ctx.createGain()
      osc.type = "sine"
      osc.frequency.value = safeFreq(freq * p.ratio)
      shapeGain(g, when, safeVol * p.gain, p.decay, 0.003)
      osc.connect(g); g.connect(dryOut)
      if (idx === 0) g.connect(revOut)
      osc.start(when); osc.stop(when + p.decay + 0.04)
    })
    return
  }

  if (inst === "brass") {
    const osc1 = ctx.createOscillator(), osc2 = ctx.createOscillator()
    const g = ctx.createGain()
    osc1.type = "sawtooth"; osc1.frequency.value = safeFreq(freq)
    osc2.type = "triangle"; osc2.frequency.value = safeFreq(freq * 0.5)
    const g2 = ctx.createGain(); g2.gain.value = 0.42

    const noteDur = Math.max(0.22, dur * 1.05)
    shapeGain(g, when, safeVol, noteDur, 0.024)
    if (pool) {
      osc1.connect(g); osc2.connect(g2); g2.connect(g); g.connect(pool.brassLP)
    } else {
      const lp = ctx.createBiquadFilter()
      lp.type = "lowpass"; lp.Q.value = 1.0
      lp.frequency.setValueAtTime(420, when)
      lp.frequency.linearRampToValueAtTime(2000, when + 0.045)
      lp.frequency.exponentialRampToValueAtTime(820, when + Math.max(0.08, dur * 1.1))
      osc1.connect(lp); osc2.connect(g2); g2.connect(lp)
      lp.connect(g); g.connect(dryOut); g.connect(revOut)
    }
    osc1.start(when); osc2.start(when)
    osc1.stop(when + noteDur + 0.03); osc2.stop(when + noteDur + 0.03)
    return
  }

  if (inst === "strings" || inst === "choir") {
    const osc1 = ctx.createOscillator(), osc2 = ctx.createOscillator()
    const g = ctx.createGain()
    osc1.type = inst === "choir" ? "sine" : "triangle"
    osc1.frequency.value = safeFreq(freq)
    osc2.type = "triangle"
    osc2.frequency.value = safeFreq(freq)
    osc2.detune.value = 6

    const noteDur = Math.max(0.55, dur)
    g.gain.setValueAtTime(0.0001, when)
    g.gain.linearRampToValueAtTime(safeVol, when + Math.min(0.18, noteDur * 0.25))
    g.gain.setValueAtTime(safeVol * 0.88, when + noteDur * 0.72)
    g.gain.exponentialRampToValueAtTime(0.0008, when + noteDur)
    g.gain.linearRampToValueAtTime(0, when + noteDur + 0.03)

    if (pool) {
      osc1.connect(g); osc2.connect(g)
      g.connect(inst === "strings" ? pool.stringsLP : pool.choirBP)
    } else {
      const lp = ctx.createBiquadFilter()
      lp.type = inst === "choir" ? "bandpass" : "lowpass"
      lp.frequency.value = inst === "choir" ? Math.min(1200, freq * 2.2) : 1350
      if (inst === "choir") lp.Q.value = 1.2
      osc1.connect(lp); osc2.connect(lp)
      lp.connect(g); g.connect(dryOut); g.connect(revOut)
    }
    osc1.start(when); osc2.start(when)
    osc1.stop(when + noteDur + 0.05); osc2.stop(when + noteDur + 0.05)
    return
  }

  if (inst === "bass") {
    const sub = ctx.createOscillator(), harm = ctx.createOscillator()
    const g = ctx.createGain()
    sub.type = "sine"; sub.frequency.value = safeFreq(freq)
    harm.type = "triangle"; harm.frequency.value = safeFreq(freq)
    const hg = ctx.createGain(); hg.gain.value = 0.38

    const noteDur = Math.max(0.14, dur * 0.85)
    shapeGain(g, when, safeVol, noteDur, 0.008)
    sub.connect(g); harm.connect(hg); hg.connect(g)
    if (pool) {
      g.connect(pool.bassLP)
    } else {
      const lp = ctx.createBiquadFilter()
      lp.type = "lowpass"; lp.frequency.value = 440
      g.connect(lp); lp.connect(dryOut)
    }
    sub.start(when); harm.start(when)
    sub.stop(when + noteDur + 0.03); harm.stop(when + noteDur + 0.03)
  }
}

function playMusicKick(rawWhen: number, vol: number, dryOut: AudioNode) {
  const ctx = getCtx(); if (!ctx) return
  const when = safeTime(ctx, rawWhen)
  const osc = ctx.createOscillator(), g = ctx.createGain()
  osc.type = "sine"
  osc.frequency.setValueAtTime(96, when)
  osc.frequency.exponentialRampToValueAtTime(36, when + 0.14)
  shapeGain(g, when, Math.min(0.48, vol), 0.24, 0.004)
  osc.connect(g); g.connect(dryOut)
  osc.start(when); osc.stop(when + 0.26)
}

function playMusicTimpani(rawWhen: number, vol: number, dryOut: AudioNode, revOut: AudioNode) {
  const ctx = getCtx(); if (!ctx) return
  const when = safeTime(ctx, rawWhen)
  const osc = ctx.createOscillator(), g = ctx.createGain()
  osc.type = "sine"
  osc.frequency.setValueAtTime(118, when)
  osc.frequency.exponentialRampToValueAtTime(52, when + 0.32)
  shapeGain(g, when, Math.min(0.45, vol * 0.80), 0.48, 0.008)
  osc.connect(g); g.connect(dryOut); g.connect(revOut)
  osc.start(when); osc.stop(when + 0.52)
}

function playMusicSnare(rawWhen: number, vol: number, dryOut: AudioNode, revOut: AudioNode, pool?: MusicFilterPool) {
  const ctx = getCtx(), buf = getNoiseBuf()
  if (!ctx || !buf) return
  const when = safeTime(ctx, rawWhen)
  const src = ctx.createBufferSource(); src.buffer = buf
  src.playbackRate.value = 0.96 + Math.random() * 0.08
  const ng = ctx.createGain()
  shapeGain(ng, when, Math.min(0.38, vol * 0.62), 0.12, 0.003)
  src.connect(ng)
  if (pool) {
    ng.connect(pool.snareHP)
  } else {
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1750
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 6800
    ng.connect(hp); hp.connect(lp); lp.connect(dryOut)
    if (vol >= 0.14) lp.connect(revOut)
  }
  src.start(when, Math.random() * 0.4); src.stop(when + 0.15)

  if (vol >= 0.14) {
    const snap = ctx.createOscillator(), sg = ctx.createGain()
    snap.type = "triangle"
    snap.frequency.setValueAtTime(195, when); snap.frequency.exponentialRampToValueAtTime(115, when + 0.06)
    shapeGain(sg, when, Math.min(0.24, vol * 0.30), 0.065, 0.003)
    snap.connect(sg); sg.connect(dryOut)
    snap.start(when); snap.stop(when + 0.085)
  }
}

function playMusicHat(rawWhen: number, vol: number, kind: number, dryOut: AudioNode, pool?: MusicFilterPool) {
  const ctx = getCtx(), buf = getNoiseBuf()
  if (!ctx || !buf) return
  const when = safeTime(ctx, rawWhen)
  const src = ctx.createBufferSource(); src.buffer = buf
  src.playbackRate.value = kind === 3 ? 1.15 : 1.55 + Math.random() * 0.25
  const hg = ctx.createGain()
  const dur = kind === 2 ? 0.14 : kind === 3 ? 0.052 : 0.034
  shapeGain(hg, when, Math.min(0.25, vol), dur, 0.003)
  src.connect(hg)
  if (pool) {
    hg.connect(kind === 3 ? pool.hatOpenHP : pool.hatTightHP)
  } else {
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"
    hp.frequency.value = kind === 3 ? 5200 : 7600
    hg.connect(hp); hp.connect(dryOut)
  }
  src.start(when, Math.random() * 0.4); src.stop(when + dur + 0.03)
}

function playMusicCrash(rawWhen: number, vol: number, revOut: AudioNode, pool?: MusicFilterPool) {
  const ctx = getCtx(), buf = getNoiseBuf()
  if (!ctx || !buf) return
  const when = safeTime(ctx, rawWhen)
  const src = ctx.createBufferSource(); src.buffer = buf
  const g = ctx.createGain()
  shapeGain(g, when, Math.min(0.28, vol), 0.95, 0.015)
  src.connect(g)
  if (pool) {
    g.connect(pool.crashHP)
  } else {
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 3400
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 9000
    g.connect(hp); hp.connect(lp); lp.connect(revOut)
  }
  src.start(when, Math.random() * 0.3); src.stop(when + 1.05)
}

// ─────────────────────────────────────────────────────────────────────────────
//  MUSIC STATE & UNIFIED LOOKAHEAD SEQUENCER
// ─────────────────────────────────────────────────────────────────────────────
interface MusicEngineState {
  mode: MusicMode | null
  sessionId: number
  trackIndexByMode: Partial<Record<MusicMode, number>>
  activeTrack: Soundtrack | null
  sessionGain: GainNode | null
  sessionRevSend: GainNode | null
  timer: ReturnType<typeof setTimeout> | null
  step: number
  nextNoteTime: number
}

const _music: MusicEngineState = {
  mode: null,
  sessionId: 0,
  trackIndexByMode: {},
  activeTrack: null,
  sessionGain: null,
  sessionRevSend: null,
  timer: null,
  step: 0,
  nextNoteTime: 0,
}

const LEGACY_SFX_VOL_KEY = "aetheria-sfx-volume"
const LEGACY_SFX_MUTE_KEY = "aetheria-sfx-muted"

const COMBAT_VOL_KEY = "aetheria-combat-volume"
const COMBAT_MUTE_KEY = "aetheria-combat-muted"
const UI_VOL_KEY = "aetheria-ui-volume"
const UI_MUTE_KEY = "aetheria-ui-muted"
const MUSIC_VOL_KEY = "aetheria-music-volume"
const MUSIC_MUTE_KEY = "aetheria-music-muted"
const AUDIO_CHANGED_EVENT = "aetheria-audio-changed"

function readStoredFloat(key: string, fallback: number): number {
  if (typeof window === "undefined") return fallback
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === null) return fallback
    const v = Number(raw)
    return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback
  } catch {
    return fallback
  }
}

function readStoredBool(key: string, fallback: boolean): boolean {
  if (typeof window === "undefined") return fallback
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === null) return fallback
    return raw === "1" || raw === "true"
  } catch {
    return fallback
  }
}

function readWithLegacyFloat(key: string, legacyKey: string, fallback: number): number {
  if (typeof window === "undefined") return fallback
  try {
    if (window.localStorage.getItem(key) !== null) return readStoredFloat(key, fallback)
    if (window.localStorage.getItem(legacyKey) !== null) return readStoredFloat(legacyKey, fallback)
  } catch { /* ignore */ }
  return fallback
}

function readWithLegacyBool(key: string, legacyKey: string, fallback: boolean): boolean {
  if (typeof window === "undefined") return fallback
  try {
    if (window.localStorage.getItem(key) !== null) return readStoredBool(key, fallback)
    if (window.localStorage.getItem(legacyKey) !== null) return readStoredBool(legacyKey, fallback)
  } catch { /* ignore */ }
  return fallback
}

let _combatMuted = readWithLegacyBool(COMBAT_MUTE_KEY, LEGACY_SFX_MUTE_KEY, false)
let _uiMuted = readWithLegacyBool(UI_MUTE_KEY, LEGACY_SFX_MUTE_KEY, false)
let _musicMuted = readStoredBool(MUSIC_MUTE_KEY, false)

let _combatVolume = readWithLegacyFloat(COMBAT_VOL_KEY, LEGACY_SFX_VOL_KEY, 0.75)
let _uiVolume = readWithLegacyFloat(UI_VOL_KEY, LEGACY_SFX_VOL_KEY, 0.80)
let _musicVolume = readStoredFloat(MUSIC_VOL_KEY, 0.65)

function emitAudioChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUDIO_CHANGED_EVENT))
  }
}

function applyBusVolumes(rampSec = 0.04) {
  const g = getGraph()
  if (!g) return
  const t = safeTime(g.ctx, g.ctx.currentTime)
  const combatTarget = _combatMuted ? 0 : _combatVolume * 0.76
  const ultTarget = _combatMuted ? 0 : _combatVolume * 0.94
  const uiTarget = _uiMuted ? 0 : _uiVolume * 0.84
  const musicTarget = _musicMuted ? 0 : _musicVolume * 0.56

  holdAndCancelParam(g.combatSfxBus.gain, t)
  g.combatSfxBus.gain.linearRampToValueAtTime(combatTarget, t + rampSec)

  holdAndCancelParam(g.ultSfxBus.gain, t)
  g.ultSfxBus.gain.linearRampToValueAtTime(ultTarget, t + rampSec)

  holdAndCancelParam(g.uiSfxBus.gain, t)
  g.uiSfxBus.gain.linearRampToValueAtTime(uiTarget, t + rampSec)

  holdAndCancelParam(g.musicBus.gain, t)
  g.musicBus.gain.linearRampToValueAtTime(musicTarget, t + rampSec)
}

export function getCombatMuted() { return _combatMuted }
export function getUiMuted() { return _uiMuted }
export function getMusicMuted() { return _musicMuted }
export function getCombatVolume() { return _combatVolume }
export function getUiVolume() { return _uiVolume }
export function getMusicVolume() { return _musicVolume }

// Legacy combined SFX getters/setters (keeps header quick mute functional)
export function getSoundMuted() { return _combatMuted && _uiMuted }
export function getSoundVolume() { return Math.max(_combatVolume, _uiVolume) }

export function setCombatVolume(vol: number) {
  _combatVolume = Math.max(0, Math.min(1, vol))
  if (_combatVolume > 0 && _combatMuted) {
    _combatMuted = false
    try { window.localStorage.setItem(COMBAT_MUTE_KEY, "0") } catch {}
  }
  try { window.localStorage.setItem(COMBAT_VOL_KEY, String(_combatVolume)) } catch {}
  applyBusVolumes(0.03)
  emitAudioChanged()
  return _combatVolume
}

export function setUiVolume(vol: number) {
  _uiVolume = Math.max(0, Math.min(1, vol))
  if (_uiVolume > 0 && _uiMuted) {
    _uiMuted = false
    try { window.localStorage.setItem(UI_MUTE_KEY, "0") } catch {}
  }
  try { window.localStorage.setItem(UI_VOL_KEY, String(_uiVolume)) } catch {}
  applyBusVolumes(0.03)
  emitAudioChanged()
  return _uiVolume
}

export function setSoundVolume(vol: number) {
  const clamped = Math.max(0, Math.min(1, vol))
  setCombatVolume(clamped)
  setUiVolume(clamped)
  return clamped
}

export function setMusicVolume(vol: number) {
  _musicVolume = Math.max(0, Math.min(1, vol))
  if (_musicVolume > 0 && _musicMuted) {
    _musicMuted = false
    try { window.localStorage.setItem(MUSIC_MUTE_KEY, "0") } catch {}
  }
  try { window.localStorage.setItem(MUSIC_VOL_KEY, String(_musicVolume)) } catch {}
  applyBusVolumes(0.04)
  emitAudioChanged()
  return _musicVolume
}

export function toggleCombatMuted() {
  _combatMuted = !_combatMuted
  try { window.localStorage.setItem(COMBAT_MUTE_KEY, _combatMuted ? "1" : "0") } catch {}
  applyBusVolumes(0.05)
  emitAudioChanged()
  return _combatMuted
}

export function toggleUiMuted() {
  _uiMuted = !_uiMuted
  try { window.localStorage.setItem(UI_MUTE_KEY, _uiMuted ? "1" : "0") } catch {}
  applyBusVolumes(0.05)
  emitAudioChanged()
  return _uiMuted
}

export function toggleSoundMuted() {
  const nextMuted = !(_combatMuted && _uiMuted)
  _combatMuted = nextMuted
  _uiMuted = nextMuted
  try {
    window.localStorage.setItem(COMBAT_MUTE_KEY, nextMuted ? "1" : "0")
    window.localStorage.setItem(UI_MUTE_KEY, nextMuted ? "1" : "0")
  } catch {}
  applyBusVolumes(0.05)
  emitAudioChanged()
  return nextMuted
}

export function toggleMusicMuted() {
  _musicMuted = !_musicMuted
  try { window.localStorage.setItem(MUSIC_MUTE_KEY, _musicMuted ? "1" : "0") } catch {}
  applyBusVolumes(0.35)
  emitAudioChanged()
  return _musicMuted
}

function dispatchSoundDirect(name: SoundName, scale = 1) {
  const prevChan = _activeDispatchChannel
  const prevScale = _activeSoundGainScale
  _activeDispatchChannel = SOUND_CHANNEL[name] ?? "combat"
  _activeSoundGainScale = scale
  try {
    ensureReady()
    SOUNDS[name]?.()
  } catch { /* ignore */ }
  finally {
    _activeDispatchChannel = prevChan
    _activeSoundGainScale = prevScale
  }
}

export function previewCombatTest() {
  if (_combatMuted || _combatVolume <= 0) return
  dispatchSoundDirect("slash", 1)
}

export function previewUiTest() {
  if (_uiMuted || _uiVolume <= 0) return
  dispatchSoundDirect("ui_click", 1)
}

export function previewSoundTest() {
  previewUiTest()
}

export function getCurrentTrackInfo(): {
  mode: MusicMode | null
  title: string
  index: number
  total: number
} {
  if (!_music.mode || !_music.activeTrack) {
    return { mode: _music.mode, title: "", index: 0, total: 0 }
  }
  const list = PLAYLISTS[_music.mode] ?? []
  const idx = (_music.trackIndexByMode[_music.mode] ?? 0) % Math.max(1, list.length)
  return {
    mode: _music.mode,
    title: _music.activeTrack.title,
    index: idx,
    total: list.length,
  }
}

let _pendingMusicAfterPortal: MusicMode | null = null
let _cancelPendingPortalSub: (() => void) | null = null

function clearPendingPortalMusic() {
  _pendingMusicAfterPortal = null
  if (_cancelPendingPortalSub) {
    _cancelPendingPortalSub()
    _cancelPendingPortalSub = null
  }
}

function deferMusicAfterPortal(mode: MusicMode) {
  _pendingMusicAfterPortal = mode
  if (!_cancelPendingPortalSub) {
    _cancelPendingPortalSub = whenPortalTransitionSfxDone(() => {
      _cancelPendingPortalSub = null
      const next = _pendingMusicAfterPortal
      _pendingMusicAfterPortal = null
      if (next) {
        try {
          ensureReady()
          startMusicInternal(next)
        } catch { /* ignore */ }
      }
    })
  }
}

function stopAllMusic() {
  clearPendingPortalMusic()
  _music.sessionId++
  if (_music.timer) {
    clearTimeout(_music.timer)
    _music.timer = null
  }
  const oldGain = _music.sessionGain
  const oldRev = _music.sessionRevSend
  _music.sessionGain = null
  _music.sessionRevSend = null
  _music.mode = null
  _music.activeTrack = null

  const ctx = getCtx()
  if (ctx && oldGain) {
    const t = safeTime(ctx, ctx.currentTime)
    try {
      holdAndCancelParam(oldGain.gain, t)
      oldGain.gain.linearRampToValueAtTime(0, t + 0.32)
    } catch { /* ignore */ }
    setTimeout(() => {
      try { oldGain.disconnect() } catch {}
      try { oldRev?.disconnect() } catch {}
    }, 420)
  }
}

function startTrack(mode: MusicMode, trackIdx: number) {
  const g = getGraph()
  if (!g) return
  const list = PLAYLISTS[mode] ?? PLAYLISTS.lobby
  const safeIdx = ((trackIdx % list.length) + list.length) % list.length
  const track = list[safeIdx]

  stopAllMusic()

  const sid = ++_music.sessionId
  const ctx = g.ctx
  const now = safeTime(ctx, ctx.currentTime)

  const sg = ctx.createGain()
  sg.gain.setValueAtTime(0.0001, now)
  sg.gain.linearRampToValueAtTime(1.0, now + 0.85)
  sg.connect(g.musicDuck)

  const sr = ctx.createGain()
  sr.gain.setValueAtTime(0.0001, now)
  sr.gain.linearRampToValueAtTime(1.0, now + 0.85)
  sr.connect(g.musicRevReturn)

  applyBusVolumes(0.04)

  _music.mode = mode
  _music.trackIndexByMode[mode] = safeIdx
  _music.activeTrack = track
  _music.sessionGain = sg
  _music.sessionRevSend = sr
  _music.step = 0
  _music.nextNoteTime = now + 0.06
  emitAudioChanged()

  const sub = track.stepsPerBeat ?? 2
  const stepDur = 60 / track.bpm / sub
  const pool = createMusicFilterPool(ctx, sg, sr)

  function scheduleStep(stepIndex: number, rawWhen: number) {
    const c = getCtx()
    if (!c) return
    if (c.currentTime > rawWhen + 0.45) return
    const when = safeTime(c, rawWhen)
    const s = stepIndex % track.steps

    // 1. Chord progression (multi-voice warm/tense ensemble)
    const chord = track.chords[s]
    if (chord && chord.length > 0) {
      const chordDur = stepDur * (sub * 4 - 0.25)
      chord.forEach((f, idx) => {
        playMusicNote(
          track.chordInst,
          f,
          when,
          chordDur,
          track.chordVol / (idx * 0.25 + 1),
          sg,
          sr,
          pool,
        )
      })
    }

    // 2. Lead melody
    const leadF = track.lead[s % track.lead.length]
    if (leadF > 0) {
      let sustain = 1
      const maxLook = sub === 4 ? 6 : 3
      for (let k = 1; k <= maxLook; k++) {
        if (track.lead[(s + k) % track.lead.length] === 0) sustain++
        else break
      }
      playMusicNote(track.leadInst, leadF, when, stepDur * Math.min(sub * 1.8, sustain * 0.85), track.leadVol, sg, sr, pool)
    }

    // 3. Arpeggio / Spiccato Ostinato
    if (track.arp && track.arpInst && track.arpVol) {
      const arpF = track.arp[s % track.arp.length]
      if (arpF > 0) {
        playMusicNote(track.arpInst, arpF, when, stepDur * 0.9, track.arpVol, sg, sr, pool)
      }
    }

    // 4. Bassline
    const bassF = track.bass[s % track.bass.length]
    if (bassF > 0) {
      playMusicNote("bass", bassF, when, stepDur * 1.15, track.bassVol, sg, sr, pool)
    }

    // 5. Percussion kit
    const k = track.kick[s % track.kick.length]
    if (k > 0) playMusicKick(when, track.drumVol * k, sg)

    const sn = track.snare[s % track.snare.length]
    if (sn > 0) playMusicSnare(when, track.drumVol * sn, sg, sr, pool)

    const ht = track.hat[s % track.hat.length]
    if (ht > 0) playMusicHat(when, track.drumVol * 0.34, ht, sg, pool)

    if (track.timpani) {
      const tp = track.timpani[s % track.timpani.length]
      if (tp > 0) playMusicTimpani(when, track.drumVol * tp, sg, sr)
    }

    if (track.crashAt && track.crashAt.includes(s)) {
      playMusicCrash(when, track.drumVol * 0.28, sr, pool)
    }
  }

  function tick() {
    if (_music.sessionId !== sid) return
    const ctx2 = getCtx()
    if (!ctx2) return

    let nextDelay = 45
    try {
      if (typeof document !== "undefined" && document.hidden) {
        _music.nextNoteTime = ctx2.currentTime + 0.12
        nextDelay = 180
        return
      }

      if (ctx2.state === "suspended") {
        ctx2.resume().catch(() => {})
        _music.nextNoteTime = ctx2.currentTime + 0.04
        nextDelay = 60
        return
      }

      // Generous lookahead (720ms) & capped batching so main-thread spikes never drop or flood BGM
      if (_music.nextNoteTime < ctx2.currentTime - 0.55) {
        _music.nextNoteTime = ctx2.currentTime + 0.02
      } else if (_music.nextNoteTime < ctx2.currentTime + 0.005) {
        _music.nextNoteTime = ctx2.currentTime + 0.008
      }

      const lookahead = 0.72
      let safety = 0
      while (_music.nextNoteTime < ctx2.currentTime + lookahead && safety < 8) {
        try {
          scheduleStep(_music.step, _music.nextNoteTime)
        } catch { /* keep sequencer alive even if a single step fails */ }
        _music.nextNoteTime += stepDur
        _music.step++
        safety++
      }
    } finally {
      if (_music.sessionId === sid) {
        _music.timer = setTimeout(tick, nextDelay)
      }
    }
  }

  tick()
}

function startMusicInternal(mode: MusicMode) {
  if (isPortalTransitionSfxPlaying()) {
    deferMusicAfterPortal(mode)
    return
  }
  if (!getGraph()) return
  if (_music.mode === mode && _music.sessionGain) return
  const list = PLAYLISTS[mode] ?? PLAYLISTS.lobby
  // Rotate naturally to the next track when re-entering battle/boss/lobby
  const prevIdx = _music.trackIndexByMode[mode]
  const nextIdx = prevIdx === undefined ? 0 : (prevIdx + 1) % list.length
  startTrack(mode, nextIdx)
}

export function nextMusicTrack(): ReturnType<typeof getCurrentTrackInfo> {
  const mode: MusicMode = _music.mode ?? _pendingMusicAfterPortal ?? "lobby"
  if (isPortalTransitionSfxPlaying()) {
    deferMusicAfterPortal(mode)
    return getCurrentTrackInfo()
  }
  const list = PLAYLISTS[mode] ?? PLAYLISTS.lobby
  const curIdx = _music.trackIndexByMode[mode] ?? 0
  startTrack(mode, (curIdx + 1) % list.length)
  return getCurrentTrackInfo()
}

// ─────────────────────────────────────────────────────────────────────────────
//  INIT & HOOKS
// ─────────────────────────────────────────────────────────────────────────────
let _ready = false
function ensureReady() {
  if (_ready) {
    getCtx()
    return
  }
  _ready = true
  getGraph()
  getNoiseBuf()
}

let _globalCombatWindowStart = 0
let _globalCombatBurstCount = 0

export function useSound() {
  const play = useCallback((name: SoundName) => {
    const chan = SOUND_CHANNEL[name] ?? "combat"
    if (chan === "combat") {
      if (_combatMuted || _combatVolume <= 0) return
    } else {
      if (_uiMuted || _uiVolume <= 0) return
    }

    const fastMode = isFastCombatSpeed()
    const now = typeof performance !== "undefined" ? performance.now() : Date.now()
    // Skip redundant pointerup/onClick ui_click echo when already triggered instantaneously on pointerdown
    if (name === "ui_click" && now - _lastPointerUiClickAt < 280) return
    const last = _lastSfxTime.get(name) ?? 0
    if (now - last < getCooldownMs(name, fastMode)) return

    const isUlt = name.startsWith("ult_")
    const isPriorityCombat = isUlt || name === "death_boss" || name === "boss_appear"

    let scale = 1

    // Smart Ult polyphony gate: keep cinematic impact clear without audio-thread overload
    if (isUlt) {
      if (now - _ultWindowStart > 250) {
        _ultWindowStart = now
        _ultBurstCount = 0
      }
      if (_ultBurstCount >= 2) return
      _ultBurstCount++
      if (now - _lastUltTime < 450) {
        scale = 0.78
      }
      _lastUltTime = now
    }

    // Global combat burst gate: max 2 non-priority combat triggers per 55ms window
    if (chan === "combat" && !isPriorityCombat) {
      if (now - _globalCombatWindowStart > 55) {
        _globalCombatWindowStart = now
        _globalCombatBurstCount = 0
      }
      if (_globalCombatBurstCount >= 2) return
      _globalCombatBurstCount++
      if (_globalCombatBurstCount === 2) scale = Math.min(scale, 0.76)
    }

    // Smart polyphony attenuator (NEVER silently drops normal hero hits at 2x speed)
    if (RAPID_HIT_SET.has(name)) {
      if (now - _burstWindowStart > 30) {
        _burstWindowStart = now
        _burstCount = 0
      }
      if (_burstCount >= 2) return
      _burstCount++

      if (now - _lastCombatHitTime < 80) {
        scale = Math.min(scale, 0.76)
      } else if (fastMode) {
        scale = Math.min(scale, 0.94)
      }
      _lastCombatHitTime = now
    }

    _lastSfxTime.set(name, now)
    dispatchSoundDirect(name, scale)
  }, [])
  return { play, playSound: play }
}

export function useMusicPlayer() {
  const startMusic = useCallback((mode: MusicMode) => {
    try {
      ensureReady()
      startMusicInternal(mode)
    } catch { /* ignore */ }
  }, [])
  const stopMusic = useCallback(() => {
    try {
      stopAllMusic()
    } catch { /* ignore */ }
  }, [])
  const getCurrentMode = useCallback(() => _music.mode, [])
  const nextTrack = useCallback(() => nextMusicTrack(), [])
  const getTrackInfo = useCallback(() => getCurrentTrackInfo(), [])
  return { startMusic, stopMusic, getCurrentMode, nextTrack, getTrackInfo }
}

export function useAudioSettings() {
  const [state, setState] = useState(() => ({
    sfxMuted: getSoundMuted(),
    combatMuted: getCombatMuted(),
    uiMuted: getUiMuted(),
    musicMuted: getMusicMuted(),
    sfxVolume: getSoundVolume(),
    combatVolume: getCombatVolume(),
    uiVolume: getUiVolume(),
    musicVolume: getMusicVolume(),
    trackInfo: getCurrentTrackInfo(),
  }))

  useEffect(() => {
    const sync = () => {
      setState({
        sfxMuted: getSoundMuted(),
        combatMuted: getCombatMuted(),
        uiMuted: getUiMuted(),
        musicMuted: getMusicMuted(),
        sfxVolume: getSoundVolume(),
        combatVolume: getCombatVolume(),
        uiVolume: getUiVolume(),
        musicVolume: getMusicVolume(),
        trackInfo: getCurrentTrackInfo(),
      })
    }
    sync()
    window.addEventListener(AUDIO_CHANGED_EVENT, sync)
    return () => window.removeEventListener(AUDIO_CHANGED_EVENT, sync)
  }, [])

  return {
    ...state,
    setSfxVolume: setSoundVolume,
    setCombatVolume,
    setUiVolume,
    setMusicVolume,
    toggleSfxMuted: toggleSoundMuted,
    toggleCombatMuted,
    toggleUiMuted,
    toggleMusicMuted,
    previewSfx: previewSoundTest,
    previewCombatSfx: previewCombatTest,
    previewUiSfx: previewUiTest,
    nextTrack: nextMusicTrack,
  }
}
