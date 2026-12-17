import type { HeroTemplate, Rarity, Stats } from "@/lib/game/types"
import { getOrderInnateForHero } from "@/lib/game/data/order-innates"
import { ROLE_SECONDARY_BASE } from "@/lib/game/progression"

// Default zero stat block helper
const z: Stats = {
  hp: 0,
  atk: 0,
  mag: 0,
  def: 0,
  res: 0,
  spd: 0,
  crit: 0,
  critDmg: 0,
  acc: 0,
  eva: 0,
  lifesteal: 0,
}

const s = (over: Partial<Stats>): Stats => ({ ...z, ...over })

// 48 heroes across 6 rarities (common 5, rare 8, epic 10, legendary 11, mythic 7, celestial 7)
export const HEROES: HeroTemplate[] = [
  // ============================================================
  // COMMON (5)
  // ============================================================
  {
    id: "h_borin",
    name: "Borin Thạch Phủ",
    title: "Lính Đánh Thuê Vùng Biên",
    rarity: "common",
    range: "melee",
    role: "warrior",
    origins: ["human"],
    baseStats: s({ hp: 4900, atk: 84, def: 110, res: 81 }),
    growth: { hp: 324, atk: 8.8, def: 4.4, res: 6.1 },
    skills: ["slash", "doubleStrike", "whirlwind"],
    bonusSkills: [
      { skillId: "executioner", unlockCondition: { type: "heroLevel", level: 30 } },
      { skillId: "bleedSlash", unlockCondition: { type: "allSkillsLevel", level: 3 } },
    ],
    passive: "ironWill",
    build: "bruiser",
    flavor: "Một cựu lính đánh thuê dày dạn, với chiếc rìu đôi và lời thề bảo vệ kẻ yếu.",
  },
  {
    id: "h_lyrra",
    name: "Lyrra Thanh Phong",
    title: "Cung Thủ Rừng Xanh",
    rarity: "common",
    range: "ranged",
    role: "marksman",
    origins: ["human"],
    baseStats: s({ hp: 4000, atk: 86, def: 73, res: 74 }),
    growth: { hp: 250, atk: 8.1, def: 2.1, res: 4.2 },
    skills: ["pierceShot", "rapidFire", "volley"],
        bonusSkills: [
      { skillId: "windArrow", unlockCondition: { type: "heroLevel", level: 20 } },
      { skillId: "phantomArrow", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "marksmanship",
    build: "attack-speed",
    flavor: "Cung thủ trẻ tuổi với mũi tên không bao giờ chệch hướng giữa làn gió rừng.",
  },
  {
    id: "h_grom",
    name: "Grom Răng Sói",
    title: "Chiến Binh Bộ Lạc",
    rarity: "common",
    range: "melee",
    role: "warrior",
    origins: ["beastkin"],
    baseStats: s({ hp: 4650, atk: 78, def: 96, res: 77 }),
    growth: { hp: 315, atk: 8.1, def: 3.9, res: 5.1 },
    skills: ["slash", "feralLeap", "whirlwind"],
        bonusSkills: [
      { skillId: "packHowl", unlockCondition: { type: "heroLevel", level: 20 } },
      { skillId: "berserkerRage", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "feralInstinct",
    build: "bruiser",
    flavor: "Hậu duệ bộ lạc sói tuyết, săn dữ thú từ tuổi mười ba.",
  },
  {
    id: "h_mirelle",
    name: "Mirelle Hồ Bích",
    title: "Học Trò Pháp Sư",
    rarity: "common",
    range: "ranged",
    role: "mage",
    origins: ["human"],
    baseStats: s({ hp: 4100, atk: 40, mag: 110, def: 60, res: 107 }),
    growth: { hp: 250, mag: 9.2, res: 4.9 , def: 2.0 },
    skills: ["arcaneBolt", "fireball", "chainLightning"],
        bonusSkills: [
      { skillId: "manaShatter", unlockCondition: { type: "heroLevel", level: 18 } },
      { skillId: "spellMirror", unlockCondition: { type: "allSkillsLevel", level: 3 } },
    ],
    passive: "arcaneAffinity",
    build: "burst",
    flavor: "Cô gái ham hiểu biết, học tinh thuật từ một quyển sách cũ trong rừng.",
  },
  {
    id: "h_otto",
    name: "Otto Khiên Sắt",
    title: "Cận Vệ Thành Phố",
    rarity: "common",
    range: "melee",
    role: "tank",
    origins: ["human"],
    baseStats: s({ hp: 5800, atk: 33, def: 126, res: 136 }),
    growth: { hp: 410, atk: 4.5, def: 5.5, res: 6.5 },
    skills: ["shieldBash", "ironBulwark", "taunt"],
        bonusSkills: [
      { skillId: "immovableStance", unlockCondition: { type: "heroLevel", level: 20 } },
      { skillId: "fortressBreaker", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "fortress",
    build: "tank",
    flavor: "Lính cận vệ trung thành, chiếc khiên đã chặn cả ngàn mũi tên.",
  },

  // ============================================================
  // RARE (5)
  // ============================================================
  {
    id: "h_zara",
    name: "Zara Lưỡi Bóng",
    title: "Sát Thủ Hội Trăng",
    rarity: "rare",
    range: "melee",
    role: "assassin",
    origins: ["human", "outlaw"],
    baseStats: s({ hp: 3280, atk: 82, def: 72, res: 88 }),
    growth: { hp: 200, atk: 8.5, def: 2.0, res: 3.8 },
    skills: ["shadowStrike", "bladeDance", "deathMark"],
    bonusSkills: [
      { skillId: "finalEclipse", unlockCondition: { type: "twoSkillsMaxLevel" } },
      { skillId: "poisonDart", unlockCondition: { type: "heroLevel", level: 25 } },
    ],
    passive: "shadowblade",
    build: "carry",
    flavor: "Cô lưu lạc giữa mạng lưới ngầm thành phố, chuyên xử lý quý tộc thối nát.",
  },
  {
    id: "h_thalas",
    name: "Thalas Lửa Ngàn",
    title: "Pyromancer Tha Hương",
    rarity: "rare",
    range: "ranged",
    role: "mage",
    origins: ["human", "elemental"],
    baseStats: s({ hp: 3600, atk: 31, mag: 94, def: 72, res: 100 }),
    growth: { hp: 215, mag: 9.5, res: 4.1 , def: 2.4 },
    skills: ["fireball", "iceLance", "meteor"],
        bonusSkills: [
      { skillId: "glacialTrap", unlockCondition: { type: "heroLevel", level: 22 } },
      { skillId: "infernalCore", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "elementalSurge",
    build: "burst",
    flavor: "Cha mẹ mất trong trận hỏa hoạn, anh học cách điều khiển ngọn lửa của định mệnh.",
  },
  {
    id: "h_ravi",
    name: "Ravi Móng Hổ",
    title: "Đấu Sĩ Hổ Tộc",
    rarity: "rare",
    range: "melee",
    role: "warrior",
    origins: ["beastkin"],
    baseStats: s({ hp: 4320, atk: 68, def: 108, res: 88 }),
    growth: { hp: 325, atk: 8.7, def: 4.5, res: 4.4 },
    skills: ["bleedSlash", "woundDeepen", "tigerPounce"],
        bonusSkills: [
      { skillId: "executioner", unlockCondition: { type: "heroLevel", level: 20 } },
      { skillId: "bloodFrenzy", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "bloodthirst",
    build: "bruiser",
    flavor: "Lãnh chúa mới của bộ lạc Hổ Vàng, vuốt anh sắc như lưỡi dao tử thần.",
  },
  {
    id: "h_ember",
    name: "Ember Núi Khói",
    title: "Pháo Thủ Lưu Vong",
    rarity: "rare",
    range: "ranged",
    role: "marksman",
    origins: ["human", "outlaw"],
    baseStats: s({ hp: 3650, atk: 105, def: 72, res: 81 }),
    growth: { hp: 218, atk: 10.8, def: 2.1, res: 3.7 },
    skills: ["pierceShot", "ricochetSlug", "trueShot"],
        bonusSkills: [
      { skillId: "scatterBomb", unlockCondition: { type: "heroLevel", level: 20 } },
      { skillId: "deadEyeShot", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "outlawSharpshooter",
    build: "attack-speed",
    flavor: "Một xạ thủ bị truy nã, súng trường cô không bao giờ rời tay.",
  },
  {
    id: "h_priestess",
    name: "Aelinor Ánh Bạc",
    title: "Nữ Tu Vầng Trăng",
    rarity: "rare",
    range: "ranged",
    role: "support",
    origins: ["human", "celestial"],
    baseStats: s({ hp: 5100, atk: 48, mag: 98, def: 98, res: 196 }),
    growth: { hp: 370, atk: 5.5, mag: 9.0, res: 10.8 , def: 3.0 },
    skills: ["heal", "blessing", "groupHeal"],
        bonusSkills: [
      { skillId: "prayerShield", unlockCondition: { type: "heroLevel", level: 22 } },
      { skillId: "moonlightSurge", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "guardianAura",
    build: "support",
    flavor: "Người được ban phước bởi Nữ Thần Trăng, ánh sáng cô chữa lành mọi vết thương.",
  },

  // ============================================================
  // EPIC (5)
  // ============================================================
  {
    id: "h_kael",
    name: "Kael Thiên Lôi",
    title: "Hoàng Tử Sấm",
    rarity: "epic",
    range: "melee",
    role: "warrior",
    origins: ["human", "elemental"],
    baseStats: s({ hp: 6600, atk: 78, mag: 24, def: 164, res: 121 }),
    growth: { hp: 450, atk: 12.4, def: 6.6, res: 5.3 },
    skills: ["slash", "chainLightning", "thunderOath"],
    bonusSkills: [
      { skillId: "executioner", unlockCondition: { type: "heroLevel", level: 25 } },
      { skillId: "bleedSlash", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "lightningRod",
    build: "bruiser",
    flavor: "Mang trong mình huyết thống thần sấm, mỗi đòn chém đều nổ tung như tia chớp — và anh hấp thụ mọi sét để đánh trở lại mạnh hơn.",
  },
  {
    id: "h_nyx",
    name: "Nyx Vũ Bóng",
    title: "Sát Thủ Hư Vô",
    rarity: "epic",
    range: "melee",
    role: "assassin",
    origins: ["demon", "outlaw"],
    baseStats: s({ hp: 4800, atk: 101, def: 109, res: 107 }),
    growth: { hp: 300, atk: 14.6, def: 2.8, res: 5.5 },
    skills: ["shadowStrike", "deathMark", "voidEclipse"],
    bonusSkills: [
      { skillId: "bloodFrenzy", unlockCondition: { type: "twoSkillsMaxLevel" } },
      { skillId: "bladeDance", unlockCondition: { type: "skillCombo", skillIds: ["shadowStrike", "deathMark"] } },
    ],
    passive: "voidPredator",
    build: "carry",
    flavor: "Bóng tối là vũ khí, nỗi sợ là thuốc độc — Nyx hòa vào hư vô rồi gặt hái linh hồn trước khi nạn nhân kịp nhận ra.",
  },
  {
    id: "h_ozric",
    name: "Ozric Mắt Bão",
    title: "Đại Pháp Sư Băng",
    rarity: "epic",
    range: "ranged",
    role: "mage",
    origins: ["ancient", "elemental"],
    baseStats: s({ hp: 5000, atk: 26, mag: 110, def: 82, res: 117 }),
    growth: { hp: 300, mag: 14.8, res: 5.2 , def: 2.5 },
    skills: ["iceLance", "chainLightning", "glacialPrison"],
    bonusSkills: [
      { skillId: "meteor", unlockCondition: { type: "allSkillsLevel", level: 4 } },
      { skillId: "iceAge", unlockCondition: { type: "battlesWon", count: 50 } },
    ],
    passive: "stormEye",
    build: "burst",
    flavor: "Một học giả 300 tuổi trong tháp băng — mắt anh quan sát cả vũ trụ như trận bão, và anh là tâm điểm tĩnh lặng của nó.",
  },
  {
    id: "h_vex",
    name: "Vex Cánh Sắt",
    title: "Lính Đánh Thuê Tương Lai",
    rarity: "epic",
    range: "ranged",
    role: "marksman",
    origins: ["cyber", "outlaw"],
    baseStats: s({ hp: 4850, atk: 110, def: 107, res: 88 }),
    growth: { hp: 324, atk: 13.7, def: 3.1, res: 4.6 },
    skills: ["pierceShot", "cyberOverdrive", "droneSalvo"],
    bonusSkills: [
      { skillId: "cyberRailgun", unlockCondition: { type: "heroLevel", level: 25 } },
      { skillId: "rapidFire", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "combatProtocol",
    build: "carry",
    flavor: "Bán mình cho tập đoàn công nghệ cổ, giờ cánh tay máy của Vex triển khai bầy drone tử thần trước khi đối thủ kịp nhắm súng.",
  },
  {
    id: "h_morgath",
    name: "Morgath Vĩnh Cửu",
    title: "Hộ Vệ Lăng Mộ",
    rarity: "epic",
    range: "melee",
    role: "tank",
    origins: ["undead", "ancient"],
    baseStats: s({ hp: 10500, atk: 33, def: 207, res: 196 }),
    growth: { hp: 650, atk: 7.4, def: 9.5, res: 8.8 },
    skills: ["shieldBash", "ironBulwark", "tombCurse"],
    bonusSkills: [
      { skillId: "soulChain", unlockCondition: { type: "heroLevel", level: 25 } },
      { skillId: "earthquake", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "deathlessGuard",
    build: "tank",
    flavor: "Một hiệp sĩ chết hàng ngàn năm trước, vẫn đứng gác lăng mộ chủ nhân — và lời nguyền cổ đại trong người anh sẽ không bao giờ để anh ngã.",
  },

  // ============================================================
  // LEGENDARY (5)
  // ============================================================
  {
    id: "h_seraphine",
    name: "Seraphine Bình Minh",
    title: "Thiên Thần Trừng Phạt",
    rarity: "legendary",
    range: "ranged",
    role: "support",
    origins: ["celestial", "human"],
    baseStats: s({ hp: 6050, atk: 23, mag: 76, def: 148, res: 198 }),
    growth: { hp: 450, mag: 9.8, res: 9.9 , def: 3.9 },
    skills: ["heal", "blessing", "divineAscension"],
    bonusSkills: [
      { skillId: "groupHeal", unlockCondition: { type: "heroLevel", level: 28 } },
      { skillId: "resurrection", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "absoluteLight",
    build: "support",
    flavor: "Thiên thần được phái xuống trần để gìn giữ ánh sáng cuối cùng — và khi đồng đội gần chết, cô sẽ không để họ ra đi.",
  },
  {
    id: "h_drakthar",
    name: "Drakthar Long Nhãn",
    title: "Đại Đế Long Tộc",
    rarity: "legendary",
    range: "melee",
    role: "warrior",
    origins: ["dragon", "ancient"],
    baseStats: s({ hp: 8324, atk: 78, mag: 33, def: 200, res: 134 }),
    growth: { hp: 550, atk: 15.2, def: 8.1, res: 6 },
    skills: ["bleedSlash", "dragonRoar", "ancestralRage"],
    bonusSkills: [
      { skillId: "dragonBreath", unlockCondition: { type: "heroLevel", level: 30 } },
      { skillId: "executioner", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "dragonbloodHeir",
    build: "bruiser",
    flavor: "Vị vua cuối cùng của Long Tộc — vảy ngài cứng hơn thép thần, và khi thịnh nộ, ngài giải phóng hình rồng cổ đại hủy diệt mọi thứ trước mặt.",
  },
  {
    id: "h_velka",
    name: "Velka Tử Thi Vũ",
    title: "Nữ Hoàng Bất Tử",
    rarity: "legendary",
    range: "ranged",
    role: "mage",
    origins: ["undead", "demon"],
    baseStats: s({ hp: 6200, atk: 27, mag: 110, def: 102, res: 112 }),
    growth: { hp: 376, mag: 17.8, res: 5.9, def: 3.1 },
    skills: ["soulDrain", "fireball", "undyingDance"],
    bonusSkills: [
      { skillId: "undeadArmy", unlockCondition: { type: "heroLevel", level: 28 } },
      { skillId: "doomCurse", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "necrodancer",
    build: "burst",
    flavor: "Vũ điệu của Velka đánh thức nghìn xác chết — mỗi linh hồn địch chết đi lại khiến cô trở nên mạnh hơn.",
  },
  {
    id: "h_silvanir",
    name: "Silvanir Cung Sao",
    title: "Vua Bắn Trên Đỉnh Núi",
    rarity: "legendary",
    range: "ranged",
    role: "marksman",
    origins: ["ancient", "celestial"],
    baseStats: s({ hp: 5500, atk: 110, def: 130, res: 119 }),
    growth: { hp: 376, atk: 16.7, def: 3.7, res: 4.5 },
    skills: ["pierceShot", "rapidFire", "constellationArrow"],
    bonusSkills: [
      { skillId: "trueShot", unlockCondition: { type: "battlesWon", count: 30 } },
      { skillId: "volley", unlockCondition: { type: "skillCombo", skillIds: ["pierceShot", "rapidFire"] } },
    ],
    passive: "celestialAim",
    build: "attack-speed",
    flavor: "Cung của Silvanir được rèn bằng tia sáng đầu tiên của vũ trụ — mỗi mũi tên là một ngôi sao tắt đánh dấu tử huyệt.",
  },
  {
    id: "h_kazumi",
    name: "Kazumi Lưỡi Mưa",
    title: "Sát Thủ Sương Mù",
    rarity: "legendary",
    range: "melee",
    role: "assassin",
    origins: ["beastkin", "outlaw"],
    baseStats: s({ hp: 5350, atk: 101, def: 134, res: 120 }),
    growth: { hp: 350, atk: 17.8, def: 3.5, res: 5.5 },
    skills: ["bladeDance", "outlawAmbush", "rainDeath"],
    bonusSkills: [
      { skillId: "mirrorKill", unlockCondition: { type: "heroLevel", level: 28 } },
      { skillId: "finalEclipse", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "rainbladeMaster",
    build: "carry",
    flavor: "Một bóng đen giữa làn mưa — Kazumi nhân bản chớp mắt, 5 phân thân từ 5 hướng, không ai biết đâu là thật.",
  },

  // ============================================================
  // MYTHIC (5)
  // ============================================================
  {
    id: "h_zerathus",
    name: "Zerathus Hủy Thế",
    title: "Vị Thần Quên Lãng",
    rarity: "mythic",
    range: "ranged",
    role: "mage",
    origins: ["ancient", "demon", "elemental"],
    baseStats: s({ hp: 11500, atk: 25, mag: 110, def: 125, res: 127 }),
    growth: { hp: 714, mag: 21.5, res: 5.9 , def: 3.8 },
    skills: ["voidRift", "meteor", "oblivionPulse"],
    bonusSkills: [
      { skillId: "chainLightning", unlockCondition: { type: "heroLevel", level: 40 } },
      { skillId: "arcaneNova", unlockCondition: { type: "twoSkillsMaxLevel" } },
      { skillId: "divineWrath", unlockCondition: { type: "battlesWon", count: 80 } },
    ],
    passive: "ancientAnnihilator",
    build: "burst",
    flavor: "Bị các vị thần nhốt trong giếng hư vô ngàn năm — giờ Zerathus trở lại, mỗi lượt tước đoạt sức mạnh địch rồi xóa sổ tất cả.",
  },
  {
    id: "h_orin",
    name: "Orin Lưỡi Vô Cực",
    title: "Hiệp Sĩ Cuối Cùng",
    rarity: "mythic",
    range: "melee",
    role: "warrior",
    origins: ["human", "celestial", "ancient"],
    baseStats: s({ hp: 14664, atk: 78, def: 240, res: 160 }),
    growth: { hp: 975.0, atk: 18.6, def: 9.7, res: 6.4 },
    skills: ["bleedSlash", "executioner", "infiniteBlade"],
    bonusSkills: [
      { skillId: "whirlwind", unlockCondition: { type: "heroLevel", level: 35 } },
      { skillId: "ironBulwark", unlockCondition: { type: "allSkillsLevel", level: 3 } },
      { skillId: "judgment", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "boundlessSwordWill",
    build: "bruiser",
    flavor: "Người duy nhất sống sót sau Đại Thiên Kiếp — mỗi kẻ địch ngã xuống dưới lưỡi kiếm Orin lại khắc thêm một vết khắc vĩnh cửu trên thân anh.",
  },
  {
    id: "h_xara",
    name: "Xara Bóng Quỷ",
    title: "Công Chúa Vực Sâu",
    rarity: "mythic",
    range: "melee",
    role: "assassin",
    origins: ["demon", "undead", "outlaw"],
    baseStats: s({ hp: 10124, atk: 101, def: 165, res: 134 }),
    growth: { hp: 636, atk: 21.8, def: 4.3, res: 5.8 },
    skills: ["bladeDance", "deathMark", "demonFlicker"],
    bonusSkills: [
      { skillId: "shadowStrike", unlockCondition: { type: "heroLevel", level: 40 } },
      { skillId: "bloodFrenzy", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "demonTeleport",
    build: "carry",
    flavor: "Sinh ra từ địa ngục và lăng mộ — Xara nhấp nháy như quỷ lửa, 4 lần dịch chuyển, 4 nhát chém, không ai kịp phản ứng.",
  },
  {
    id: "h_tianlong",
    name: "Tianlong Vạn Cổ",
    title: "Long Đế Thái Sơ",
    rarity: "mythic",
    range: "melee",
    role: "tank",
    origins: ["dragon", "celestial", "ancient"],
    baseStats: s({ hp: 19800, atk: 33, mag: 23, def: 306, res: 233 }),
    growth: { hp: 1275.0, atk: 11.3, def: 14.1, res: 10.3 },
    skills: ["dragonBreath", "ironBulwark", "primordalCoil"],
    bonusSkills: [
      { skillId: "earthquake", unlockCondition: { type: "heroLevel", level: 45 } },
      { skillId: "ancientDragonRoar", unlockCondition: { type: "allSkillsLevel", level: 4 } },
    ],
    passive: "primordialDominance",
    build: "tank",
    flavor: "Sinh ra cùng vũ trụ, Long Đế đã ngủ vạn năm — khi thức dậy, ngài cuộn mình bảo vệ đồng minh và phá tan đội hình địch bằng uy rồng cổ đại.",
  },
  {
    id: "h_riven",
    name: "Riven Tỷ Hạt",
    title: "Phù Thủy Thiên Hà",
    rarity: "mythic",
    range: "ranged",
    role: "mage",
    origins: ["cyber", "celestial"],
    baseStats: s({ hp: 11200, atk: 23, mag: 110, def: 125, res: 137 }),
    growth: { hp: 675.0, mag: 21.5, res: 5.9 , def: 3.8 },
    skills: ["arcaneBolt", "arcaneNova", "singularityCollapse"],
    bonusSkills: [
      { skillId: "voidRift", unlockCondition: { type: "heroLevel", level: 40 } },
      { skillId: "starfall", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "constantCollapse",
    build: "burst",
    flavor: "Riven thao túng cả hằng số vật lý — ultimate của cô tạo điểm kỳ dị hút toàn địch và cắt ngắn CD đồng đội, mỗi kỹ năng thứ 3 liên tiếp tự động kích hoạt thêm một phép miễn phí.",
  },

  // ============================================================
  // CELESTIAL (5)
  // ============================================================
  {
    id: "h_aurion",
    name: "Aurion Bình Minh Vô Tận",
    title: "Đấng Sáng Tạo Ánh Sáng",
    rarity: "celestial",
    range: "ranged",
    role: "support",
    origins: ["celestial", "ancient", "elemental"],
    baseStats: s({ hp: 16830, atk: 16, mag: 76, def: 224, res: 205 }),
    growth: { hp: 1170, mag: 14.8, res: 10.6 , def: 5.8 },
    skills: ["groupHeal", "blessing", "dawnRebirth"],
    bonusSkills: [
      { skillId: "resurrection", unlockCondition: { type: "heroLevel", level: 50 } },
      { skillId: "divineWrath", unlockCondition: { type: "allSkillsLevel", level: 4 } },
    ],
    passive: "primordialLight",
    build: "support",
    flavor: "Người đầu tiên thắp lên mặt trời — ultimate của ngài hồi sống toàn bộ đồng đội đã ngã, và nội tại ban Miễn Chết cho cả đội từ đầu trận.",
  },
  {
    id: "h_morwen",
    name: "Morwen Vực Tối",
    title: "Hoàng Hậu Bóng Đêm Vô Cùng",
    rarity: "celestial",
    range: "melee",
    role: "assassin",
    origins: ["demon", "undead", "celestial"],
    baseStats: s({ hp: 15120, atk: 101, def: 202, res: 148 }),
    growth: { hp: 943.2, atk: 26.8, def: 5.2, res: 5.9 },
    skills: ["bladeDance", "bloodFrenzy", "abyssalHarvest"],
    bonusSkills: [
      { skillId: "shadowStrike", unlockCondition: { type: "heroLevel", level: 45 } },
      { skillId: "doomCurse", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "eternalDarkness",
    build: "carry",
    flavor: "Khi hoàng hôn cuối cùng buông xuống, Morwen gặt linh hồn từ địch máu thấp nhất — nếu giết xong còn lướt ngay sang mục tiêu tiếp theo không nghỉ.",
  },
  {
    id: "h_aetherion",
    name: "Aetherion Vô Hạn",
    title: "Long Thần Của Vũ Trụ",
    rarity: "celestial",
    range: "melee",
    role: "warrior",
    origins: ["dragon", "celestial", "elemental"],
    baseStats: s({ hp: 21500, atk: 78, mag: 44, def: 290, res: 191 }),
    growth: { hp: 1350, atk: 24.0, def: 11.7, res: 6.8 },
    skills: ["dragonBreath", "executioner", "cosmicShatter"],
    bonusSkills: [
      { skillId: "voidRift", unlockCondition: { type: "heroLevel", level: 50 } },
      { skillId: "ancestralRage", unlockCondition: { type: "allSkillsLevel", level: 5 } },
    ],
    passive: "infiniteElement",
    build: "bruiser",
    flavor: "Thân hình ngài bao trùm dải Ngân Hà — kỹ năng tự luân phiên Lửa, Băng, Sét theo từng lượt, và ultimate đập vỡ vũ trụ xóa sạch mọi khiên địch.",
  },
  {
    id: "h_calix",
    name: "Calix Mã Nguồn Vô Tận",
    title: "Tâm Trí Tương Lai",
    rarity: "celestial",
    range: "ranged",
    role: "marksman",
    origins: ["cyber", "ancient", "celestial"],
    baseStats: s({ hp: 16200, atk: 110, def: 190, res: 125 }),
    growth: { hp: 900, atk: 25.1, def: 5.5, res: 5 },
    skills: ["pierceShot", "cyberOverdrive", "infiniteLoop"],
    bonusSkills: [
      { skillId: "cyberRailgun", unlockCondition: { type: "heroLevel", level: 45 } },
      { skillId: "voidPulse", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "hyperCalculation",
    build: "carry",
    flavor: "Một AI vượt giới hạn — Calix tích Tính Toán mỗi lượt để buff kỹ năng tiếp theo, và ultimate bắn đạn lặp 3 vòng qua toàn địch với 50% cơ hội hành động thêm.",
  },
  {
    id: "h_yggdra",
    name: "Yggdra Cây Vũ Trụ",
    title: "Mẹ Của Vạn Vật",
    rarity: "celestial",
    range: "ranged",
    role: "tank",
    origins: ["ancient", "elemental", "celestial"],
    baseStats: s({ hp: 27600, atk: 15, mag: 33, def: 369, res: 288 }),
    growth: { hp: 1980, atk: 13.9, mag: 3.9, def: 17.0, res: 11.5 },
    skills: ["groupHeal", "earthquake", "worldTreeBloom"],
    bonusSkills: [
      { skillId: "blessing", unlockCondition: { type: "heroLevel", level: 45 } },
      { skillId: "pandemicWave", unlockCondition: { type: "allSkillsLevel", level: 4 } },
    ],
    passive: "cosmicRoot",
    build: "tank",
    flavor: "Mỗi chiếc lá là một hành tinh, mỗi rễ là một dòng thời gian — Yggdra hồi máu đội mỗi lượt, và rễ cây tự phản công kẻ dám tấn công ngài.",
  },

  // ============================================================
  // NEW HEROES — Tộc Mới & Nội Tại Đặc Biệt
  // ============================================================

  // RARE — Phantom Support
  {
    id: "h_vesper",
    name: "Vesper Bóng Lặng",
    title: "Linh Hồn Giữ Đội",
    rarity: "rare",
    range: "ranged",
    role: "support",
    origins: ["phantom", "undead"],
    baseStats: s({ hp: 4720, atk: 28, mag: 95, def: 96, res: 199 }),
    growth: { hp: 336, mag: 8.8, res: 9.9, def: 3.0 },
    skills: ["soulSiphon", "phantomShroud", "spiritRequiem"],
    bonusSkills: [
      { skillId: "phantomStep", unlockCondition: { type: "heroLevel", level: 25 } },
      { skillId: "smokeBomb", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "ghostVeil",
    build: "support",
    flavor: "Linh hồn nửa người nửa ma — Vesper bảo vệ đồng đội từ phía bóng tối, không ai thấy cô ấy cho đến khi quá muộn.",
  },

  // RARE — Plague Mage
  {
    id: "h_morbus",
    name: "Morbus Mục Nát",
    title: "Bác Sĩ Dịch Hạch",
    rarity: "rare",
    range: "ranged",
    role: "mage",
    origins: ["plague", "human"],
    baseStats: s({ hp: 3950, atk: 30, mag: 110, def: 74, res: 100 }),
    growth: { hp: 235, mag: 11.2, res: 4.5 , def: 2.4 },
    skills: ["plagueCloud", "blightDetonation", "plagueNova"],
    bonusSkills: [
      { skillId: "pestilenceField", unlockCondition: { type: "heroLevel", level: 30 } },
      { skillId: "doomCurse", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "infectiousAura",
    build: "burst",
    flavor: "Từng là bác sĩ giỏi nhất vương quốc, Morbus tự nhiễm dịch hạch để hiểu nó — và giờ coi bệnh tật như nghệ thuật.",
  },

  // EPIC — Storm Marksman
  {
    id: "h_zephyr",
    name: "Zephyr Lưỡi Gió",
    title: "Tiễn Thủ Bão Cát",
    rarity: "epic",
    range: "ranged",
    role: "marksman",
    origins: ["storm", "beastkin"],
    baseStats: s({ hp: 4624, atk: 110, def: 107, res: 84 }),
    growth: { hp: 310, atk: 13.7, def: 3.1, res: 4.7 },
    skills: ["rapidFire", "galeShot", "hurricaneBarrage"],
    bonusSkills: [
      { skillId: "cycloneStrike", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "windBreaker",
    build: "attack-speed",
    flavor: "Sinh ra trong lốc xoáy, Zephyr chạy nhanh hơn gió và phóng 8 đạn bão liên tiếp — mỗi đòn chậm địch lại, mỗi đòn trúng tăng tốc bản thân vĩnh viễn.",
  },

  // EPIC — Phantom Assassin
  {
    id: "h_lynx",
    name: "Lynx Bóng Đêm",
    title: "Sát Thủ Không Hình",
    rarity: "epic",
    range: "melee",
    role: "assassin",
    origins: ["phantom", "outlaw"],
    baseStats: s({ hp: 4600, atk: 101, def: 109, res: 104 }),
    growth: { hp: 290, atk: 14.6, def: 2.8, res: 5.6 },
    skills: ["shadowStrike", "phantomStep", "phaseKill"],
    bonusSkills: [
      { skillId: "deathMark", unlockCondition: { type: "allSkillsLevel", level: 4 } },
    ],
    passive: "illusoryKiller",
    build: "carry",
    flavor: "Lynx bước qua chiều không gian — tàng hình hoàn toàn, rồi xuất hiện với đòn 350% ATK không thể né, và nếu giết được thì tàng hình lại ngay.",
  },

  // LEGENDARY — Plague Tank (unique: tank that spreads disease)
  {
    id: "h_pestis",
    name: "Pestis Hủ Thân",
    title: "Thần Dịch Bất Tử",
    rarity: "legendary",
    range: "melee",
    role: "tank",
    origins: ["plague", "undead", "demon"],
    baseStats: s({ hp: 9600, atk: 33, mag: 23, def: 252, res: 219 }),
    growth: { hp: 590, atk: 9.1, def: 11.6, res: 9.1 },
    skills: ["shieldBash", "plaguePulse", "plagueExplosion"],
    bonusSkills: [
      { skillId: "pestilenceField", unlockCondition: { type: "battlesWon", count: 40 } },
    ],
    passive: "plagueTitan",
    build: "tank",
    flavor: "Cơ thể Pestis là ổ dịch di động — ultimate cho phép hắn phát nổ thân xác, đổi HP lấy sát thương true toàn địch, rồi tự hồi lại toàn bộ HP đã mất.",
  },

  // LEGENDARY — Storm Warrior
  {
    id: "h_raijin",
    name: "Raijin Thiên Lôi Phong",
    title: "Thống Soái Bão Sấm",
    rarity: "legendary",
    range: "melee",
    role: "warrior",
    origins: ["storm", "elemental", "ancient"],
    baseStats: s({ hp: 7924, atk: 78, mag: 27, def: 200, res: 128 }),
    growth: { hp: 524, atk: 15.2, def: 8.1, res: 6 },
    skills: ["bleedSlash", "galeSlash", "stormKing"],
    bonusSkills: [
      { skillId: "chainLightning", unlockCondition: { type: "twoSkillsMaxLevel" } },
      { skillId: "thunderCyclone", unlockCondition: { type: "heroLevel", level: 35 } },
    ],
    passive: "thunderLord",
    build: "bruiser",
    flavor: "Raijin cưỡi bão chứ không cưỡi ngựa — ultimate triệu 5 tia sét đánh 5 địch riêng biệt, và kỹ năng Sấm/Bão có 40% tự động phóng sét phụ miễn phí.",
  },

  // MYTHIC — Phantom Mage (mirror-damage caster)
  {
    id: "h_spectra",
    name: "Spectra Hư Ảnh Vạn Hóa",
    title: "Đại Huyễn Pháp Sư",
    rarity: "mythic",
    range: "ranged",
    role: "mage",
    origins: ["phantom", "celestial", "ancient"],
    baseStats: s({ hp: 10700, atk: 23, mag: 110, def: 125, res: 128 }),
    growth: { hp: 660, mag: 21.5, res: 5.9, def: 3.8 },
    skills: ["phantomEcho", "arcaneNova", "infiniteMirror"],
    bonusSkills: [
      { skillId: "voidRift", unlockCondition: { type: "allSkillsLevel", level: 4 } },
      { skillId: "starfall", unlockCondition: { type: "battlesWon", count: 70 } },
    ],
    passive: "infiniteSoul",
    build: "burst",
    flavor: "Spectra sao chép kỹ năng mạnh nhất địch rồi dùng ngay với 150% hiệu lực — và mỗi lần né thành công, kích hoạt thêm 1 kỹ năng miễn phí.",
  },

  // MYTHIC — Storm Marksman (dual-carry)
  {
    id: "h_typhon",
    name: "Typhon Bão Khổng Lồ",
    title: "Pháo Thủ Lốc Xoáy",
    rarity: "mythic",
    range: "ranged",
    role: "marksman",
    origins: ["storm", "cyber", "elemental"],
    baseStats: s({ hp: 10560, atk: 110, def: 156, res: 118 }),
    growth: { hp: 690, atk: 20.4, def: 4.5, res: 4.8 },
    skills: ["stormBarrage", "cyberOverdrive", "vortexCannon"],
    bonusSkills: [
      { skillId: "cyberRailgun", unlockCondition: { type: "twoSkillsMaxLevel" } },
      { skillId: "cycloneStrike", unlockCondition: { type: "battlesWon", count: 60 } },
    ],
    passive: "stormFusion",
    build: "carry",
    flavor: "Typhon ghép railgun vào lốc xoáy — ultimate xuyên toàn địch, hút tất cả vào tâm, Stun 1 lượt, và mỗi đạn có 30% kéo theo sét phụ miễn phí.",
  },

  // CELESTIAL — Plague Support (anti-heal, epidemic lord)
  {
    id: "h_nemesis_plague",
    name: "Nemesis Đại Dịch",
    title: "Mẹ Của Mọi Bệnh Tật",
    rarity: "celestial",
    range: "ranged",
    role: "support",
    origins: ["plague", "demon", "celestial"],
    baseStats: s({ hp: 18316, atk: 18, mag: 76, def: 224, res: 212 }),
    growth: { hp: 1260, mag: 14.8, res: 10 , def: 5.8 },
    skills: ["plagueNova", "groupHeal", "apotheosisPlague"],
    bonusSkills: [
      { skillId: "pandemicWave", unlockCondition: { type: "heroLevel", level: 50 } },
      { skillId: "voidRift", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "plagueMatriarch",
    build: "support",
    flavor: "Nemesis cai trị tế bào — ultimate của cô nhân đôi Độc/Bỏng toàn đội, khóa hồi phục địch 80%, và nội tại cho phép địch chết vì dịch đồng thời hồi đội cô.",
  },

  // CELESTIAL — Storm/Phantom hybrid (ultimate evasion carry)
  {
    id: "h_mirage",
    name: "Mirage Bão Ảo Vô Hình",
    title: "Hoàng Đế Không Ai Thấy",
    rarity: "celestial",
    range: "melee",
    role: "assassin",
    origins: ["phantom", "storm", "outlaw"],
    baseStats: s({ hp: 16336, atk: 101, def: 202, res: 137 }),
    growth: { hp: 1036.8, atk: 26.8, def: 5.2, res: 6 },
    passive: "stormPhantom",
    build: "carry",
    flavor: "Mirage nhân bản 8 lần tấn công 8 mục tiêu — EVA 100% trong lượt ultimate, mỗi lần né tích Bão, ra khỏi tàng hình đòn đó mang thêm 50% sát thương/lớp.",
    skills: ["phantomStep", "bladeDance", "phantomTempest"],
    bonusSkills: [
      { skillId: "finalEclipse", unlockCondition: { type: "twoSkillsMaxLevel" } },
      { skillId: "cycloneStrike", unlockCondition: { type: "skillCombo", skillIds: ["phantomStep", "bladeDance"] } },
    ],
  },
  // ============================================================
  // ADDITIONAL HEROES — Completing faction minimums (5 per faction)
  // ============================================================

  // DRAGON faction — need 2 more (currently 3: drakthar, tianlong, aetherion)
  {
    id: "h_scalebreaker",
    name: "Scalebreaker Hồng Diệm",
    title: "Thợ Săn Long Tộc",
    rarity: "epic",
    range: "melee",
    role: "assassin",
    origins: ["dragon", "outlaw"],
    baseStats: s({ hp: 5050, atk: 101, def: 109, res: 104 }),
    growth: { hp: 340, atk: 14.6, def: 2.8, res: 5.4 },
    skills: ["bladeDance", "earthquake", "dragonSlayer"],
    bonusSkills: [
      { skillId: "dragonScaleMoult", unlockCondition: { type: "heroLevel", level: 28 } },
      { skillId: "finalEclipse", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "dragonbane",
    build: "carry",
    flavor: "Kẻ duy nhất từng hạ một con rồng tay không — giờ anh mang vảy nó như chiến tích, và sát thương lên Dragon/Ancient tăng 50%.",
  },
  {
    id: "h_wyrmcaller",
    name: "Wyrmcaller Hỏa Linh",
    title: "Pháp Sư Triệu Hồi Rồng",
    rarity: "legendary",
    range: "ranged",
    role: "mage",
    origins: ["dragon", "elemental", "ancient"],
    baseStats: s({ hp: 6400, atk: 26, mag: 110, def: 102, res: 123 }),
    growth: { hp: 400, mag: 17.5, res: 5.2 , def: 3.1 },
    skills: ["fireball", "dragonBreath", "dragonSummon"],
    bonusSkills: [
      { skillId: "ancientDragonRoar", unlockCondition: { type: "heroLevel", level: 32 } },
      { skillId: "arcaneNova", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "wyrmwhisperer",
    build: "burst",
    flavor: "Cô ấy không điều khiển rồng — cô ấy là rồng mặc lốt người, và khi hát triệu hồi, rồng tổ tiên đáp lời với lửa thiêu toàn địch 4 lượt.",
  },

  // PLAGUE faction — need 2 more (currently 3: morbus, pestis, nemesis_plague)
  {
    id: "h_rotweaver",
    name: "Rotweaver Thối Hóa",
    title: "Phù Thủy Mục Nát",
    rarity: "rare",
    range: "ranged",
    role: "mage",
    origins: ["plague", "undead"],
    baseStats: s({ hp: 3350, atk: 29, mag: 98, def: 68, res: 80 }),
    growth: { hp: 210, mag: 9.9, res: 3.7 , def: 2.3 },
    skills: ["necroticPulse", "soulDrain", "graveyardMiasma"],
    bonusSkills: [
      { skillId: "doomCurse", unlockCondition: { type: "heroLevel", level: 18 } },
      { skillId: "pestilenceField", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "necroticSiphon",
    build: "burst",
    flavor: "Xương ngón tay Rotweaver đã mục từ lâu — nhưng phép thuật từ đó lại mạnh hơn bao giờ.",
  },
  {
    id: "h_carrier",
    name: "Carrier Ký Sinh",
    title: "Vật Chủ Đại Dịch",
    rarity: "epic",
    range: "melee",
    role: "warrior",
    origins: ["plague", "beastkin"],
    baseStats: s({ hp: 6324, atk: 78, def: 164, res: 100 }),
    growth: { hp: 420, atk: 12.4, def: 6.6, res: 5.5 },
    skills: ["bleedSlash", "plaguePulse", "infestationBurst"],
    bonusSkills: [
      { skillId: "woundDeepen", unlockCondition: { type: "heroLevel", level: 25 } },
      { skillId: "pestilenceField", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "perfectHost",
    build: "bruiser",
    flavor: "Người sói nhiễm dịch hạch — miễn nhiễm Độc và Bỏng, tự biến chúng thành hồi máu, và có thể phát nổ thân xác để lan virus toàn địch.",
  },

  // BEASTKIN faction — need 1 more (currently 4: grom, ravi, kazumi, zephyr)
  {
    id: "h_thornmaw",
    name: "Thornmaw Gai Nhọn",
    title: "Chiến Binh Kền Kền",
    rarity: "epic",
    range: "melee",
    role: "tank",
    origins: ["beastkin", "ancient"],
    baseStats: s({ hp: 9600, atk: 33, def: 207, res: 181 }),
    growth: { hp: 524, atk: 7.4, def: 9.5, res: 7.6 },
    skills: ["shieldBash", "ironBulwark", "ironNest"],
    bonusSkills: [
      { skillId: "immovableStance", unlockCondition: { type: "heroLevel", level: 25 } },
      { skillId: "earthquake", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "thornArmor",
    build: "tank",
    flavor: "Chim ưng khổng lồ già nhất bộ lạc — lớp lông gai cứng như thép phản 30% sát thương nhận, và ultimate trải cánh thành tổ pháo đài bất khả xâm.",
  },

  // CYBER faction — need 1 more (currently 4: vex, riven, calix, typhon)
  {
    id: "h_ghostcode",
    name: "Ghostcode Mã Bóng",
    title: "Hacker Hư Vô",
    rarity: "legendary",
    range: "ranged",
    role: "support",
    origins: ["cyber", "phantom"],
    baseStats: s({ hp: 5400, atk: 24, mag: 76, def: 148, res: 217 }),
    growth: { hp: 376, mag: 9.8, res: 9.1, def: 3.9 },
    skills: ["heal", "nanotechStrike", "cyberGhost"],
    bonusSkills: [
      { skillId: "phantomStep", unlockCondition: { type: "heroLevel", level: 30 } },
      { skillId: "overclock", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "dualExistence",
    build: "support",
    flavor: "Một AI tải mình vào thực tại — ultimate đánh cắp 50% ATK/MAG địch mạnh nhất tặng toàn đội, và 30% đòn tấn công vào Ghostcode bị chiều số hóa (né hoàn toàn).",
  },

  // PHANTOM faction — need 1 more (currently 4: vesper, lynx, spectra, mirage)
  {
    id: "h_wraithblade",
    name: "Wraithblade Hồn Kiếm",
    title: "Hiệp Sĩ Ma Giới",
    rarity: "legendary",
    range: "melee",
    role: "warrior",
    origins: ["phantom", "undead", "ancient"],
    baseStats: s({ hp: 7176, atk: 78, def: 200, res: 150 }),
    growth: { hp: 480, atk: 15.2, def: 8.1, res: 6.5 },
    skills: ["shadowStrike", "ironBulwark", "soulSever"],
    bonusSkills: [
      { skillId: "soulChain", unlockCondition: { type: "heroLevel", level: 30 } },
      { skillId: "judgment", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "wraithedge",
    build: "bruiser",
    flavor: "Kiếm của Wraithblade rèn từ xương linh hồn — ultimate đánh cắp bóng địch, giảm toàn bộ chỉ số họ và tặng lại cho bản thân trong 3 lượt.",
  },

  // STORM faction — need 1 more (currently 4: zephyr, raijin, typhon, mirage)
  {
    id: "h_tempestrix",
    name: "Tempestrix Lốc Tố",
    title: "Phù Thủy Bão Điện",
    rarity: "legendary",
    range: "ranged",
    role: "mage",
    origins: ["storm", "elemental", "celestial"],
    baseStats: s({ hp: 6200, atk: 27, mag: 110, def: 102, res: 117 }),
    growth: { hp: 390, mag: 16.7, res: 5.3 , def: 3.1 },
    skills: ["chainLightning", "stormBarrage", "stormSong"],
    bonusSkills: [
      { skillId: "frozenField", unlockCondition: { type: "heroLevel", level: 32 } },
      { skillId: "thunderCyclone", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "stormsong",
    build: "burst",
    flavor: "Tempestrix gọi sét bằng cách hát — bài ca phong thần Stun toàn địch lượt đầu, 3 sét đánh liên tiếp, và đội Storm nhận buff SPD mỗi khi cô cất giọng.",
  },

  // ============================================================
  // FLOREN WALKER — Rare, melee warrior
  // ============================================================
  {
    id: "h_florenwalker",
    name: "Floren Đi Bộ",
    title: "Lãng Khách Casanova",
    rarity: "rare",
    range: "melee",
    role: "warrior",
    origins: ["human", "ancient"],
    baseStats: s({ hp: 5100, atk: 72, def: 122, res: 94 }),
    growth: { hp: 330, atk: 9.3, def: 4.9, res: 5.4 },
    skills: ["florenJab", "florenSlash", "florenImmunity"],
    bonusSkills: [
      { skillId: "executioner", unlockCondition: { type: "heroLevel", level: 28 } },
      { skillId: "bleedSlash", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "florenWalker",
    build: "bruiser",
    flavor: "Lãng khách không tên lang thang khắp Casanova — mỗi bước chân để lại dấu vết của kẻ không thể bị khuất phục.",
  },

  // ============================================================
  // KSAN — Legendary, melee tank (2 Forms: Shield → Sword)
  // ============================================================
  {
    id: "h_ksan",
    name: "Ksan",
    title: "Khiên Thánh Bất Khuất",
    rarity: "mythic",
    range: "melee",
    role: "tank",
    origins: ["ancient", "human"],
    baseStats: s({ hp: 17400, atk: 33, def: 306, res: 243 }),
    growth: { hp: 1200, atk: 11.3, def: 14.1, res: 9.3 },
    skills: ["ksanThethy", "ksanAnhHungKhien", "ksanKhienThanh"],
    bonusSkills: [
      { skillId: "ksanBucTuongPhongHo", unlockCondition: { type: "heroLevel", level: 20 } },
    ],
    passive: "ksanBatKhuat",
    build: "tank",
    flavor: "Ksan không chiến đấu để tấn công — Ksan chiến đấu để mọi người khác không bị tấn công. Và khi khiên vỡ, kiếm sẽ nói thay.",
  },

  // ============================================================
  // 🏴‍☠️ TỘC HỆ CƯỚP BIỂN (PIRATE) — 6 tướng
  // Cơ chế: Doubloon tích từ crit/kill → +ATK vĩnh viễn, cướp buff địch
  // ============================================================

  // RARE — Pirate Warrior
  // Balance: ATK hạ từ 138→128 (Ravi rare warrior là 140, Rax có lifesteal nên trade ATK)
  // lifesteal 10→8 (rare tier không nên có lifesteal cao)
  {
    id: "h_deckhand_rax",
    name: "Rax Thủy Thủ Máu",
    title: "Tay Kiếm Tàu Trộm",
    rarity: "rare",
    range: "melee",
    role: "warrior",
    origins: ["pirate", "outlaw"],
    baseStats: s({ hp: 4320, atk: 63, def: 104, res: 84 }),
    growth: { hp: 295, atk: 8.1, def: 4.3, res: 4.3 },
    skills: ["cutlassSlash", "grapplingHook", "drunkenBrawl"],
    bonusSkills: [
      { skillId: "bleedSlash", unlockCondition: { type: "heroLevel", level: 20 } },
      { skillId: "plunderAll", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "seaDogInstinct",
    build: "bruiser",
    avatarUrl: "/avatars/pirate/rax_thuy_thu_mau.webp",
    flavor: "Từng là thủy thủ lương thiện, cho đến khi tàu bị cướp — giờ Rax trở thành kẻ cướp giỏi nhất đại dương, tích Doubloon từng cú chí mạng.",
  },

  // RARE — Pirate Marksman
  // Balance: Ngang Belle cũ (ember rare: atk:135 spd:125 crit:20) — hợp lý
  {
    id: "h_ironside_belle",
    name: "Belle Sắt Hông",
    title: "Xạ Thủ Tàu Cướp",
    rarity: "rare",
    range: "ranged",
    role: "marksman",
    origins: ["pirate", "human"],
    baseStats: s({ hp: 3950, atk: 118, def: 84, res: 82 }),
    growth: { hp: 270, atk: 12.2, def: 2.5, res: 4.3 },
    skills: ["cannonBlast", "grapeShot", "powderKeg"],
    bonusSkills: [
      { skillId: "rapidFire", unlockCondition: { type: "heroLevel", level: 22 } },
      { skillId: "blackFlag", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "pirateCannoneer",
    build: "attack-speed",
    avatarUrl: "/avatars/pirate/belle_sat_hong.webp",
    flavor: "Belle không bao giờ nhắm bằng mắt — cô nhắm bằng tiếng vang Doubloon rơi xuống sàn tàu. Mỗi cú chính xác là một đồng vàng đổ vào túi.",
  },

  // EPIC — Pirate Assassin
  // Balance: critDmg 212→202 (Nyx epic 200), HP 860→900 để survive đủ dùng kit
  {
    id: "h_redrogue",
    name: "Redrogue Gươm Đỏ",
    title: "Thuyền Phó Bóng Tối",
    rarity: "epic",
    range: "melee",
    role: "assassin",
    origins: ["pirate", "outlaw", "demon"],
    baseStats: s({ hp: 4500, atk: 101, def: 109, res: 99 }),
    growth: { hp: 324, atk: 14.6, def: 2.8, res: 5.7 },
    skills: ["shadowStrike", "grapplingHook", "plunderAll"],
    bonusSkills: [
      { skillId: "bladeDance", unlockCondition: { type: "twoSkillsMaxLevel" } },
      { skillId: "blackFlag", unlockCondition: { type: "heroLevel", level: 28 } },
    ],
    passive: "marauderSoul",
    build: "carry",
    avatarUrl: "/avatars/pirate/redrogue_guom_do.webp",
    flavor: "Redrogue không chiến đấu để thắng — hắn chiến đấu để cướp. Mỗi buff địch bị hắn lấy đi là một bước gần hơn đến bất bại.",
  },

  // EPIC — Pirate Support
  // Balance: Voss là support/utility — stats đã cân đối với epic support tier (Ozric support mag:148 ok)
  {
    id: "h_navigator_voss",
    name: "Voss Hoa Tiêu",
    title: "Nhà Hàng Hải Tuyệt Đỉnh",
    rarity: "epic",
    range: "ranged",
    role: "support",
    origins: ["pirate", "ancient"],
    baseStats: s({ hp: 4100, atk: 25, mag: 76, def: 118, res: 188 }),
    growth: { hp: 310, mag: 8.1, res: 10.2 , def: 3.1 },
    skills: ["heal", "ironDiscipline", "maelstromBomb"],
    bonusSkills: [
      { skillId: "groupHeal", unlockCondition: { type: "heroLevel", level: 26 } },
      { skillId: "plunderAll", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "crewBonding",
    build: "support",
    avatarUrl: "/avatars/pirate/voss_hoa_tieu.webp",
    flavor: "Voss đọc gió, sóng, và tâm lý đối thủ như đọc bản đồ. Hắn không cầm kiếm — hắn giữ cho cả đội cầm kiếm được lâu hơn.",
  },

  // LEGENDARY — Pirate Mage (Ghost Ship)
  // Balance: Capitão legendary mage — mag:210 so với Velka legendary mag:210 → ngang nhau, hợp lý
  // eva:20 bù lại cho hp/def thấp hơn do là ghost
  {
    id: "h_ghostcaptain",
    name: "Capitão Hồn Ma",
    title: "Thuyền Trưởng Tàu Ma",
    rarity: "legendary",
    range: "ranged",
    role: "mage",
    origins: ["pirate", "undead", "phantom"],
    baseStats: s({ hp: 5700, atk: 27, mag: 110, def: 102, res: 127 }),
    growth: { hp: 380, mag: 16.7, res: 5.9, def: 3.1 },
    skills: ["soulDrain", "powderKeg", "blackFlag"],
    bonusSkills: [
      { skillId: "maelstromBomb", unlockCondition: { type: "twoSkillsMaxLevel" } },
      { skillId: "plagueCloud", unlockCondition: { type: "battlesWon", count: 40 } },
    ],
    passive: "ghostShipCurse",
    build: "burst",
    avatarUrl: "/avatars/pirate/capitao_hon_ma.webp",
    flavor: "Đã chết từ 200 năm trước nhưng con tàu ma của ông vẫn xuất hiện trong sương đêm. Lời nguyền của Capitão theo địch đến tận khi chúng tắt thở.",
  },

  // MYTHIC — Pirate King
  // Balance: HP 1620→1480 (Orin mythic warrior hp: 3910, Zerathus mythic mage hp: 2860)
  // Darios là warrior/bruiser → HP 1480 hợp lý. ATK giữ 252 (Orin 245, ok)
  {
    id: "h_pirateking_darios",
    name: "Darios Đại Hải Vương",
    title: "Vua Cướp Biển Bất Bại",
    rarity: "mythic",
    range: "melee",
    role: "warrior",
    origins: ["pirate", "ancient", "demon"],
    baseStats: s({ hp: 12000, atk: 78, def: 240, res: 123 }),
    growth: { hp: 864, atk: 18.6, def: 9.7, res: 7.3 },
    skills: ["cutlassSlash", "pirateKingDive", "maelstromBomb"],
    bonusSkills: [
      { skillId: "plunderAll", unlockCondition: { type: "heroLevel", level: 40 } },
      { skillId: "blackFlag", unlockCondition: { type: "twoSkillsMaxLevel" } },
      { skillId: "drunkenBrawl", unlockCondition: { type: "battlesWon", count: 60 } },
    ],
    passive: "pirateKingBlood",
    build: "bruiser",
    avatarUrl: "/avatars/pirate/darios_dai_hai_vuong.webp",
    flavor: "Không có đại dương nào Darios chưa vượt, không có kho báu nào hắn chưa cướp. Doubloon của hắn không đo bằng vàng — đo bằng máu địch.",
  },

  // ============================================================
  // 🧜 TỘC HỆ NHÂN NGƯ (MERFOLK) — 6 tướng
  // Cơ chế: Triều Dâng — tích Triều mỗi lượt, giải phóng Sóng Thần heal+AoE
  // ============================================================

  // RARE — Merfolk Support
  // Balance: MAG 138→122 (Aelinor rare support mag:120), HP 780→850 để survive
  {
    id: "h_coralwarden",
    name: "Corala Thủ San Hô",
    title: "Y Sĩ Rạn San Hô",
    rarity: "rare",
    range: "ranged",
    role: "support",
    origins: ["merfolk", "elemental"],
    baseStats: s({ hp: 4550, atk: 24, mag: 88, def: 88, res: 192 }),
    growth: { hp: 330, mag: 8.1, res: 10.6 , def: 2.6 },
    skills: ["tidalStrike", "coralBarrier", "tidalResurgence"],
    bonusSkills: [
      { skillId: "groupHeal", unlockCondition: { type: "heroLevel", level: 20 } },
      { skillId: "tsunamiRoar", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "tidalHeart",
    build: "support",
    flavor: "Corala lớn lên giữa rạn san hô — mỗi Triều dâng là một nhịp thở của đại dương, và cô chia sẻ hơi thở đó với đồng đội.",
  },

  // RARE — Merfolk Warrior
  // Balance: Ngang Ravi rare warrior (hp: 2300 atk:140) — Tidus hp: 1940 atk:142 ok vì lifesteal cao hơn
  // Lifesteal 12→10 cho rare tier
  {
    id: "h_tideblade",
    name: "Tidus Lưỡi Triều",
    title: "Chiến Binh Hải Lưu",
    rarity: "rare",
    range: "melee",
    role: "warrior",
    origins: ["merfolk", "beastkin"],
    baseStats: s({ hp: 4300, atk: 64, def: 105, res: 86 }),
    growth: { hp: 285, atk: 8.1, def: 4.0, res: 4.1 },
    skills: ["deepCurrentDash", "riptideCleaver", "depthChargeStrike"],
    bonusSkills: [
      { skillId: "feralLeap", unlockCondition: { type: "heroLevel", level: 22 } },
      { skillId: "seaSerpentSummon", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "scalesMythic",
    build: "bruiser",
    flavor: "Tidus lao theo dòng hải lưu nhanh hơn cá heo — mỗi Triều anh tích được là cú lao tiếp theo mạnh bạo hơn.",
  },

  // EPIC — Merfolk Mage
  // Balance: MAG 188→178 (ngang Ozric epic mag:178) — Sirenia không nên vượt benchmark epic
  {
    id: "h_abyssalwitch",
    name: "Sirenia Mực Vực",
    title: "Phù Thủy Mực Đen",
    rarity: "epic",
    range: "ranged",
    role: "mage",
    origins: ["merfolk", "undead"],
    baseStats: s({ hp: 4750, atk: 27, mag: 110, def: 82, res: 118 }),
    growth: { hp: 310, mag: 13.7, res: 5.4 , def: 2.5 },
    skills: ["inkCloud", "abyssalSong", "tsunamiRoar"],
    bonusSkills: [
      { skillId: "soulDrain", unlockCondition: { type: "twoSkillsMaxLevel" } },
      { skillId: "seaSerpentSummon", unlockCondition: { type: "heroLevel", level: 28 } },
    ],
    passive: "oceanSiren",
    build: "burst",
    flavor: "Sirenia hát những bài ca từ tầng sâu nhất đại dương — giọng ca phun mực che phủ địch và Triều dâng theo từng nốt nhạc.",
  },

  // EPIC — Merfolk Tank
  // Balance: HP 1720→1900 — Gargos là tank chính của Nhân Ngư, cần cao hơn (Morgath epic: 2100)
  // HP 1900 là hợp lý — thấp hơn Morgath nhưng có Lifesteal + passive heal bù lại
  {
    id: "h_tideguard",
    name: "Gargos Giáp Triều",
    title: "Hộ Vệ Thủy Cung",
    rarity: "epic",
    range: "melee",
    role: "tank",
    origins: ["merfolk", "ancient"],
    baseStats: s({ hp: 9500, atk: 33, def: 207, res: 195 }),
    growth: { hp: 676, atk: 7.4, def: 9.5, res: 8.9 },
    skills: ["coralBarrier", "scaleArmorBuff", "seaSerpentSummon"],
    bonusSkills: [
      { skillId: "taunt", unlockCondition: { type: "heroLevel", level: 25 } },
      { skillId: "tidalResurgence", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "depthsGuardian",
    build: "tank",
    flavor: "Gargos là bức tường sống của Thủy Cung — vảy ngài dày bằng tàu thép, và mỗi Triều dâng đều khiến vảy cứng thêm một lớp.",
  },

  // LEGENDARY — Merfolk Assassin
  // Balance: Nyx'alis so với Kazumi legendary assassin (atk:195 crit:40 spd:148)
  // Nyx'alis: atk:195→190, crit:42→38 (bù lại bởi Triều mechanic scale)
  // eva:20 là nét đặc trưng, giữ nguyên
  {
    id: "h_deepstrike",
    name: "Nyx'alis Vực Tối",
    title: "Sát Thủ Áp Lực Sâu",
    rarity: "legendary",
    range: "melee",
    role: "assassin",
    origins: ["merfolk", "phantom", "demon"],
    baseStats: s({ hp: 4900, atk: 101, def: 134, res: 122 }),
    growth: { hp: 360, atk: 17.8, def: 3.5, res: 5.6 },
    skills: ["deepCurrentDash", "inkCloud", "depthChargeStrike"],
    bonusSkills: [
      { skillId: "shadowStrike", unlockCondition: { type: "twoSkillsMaxLevel" } },
      { skillId: "tsunamiRoar", unlockCondition: { type: "battlesWon", count: 45 } },
    ],
    passive: "tidecallerPact",
    build: "carry",
    flavor: "Nyx'alis lặn xuống tầng sâu nhất trước mỗi trận — áp lực vực thẳm làm đòn đánh cô mạnh gấp bội, và Triều theo cô không bao giờ tắt.",
  },

  // MYTHIC — Merfolk Lord
  // Balance: MAG 298→272 — kéo về gần Zerathus mythic (mag:262) + 10 bonus vì có Triều mechanic
  // HP 1420 ok (Zerathus 1430, Riven 1375)
  {
    id: "h_leviathan_rex",
    name: "Leviax Quân Vương Vực",
    title: "Đại Vương Vực Thẳm",
    rarity: "mythic",
    range: "ranged",
    role: "mage",
    origins: ["merfolk", "ancient", "elemental"],
    baseStats: s({ hp: 11400, atk: 25, mag: 110, def: 125, res: 130 }),
    growth: { hp: 795.0, mag: 21.5, res: 6.3 , def: 3.8 },
    skills: ["abyssalSong", "seaSerpentSummon", "tsunamiRoar"],
    bonusSkills: [
      { skillId: "tidalResurgence", unlockCondition: { type: "heroLevel", level: 42 } },
      { skillId: "iceAge", unlockCondition: { type: "twoSkillsMaxLevel" } },
      { skillId: "depthChargeStrike", unlockCondition: { type: "battlesWon", count: 65 } },
    ],
    passive: "abyssLord",
    build: "burst",
    flavor: "Leviax không phải Nhân Ngư — ngài là Leviathan trong hình hài nhân ngư. Mỗi Triều ngài giải phóng là con sóng hủy diệt một thế giới.",
  },

  // ============================================================
  // ⚓ TỘC HỆ HẢI QUÂN (NAVY) — 6 tướng
  // Cơ chế: Volley Pháo Hạm mỗi 3 lượt, tank hứng sát thương thay đồng đội
  // ============================================================

  // RARE — Navy Tank
  // Balance: Ferro rare tank — hp: 2360 def:118 vs Otto common tank (hp: 2900 def:112)
  // Ferro có thêm utility (hứng đỡ) nên HP thấp hơn là ok
  {
    id: "h_deckguard_ferro",
    name: "Ferro Giáp Sắt",
    title: "Lính Tiên Phong Hải Quân",
    rarity: "rare",
    range: "melee",
    role: "tank",
    origins: ["navy", "human"],
    baseStats: s({ hp: 6090, atk: 44, def: 169, res: 169 }),
    growth: { hp: 486, atk: 7.0, def: 8.1, res: 8.9 },
    skills: ["disciplinedStrike", "navalBlockade", "navalRamming"],
    bonusSkills: [
      { skillId: "shieldBash", unlockCondition: { type: "heroLevel", level: 20 } },
      { skillId: "fullBroadside", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "navalVanguard",
    build: "tank",
    flavor: "Ferro đứng trước mũi tàu trong bão — ngực hứng đạn, tay hứng sóng, và không bao giờ lùi một bước.",
  },

  // RARE — Navy Marksman
  // Balance: Ngang Ember rare marksman (atk:135 spd:125 crit:20) — Cross tương đương
  {
    id: "h_rifleman_cross",
    name: "Cross Pháo Thủ",
    title: "Pháo Thủ Đệ Nhất",
    rarity: "rare",
    range: "ranged",
    role: "marksman",
    origins: ["navy", "human"],
    baseStats: s({ hp: 2950, atk: 77, def: 62, res: 62 }),
    growth: { hp: 195, atk: 7.7, def: 2.0, res: 3.4 },
    skills: ["broadsideCannon", "armorPiercingShell", "fullBroadside"],
    bonusSkills: [
      { skillId: "rapidFire", unlockCondition: { type: "heroLevel", level: 20 } },
      { skillId: "siegeBombardment", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "gunneryOfficer",
    build: "attack-speed",
    flavor: "Cross đã bắn 10,000 phát pháo trước khi tròn 20 tuổi. Volley của hắn luôn khai hỏa sớm nhất — và chuẩn nhất.",
  },

  // EPIC — Navy Warrior (team buffer)
  // Balance: Steel epic warrior — ngang Kael (hp: 2640 atk:165), Steel hp: 2560 atk:158
  // Steel trade ATK lấy DEF (102) vì role buffer/bruiser
  {
    id: "h_commodore_steel",
    name: "Steel Hạm Trưởng Thép",
    title: "Hạm Trưởng Kỷ Luật",
    rarity: "epic",
    range: "melee",
    role: "warrior",
    origins: ["navy", "ancient"],
    baseStats: s({ hp: 6400, atk: 78, def: 164, res: 116 }),
    growth: { hp: 480, atk: 12.4, def: 6.6, res: 4.8 },
    skills: ["disciplinedStrike", "ironDiscipline", "admiralCommand"],
    bonusSkills: [
      { skillId: "whirlwind", unlockCondition: { type: "twoSkillsMaxLevel" } },
      { skillId: "fullBroadside", unlockCondition: { type: "heroLevel", level: 28 } },
    ],
    passive: "flagshipCaptain",
    build: "bruiser",
    flavor: "Steel không hét lệnh — hắn thì thầm và cả hạm đội nghe theo. Mỗi Volley dưới quyền hắn đều là phép thử của kỷ luật tuyệt đối.",
  },

  // EPIC — Navy Support (Medic)
  // Balance: Aidela epic support — mag:148 ok (Seraphine legendary mag:200, khoảng cách hợp lý)
  {
    id: "h_shipsurgeon",
    name: "Aidela Y Tá Hạm",
    title: "Y Sĩ Chiến Trận Hải Quân",
    rarity: "epic",
    range: "ranged",
    role: "support",
    origins: ["navy", "human"],
    baseStats: s({ hp: 4224, atk: 23, mag: 76, def: 118, res: 192 }),
    growth: { hp: 320, mag: 8.1, res: 10.1 , def: 3.1 },
    skills: ["heal", "ironDiscipline", "siegeBombardment"],
    bonusSkills: [
      { skillId: "groupHeal", unlockCondition: { type: "heroLevel", level: 24 } },
      { skillId: "admiralCommand", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "navyMedic",
    build: "support",
    flavor: "Aidela vá vết thương ngay giữa làn pháo — sau mỗi Volley cô chạy khắp boong tàu hồi phục đồng đội, không kể bản thân đang chảy máu.",
  },

  // LEGENDARY — Navy Tank (Ironhull)
  // Balance: Kira legendary tank — HP 2050→2180 (Pestis legendary 2340, khoảng cách ok)
  // def:188 là cao nhất legendary tier — bù lại SPD cực chậm
  {
    id: "h_dreadnought_kira",
    name: "Kira Pháo Đài Thép",
    title: "Chiến Hạm Bất Khả Xâm",
    rarity: "legendary",
    range: "melee",
    role: "tank",
    origins: ["navy", "cyber", "ancient"],
    baseStats: s({ hp: 10900, atk: 33, def: 252, res: 209 }),
    growth: { hp: 660, atk: 9.1, def: 11.6, res: 9.7 },
    skills: ["anchorSmash", "navalBlockade", "navalRamming"],
    bonusSkills: [
      { skillId: "ironBulwark", unlockCondition: { type: "heroLevel", level: 30 } },
      { skillId: "fullBroadside", unlockCondition: { type: "twoSkillsMaxLevel" } },
    ],
    passive: "ironhullBody",
    build: "tank",
    flavor: "Kira là tàu chiến được đặt vào thân người — giáp sắt fused với xương, pháo ở ngực, và ý chí thép không bao giờ để tàu chìm.",
  },

  // MYTHIC — Admiral Vayne
  // Balance: Vayne mythic marksman — ngang Silvanir legendary (atk:200 crit:30 spd:150)
  // Vayne mythic nên mạnh hơn: atk:255 crit:33 spd:145 — hơi thấp hơn Xara (atk:270 crit:50)
  // Vayne là utility carry (Volley leader) nên tradeoff crit lấy utility passive
  {
    id: "h_admiral_vayne",
    name: "Vayne Đô Đốc Vô Bại",
    title: "Đô Đốc Thống Lĩnh Đại Dương",
    rarity: "mythic",
    range: "ranged",
    role: "marksman",
    origins: ["navy", "celestial", "ancient"],
    baseStats: s({ hp: 10200, atk: 110, def: 156, res: 112 }),
    growth: { hp: 750, atk: 20.4, def: 4.5, res: 4.9 },
    skills: ["broadsideCannon", "admiralCommand", "siegeBombardment"],
    bonusSkills: [
      { skillId: "fullBroadside", unlockCondition: { type: "heroLevel", level: 45 } },
      { skillId: "navalRamming", unlockCondition: { type: "twoSkillsMaxLevel" } },
      { skillId: "ironDiscipline", unlockCondition: { type: "battlesWon", count: 70 } },
    ],
    passive: "admiralPresence",
    build: "carry",
    flavor: "Vayne chưa bao giờ thua một trận hải chiến. Dưới quyền chỉ huy của ngài, Volley không phải pháo lệnh — đó là bản nhạc tử thần hòa tấu hoàn hảo.",
  },

]

export const HEROES_BY_ID: Record<string, HeroTemplate> = HEROES.reduce(
  (acc, h) => {
    acc[h.id] = h
    return acc
  },
  {} as Record<string, HeroTemplate>,
)

export const HEROES_BY_RARITY: Record<Rarity, HeroTemplate[]> = HEROES.reduce(
  (acc, h) => {
    if (!acc[h.rarity]) acc[h.rarity] = []
    acc[h.rarity].push(h)
    return acc
  },
  {} as Record<Rarity, HeroTemplate[]>,
)

// ── Apply role-based secondary stats & order innates at module load ──
// Higher-rarity heroes only scale core offensive/defensive stats (hp/atk/mag/def/res);
// secondary stats (spd/crit/critDmg/acc/eva/lifesteal) are strictly role-based unless
// a specific hero's passive explicitly grants them.
for (const h of HEROES) {
  Object.assign(h.baseStats, ROLE_SECONDARY_BASE[h.role])
  const oi = getOrderInnateForHero(h.id)
  if (oi) (h as any).orderInnate = oi
}

