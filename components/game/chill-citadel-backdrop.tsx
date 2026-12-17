"use client"

import { useEffect, useRef, useState } from "react"
import sampleIonianImg from "@/src/assets/images/sample_ionian_sanctuary_1796951348456.jpg"
import sampleMoonlitImg from "@/src/assets/images/sample_moonlit_canyon_1796951350660.jpg"
import sampleHarborImg from "@/src/assets/images/sample_sunlit_skyharbor_1796951348538.jpg"

export type SplashSceneId = "ionia" | "moonlit" | "harbor"

export const SPLASH_SCENE_ORDER: SplashSceneId[] = ["ionia", "moonlit", "harbor"]

export const SPLASH_SCENE_SOURCES: Record<SplashSceneId, string> = {
  ionia: sampleIonianImg.src,
  moonlit: sampleMoonlitImg.src,
  harbor: sampleHarborImg.src,
}

interface ChillCitadelBackdropProps {
  scene?: SplashSceneId
  autoCycle?: boolean
  cycleIntervalMs?: number
  transitionDurationMs?: number
  paused?: boolean
  speedMultiplier?: number
  className?: string
  onReady?: () => void
  onSceneChange?: (scene: SplashSceneId) => void
}

const VERTEX_SHADER = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    vUv.y = 1.0 - vUv.y;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`

const FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 vUv;
  uniform sampler2D uTexA;
  uniform sampler2D uTexB;
  uniform vec2 uRes;
  uniform vec2 uImgResA;
  uniform vec2 uImgResB;
  uniform float uTime;
  uniform vec2 uPointer;
  uniform int uSceneA;
  uniform int uSceneB;
  uniform float uBlend;

  float rectMask(vec2 uv, vec2 mn, vec2 mx, vec2 feather) {
    vec2 a = smoothstep(mn - feather, mn + feather, uv);
    vec2 b = 1.0 - smoothstep(mx - feather, mx + feather, uv);
    return a.x * a.y * b.x * b.y;
  }

  float ellipMask(vec2 uv, vec2 center, vec2 radius, float soft) {
    vec2 d = (uv - center) / radius;
    float dist = length(d);
    return 1.0 - smoothstep(1.0 - soft, 1.0 + soft, dist);
  }

  float sceneDepth(int sc, vec2 uv) {
    if (sc == 0) {
      float fgLeft = ellipMask(uv, vec2(0.14, 0.84), vec2(0.32, 0.34), 0.55);
      float fgRight = ellipMask(uv, vec2(0.95, 0.72), vec2(0.20, 0.42), 0.55);
      float midCitadel = ellipMask(uv, vec2(0.35, 0.36), vec2(0.22, 0.32), 0.6);
      float sky = 1.0 - smoothstep(0.08, 0.55, uv.y);
      return clamp(0.18 + midCitadel * 0.25 + max(fgLeft, fgRight) * 0.65 - sky * 0.14, 0.05, 1.0);
    } else if (sc == 1) {
      float fgCliff = ellipMask(uv, vec2(0.18, 0.82), vec2(0.34, 0.36), 0.5);
      float fgRight = ellipMask(uv, vec2(0.94, 0.76), vec2(0.22, 0.45), 0.5);
      float midCitadel = ellipMask(uv, vec2(0.73, 0.45), vec2(0.26, 0.30), 0.55);
      float sky = 1.0 - smoothstep(0.05, 0.52, uv.y);
      return clamp(0.14 + midCitadel * 0.28 + max(fgCliff, fgRight) * 0.68 - sky * 0.12, 0.04, 1.0);
    } else {
      float fgPier = ellipMask(uv, vec2(0.22, 0.90), vec2(0.36, 0.26), 0.45);
      float fgLeftHouse = ellipMask(uv, vec2(0.04, 0.45), vec2(0.12, 0.55), 0.5);
      float midTown = ellipMask(uv, vec2(0.38, 0.45), vec2(0.34, 0.30), 0.6);
      float water = smoothstep(0.62, 0.96, uv.y);
      return clamp(0.16 + midTown * 0.26 + water * 0.35 + max(fgPier, fgLeftHouse) * 0.58, 0.06, 1.0);
    }
  }

  vec2 mapCoverUv(vec2 imgRes) {
    float canvasAspect = uRes.x / max(uRes.y, 1.0);
    float imgAspect = imgRes.x / max(imgRes.y, 1.0);
    vec2 coverScale = canvasAspect > imgAspect
      ? vec2(1.0, imgAspect / canvasAspect)
      : vec2(canvasAspect / imgAspect, 1.0);
    vec2 baseUv = (vUv - 0.5) * coverScale + 0.5;
    float breath = 1.038 + 0.012 * (0.5 + 0.5 * sin(uTime * 0.22));
    vec2 camDrift = vec2(sin(uTime * 0.14) * 0.0045, cos(uTime * 0.11) * 0.003);
    return (baseUv - 0.5) / breath + 0.5 + camDrift;
  }

  void computeSceneWarp(
    int sc,
    vec2 rawUv,
    out vec2 uvOut,
    out vec2 sampleUv,
    out vec2 flowVel,
    out float flowRate,
    out float flowMask,
    out float flowMix,
    out vec2 windVel,
    out float windRate,
    out float windMask,
    out float windMix,
    out float waterSparkle,
    out vec3 addGlow
  ) {
    float d = sceneDepth(sc, clamp(rawUv, 0.0, 1.0));
    vec2 uv = clamp(rawUv - uPointer * (0.006 + d * 0.018), 0.002, 0.998);
    uvOut = uv;
    sampleUv = uv;
    flowVel = vec2(0.0);
    flowRate = 0.14;
    flowMask = 0.0;
    flowMix = 0.0;
    windVel = vec2(0.0);
    windRate = 0.20;
    windMask = 0.0;
    windMix = 0.0;
    waterSparkle = 0.0;
    addGlow = vec3(0.0);

    if (sc == 0) {
      float skyClouds = ellipMask(uv, vec2(0.76, 0.18), vec2(0.30, 0.22), 0.55)
                      + ellipMask(uv, vec2(0.24, 0.08), vec2(0.20, 0.12), 0.6) * 0.55;
      float valleyMist = ellipMask(uv, vec2(0.70, 0.64), vec2(0.24, 0.22), 0.55)
                       + ellipMask(uv, vec2(0.56, 0.80), vec2(0.28, 0.16), 0.55) * 0.85;
      float spireGuard = 1.0 - ellipMask(uv, vec2(0.36, 0.30), vec2(0.11, 0.22), 0.4);
      float peakGuard = 1.0 - ellipMask(uv, vec2(0.63, 0.37), vec2(0.08, 0.15), 0.38) * 0.85;
      flowMask = clamp((skyClouds + valleyMist) * spireGuard * peakGuard, 0.0, 1.0);
      flowVel = vec2(0.022, -0.006);
      flowRate = 0.14;
      flowMix = clamp(flowMask * 0.88, 0.0, 0.88);

      float windBand = ellipMask(uv, vec2(0.22, 0.54), vec2(0.18, 0.22), 0.65)
                     + ellipMask(uv, vec2(0.54, 0.78), vec2(0.26, 0.16), 0.6);
      windVel = vec2(0.024, 0.014);
      windRate = 0.20;
      windMask = clamp(windBand * 0.65, 0.0, 0.7);
      windMix = clamp(windBand * 0.42, 0.0, 0.45);

      float foliageWind = clamp(
        ellipMask(uv, vec2(0.12, 0.62), vec2(0.13, 0.24), 0.55) +
        ellipMask(uv, vec2(0.46, 0.88), vec2(0.12, 0.14), 0.55) +
        ellipMask(uv, vec2(0.92, 0.64), vec2(0.10, 0.22), 0.55) +
        ellipMask(uv, vec2(0.27, 0.72), vec2(0.04, 0.07), 0.5) * 0.85,
        0.0, 1.0
      );
      sampleUv = clamp(uv + vec2(
        sin(uTime * 1.9 + uv.y * 26.0 + uv.x * 12.0) * 0.0024,
        cos(uTime * 1.4 + uv.x * 22.0) * 0.0014
      ) * foliageWind, 0.002, 0.998);

      float sunGlow = ellipMask(uv, vec2(0.80, 0.16), vec2(0.36, 0.28), 0.85);
      addGlow = vec3(0.07, 0.052, 0.024) * sunGlow * (0.5 + 0.5 * sin(uTime * 0.65));
    } else if (sc == 1) {
      float mainMoonGuard = 1.0 - ellipMask(uv, vec2(0.36, 0.19), vec2(0.085, 0.13), 0.45) * 0.75;
      float smallMoonGuard = 1.0 - ellipMask(uv, vec2(0.22, 0.13), vec2(0.055, 0.075), 0.35);
      float cloudMask = rectMask(uv, vec2(0.08, 0.04), vec2(0.72, 0.30), vec2(0.08, 0.08))
                      * mainMoonGuard * smallMoonGuard;
      float mistMask = ellipMask(uv, vec2(0.50, 0.48), vec2(0.22, 0.15), 0.6) * 0.72
                     + ellipMask(uv, vec2(0.45, 0.84), vec2(0.32, 0.16), 0.55) * 0.68;
      flowMask = clamp(cloudMask + mistMask * 0.65, 0.0, 1.0);
      flowVel = vec2(0.020, -0.002);
      flowRate = 0.13;
      flowMix = clamp(flowMask * 0.82, 0.0, 0.82);

      windMask = rectMask(uv, vec2(0.648, 0.625), vec2(0.715, 0.765), vec2(0.016, 0.028));
      windVel = vec2(0.001, 0.036);
      windRate = 0.45;
      windMix = windMask * 0.92;

      float riverMask = ellipMask(uv, vec2(0.42, 0.78), vec2(0.08, 0.15), 0.45)
                      + ellipMask(uv, vec2(0.70, 0.88), vec2(0.08, 0.11), 0.45);
      float windCloak = ellipMask(uv, vec2(0.255, 0.635), vec2(0.042, 0.062), 0.45)
                      + ellipMask(uv, vec2(0.18, 0.86), vec2(0.18, 0.12), 0.55) * 0.52;

      vec2 ripUv = uv;
      ripUv.x += sin(uv.y * 165.0 - uTime * 2.2 + uv.x * 35.0) * 0.0018 * clamp(riverMask, 0.0, 1.0);
      ripUv += vec2(
        sin(uTime * 2.8 + uv.y * 34.0) * 0.0028,
        cos(uTime * 2.2 + uv.x * 28.0) * 0.0016
      ) * clamp(windCloak, 0.0, 1.0);
      sampleUv = clamp(ripUv, 0.002, 0.998);

      float spray = ellipMask(uv, vec2(0.68, 0.76), vec2(0.055, 0.045), 0.65);
      float moonGlow = ellipMask(uv, vec2(0.36, 0.19), vec2(0.22, 0.30), 0.85);
      addGlow = vec3(0.05, 0.08, 0.09) * spray * (0.5 + 0.5 * sin(uTime * 1.4))
              + vec3(0.025, 0.055, 0.065) * moonGlow * (0.5 + 0.5 * sin(uTime * 0.55));
    } else {
      float pierCutout = 1.0 - ellipMask(uv, vec2(0.27, 0.91), vec2(0.23, 0.16), 0.22);
      float leftDockCutout = 1.0 - rectMask(uv, vec2(0.00, 0.00), vec2(0.34, 0.80), vec2(0.04, 0.035));
      float midBoatsCutout = 1.0 - rectMask(uv, vec2(0.34, 0.55), vec2(0.84, 0.78), vec2(0.04, 0.03));
      float rightShipCutout = 1.0 - ellipMask(uv, vec2(0.89, 0.68), vec2(0.07, 0.11), 0.3);
      float waterBase = mix(smoothstep(0.77, 0.83, uv.y), smoothstep(0.73, 0.79, uv.y), smoothstep(0.45, 0.85, uv.x));
      float waterMask = waterBase * pierCutout * leftDockCutout * midBoatsCutout * rightShipCutout;
      waterSparkle = waterMask;

      float waveX = sin(uv.y * 210.0 - uTime * 2.0 + sin(uv.x * 38.0 + uTime * 0.65)) * 0.0014;
      float waveY = cos(uv.x * 86.0 + uTime * 1.4) * 0.0006;
      sampleUv = clamp(uv + vec2(waveX, waveY) * waterMask, 0.002, 0.998);

      float smokeMask = ellipMask(uv, vec2(0.18, 0.38), vec2(0.06, 0.085), 0.6)
                      + ellipMask(uv, vec2(0.41, 0.41), vec2(0.07, 0.085), 0.6)
                      + ellipMask(uv, vec2(0.65, 0.31), vec2(0.075, 0.085), 0.6);
      flowMask = clamp(smokeMask, 0.0, 1.0);
      flowVel = vec2(0.016, -0.024);
      flowRate = 0.20;
      flowMix = clamp(flowMask * 0.82, 0.0, 0.82);

      float skyHaze = ellipMask(uv, vec2(0.84, 0.24), vec2(0.26, 0.32), 0.65);
      windMask = skyHaze * 0.7;
      windVel = vec2(0.014, -0.005);
      windRate = 0.11;
      windMix = skyHaze * 0.45;

      float rayField = ellipMask(uv, vec2(0.82, 0.22), vec2(0.42, 0.45), 0.85);
      float lantern = ellipMask(uv, vec2(0.398, 0.796), vec2(0.042, 0.068), 0.75);
      float flicker = 0.72 + 0.28 * sin(uTime * 3.4) * cos(uTime * 2.1);
      addGlow = vec3(0.055, 0.048, 0.025) * rayField * (0.5 + 0.5 * sin(uTime * 0.58))
              + vec3(0.18, 0.10, 0.02) * lantern * flicker;
    }
  }

  void main() {
    float blendT = smoothstep(0.0, 1.0, uBlend);

    vec3 colA = vec3(0.0);
    if (blendT < 0.999) {
      vec2 rawA = mapCoverUv(uImgResA);
      vec2 uvA; vec2 sUvA; vec2 fVelA; float fRateA; float fMaskA; float fMixA;
      vec2 wVelA; float wRateA; float wMaskA; float wMixA; float sparkA; vec3 glowA;
      computeSceneWarp(uSceneA, rawA, uvA, sUvA, fVelA, fRateA, fMaskA, fMixA, wVelA, wRateA, wMaskA, wMixA, sparkA, glowA);

      colA = texture2D(uTexA, sUvA).rgb;
      if (fMaskA > 0.002) {
        float p0 = fract(uTime * fRateA);
        float p1 = fract(p0 + 0.5);
        float b = abs(2.0 * p0 - 1.0);
        vec3 c0 = texture2D(uTexA, clamp(uvA - fVelA * (p0 - 0.5) * fMaskA, 0.002, 0.998)).rgb;
        vec3 c1 = texture2D(uTexA, clamp(uvA - fVelA * (p1 - 0.5) * fMaskA, 0.002, 0.998)).rgb;
        colA = mix(colA, mix(c0, c1, b), fMixA);
      }
      if (wMaskA > 0.002) {
        float p0 = fract(uTime * wRateA);
        float p1 = fract(p0 + 0.5);
        float b = abs(2.0 * p0 - 1.0);
        vec3 c0 = texture2D(uTexA, clamp(uvA - wVelA * (p0 - 0.5) * wMaskA, 0.002, 0.998)).rgb;
        vec3 c1 = texture2D(uTexA, clamp(uvA - wVelA * (p1 - 0.5) * wMaskA, 0.002, 0.998)).rgb;
        colA = mix(colA, mix(c0, c1, b), wMixA);
      }
      if (sparkA > 0.002) {
        float lum = dot(colA, vec3(0.299, 0.587, 0.114));
        float sp = pow(max(0.0, sin(uvA.x * 88.0 - uTime * 1.8) * cos(uvA.y * 145.0 + uTime * 1.4)), 4.0);
        colA += vec3(0.14, 0.12, 0.06) * sparkA * smoothstep(0.46, 0.82, lum) * sp;
      }
      colA += glowA;
    }

    vec3 colB = vec3(0.0);
    if (blendT > 0.001) {
      vec2 rawB = mapCoverUv(uImgResB);
      vec2 uvB; vec2 sUvB; vec2 fVelB; float fRateB; float fMaskB; float fMixB;
      vec2 wVelB; float wRateB; float wMaskB; float wMixB; float sparkB; vec3 glowB;
      computeSceneWarp(uSceneB, rawB, uvB, sUvB, fVelB, fRateB, fMaskB, fMixB, wVelB, wRateB, wMaskB, wMixB, sparkB, glowB);

      colB = texture2D(uTexB, sUvB).rgb;
      if (fMaskB > 0.002) {
        float p0 = fract(uTime * fRateB);
        float p1 = fract(p0 + 0.5);
        float b = abs(2.0 * p0 - 1.0);
        vec3 c0 = texture2D(uTexB, clamp(uvB - fVelB * (p0 - 0.5) * fMaskB, 0.002, 0.998)).rgb;
        vec3 c1 = texture2D(uTexB, clamp(uvB - fVelB * (p1 - 0.5) * fMaskB, 0.002, 0.998)).rgb;
        colB = mix(colB, mix(c0, c1, b), fMixB);
      }
      if (wMaskB > 0.002) {
        float p0 = fract(uTime * wRateB);
        float p1 = fract(p0 + 0.5);
        float b = abs(2.0 * p0 - 1.0);
        vec3 c0 = texture2D(uTexB, clamp(uvB - wVelB * (p0 - 0.5) * wMaskB, 0.002, 0.998)).rgb;
        vec3 c1 = texture2D(uTexB, clamp(uvB - wVelB * (p1 - 0.5) * wMaskB, 0.002, 0.998)).rgb;
        colB = mix(colB, mix(c0, c1, b), wMixB);
      }
      if (sparkB > 0.002) {
        float lum = dot(colB, vec3(0.299, 0.587, 0.114));
        float sp = pow(max(0.0, sin(uvB.x * 88.0 - uTime * 1.8) * cos(uvB.y * 145.0 + uTime * 1.4)), 4.0);
        colB += vec3(0.14, 0.12, 0.06) * sparkB * smoothstep(0.46, 0.82, lum) * sp;
      }
      colB += glowB;
    }

    vec3 finalCol = mix(colA, colB, blendT);
    gl_FragColor = vec4(finalCol, 1.0);
  }
`

function sceneIdToInt(id: SplashSceneId): number {
  return id === "ionia" ? 0 : id === "moonlit" ? 1 : 2
}

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type)
  if (!s) return null
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s)
    return null
  }
  return s
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image()
    img.referrerPolicy = "no-referrer"
    img.onload = () => resolve(img)
    img.onerror = (e) => reject(e)
    img.src = src
  })
}

function createGlowSprite(size: number, stops: Array<[number, string]>) {
  const c = document.createElement("canvas")
  c.width = size
  c.height = size
  const gctx = c.getContext("2d")
  if (!gctx) return c
  const half = size / 2
  const grad = gctx.createRadialGradient(half, half, 0, half, half, half)
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color)
  }
  gctx.fillStyle = grad
  gctx.fillRect(0, 0, size, size)
  return c
}

function createRng(seedInit: number) {
  let s = seedInit >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

export function ChillCitadelBackdrop({
  scene = "ionia",
  autoCycle = false,
  cycleIntervalMs = 15500,
  transitionDurationMs = 2600,
  paused = false,
  speedMultiplier = 1,
  className = "",
  onReady,
  onSceneChange,
}: ChillCitadelBackdropProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const autoCycleRef = useRef<boolean>(autoCycle)
  const pausedRef = useRef<boolean>(paused)
  const speedRef = useRef<number>(speedMultiplier)
  const cycleIntervalRef = useRef<number>(cycleIntervalMs)
  const transitionDurRef = useRef<number>(transitionDurationMs)
  const onReadyRef = useRef(onReady)
  const onSceneChangeRef = useRef(onSceneChange)

  const transitionStateRef = useRef<{
    sceneA: SplashSceneId
    sceneB: SplashSceneId
    blend: number
    transitioning: boolean
    elapsedInScene: number
  }>({
    sceneA: scene,
    sceneB: scene,
    blend: 0,
    transitioning: false,
    elapsedInScene: 0,
  })

  const pointerRef = useRef<{ x: number; y: number; tx: number; ty: number }>({
    x: 0,
    y: 0,
    tx: 0,
    ty: 0,
  })
  const texturesRef = useRef<Partial<Record<SplashSceneId, { tex: WebGLTexture; w: number; h: number }>>>({})
  const [ready, setReady] = useState(false)

  useEffect(() => {
    onReadyRef.current = onReady
  }, [onReady])

  useEffect(() => {
    onSceneChangeRef.current = onSceneChange
  }, [onSceneChange])

  useEffect(() => {
    autoCycleRef.current = autoCycle
  }, [autoCycle])

  useEffect(() => {
    cycleIntervalRef.current = cycleIntervalMs
  }, [cycleIntervalMs])

  useEffect(() => {
    transitionDurRef.current = transitionDurationMs
  }, [transitionDurationMs])

  useEffect(() => {
    pausedRef.current = paused
  }, [paused])

  useEffect(() => {
    speedRef.current = speedMultiplier
  }, [speedMultiplier])

  // Smoothly cross-fade whenever external `scene` prop changes
  useEffect(() => {
    const st = transitionStateRef.current
    const currentVisible = st.blend > 0.5 ? st.sceneB : st.sceneA
    if (scene !== currentVisible && texturesRef.current[scene]) {
      st.sceneA = currentVisible
      st.sceneB = scene
      st.blend = 0
      st.transitioning = true
      st.elapsedInScene = 0
    } else if (!texturesRef.current[scene]) {
      st.sceneA = scene
      st.sceneB = scene
      st.blend = 0
      st.transitioning = false
    }
  }, [scene])

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2
      pointerRef.current.tx = Math.max(-1, Math.min(1, nx))
      pointerRef.current.ty = Math.max(-1, Math.min(1, ny))
    }
    window.addEventListener("pointermove", onPointerMove, { passive: true })
    return () => window.removeEventListener("pointermove", onPointerMove)
  }, [])

  useEffect(() => {
    const glCanvas = glCanvasRef.current
    const fxCanvas = fxCanvasRef.current
    if (!glCanvas || !fxCanvas || typeof window === "undefined") return

    const gl = glCanvas.getContext("webgl", { alpha: false, antialias: true, preserveDrawingBuffer: true })
    const fxCtx = fxCanvas.getContext("2d", { alpha: true })
    if (!fxCtx) return

    let disposed = false
    let rafId = 0

    const reducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false

    const syncSizes = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const viewW = Math.max(1, glCanvas.clientWidth || window.innerWidth)
      const viewH = Math.max(1, glCanvas.clientHeight || window.innerHeight)
      const tw = Math.floor(viewW * dpr)
      const th = Math.floor(viewH * dpr)
      if (glCanvas.width !== tw || glCanvas.height !== th) {
        glCanvas.width = tw
        glCanvas.height = th
      }
      if (fxCanvas.width !== tw || fxCanvas.height !== th) {
        fxCanvas.width = tw
        fxCanvas.height = th
      }
    }

    syncSizes()
    window.addEventListener("resize", syncSizes)

    const warmGlow = createGlowSprite(64, [
      [0, "rgba(255, 248, 214, 1)"],
      [0.25, "rgba(246, 208, 122, 0.70)"],
      [0.62, "rgba(228, 178, 86, 0.16)"],
      [1, "rgba(228, 178, 86, 0)"],
    ])
    const mistGlow = createGlowSprite(64, [
      [0, "rgba(226, 250, 255, 0.92)"],
      [0.28, "rgba(134, 218, 224, 0.62)"],
      [0.65, "rgba(96, 178, 200, 0.14)"],
      [1, "rgba(96, 178, 200, 0)"],
    ])
    const fogPuff = createGlowSprite(128, [
      [0, "rgba(246, 240, 226, 0.24)"],
      [0.52, "rgba(196, 204, 214, 0.09)"],
      [1, "rgba(160, 176, 194, 0)"],
    ])
    const raySprite = createGlowSprite(128, [
      [0, "rgba(255, 240, 190, 0.34)"],
      [0.45, "rgba(245, 205, 132, 0.12)"],
      [1, "rgba(245, 205, 132, 0)"],
    ])

    const rng = createRng(482917)
    const motes = Array.from({ length: 42 }, (_, i) => ({
      x: rng(),
      y: rng(),
      r: 0.0022 + rng() * 0.0036,
      vx: 0.006 + rng() * 0.008,
      vy: 0.005 + rng() * 0.011,
      driftAmp: 0.012 + rng() * 0.018,
      driftSpeed: 0.55 + rng() * 0.75,
      phase: rng() * Math.PI * 2,
      alpha: 0.28 + rng() * 0.48,
      alt: i % 3 === 0,
    }))

    const mists = Array.from({ length: 8 }, (_, i) => ({
      x: rng(),
      y: 0.45 + (i / 8) * 0.42,
      w: 0.28 + rng() * 0.24,
      h: 0.09 + rng() * 0.08,
      speed: 0.0045 + rng() * 0.0055,
      alpha: 0.14 + rng() * 0.14,
      phase: rng() * Math.PI * 2,
    }))

    const birds = Array.from({ length: 6 }, (_, i) => ({
      x: 0.22 + i * 0.032 + rng() * 0.015,
      y: 0.24 + (rng() - 0.5) * 0.08,
      speed: 0.008 + rng() * 0.004,
      scale: 0.65 + rng() * 0.35,
      flapSpeed: 3.1 + rng() * 1.4,
      phase: rng() * Math.PI * 2,
    }))

    const moonlitWindows = [
      [0.648, 0.410], [0.664, 0.398], [0.692, 0.415], [0.715, 0.402],
      [0.742, 0.428], [0.778, 0.416], [0.822, 0.422], [0.875, 0.414],
      [0.916, 0.365], [0.608, 0.445],
    ]

    let program: WebGLProgram | null = null
    let uTexALoc: WebGLUniformLocation | null = null
    let uTexBLoc: WebGLUniformLocation | null = null
    let uResLoc: WebGLUniformLocation | null = null
    let uImgResALoc: WebGLUniformLocation | null = null
    let uImgResBLoc: WebGLUniformLocation | null = null
    let uTimeLoc: WebGLUniformLocation | null = null
    let uPointerLoc: WebGLUniformLocation | null = null
    let uSceneALoc: WebGLUniformLocation | null = null
    let uSceneBLoc: WebGLUniformLocation | null = null
    let uBlendLoc: WebGLUniformLocation | null = null
    const loadedImgs: Partial<Record<SplashSceneId, HTMLImageElement>> = {}

    if (gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
      if (vs && fs) {
        program = gl.createProgram()
        if (program) {
          gl.attachShader(program, vs)
          gl.attachShader(program, fs)
          gl.linkProgram(program)
          if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
            gl.useProgram(program)
            const buf = gl.createBuffer()
            gl.bindBuffer(gl.ARRAY_BUFFER, buf)
            gl.bufferData(
              gl.ARRAY_BUFFER,
              new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
              gl.STATIC_DRAW
            )
            const aPos = gl.getAttribLocation(program, "aPos")
            gl.enableVertexAttribArray(aPos)
            gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

            uTexALoc = gl.getUniformLocation(program, "uTexA")
            uTexBLoc = gl.getUniformLocation(program, "uTexB")
            uResLoc = gl.getUniformLocation(program, "uRes")
            uImgResALoc = gl.getUniformLocation(program, "uImgResA")
            uImgResBLoc = gl.getUniformLocation(program, "uImgResB")
            uTimeLoc = gl.getUniformLocation(program, "uTime")
            uPointerLoc = gl.getUniformLocation(program, "uPointer")
            uSceneALoc = gl.getUniformLocation(program, "uSceneA")
            uSceneBLoc = gl.getUniformLocation(program, "uSceneB")
            uBlendLoc = gl.getUniformLocation(program, "uBlend")
          } else {
            program = null
          }
        }
      }
    }

    const uploadTexture = (id: SplashSceneId, img: HTMLImageElement) => {
      loadedImgs[id] = img
      if (!gl) return
      const tex = gl.createTexture()
      if (!tex) return
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
      texturesRef.current[id] = { tex, w: img.naturalWidth, h: img.naturalHeight }
    }

    const init = async () => {
      try {
        const initialId = transitionStateRef.current.sceneA
        const firstImg = await loadImage(SPLASH_SCENE_SOURCES[initialId])
        if (disposed) return
        uploadTexture(initialId, firstImg)
        setReady(true)
        onReadyRef.current?.()

        const others = SPLASH_SCENE_ORDER.filter((k) => k !== initialId)
        Promise.all(others.map((k) => loadImage(SPLASH_SCENE_SOURCES[k]).then((img) => ({ k, img }))))
          .then((results) => {
            if (disposed) return
            for (const r of results) uploadTexture(r.k, r.img)
          })
          .catch(() => {})

        let simTime = 0
        let lastNow = performance.now()

        const renderSceneFxPass = (
          scId: SplashSceneId,
          weight: number,
          mapW: number,
          mapH: number,
          toPx: (nx: number, ny: number) => { x: number; y: number }
        ) => {
          if (weight <= 0.01) return

          // Soft drifting valley fog puffs
          fxCtx.save()
          fxCtx.globalCompositeOperation = "screen"
          for (const m of mists) {
            const mx = (m.x + simTime * m.speed) % 1.3 - 0.15
            const my = m.y + Math.sin(simTime * 0.24 + m.phase) * 0.012
            const pos = toPx(mx, my)
            const pw = m.w * mapW
            const ph = m.h * mapH
            fxCtx.globalAlpha = m.alpha * (scId === "moonlit" ? 0.62 : 0.72) * weight
            fxCtx.drawImage(fogPuff, pos.x - pw * 0.5, pos.y - ph * 0.5, pw, ph)
          }

          if (scId === "ionia") {
            const sun = toPx(0.80, 0.16)
            for (let r = 0; r < 3; r++) {
              const ang = 0.55 + r * 0.22 + Math.sin(simTime * 0.22 + r) * 0.03
              fxCtx.save()
              fxCtx.translate(sun.x, sun.y)
              fxCtx.rotate(ang)
              fxCtx.globalAlpha = 0.24 * (0.72 + 0.28 * Math.sin(simTime * 0.4 + r * 1.3)) * weight
              fxCtx.drawImage(raySprite, -mapW * 0.09, 0, mapW * 0.18, mapH * 0.72)
              fxCtx.restore()
            }
          } else if (scId === "harbor") {
            const sun = toPx(0.92, 0.06)
            for (let r = 0; r < 4; r++) {
              const ang = 0.52 + r * 0.16 + Math.sin(simTime * 0.25 + r) * 0.025
              fxCtx.save()
              fxCtx.translate(sun.x, sun.y)
              fxCtx.rotate(ang)
              fxCtx.globalAlpha = 0.22 * (0.75 + 0.25 * Math.sin(simTime * 0.45 + r)) * weight
              fxCtx.drawImage(raySprite, -mapW * 0.08, 0, mapW * 0.16, mapH * 0.85)
              fxCtx.restore()
            }
          } else if (scId === "moonlit") {
            for (let i = 0; i < moonlitWindows.length; i++) {
              const [wx, wy] = moonlitWindows[i]
              const p = toPx(wx, wy)
              const pulse = 0.45 + 0.55 * Math.sin(simTime * 1.7 + i * 1.9)
              const rad = mapW * 0.009
              fxCtx.globalAlpha = pulse * 0.72 * weight
              fxCtx.drawImage(warmGlow, p.x - rad, p.y - rad, rad * 2, rad * 2)
            }
          }
          fxCtx.restore()

          if (scId === "ionia" || scId === "harbor") {
            fxCtx.save()
            fxCtx.globalAlpha = weight
            fxCtx.strokeStyle =
              scId === "ionia" ? "rgba(88, 76, 62, 0.42)" : "rgba(44, 58, 56, 0.46)"
            fxCtx.lineWidth = Math.max(1, mapW * 0.0009)
            for (const b of birds) {
              const bxN = ((b.x + simTime * b.speed) % 1.15) - 0.08
              const byN =
                (scId === "ionia" ? 0.44 : 0.16) +
                (b.y - 0.24) +
                Math.sin(simTime * 0.85 + b.phase) * 0.01
              const p = toPx(bxN, byN)
              const s = b.scale * (mapW * 0.0038)
              const wing = Math.sin(simTime * b.flapSpeed + b.phase) * s * 0.65
              fxCtx.beginPath()
              fxCtx.moveTo(p.x - s, p.y - wing)
              fxCtx.quadraticCurveTo(p.x - s * 0.35, p.y - s * 0.25, p.x, p.y)
              fxCtx.quadraticCurveTo(p.x + s * 0.35, p.y - s * 0.25, p.x + s, p.y - wing)
              fxCtx.stroke()
            }
            fxCtx.restore()
          }

          fxCtx.save()
          fxCtx.globalCompositeOperation = "screen"
          for (const m of motes) {
            const xLoop =
              scId === "ionia"
                ? (((m.x + simTime * m.vx) % 1.1) + 1.1) % 1.1 - 0.05
                : (((m.x + Math.sin(simTime * m.driftSpeed + m.phase) * m.driftAmp) % 1.1) + 1.1) %
                    1.1 -
                  0.05
            const yLoop =
              scId === "moonlit"
                ? (((m.y + simTime * m.vy * 0.6) % 1.1) + 1.1) % 1.1 - 0.05
                : (((m.y - simTime * m.vy) % 1.1) + 1.1) % 1.1 - 0.05
            const p = toPx(
              xLoop + Math.sin(simTime * m.driftSpeed + m.phase) * m.driftAmp * 0.5,
              yLoop
            )
            const twinkle = 0.4 + 0.6 * Math.sin(simTime * 1.65 + m.phase * 1.7)
            const rad = m.r * mapW * 2.4
            const sprite = scId === "moonlit" ? (m.alt ? warmGlow : mistGlow) : warmGlow
            fxCtx.globalAlpha = m.alpha * twinkle * weight
            fxCtx.drawImage(sprite, p.x - rad, p.y - rad, rad * 2, rad * 2)
          }
          fxCtx.restore()
        }

        const renderFrame = (now: number) => {
          if (disposed) return
          const frameDt = Math.max(0, (now - lastNow) / 1000)
          const rawDt = Math.min(0.05, frameDt)
          const wallDt = Math.min(0.5, frameDt)
          lastNow = now

          if (!pausedRef.current && !reducedMotion) {
            simTime += rawDt * speedRef.current
          }

          // Advance smooth auto-cycling or manual cross-fade transition using real wall-clock delta
          const st = transitionStateRef.current
          if (!pausedRef.current && !reducedMotion) {
            if (st.transitioning) {
              const durSec = Math.max(0.4, transitionDurRef.current / 1000)
              st.blend += wallDt / durSec
              if (st.blend >= 1) {
                st.sceneA = st.sceneB
                st.blend = 0
                st.transitioning = false
                st.elapsedInScene = 0
                onSceneChangeRef.current?.(st.sceneA)
              }
            } else if (autoCycleRef.current) {
              st.elapsedInScene += wallDt * 1000
              if (st.elapsedInScene >= cycleIntervalRef.current) {
                const curIdx = SPLASH_SCENE_ORDER.indexOf(st.sceneA)
                const nextId = SPLASH_SCENE_ORDER[(curIdx + 1) % SPLASH_SCENE_ORDER.length]
                if (texturesRef.current[nextId] || loadedImgs[nextId]) {
                  st.sceneB = nextId
                  st.blend = 0
                  st.transitioning = true
                  st.elapsedInScene = 0
                }
              }
            }
          }

          const ptr = pointerRef.current
          ptr.x += (ptr.tx - ptr.x) * 0.055
          ptr.y += (ptr.ty - ptr.y) * 0.055

          const texA = texturesRef.current[st.sceneA]
          const texB = texturesRef.current[st.sceneB] ?? texA
          const fallbackA = loadedImgs[st.sceneA] || firstImg
          const fallbackB = loadedImgs[st.sceneB] || fallbackA

          const cw = glCanvas.width
          const ch = glCanvas.height
          const imgW = texA?.w || fallbackA.naturalWidth || 1376
          const imgH = texA?.h || fallbackA.naturalHeight || 768
          const smoothBlend = st.blend * st.blend * (3 - 2 * st.blend)

          // 1. WebGL Dual-Texture Cross-Fade Shader Pass
          if (gl && program && texA && texB) {
            gl.viewport(0, 0, cw, ch)
            gl.useProgram(program)

            gl.activeTexture(gl.TEXTURE0)
            gl.bindTexture(gl.TEXTURE_2D, texA.tex)
            gl.uniform1i(uTexALoc, 0)

            gl.activeTexture(gl.TEXTURE1)
            gl.bindTexture(gl.TEXTURE_2D, texB.tex)
            gl.uniform1i(uTexBLoc, 1)

            gl.uniform2f(uResLoc, cw, ch)
            gl.uniform2f(uImgResALoc, texA.w, texA.h)
            gl.uniform2f(uImgResBLoc, texB.w, texB.h)
            gl.uniform1f(uTimeLoc, simTime)
            gl.uniform2f(uPointerLoc, ptr.x, ptr.y)
            gl.uniform1i(uSceneALoc, sceneIdToInt(st.sceneA))
            gl.uniform1i(uSceneBLoc, sceneIdToInt(st.sceneB))
            gl.uniform1f(uBlendLoc, st.transitioning ? st.blend : 0)
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
          } else {
            // Graceful 2D cross-fade fallback
            fxCtx.clearRect(0, 0, cw, ch)
            const drawFallback = (img: HTMLImageElement, alpha: number) => {
              if (!img || alpha <= 0.01) return
              const iw = img.naturalWidth || 1376
              const ih = img.naturalHeight || 768
              const scale = Math.max(cw / iw, ch / ih) * 1.04
              const dw = iw * scale
              const dh = ih * scale
              const dx = (cw - dw) * 0.5 - ptr.x * 14
              const dy = (ch - dh) * 0.5 - ptr.y * 9
              fxCtx.save()
              fxCtx.globalAlpha = alpha
              fxCtx.drawImage(img, dx, dy, dw, dh)
              fxCtx.restore()
            }
            drawFallback(fallbackA, st.transitioning ? 1 - smoothBlend : 1)
            if (st.transitioning && fallbackB) drawFallback(fallbackB, smoothBlend)
          }

          if (gl && program && texA) {
            fxCtx.clearRect(0, 0, cw, ch)
          }

          const coverScale = Math.max(cw / imgW, ch / imgH)
          const mapW = imgW * coverScale
          const mapH = imgH * coverScale
          const mapX = (cw - mapW) * 0.5
          const mapY = (ch - mapH) * 0.5
          const breath = 1.038 + 0.012 * (0.5 + 0.5 * Math.sin(simTime * 0.22))

          const toPx = (nx: number, ny: number) => {
            const sx = (nx - 0.5) * breath + 0.5 - Math.sin(simTime * 0.14) * 0.0045
            const sy = (ny - 0.5) * breath + 0.5 - Math.cos(simTime * 0.11) * 0.003
            return {
              x: mapX + sx * mapW + ptr.x * 16,
              y: mapY + sy * mapH + ptr.y * 10,
            }
          }

          // 2. Cross-faded 2D Atmospheric FX
          if (st.transitioning) {
            renderSceneFxPass(st.sceneA, 1 - smoothBlend, mapW, mapH, toPx)
            renderSceneFxPass(st.sceneB, smoothBlend, mapW, mapH, toPx)
          } else {
            renderSceneFxPass(st.sceneA, 1, mapW, mapH, toPx)
          }

          // Subtle cinematic vignette
          const vig = fxCtx.createRadialGradient(
            cw * 0.5,
            ch * 0.48,
            Math.min(cw, ch) * 0.38,
            cw * 0.5,
            ch * 0.5,
            Math.max(cw, ch) * 0.82
          )
          vig.addColorStop(0, "rgba(0, 0, 0, 0)")
          vig.addColorStop(1, "rgba(4, 6, 11, 0.44)")
          fxCtx.fillStyle = vig
          fxCtx.fillRect(0, 0, cw, ch)

          if (!reducedMotion) {
            rafId = requestAnimationFrame(renderFrame)
          }
        }

        rafId = requestAnimationFrame(renderFrame)
      } catch {
        setReady(true)
        onReadyRef.current?.()
      }
    }

    init()

    return () => {
      disposed = true
      cancelAnimationFrame(rafId)
      window.removeEventListener("resize", syncSizes)
    }
  }, [])

  return (
    <div
      className={`fixed inset-0 w-full h-full pointer-events-none transition-opacity duration-700 ${
        ready ? "opacity-100" : "opacity-0"
      } ${className}`}
    >
      <canvas
        ref={glCanvasRef}
        aria-label="Splash Art động cõi Aetheria"
        className="absolute inset-0 w-full h-full block"
      />
      <canvas
        ref={fxCanvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full block"
      />
    </div>
  )
}
