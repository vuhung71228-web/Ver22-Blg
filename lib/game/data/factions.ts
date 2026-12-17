import type { Origin, Role, SynergyDefinition, SynergyTier, Trait } from "@/lib/game/types"

export const ROLE_LABEL: Record<Role, string> = {
  warrior: "Đấu Sĩ",
  assassin: "Sát Thủ",
  mage: "Pháp Sư",
  marksman: "Xạ Thủ",
  tank: "Vệ Binh",
  support: "Trợ Thủ",
}

export const ORIGIN_LABEL: Record<Origin, string> = {
  human: "Loài Người",
  beastkin: "Thú Nhân",
  cyber: "Tương Lai",
  ancient: "Cổ Xưa",
  elemental: "Nguyên Tố",
  undead: "Bất Tử",
  dragon: "Long Tộc",
  demon: "Ác Quỷ",
  celestial: "Thiên Thần",
  outlaw: "Băng Đảng",
  phantom: "Huyễn Ma",
  plague: "Dịch Hạch",
  storm: "Phong Bão",
  pirate: "Cướp Biển",
  merfolk: "Nhân Ngư",
  navy: "Hải Quân",
}

export const TRAIT_LABEL: Record<Trait, string> = {
  ...ROLE_LABEL,
  ...ORIGIN_LABEL,
}

export const ALL_ROLES: Role[] = ["warrior","assassin","mage","marksman","tank","support"]
export const ALL_ORIGINS: Origin[] = ["human","beastkin","cyber","ancient","elemental","undead","dragon","demon","celestial","outlaw","phantom","plague","storm","pirate","merfolk","navy"]

export const SYNERGIES: SynergyDefinition[] = [
  // ── ROLES (tối đa mốc 3 — cân bằng khoảng cách giữa mốc 2 và mốc 3) ────────
  {
    trait: "warrior",
    name: "Đấu Sĩ",
    description: "Chiến binh chuỗi hành động — hạ địch giảm CD và tích lũy sức đánh bền bỉ.",
    tiers: [
      {
        count: 2,
        description: "+6% ATK, +5% DEF. Hạ địch → đấu sĩ kế tiếp hành động ngay (cooldown -1).",
        modifiers: { atk: 0.06, def: 0.05 },
        bonusId: "warrior-chain-1",
      },
      {
        count: 3,
        description: "+11% ATK, +9% DEF. Mỗi crit đấu sĩ: +3% ATK vĩnh viễn (tối đa 5 lần/trận).",
        modifiers: { atk: 0.11, def: 0.09 },
        bonusId: "warrior-chain-2",
      },
    ],
  },
  {
    trait: "assassin",
    name: "Sát Thủ",
    description: "Nhắm mục tiêu thấp HP — hồi năng lượng khi chí mạng và ẩn thân sau khi hạ gục.",
    tiers: [
      {
        count: 2,
        description: "+6% Crit, +15% CritDmg. Crit → +15 năng lượng tức thì.",
        modifiers: { crit: 6, critDmg: 15 },
        bonusId: "assassin-energize-1",
      },
      {
        count: 3,
        description: "+12% Crit, +25% CritDmg. Hạ địch: vô hình 1 lượt, không thể bị nhắm.",
        modifiers: { crit: 12, critDmg: 25 },
        bonusId: "assassin-vanish-2",
      },
    ],
  },
  {
    trait: "mage",
    name: "Pháp Sư",
    description: "Cộng hưởng ma pháp — giảm CD khi chí mạng phép và khuếch đại sát thương debuff.",
    tiers: [
      {
        count: 2,
        description: "+7% MAG. Sau crit phép: giảm 1 CD của pháp sư kế tiếp.",
        modifiers: { mag: 0.07 },
        bonusId: "mage-resonance-1",
      },
      {
        count: 3,
        description: "+13% MAG, +6% RES. Mỗi kỹ năng phép áp debuff: địch chịu +10% sát thương tiếp theo (tích đến 3 lần).",
        modifiers: { mag: 0.13, res: 0.06 },
        bonusId: "mage-amplify-2",
      },
    ],
  },
  {
    trait: "marksman",
    name: "Xạ Thủ",
    description: "Xuyên giáp địch bị debuff và phối hợp bắn thêm theo chu kỳ.",
    tiers: [
      {
        count: 2,
        description: "+6% SPD, +6% ACC. Bắn trúng địch đang có debuff → xuyên giáp hoàn toàn.",
        modifiers: { spd: 0.06, acc: 6 },
        bonusId: "marksman-pierce-1",
      },
      {
        count: 3,
        description: "+12% SPD, +12% ACC. Sau mỗi 3 lượt: mọi xạ thủ bắn thêm 1 đòn tự do 70% ATK.",
        modifiers: { spd: 0.12, acc: 12 },
        bonusId: "marksman-volley-2",
      },
    ],
  },
  {
    trait: "tank",
    name: "Vệ Binh",
    description: "Tường thành che chắn đồng đội thấp máu và hồi phục cho toàn đội khi ngã xuống.",
    tiers: [
      {
        count: 2,
        description: "+8% HP, +7% DEF. Khi đồng minh <30% HP bị đánh: tank chặn 30% sát thương đó.",
        modifiers: { hp: 0.08, def: 0.07 },
        bonusId: "tank-intercept-1",
      },
      {
        count: 3,
        description: "+14% HP, +12% DEF, +6% RES, Lifesteal 8%. Khi tank chết: hồi 15% HP cho toàn đội.",
        modifiers: { hp: 0.14, def: 0.12, res: 0.06, lifesteal: 8 },
        bonusId: "tank-fortress-2",
      },
    ],
  },
  {
    trait: "support",
    name: "Trợ Thủ",
    description: "Heal sinh khiên và phản sát thương khi khiên bị phá vỡ.",
    tiers: [
      {
        count: 2,
        description: "+6% RES. Mỗi lần heal: tạo khiên 40% lượng heal (2 lượt).",
        modifiers: { res: 0.06 },
        bonusId: "support-overheal-1",
      },
      {
        count: 3,
        description: "+12% RES. Khi khiên bể: phản 25% sát thương lại kẻ phá khiên.",
        modifiers: { res: 0.12 },
        bonusId: "support-shieldbreak-2",
      },
    ],
  },

  // ── ORIGINS ────────────────────────────────────────────────────────────────
  {
    trait: "human",
    name: "Loài Người",
    description: "Kiên cường vô song — kháng CC khi yếu, liều chết, đỉnh cao là Ý Chí Thép.",
    tiers: [
      {
        count: 2,
        description: "+6% tất cả chỉ số. Dưới 30% HP: kháng Stun + giảm 10% sát thương nhận.",
        modifiers: { atk: 0.06, mag: 0.06, hp: 0.06, def: 0.06 },
        bonusId: "human-resilience-1",
      },
      {
        count: 3,
        description: "+12% tất cả chỉ số. Dưới 30% HP: +30% ATK & MAG + kháng CC.",
        modifiers: { atk: 0.12, mag: 0.12, hp: 0.12, def: 0.12 },
        bonusId: "human-laststand-2",
      },
      {
        count: 4,
        description: "+18% tất cả chỉ số. Dưới 30% HP: +50% ATK & MAG, kháng CC, +20% SPD. Dưới 15% HP: giảm 50% sát thương nhận.",
        modifiers: { atk: 0.18, mag: 0.18, hp: 0.18, def: 0.18 },
        bonusId: "human-ironwill-3",
      },
      {
        count: 6,
        description: "NỘI TẠI — Ý CHÍ THÉP: Loài Người chia sẻ HP — 20% sát thương bất kỳ thành viên nhận được phân tán đều cho các thành viên còn lại. Một lần/trận: khi tất cả Loài Người xuống dưới 25% HP đồng thời, tất cả hồi lên 40% HP.",
        modifiers: { atk: 0.22, mag: 0.22, hp: 0.25, def: 0.22 },
        bonusId: "human-unbroken-4",
      },
    ],
  },
  {
    trait: "beastkin",
    name: "Thú Nhân",
    description: "Bản năng săn mồi — đòn phụ, lifesteal, tăng tốc khi kill, đỉnh cao là Đàn Sói Hỗn Loạn.",
    tiers: [
      {
        count: 2,
        description: "+10% ATK, +8% Lifesteal. Đánh thường 20% cơ hội đòn phụ 50% ATK.",
        modifiers: { atk: 0.10, lifesteal: 8 },
        bonusId: "beastkin-frenzy-1",
      },
      {
        count: 3,
        description: "+22% ATK, +18% Lifesteal. Đòn phụ 80% ATK. Kill: toàn Thú Nhân +10% SPD (tích lũy).",
        modifiers: { atk: 0.22, lifesteal: 18 },
        bonusId: "beastkin-pack-2",
      },
      {
        count: 4,
        description: "NỘI TẠI — ĐÀN SÓI: Khi bất kỳ Thú Nhân tấn công, mọi Thú Nhân khác còn sống có 35% cơ hội đồng loạt tấn công cùng mục tiêu với 40% ATK (không tốn lượt). Hiệu ứng có thể kích hoạt liên tiếp trong cùng 1 lượt.",
        modifiers: { atk: 0.32, lifesteal: 25 },
        bonusId: "beastkin-wolfpack-3",
      },
    ],
  },
  {
    trait: "cyber",
    name: "Tương Lai",
    description: "Kết nối dữ liệu — true dmg, nạp năng lượng tự động, đỉnh cao là Laser Orbital.",
    tiers: [
      {
        count: 2,
        description: "+8% Tốc độ. Sau mỗi lượt: tự động nạp 8 năng lượng.",
        modifiers: { spd: 0.08 },
        bonusId: "cyber-datalink-1",
      },
      {
        count: 3,
        description: "+18% SPD. Khi Ultimate kích hoạt: toàn Tương Lai +20% ATK trong 2 lượt.",
        modifiers: { spd: 0.18 },
        bonusId: "cyber-overclock-2",
      },
      {
        count: 4,
        description: "NỘI TẠI — LASER ORBITAL: Mỗi khi Tương Lai dùng kỹ năng, tích 1 điểm Dữ Liệu (tối đa 10). Khi đủ 10: tự khai hỏa Laser Orbital — 250% ATK sát thương thật vào 3 địch HP cao nhất. Reset về 0. Cooldown: 5 lượt.",
        modifiers: { spd: 0.25 },
        bonusId: "cyber-orbital-3",
      },
    ],
  },
  {
    trait: "ancient",
    name: "Cổ Xưa",
    description: "Tri thức vạn năm — giảm CD, kháng kỹ năng đã thấy, đỉnh cao là Lời Tiên Tri.",
    tiers: [
      {
        count: 2,
        description: "+10% MAG. Đầu trận: giảm 1 CD tất cả kỹ năng. Kỹ năng địch đã dùng lần trước: -12% sát thương.",
        modifiers: { mag: 0.10 },
        bonusId: "ancient-memory-1",
      },
      {
        count: 3,
        description: "+22% MAG. Giảm 2 CD đầu trận. Kỹ năng địch đã dùng lần trước: -22% sát thương + toàn Cổ Xưa phản 10% lại.",
        modifiers: { mag: 0.22 },
        bonusId: "ancient-counter-2",
      },
      {
        count: 4,
        description: "NỘI TẠI — LỜI TIÊN TRI: Mỗi khi địch dùng lại một kỹ năng đã từng dùng trong trận (lần 2 trở đi), toàn Cổ Xưa nhận +8% sát thương và hoàn 1 CD (tích lũy, không giới hạn số lần). Khi tổng buff đạt 3 lần (tức địch dùng lại 3 kỹ năng cũ): Thức Tỉnh — mọi kỹ năng Cổ Xưa không tốn CD trong 2 lượt.",
        modifiers: { mag: 0.32 },
        bonusId: "ancient-prophecy-3",
      },
      {
        count: 5,
        description: "NỘI TẠI — THƯ VIỆN CẤM: Mọi kỹ năng địch đã dùng trong trận bị ghi vào Thư Viện Cấm — Cổ Xưa kháng 35% sát thương từ các kỹ năng đó (thay vì 22%). Mỗi 3 lượt: tự động Phong Ấn 1 kỹ năng mạnh nhất của địch có HP cao nhất — kỹ năng đó không thể dùng 2 lượt. Khi Thức Tỉnh kích hoạt: kéo dài thêm 1 lượt và toàn đội +20% sát thương.",
        modifiers: { mag: 0.42, res: 0.15 },
        bonusId: "ancient-library-4",
      },
      {
        count: 6,
        description: "NỘI TẠI — THỜI GIAN ĐỨT GÃY: Một lần/trận khi bất kỳ Cổ Xưa nào bị hạ gục, kích hoạt Hồi Tua — toàn đội Cổ Xưa hồi về trạng thái đầu lượt đó (HP, CD, buff/debuff), địch giữ nguyên HP đã mất. Ngoài ra: Thư Viện Cấm Phong Ấn 2 kỹ năng thay vì 1.",
        modifiers: { mag: 0.50, res: 0.22 },
        bonusId: "ancient-timefracture-5",
      },
    ],
  },
  {
    trait: "elemental",
    name: "Nguyên Tố",
    description: "Phản ứng nguyên tố — nổ combo trạng thái, lan splash, đỉnh cao là Chuỗi Phản Ứng Hạt Nhân.",
    tiers: [
      {
        count: 2,
        description: "+10% MAG. Burn+Poison trên cùng 1 địch: nổ phản ứng 150% MAG sát thương phép (không phải sát thương thật).",
        modifiers: { mag: 0.10 },
        bonusId: "elemental-reaction-1",
      },
      {
        count: 3,
        description: "+22% MAG. Phản ứng gây 220% MAG + splash 80% MAG sang địch lân cận (không còn %HP).",
        modifiers: { mag: 0.22 },
        bonusId: "elemental-splash-2",
      },
      {
        count: 4,
        description: "NỘI TẠI — CHUỖI PHẢN ỨNG: Khi phản ứng nguyên tố xảy ra, chuỗi lan sang địch lân cận đang mang trạng thái với 50% hiệu lực (tối đa 2 lần lan, không thể lan vô hạn). Mỗi bước lan áp Nguyên Tố Vỡ: -12% DEF 2 lượt (không cộng dồn).",
        modifiers: { mag: 0.32 },
        bonusId: "elemental-meltdown-3",
      },
      {
        count: 5,
        description: "NỘI TẠI — HỢP NHẤT NGUYÊN TỐ: Khi có đủ cả Burn lẫn Poison trên toàn bộ địch cùng lúc, kích hoạt Hợp Nhất — tất cả trạng thái trên mọi địch đồng thời phát nổ phản ứng (tính như Elemental lv4, không giới hạn chuỗi trong lần này). Cooldown: 5 lượt. Ngoài ra: Nguyên Tố Vỡ nay áp -18% DEF và kéo dài 3 lượt.",
        modifiers: { mag: 0.42, res: 0.12 },
        bonusId: "elemental-fusion-4",
      },
    ],
  },
  {
    trait: "undead",
    name: "Bất Tử",
    description: "Sống mãi vô tận — passive sau chết, hồi sinh, đỉnh cao là Quân Đoàn Linh Hồn.",
    tiers: [
      {
        count: 2,
        description: "+10% Lifesteal, +8% HP. Khi chết: tiếp tục áp passive thêm 1 lượt.",
        modifiers: { lifesteal: 10, hp: 0.08 },
        bonusId: "undead-lingering-1",
      },
      {
        count: 3,
        description: "+20% Lifesteal, +18% HP. Khi chết: hồi sinh 1 lần với 25% HP.",
        modifiers: { lifesteal: 20, hp: 0.18 },
        bonusId: "undead-revive-2",
      },
      {
        count: 4,
        description: "NỘI TẠI — QUÂN ĐOÀN LINH HỒN: Mỗi Bất Tử chết tạo ra 1 Linh Hồn (4 lượt) — tự tấn công địch ngẫu nhiên mỗi lượt với 55% stats gốc, không thể bị nhắm. Khi Linh Hồn biến mất (hết thời gian hoặc bị xua), mỗi Linh Hồn nổ tung 120% MAG phép lên 1 địch ngẫu nhiên (không phải %HP, không phải sát thương thật). Linh Hồn có thể bị xua bởi kỹ năng dispel.",
        modifiers: { lifesteal: 30, hp: 0.28 },
        bonusId: "undead-soullegion-3",
      },
      {
        count: 5,
        description: "NỘI TẠI — VUA LINH HỒN: Khi có từ 3 Linh Hồn tồn tại cùng lúc, chúng hợp nhất thành 1 Vua Linh Hồn — tấn công 130% stats gốc, không thể bị xua, tồn tại cho đến khi hết trận. Vua Linh Hồn khi biến mất (chỉ khi trận kết thúc) nổ tung 200% MAG lên toàn địch. Ngoài ra: Hồi sinh lv3 nay hồi 35% HP thay vì 25%.",
        modifiers: { lifesteal: 38, hp: 0.36 },
        bonusId: "undead-soulking-4",
      },
    ],
  },
  {
    trait: "dragon",
    name: "Long Tộc",
    description: "Sức mạnh theo HP mất — Hình Thái Long, burn mọi đòn, đỉnh cao là Thức Tỉnh Rồng Cổ.",
    tiers: [
      {
        count: 2,
        description: "+12% Công, +12% Phép. Dưới 50% Máu: nhận thêm +15% Công.",
        modifiers: { atk: 0.12, mag: 0.12 },
        bonusId: "dragon-wrath-1",
      },
      {
        count: 3,
        description: "+25% ATK, +25% MAG. HP<50%: kháng CC, +30% ATK + mọi đòn áp Burn 2 lượt.",
        modifiers: { atk: 0.25, mag: 0.25 },
        bonusId: "dragon-dragonform-2",
      },
      {
        count: 4,
        description: "NỘI TẠI — THỨC TỈNH RỒNG CỔ: Khi Long Tộc thứ 2 chết (không phải ngay người đầu), toàn bộ Long Tộc còn sống vào Thức Tỉnh Rồng — +35% ATK & MAG, xuyên giáp 50% (không phải hoàn toàn), mọi đòn áp Burn 2 lượt. Kéo dài 3 lượt, không thể bị xóa. Chỉ kích hoạt 1 lần/trận.",
        modifiers: { atk: 0.35, mag: 0.35 },
        bonusId: "dragon-awakening-3",
      },
    ],
  },
  {
    trait: "demon",
    name: "Ác Quỷ",
    description: "Thỏa thuận máu — tốn HP để gây thêm, hút lại từ địch, đỉnh cao là Hợp Đồng Ác Ma.",
    tiers: [
      {
        count: 2,
        description: "+10% Lifesteal. Kỹ năng: -4% HP bản thân, gây thêm 20% sát thương.",
        modifiers: { lifesteal: 10 },
        bonusId: "demon-bloodpact-1",
      },
      {
        count: 3,
        description: "+22% Lifesteal, +10% ATK. HP dùng kích hoạt kỹ năng được hút lại 80% từ địch.",
        modifiers: { lifesteal: 22, atk: 0.10 },
        bonusId: "demon-vampiric-2",
      },
      {
        count: 4,
        description: "NỘI TẠI — HỢP ĐỒNG ÁC MA: Đầu trận, Ác Quỷ ký khế ước với mọi địch — mỗi khi địch dùng kỹ năng, 5% HP max địch đó bị tiêu hao (giảm từ 8%) và chuyển thành HP cho Ác Quỷ gây đòn. Khi Ác Quỷ chết: khế ước bùng cháy — tất cả địch đang mang khế ước nhận 15% HP max sát thương phép (không phải sát thương thật, có thể kháng bằng RES).",
        modifiers: { lifesteal: 32, atk: 0.18 },
        bonusId: "demon-devilspact-3",
      },
      {
        count: 5,
        description: "NỘI TẠI — ĐỊA NGỤC MỞ CỬA: Khế ước nay không cần kỹ năng địch để kích hoạt — mỗi lượt tự động hút 3% HP max từ tất cả địch (thụ động, không thể ngăn chặn). Khi Ác Quỷ hút đủ 100% HP max của mình qua Lifesteal/khế ước trong 1 trận: tiến hóa thành Ác Ma Tối Thượng — +60% ATK & MAG, mọi đòn áp Burn, khế ước hút 8% HP max thay vì 3%.",
        modifiers: { lifesteal: 45, atk: 0.28 },
        bonusId: "demon-hellgate-4",
      },
    ],
  },
  {
    trait: "celestial",
    name: "Thiên Thần",
    description: "Phán xét thiêng liêng — khiên đầu trận, phản Ultimate, đỉnh cao là Tòa Phán Xét.",
    tiers: [
      {
        count: 2,
        description: "+10% RES. Khiên 18% HP đầu trận (tăng từ 12%). Khi đồng minh nhận bất kỳ kỹ năng địch: phản 20% MAG. Khi chặn Ultimate địch: phản 50% MAG.",
        modifiers: { res: 0.10 },
        bonusId: "celestial-counter-1",
      },
      {
        count: 3,
        description: "+20% RES. Khiên 30% HP (tăng từ 22%). Phản 40% MAG khi nhận kỹ năng. Chặn Ultimate: phản 90% MAG + Stun địch 1 lượt.",
        modifiers: { res: 0.20 },
        bonusId: "celestial-judgment-2",
      },
      {
        count: 4,
        description: "NỘI TẠI — TÒA PHÁN XÉT: Mỗi 4 lượt (giảm từ 5), chọn địch gây nhiều sát thương nhất và tuyên án — mất 100% năng lượng, Silence 2 lượt, +35% sát thương nhận. Kẻ bị tuyên án không thể tránh bằng EVA hay khiên. Thêm: đầu mỗi lượt, Thiên Thần tự hồi 8% HP tối đa.",
        modifiers: { res: 0.28 },
        bonusId: "celestial-tribunal-3",
      },
      {
        count: 5,
        description: "NỘI TẠI — THIÊN ĐÌNH GIÁNG THẾ: Khi Tòa Phán Xét tuyên án, thay vì chỉ nhắm 1 địch — áp Phán Xét Liên Hoàn lên 2 địch gây sát thương cao nhất. Một lần/trận: khi bất kỳ Thiên Thần nhận đòn chí mạng (sẽ chết), kích hoạt Tấm Khiên Thiêng — toàn đội Thiên Thần nhận khiên 40% HP max trong 2 lượt, kẻ tấn công bị Stun 1 lượt. Thiên Thần đó sống sót với 1 HP.",
        modifiers: { res: 0.36, hp: 0.12 },
        bonusId: "celestial-divineintervention-4",
      },
    ],
  },
  {
    trait: "outlaw",
    name: "Băng Đảng",
    description: "Chơi bẩn — debuff DEF địch, tấn công từ sau lưng, đỉnh cao là Phục Thù Đường Phố.",
    tiers: [
      {
        count: 2,
        description: "+8% ATK, +6% Crit. Đầu trận: địch -15% DEF. Outlaw +5% ATK mỗi khi địch dùng kỹ năng (tối đa 4 lần, tích lũy vĩnh viễn).",
        modifiers: { atk: 0.08, crit: 6 },
        bonusId: "outlaw-exploit-1",
      },
      {
        count: 3,
        description: "+18% ATK, +12% Crit. Địch -30% DEF. Outlaw tấn công địch đang debuff: +40% ATK thêm + 15% cơ hội áp Poison 2 lượt.",
        modifiers: { atk: 0.18, crit: 12 },
        bonusId: "outlaw-ambush-2",
      },
      {
        count: 4,
        description: "NỘI TẠI — PHỤC THÙ ĐƯỜNG PHỐ: Một lần/trận, khi Outlaw đầu tiên chết hoặc xuống <25% HP, toàn đội Outlaw còn lại đồng loạt hành động ngay — mỗi thành viên 150% ATK vào địch HP cao nhất + Poison 3 lượt. Sau khi kích hoạt, Outlaw được buff vĩnh viễn +15% ATK và +10% Crit cho đến hết trận.",
        modifiers: { atk: 0.28, crit: 20 },
        bonusId: "outlaw-streetrevenge-3",
      },
      {
        count: 5,
        description: "NỘI TẠI — THẾ GIỚI NGẦM: Mỗi khi Outlaw hạ địch, đánh cắp vĩnh viễn 8% ATK và 5% DEF của địch đó (tích lũy không giới hạn). Địch bị debuff bởi Outlaw nhận thêm 20% sát thương từ mọi nguồn (không chỉ Outlaw). Phục Thù Đường Phố nay có thể kích hoạt 2 lần/trận — lần thứ hai ở mốc <40% HP.",
        modifiers: { atk: 0.38, crit: 28, spd: 0.10 },
        bonusId: "outlaw-underworld-4",
      },
    ],
  },
  {
    trait: "phantom",
    name: "Huyễn Ma",
    description: "Bóng ma né tránh — EVA tích lũy từ cái chết đồng đội, phản đòn khi né, đỉnh cao là Vương Quốc Bóng Tối.",
    tiers: [
      {
        count: 2,
        description: "+15% EVA. Khi đồng minh chết: +8 EVA vĩnh viễn + 12 năng lượng.",
        modifiers: { eva: 15 },
        bonusId: "phantom-deathstep-1",
      },
      {
        count: 3,
        description: "+30% EVA. Khi đồng minh chết: +15 EVA + vô hình 1 lượt. Mỗi lần né: phản đòn 70% ATK thật.",
        modifiers: { eva: 30 },
        bonusId: "phantom-counter-2",
      },
      {
        count: 4,
        description: "NỘI TẠI — VƯƠNG QUỐC BÓNG TỐI: Khi đội Huyễn Ma còn 1 thành viên, người đó vào Vương Quốc Bóng Tối — EVA 80%, mọi đòn xuyên giáp + áp Blind (địch -50% ACC) 2 lượt. Mỗi đòn né thành công hồi 5% HP max.",
        modifiers: { eva: 42 },
        bonusId: "phantom-shadowrealm-3",
      },
    ],
  },
  {
    trait: "plague",
    name: "Dịch Hạch",
    description: "Lây lan vô tận — Poison/Burn lan ngẫu nhiên, nổ khi chết, đỉnh cao là Bệnh Dịch Đại Họa.",
    tiers: [
      {
        count: 2,
        description: "+10% MAG. Độc/Bỏng lan sang 1 địch ngẫu nhiên mỗi lượt. Địch chết trong độc: nổ 8% HP lên tất cả.",
        modifiers: { mag: 0.10 },
        bonusId: "plague-spread-1",
      },
      {
        count: 3,
        description: "+22% MAG. Độc/Bỏng lan toàn bộ địch. Địch chết trong độc: nổ 15% HP.",
        modifiers: { mag: 0.22 },
        bonusId: "plague-pandemic-2",
      },
      {
        count: 4,
        description: "NỘI TẠI — ĐẠI DỊCH: Sau lượt 5, mọi Poison/Burn trên địch tiến hóa thành Bệnh Dịch — gây 4% HP max địch/lượt trong tối đa 6 lượt (giảm từ 5% và có giới hạn). Bệnh Dịch chỉ có thể xóa bởi kỹ năng dispel bậc cao (Ultimate). Khi địch mang Bệnh Dịch chết, 50% stack còn lại (làm tròn xuống) lan sang địch ngẫu nhiên khác.",
        modifiers: { mag: 0.32 },
        bonusId: "plague-outbreak-3",
      },
    ],
  },
  {
    trait: "storm",
    name: "Phong Bão",
    description: "Cơn bão tích điện — SPD tăng mỗi lượt, Stun toàn địch, đỉnh cao là Mắt Bão Tuyệt Đối.",
    tiers: [
      {
        count: 2,
        description: "+12% SPD, +8% ACC. Mỗi lượt: +2% SPD (tích đến 10 lần). Đủ 10 lần: Stun toàn địch 1 lượt.",
        modifiers: { spd: 0.12, acc: 8 },
        bonusId: "storm-charge-1",
      },
      {
        count: 3,
        description: "+25% SPD, +18% ACC. Mỗi lượt: +4% SPD (tích đến 15 lần). Stun hồi lại sau 3 lượt. Đánh thường 2 địch.",
        modifiers: { spd: 0.25, acc: 18 },
        bonusId: "storm-discharge-2",
      },
      {
        count: 4,
        description: "NỘI TẠI — MẮT BÃO: Địch tấn công Phong Bão có 25% cơ hội Phản Điện — Stun 1 lượt + 60% ATK sát thương phép (giảm từ 30%/80% ATK thật). Khi đạt đủ 25 lần tích SPD: Siêu Bão — toàn địch Stun 1 lượt + 150% MAG sát thương phép (không phải ATK thật, không phải 200%).",
        modifiers: { spd: 0.35, acc: 25 },
        bonusId: "storm-eyewall-3",
      },
    ],
  },
  {
    trait: "pirate",
    name: "Cướp Biển",
    description: "Doubloon tích lũy — crit/kill kiếm Doubloon, cướp buff địch, đỉnh cao là Kho Báu Huyền Thoại.",
    tiers: [
      {
        count: 2,
        description: "+10% ATK, +6% Crit. Mỗi crit: tích 1 Doubloon (+3 ATK vĩnh viễn, tối đa 10). Kill: cướp 1 buff ngẫu nhiên từ địch 2 lượt.",
        modifiers: { atk: 0.10, crit: 6 },
        bonusId: "pirate-plunder-1",
      },
      {
        count: 3,
        description: "+22% ATK, +15% Crit, +10% SPD. Doubloon: +6 ATK. Kill: cướp TẤT CẢ buff địch 3 lượt.",
        modifiers: { atk: 0.22, crit: 15, spd: 0.10 },
        bonusId: "pirate-jackpot-2",
      },
      {
        count: 4,
        description: "NỘI TẠI — KHO BÁU HUYỀN THOẠI: Đạt 10 Doubloon → mở Kho Báu ngẫu nhiên 1 trong 3: (A) +60% ATK 4 lượt, (B) mọi đòn tiếp theo 3 lượt đều crit, hoặc (C) hồi 30% HP toàn đội. Kho Báu có thể mở nhiều lần.",
        modifiers: { atk: 0.32, crit: 22, spd: 0.18 },
        bonusId: "pirate-treasure-3",
      },
    ],
  },
  {
    trait: "merfolk",
    name: "Nhân Ngư",
    description: "Triều Dâng — tích Triều mỗi lượt, Sóng Thần AoE + heal, đỉnh cao là Đại Hồng Thủy.",
    tiers: [
      {
        count: 2,
        description: "+12% MAG, +8% RES. Tích 1 Triều/lượt (tối đa 5). Đủ 5: hồi 10% HP toàn đội + 80% MAG AoE địch yếu nhất.",
        modifiers: { mag: 0.12, res: 0.08 },
        bonusId: "merfolk-tide-1",
      },
      {
        count: 3,
        description: "+25% MAG, +18% RES. Tích 2 Triều/lượt (tối đa 10). Đủ 10: hồi 22% HP + 180% MAG AoE toàn địch + Stun 1 lượt.",
        modifiers: { mag: 0.25, res: 0.18 },
        bonusId: "merfolk-tsunami-2",
      },
      {
        count: 4,
        description: "NỘI TẠI — ĐẠI HỒNG THỦY: Khi Nhân Ngư giải phóng Triều, thay vì reset, Triều trở thành Lũ Vĩnh Cửu — toàn địch nhận 15% MAG sát thương nước tự động mỗi lượt (không thể kháng). Mỗi khi Nhân Ngư bị tấn công trong Lũ: 20% cơ hội Stun kẻ tấn công 1 lượt.",
        modifiers: { mag: 0.36, res: 0.26 },
        bonusId: "merfolk-floodtide-3",
      },
    ],
  },
  {
    trait: "navy",
    name: "Hải Quân",
    description: "Pháo hạm — Volley 3 lượt, tank chặn đòn, đỉnh cao là Chiến Hạm Không Thể Chìm.",
    tiers: [
      {
        count: 2,
        description: "+10% DEF, +10% ATK. Mỗi 3 lượt: Volley — mỗi Hải Quân bắn 90% ATK vào địch ngẫu nhiên (tăng từ 70%). Tank chặn 20% sát thương cho đồng đội HP thấp nhất.",
        modifiers: { def: 0.10, atk: 0.10 },
        bonusId: "navy-volley-1",
      },
      {
        count: 3,
        description: "+22% DEF, +20% ATK. Volley: 140% ATK + 30% cơ hội Stun + xuyên giáp 30%. Tank chặn 35% sát thương. Volley đánh trúng 2 địch ngẫu nhiên.",
        modifiers: { def: 0.22, atk: 0.20 },
        bonusId: "navy-broadside-2",
      },
      {
        count: 4,
        description: "NỘI TẠI — CHIẾN HẠM BẤT DIỆT: Hải Quân khi chết không rời trận ngay — chuyển thành Súng Pháo Hạm: mỗi 2 lượt tự bắn 160% ATK vào địch ngẫu nhiên (tăng từ 120%), không thể bị nhắm, tồn tại 4 lượt. Khi tất cả Hải Quân đều thành Súng Pháo: khai hỏa đồng loạt 400% ATK tổng lực vào địch HP cao nhất (tăng từ 300%).",
        modifiers: { def: 0.30, atk: 0.28, hp: 0.12 },
        bonusId: "navy-unsinkable-3",
      },
    ],
  },
]

export const SYNERGY_BY_TRAIT: Record<Trait, SynergyDefinition> = SYNERGIES.reduce(
  (acc, s) => { acc[s.trait] = s; return acc },
  {} as Record<Trait, SynergyDefinition>,
)

export type AppliedSynergy = {
  trait: string
  name: string
  count: number
  tier: SynergyTier
}

export function computeSynergies(team: import("@/lib/game/types").HeroTemplate[]): AppliedSynergy[] {
  const counts: Record<string, number> = {}
  for (const h of team) {
    counts[h.role] = (counts[h.role] || 0) + 1
    for (const o of h.origins) counts[o] = (counts[o] || 0) + 1
  }
  const applied: AppliedSynergy[] = []
  for (const syn of SYNERGIES) {
    const c = counts[syn.trait] || 0
    if (c < 2) continue
    let best = syn.tiers[0]
    for (const t of syn.tiers) {
      if (c >= t.count) best = t
    }
    applied.push({ trait: syn.trait, name: syn.name, count: c, tier: best })
  }
  return applied
}
