/**
 * AI Web Worker — Kỹ thuật: Separate Update Rate from Render Rate
 * aiChooseAction (CPU heavy) chạy off main thread → UI không bao giờ freeze
 */
declare const self: DedicatedWorkerGlobalScope

import { aiChooseAction } from '@/lib/game/engine/combat'
import type { CombatState, BattleUnit } from '@/lib/game/types'

export interface AIWorkerRequest {
  id: number
  combat: CombatState
  unit: BattleUnit
}

self.onmessage = (e: MessageEvent<AIWorkerRequest>) => {
  const { id, combat, unit } = e.data
  try {
    const action = aiChooseAction(combat, unit)
    self.postMessage({ id, action })
  } catch {
    const fallback = combat.units.find(u => u.side !== unit.side)
    self.postMessage({ id, action: { kind: 'basic', targetUid: fallback?.uid ?? '' } })
  }
}
