import test from "node:test"
import assert from "node:assert/strict"
import { HEROES } from "./data/heroes"
import { ITEMS } from "./data/items"
import {
  DEFAULT_HERO_FILTER,
  filterAndSortHeroes,
  getHeroEquipCount,
  normalizeVi,
} from "./hero-filter"
import type { OwnedHero } from "./types"

function makeOwned(templateId: string, uid: string, overrides: Partial<OwnedHero> = {}): OwnedHero {
  return {
    uid,
    templateId,
    level: 10,
    xp: 0,
    heroSkillPoints: 0,
    skillLevels: [1, 1, 1],
    equipment: {},
    equipmentInvUid: {},
    ...overrides,
  }
}

const tankTpl = HEROES.find(h => h.role === "tank")!
const warriorTpl = HEROES.find(h => h.role === "warrior")!
const marksmanTpl = HEROES.find(h => h.role === "marksman")!
const highTpl = HEROES.find(h => h.rarity === "celestial" && h.id !== tankTpl.id && h.id !== warriorTpl.id && h.id !== marksmanTpl.id)
  ?? HEROES.find(h => h.rarity === "mythic" && h.id !== tankTpl.id && h.id !== warriorTpl.id && h.id !== marksmanTpl.id)!

const weapon1 = ITEMS.find(i => i.slot === "weapon" && i.rarity === "common")!
const weapon2 = ITEMS.find(i => i.slot === "weapon" && i.rarity === "legendary")!
const armor1 = ITEMS.find(i => i.slot === "armor" && i.rarity === "rare")!
const armor2 = ITEMS.find(i => i.slot === "armor" && i.rarity === "legendary")!
const trinket1 = ITEMS.find(i => i.slot === "trinket" && i.rarity === "legendary")!

const sampleRoster: OwnedHero[] = [
  makeOwned(warriorTpl.id, "u1", { level: 22 }),
  makeOwned(tankTpl.id, "u2", { level: 30, equipment: { weapon: weapon1.id, armor: armor1.id } }),
  makeOwned(marksmanTpl.id, "u3", { level: 15, equipment: { weapon: weapon1.id } }),
  makeOwned(highTpl.id, "u4", { level: 40, equipment: { weapon: weapon2.id, armor: armor2.id, trinket: trinket1.id } }),
]

test("normalizeVi removes Vietnamese diacritics and maps đ -> d", () => {
  assert.equal(normalizeVi("Đỡ Đòn · Xạ Thủ · Đấu Sĩ"), "do don · xa thu · dau si")
})

test("filterAndSortHeroes filters by role including tank/đỡ đòn and search alias", () => {
  const tanks = filterAndSortHeroes(sampleRoster, { ...DEFAULT_HERO_FILTER, role: "tank" })
  assert.ok(tanks.some(h => h.uid === "u2"))
  assert.ok(tanks.every(h => HEROES.find(t => t.id === h.templateId)?.role === "tank"))

  const searchDoDon = filterAndSortHeroes(sampleRoster, { ...DEFAULT_HERO_FILTER, query: "đỡ đòn" })
  assert.ok(searchDoDon.some(h => h.uid === "u2"))

  const searchMarksman = filterAndSortHeroes(sampleRoster, { ...DEFAULT_HERO_FILTER, role: "marksman" })
  assert.ok(searchMarksman.some(h => h.uid === "u3"))
  assert.ok(searchMarksman.every(h => HEROES.find(t => t.id === h.templateId)?.role === "marksman"))

  const noAccentName = normalizeVi(marksmanTpl.name).slice(0, 4)
  const searchByName = filterAndSortHeroes(sampleRoster, { ...DEFAULT_HERO_FILTER, query: noAccentName })
  assert.ok(searchByName.some(h => h.uid === "u3"))
})

test("filterAndSortHeroes sorts by level, equip, rarity, origin, and power", () => {
  const byLevel = filterAndSortHeroes(sampleRoster, {
    ...DEFAULT_HERO_FILTER,
    sortBy: "level",
    sortDir: "desc",
  })
  assert.deepEqual(byLevel.map(h => h.uid), ["u4", "u2", "u1", "u3"])

  const byEquip = filterAndSortHeroes(sampleRoster, {
    ...DEFAULT_HERO_FILTER,
    sortBy: "equip",
    sortDir: "desc",
  })
  assert.equal(getHeroEquipCount(byEquip[0]), 3)
  assert.equal(byEquip[0].uid, "u4")
  assert.equal(byEquip[1].uid, "u2")
  assert.equal(byEquip[2].uid, "u3")
  assert.equal(byEquip[3].uid, "u1")

  const byOriginAsc = filterAndSortHeroes(sampleRoster, {
    ...DEFAULT_HERO_FILTER,
    sortBy: "origin",
    sortDir: "asc",
  })
  assert.equal(byOriginAsc.length, 4)

  const byPower = filterAndSortHeroes(sampleRoster, {
    ...DEFAULT_HERO_FILTER,
    sortBy: "power",
    sortDir: "desc",
  })
  assert.equal(byPower[0].uid, "u4")
})
