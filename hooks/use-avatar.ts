"use client"

import { useMemo } from "react"
import { getAvatar, svgToDataUrl, type AvatarRequest } from "@/lib/game/avatar/avatar-cache"
import { HEROES_BY_ID } from "@/lib/game/data/heroes"

/**
 * Hook that returns an img src for a unit's avatar.
 * Priority: avatarUrl from hero template -> static WebP / SVG avatar-cache.
 */
export function useAvatar(req: AvatarRequest | null): string | null {
  return useMemo(() => {
    if (!req) return null
    const tpl = HEROES_BY_ID[req.templateId]
    if (tpl?.avatarUrl) return tpl.avatarUrl
    const svg = getAvatar(req)
    return svg ? svgToDataUrl(svg) : null
  }, [req?.templateId, req?.isEnemy]) // eslint-disable-line react-hooks/exhaustive-deps
}
