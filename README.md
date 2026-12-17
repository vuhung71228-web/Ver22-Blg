# Game (Next.js 15 + React 19 + Supabase)

## Chạy dự án
```bash
npm install
cp .env.local.example .env.local   # điền NEXT_PUBLIC_SUPABASE_URL / ANON_KEY
npm run dev          # chạy thử
npm run typecheck    # kiểm tra kiểu (nên chạy trước khi build)
npm run build
```
Supabase: chạy lần lượt `supabase/01_setup.sql` rồi `supabase/02_pvp_setup.sql`.

## Cấu trúc thư mục
```
app/                    Trang Next.js (page, layout, globals.css, api/generate-boss)
components/
  game/                 Giao diện game: shell, header, combat-screen, hero-card, modal...
    tabs/               Mỗi tab một file (battle, heroes, shop, raid, ...)
  ui/                   Chỉ các thành phần shadcn đang dùng (alert-dialog, badge, button, card, progress, sonner, tabs)
hooks/                  use-sound (âm thanh), use-vfx (hiệu ứng), use-avatar
lib/
  utils.ts
  game/
    types.ts            Toàn bộ kiểu dữ liệu dùng chung
    data/               DỮ LIỆU: heroes, skills, items, blessings, factions, quests, skill-tree, order-innates, rarity
    engine/             LOGIC CHIẾN ĐẤU: combat.ts (+ ai.worker.ts chạy AI ở luồng riêng)
    state/              store.tsx (reducer + context toàn game)
    services/           Cloud save, PvP (Supabase)
    avatar/             Sinh & cache avatar
supabase/               SQL khởi tạo database
docs/                   Ghi chú phiên bản cũ (MERGE_NOTES, BUGFIX_v45)
public/                 Ảnh, avatar
```
Muốn chỉnh chỉ số/skill/item → sửa trong `lib/game/data/`. Muốn chỉnh công thức chiến đấu/AI → `lib/game/engine/combat.ts`.
Import dùng alias `@/...` (ví dụ `@/lib/game/data/heroes`).
