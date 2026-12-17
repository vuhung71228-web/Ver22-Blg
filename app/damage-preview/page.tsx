"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, Check, Copy, Maximize2, Swords, Wand2, X } from "lucide-react"

type MinimalIconId =
  | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12
  | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24

interface MinimalIconDef {
  id: MinimalIconId
  name: string
  hint: string
}

const MINIMAL_SHEETS = [
  {
    id: "min-a",
    title: "24 Icon Chí Mạng Tối Giản — Bảng 1 (#1 → #12) + Font Số 9",
    src: "/samples/crit_minimal_set_a_1797014611903.jpg",
    desc: "Phẳng hoàn toàn, không đổ bóng, chỉ dùng 2 màu Đỏ & Tím ghép cạnh Font số 9 (Esports Impact).",
  },
  {
    id: "min-b",
    title: "24 Icon Chí Mạng Tối Giản — Bảng 2 (#13 → #24) + Font Số 9",
    src: "/samples/crit_minimal_set_b_1797014611718.jpg",
    desc: "Mỗi icon hiển thị cả bản Đỏ (Vật lý) lẫn bản Tím (Phép), không thêm màu phụ, không đổ bóng.",
  },
]

const FONT_SHEETS = [
  {
    id: "sheet-5",
    title: "Mẫu 9 (Esports Impact — Font bạn đã chọn) & Mẫu 10",
    src: "/samples/moba_dmg_esports_modern_1797013612917.jpg",
    desc: "Font condensed cao gọn sắc nét kiểu giải đấu.",
  },
  {
    id: "sheet-1",
    title: "Mẫu 1 (LoL Classic) & Mẫu 2 (Wild Rift Sleek)",
    src: "/samples/moba_dmg_lol_wildrift_1797013580773.jpg",
    desc: "Tham khảo thêm kiểu chữ nghiêng cổ điển và mảnh hiện đại.",
  },
  {
    id: "sheet-2",
    title: "Mẫu 3 (Dota 2 Heavy) & Mẫu 4 (Grim Rune)",
    src: "/samples/moba_dmg_dota_dark_1797013584028.jpg",
    desc: "Tham khảo thêm kiểu chữ dày khắc đá và Gothic.",
  },
  {
    id: "sheet-3",
    title: "Mẫu 5 (Arena of Valor) & Mẫu 6 (Honor of Kings)",
    src: "/samples/moba_dmg_aov_hok_1797013586392.jpg",
    desc: "Tham khảo thêm kiểu chữ Liên Quân và Vương Giả.",
  },
  {
    id: "sheet-4",
    title: "Mẫu 7 (Mobile Legends) & Mẫu 8 (Storybook Brass)",
    src: "/samples/moba_dmg_mlbb_vg_1797013585886.jpg",
    desc: "Tham khảo thêm kiểu bo góc và serif cổ điển.",
  },
]

const MINIMAL_ICONS: MinimalIconDef[] = [
  { id: 1, name: "Sao 4 cánh nhọn", hint: "Cực gọn, chuẩn MOBA" },
  { id: 2, name: "Sao nổ 8 cánh", hint: "Nổ bén, dễ nhận diện" },
  { id: 3, name: "Tia sét đơn", hint: "Đơn giản, mạnh dứt khoát" },
  { id: 4, name: "Nhát chém xiên", hint: "Mỏng sắc như lưỡi kiếm" },
  { id: 5, name: "Mũi tên kép >>", hint: "Đồng bộ Font số 9" },
  { id: 6, name: "Mảnh thoi tách đôi", hint: "Góc cạnh hiện đại" },
  { id: 7, name: "Song kiếm chéo", hint: "Thuần sát thương vật lý" },
  { id: 8, name: "Tia nổ nửa mặt", hint: "Kiểu comic/esports phẳng" },
  { id: 9, name: "Tâm ngắm tối giản", hint: "Chuẩn xác chí tử" },
  { id: 10, name: "Tam trảo 3 vệt", hint: "Vết cào sắc bén" },
  { id: 11, name: "Đầu mũi giáo", hint: "Xuyên giáp gọn gàng" },
  { id: 12, name: "Cụm 3 sao thoi", hint: "Rất hợp phép thuật" },
  { id: 13, name: "Tia sét đứng sắc", hint: "Mảnh hơn mẫu #3" },
  { id: 14, name: "Vòng ấn kim cương", hint: "Phong cách pháp ấn" },
  { id: 15, name: "Mảnh vỡ gai nhọn", hint: "Bùng nổ góc cạnh" },
  { id: 16, name: "Lưỡi liềm cong", hint: "Vệt chém vòng cung" },
  { id: 17, name: "Vương miện 3 gai", hint: "Đòn tối thượng" },
  { id: 18, name: "Song vạch chém //", hint: "Tối giản tuyệt đối" },
  { id: 19, name: "Bán nhật tỏa tia", hint: "Nửa mặt trời sắc" },
  { id: 20, name: "Hàm nanh hình học", hint: "Cắn xé tối giản" },
  { id: 21, name: "Mũi nhọn kép V", hint: "Chỉ hướng xuống dứt khoát" },
  { id: 22, name: "Ngọn lửa khoét rỗng", hint: "Gọn, không rối mắt" },
  { id: 23, name: "Lục giác cổ ngữ", hint: "Tinh thể phép phẳng" },
  { id: 24, name: "Hoa thị 8 tia mảnh", hint: "Bén và thoáng" },
]

function FlatCritIcon({
  id,
  color,
  size = 28,
}: {
  id: MinimalIconId
  color: string
  size?: number
}) {
  // Strictly flat single color, zero shadow, zero glow, zero extra colors
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      {id === 1 && (
        <path d="M16 1 L19.5 12.5 L31 16 L19.5 19.5 L16 31 L12.5 19.5 L1 16 L12.5 12.5 Z" fill={color} />
      )}
      {id === 2 && (
        <path
          d="M16 1 L19 10 L28 5 L22 13 L31 16 L22 19 L28 27 L19 22 L16 31 L13 22 L4 27 L10 19 L1 16 L10 13 L4 5 L13 10 Z"
          fill={color}
        />
      )}
      {id === 3 && <path d="M19 2 L7 17 H15.5 L12.5 30 L25 14 H16.5 Z" fill={color} />}
      {id === 4 && <path d="M27 4 L12 28 H6 Z" fill={color} />}
      {id === 5 && (
        <path
          d="M5 6 H11 L20 16 L11 26 H5 L14 16 Z M14 6 H20 L29 16 L20 26 H14 L23 16 Z"
          fill={color}
        />
      )}
      {id === 6 && (
        <path d="M16 2 L24 14 L15 30 L8 15 Z M25.5 16.5 L28 20 L18.5 29.5 Z" fill={color} />
      )}
      {id === 7 && (
        <path
          d="M5 4 L11 6 L26 21 L28 24 L25 27 L22 25 L7 10 Z M27 4 L21 6 L6 21 L4 24 L7 27 L10 25 L25 10 Z"
          fill={color}
        />
      )}
      {id === 8 && (
        <path
          d="M3 25 L8 15 L5 7 L14 12 L19 3 L20 13 L29 11 L22 19 L29 25 H3 Z"
          fill={color}
        />
      )}
      {id === 9 && (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M14.5 2 H17.5 V6.2 C21.8 6.8 25.2 10.2 25.8 14.5 H30 V17.5 H25.8 C25.2 21.8 21.8 25.2 17.5 25.8 V30 H14.5 V25.8 C10.2 25.2 6.8 21.8 6.2 17.5 H2 V14.5 H6.2 C6.8 10.2 10.2 6.8 14.5 6.2 V2 Z M16 9 C12.1 9 9 12.1 9 16 C9 19.9 12.1 23 16 23 C19.9 23 23 19.9 23 16 C23 12.1 19.9 9 16 9 Z"
          fill={color}
        />
      )}
      {id === 10 && (
        <path
          d="M4 26 L18 5 L20 7 L8 28 Z M10 28 L23 7 L25 9 L14 29 Z M17 28 L27 12 L29 14 L20 29 Z"
          fill={color}
        />
      )}
      {id === 11 && (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M27 5 L12 12 L15 17 L4 28 L6 30 L17 19 L22 22 L27 5 Z M21.5 10.5 L18 15.5 L16.5 14 L21.5 10.5 Z"
          fill={color}
        />
      )}
      {id === 12 && (
        <path
          d="M11 4 L13.5 11.5 L21 14 L13.5 16.5 L11 24 L8.5 16.5 L1 14 L8.5 11.5 Z M24 17 L25.8 21.8 L30.5 23.5 L25.8 25.2 L24 30 L22.2 25.2 L17.5 23.5 L22.2 21.8 Z M23 3 L24 6.2 L27 7.2 L24 8.2 L23 11.5 L22 8.2 L19 7.2 L22 6.2 Z"
          fill={color}
        />
      )}
      {id === 13 && <path d="M18 2 L10 17 H16 L13 30 L23 14 H17 Z" fill={color} />}
      {id === 14 && (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M12 4 H20 L23 8 L19 11.2 C22.5 12.4 25 15.7 25 19.6 C25 24.6 21 28.6 16 28.6 C11 28.6 7 24.6 7 19.6 C7 15.7 9.5 12.4 13 11.2 L9 8 L12 4 Z M16 13.6 C12.7 13.6 10 16.3 10 19.6 C10 22.9 12.7 25.6 16 25.6 C19.3 25.6 22 22.9 22 19.6 C22 16.3 19.3 13.6 16 13.6 Z"
          fill={color}
        />
      )}
      {id === 15 && (
        <path d="M4 26 L9 14 L12 18 L24 3 L19 16 L24 14 L16 27 L13 21 Z" fill={color} />
      )}
      {id === 16 && <path d="M27 6 C14 5 5 14 7 28 C9 17 16 10 27 8 Z" fill={color} />}
      {id === 17 && <path d="M4 25 L6 10 L12 17 L16 6 L20 17 L26 10 L28 25 H4 Z" fill={color} />}
      {id === 18 && (
        <path
          d="M5 23 L21 7 L23.5 9.5 L7.5 25.5 Z M11 26 L26 11 L28.5 13.5 L13.5 28.5 Z"
          fill={color}
        />
      )}
      {id === 19 && (
        <path
          d="M15 4 V28 C9.5 28 5 22.6 5 16 C5 9.4 9.5 4 15 4 Z M17 4 L25 9 L19 12 L29 16 L19 20 L25 23 L17 28 V4 Z"
          fill={color}
        />
      )}
      {id === 20 && (
        <path
          d="M5 6 H14 L12 12 L7 12 Z M18 6 H27 L25 12 L20 12 Z M5 26 L7 20 L12 20 L14 26 Z M18 26 L20 20 L25 20 L27 26 Z M6 13 L10 16 L6 19 Z M26 13 L22 16 L26 19 Z"
          fill={color}
        />
      )}
      {id === 21 && (
        <path
          d="M5 6 L16 17 L27 6 V12 L16 23 L5 12 Z M5 15 L16 26 L27 15 V20 L16 30 L5 20 Z"
          fill={color}
        />
      )}
      {id === 22 && (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M16 3 C21 9 25 14 25 20 C25 25 21 29 16 29 C11 29 7 25 7 20 C7 15 10 11 12.5 8.5 C12.5 12 14.5 13.5 16 13.5 C14.5 9.5 15 6 16 3 Z M16 17 C13.8 19 13 21 13 22.8 C13 24.6 14.3 26 16 26 C17.7 26 19 24.6 19 22.8 C19 21 18.2 19 16 17 Z"
          fill={color}
        />
      )}
      {id === 23 && (
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M16 3 L26 9 V23 L16 29 L6 23 V9 L16 3 Z M16 7.5 L10 11 V21 L16 24.5 L22 21 V11 L16 7.5 Z M16 10.5 L19.5 12.6 V19.4 L16 21.5 L12.5 19.4 V12.6 L16 10.5 Z"
          fill={color}
        />
      )}
      {id === 24 && (
        <path
          d="M16 2 L17.6 13 L26 6 L19 14.4 L30 16 L19 17.6 L26 26 L17.6 19 L16 30 L14.4 19 L6 26 L13 17.6 L2 16 L13 14.4 L6 6 L14.4 13 Z"
          fill={color}
        />
      )}
    </svg>
  )
}

export default function DamagePreviewPage() {
  const [activeTab, setActiveTab] = useState<"minimal" | "sheets" | "fonts">("minimal")
  const [zoomedImg, setZoomedImg] = useState<{ title: string; src: string } | null>(null)
  const [physIcon, setPhysIcon] = useState<MinimalIconId>(5)
  const [magicIcon, setMagicIcon] = useState<MinimalIconId>(1)
  const [iconPos, setIconPos] = useState<"left" | "right">("left")
  const [copied, setCopied] = useState(false)

  const physDef = MINIMAL_ICONS.find((i) => i.id === physIcon) ?? MINIMAL_ICONS[0]
  const magicDef = MINIMAL_ICONS.find((i) => i.id === magicIcon) ?? MINIMAL_ICONS[0]
  const comboString = `Font số 9 (Esports Impact) + Icon Vật lý #${physIcon} (${physDef.name}) + Icon Phép #${magicIcon} (${magicDef.name}) — Tối giản phẳng, không đổ bóng, vị trí icon bên ${iconPos === "left" ? "trái" : "phải"}`

  function handleCopyCombo() {
    navigator.clipboard?.writeText(comboString).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const font9Style: React.CSSProperties = {
    fontFamily: "'Antonio', 'Oswald', sans-serif",
    fontWeight: 700,
    letterSpacing: "0.03em",
    lineHeight: 1,
  }

  return (
    <>
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Antonio:wght@700&family=Oswald:wght@700&display=swap"
      />

      <main className="min-h-screen bg-[#0c121b] text-[#f4ecda] px-4 py-6 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Header */}
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e5c98b]/25 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-[#e5c98b]">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1 rounded-md border border-[#e5c98b]/30 bg-[#151e2c] px-2.5 py-1 hover:border-[#e5c98b] transition-colors"
                >
                  <ArrowLeft className="size-3.5" />
                  <span>Về game</span>
                </Link>
                <span>Đã khóa Font Số 9 (Esports Impact) • Đang duyệt Icon Chí Mạng</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#faf3e2]">
                24 Icon Chí Mạng Tối Giản — Đỏ & Tím, Không Đổ Bóng
              </h1>
              <p className="text-xs sm:text-sm text-[#b8c2cf]">
                Vector phẳng 100%, <strong className="text-white">không đổ bóng / không phát sáng / không màu phụ</strong>, chỉ dùng{" "}
                <span className="font-semibold text-[#ef4444]">Đỏ (Vật lý)</span> và{" "}
                <span className="font-semibold text-[#a855f7]">Tím (Phép)</span> ghép trực tiếp với{" "}
                <strong className="text-[#e5c98b]">Font số 9</strong>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#e5c98b]/25 bg-[#131b27] p-1">
              <button
                type="button"
                onClick={() => setActiveTab("minimal")}
                className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  activeTab === "minimal"
                    ? "bg-[#e5c98b] text-[#17120a]"
                    : "text-[#c5ccd6] hover:text-white"
                }`}
              >
                24 Icon Phẳng + Ghép Font 9
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("sheets")}
                className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  activeTab === "sheets"
                    ? "bg-[#78cca1] text-[#091811]"
                    : "text-[#c5ccd6] hover:text-white"
                }`}
              >
                2 Ảnh Tổng Hợp (#1–#24)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("fonts")}
                className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  activeTab === "fonts"
                    ? "bg-[#334155] text-white"
                    : "text-[#c5ccd6] hover:text-white"
                }`}
              >
                Bảng Font Cũ
              </button>
            </div>
          </header>

          {activeTab === "minimal" && (
            <section className="space-y-6">
              {/* Live Stage with Font 9 */}
              <div className="rounded-xl border border-[#e5c98b]/30 bg-[#0f172a] p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div className="text-xs sm:text-sm font-semibold text-[#f7eed8]">
                    Xem trước trực tiếp trên Font Số 9 (không dấu - / +, không đổ bóng)
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[#94a3b8]">Vị trí icon:</span>
                    <button
                      type="button"
                      onClick={() => setIconPos("left")}
                      className={`px-2.5 py-1 rounded border cursor-pointer ${
                        iconPos === "left"
                          ? "border-[#e5c98b] bg-[#e5c98b]/20 text-[#faf3e2]"
                          : "border-white/15 text-[#94a3b8]"
                      }`}
                    >
                      Bên trái số
                    </button>
                    <button
                      type="button"
                      onClick={() => setIconPos("right")}
                      className={`px-2.5 py-1 rounded border cursor-pointer ${
                        iconPos === "right"
                          ? "border-[#e5c98b] bg-[#e5c98b]/20 text-[#faf3e2]"
                          : "border-white/15 text-[#94a3b8]"
                      }`}
                    >
                      Bên phải số
                    </button>
                  </div>
                </div>

                {/* All 6 combat float types */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5 py-3 text-center items-end">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#94a3b8] mb-2">Vật lý</div>
                    <div className="text-4xl" style={{ ...font9Style, color: "#ef4444" }}>
                      850
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#94a3b8] mb-2">Phép</div>
                    <div className="text-4xl" style={{ ...font9Style, color: "#a855f7" }}>
                      940
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#94a3b8] mb-2">Chuẩn</div>
                    <div className="text-4xl" style={{ ...font9Style, color: "#ffffff" }}>
                      1,120
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-[#94a3b8] mb-2">Hồi máu</div>
                    <div className="text-4xl" style={{ ...font9Style, color: "#4ade80" }}>
                      480
                    </div>
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="text-[11px] uppercase tracking-wider text-[#ff941a] mb-2">
                      Crit Vật lý #{physIcon}
                    </div>
                    <div
                      className={`inline-flex items-center gap-1.5 ${
                        iconPos === "right" ? "flex-row-reverse" : "flex-row"
                      }`}
                    >
                      <FlatCritIcon id={physIcon} color="#ff941a" size={32} />
                      <span className="text-5xl" style={{ ...font9Style, color: "#ff941a" }}>
                        2,100
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-center">
                    <div className="text-[11px] uppercase tracking-wider text-[#e066ff] mb-2">
                      Crit Phép #{magicIcon}
                    </div>
                    <div
                      className={`inline-flex items-center gap-1.5 ${
                        iconPos === "right" ? "flex-row-reverse" : "flex-row"
                      }`}
                    >
                      <FlatCritIcon id={magicIcon} color="#e066ff" size={32} />
                      <span className="text-5xl" style={{ ...font9Style, color: "#e066ff" }}>
                        2,260
                      </span>
                    </div>
                  </div>
                </div>

                {/* Copy bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#090e1a] px-3.5 py-2.5">
                  <span className="text-xs text-[#f3ead4]">
                    Đang chọn: <strong>{comboString}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCombo}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#e5c98b] text-[#17120a] px-3 py-1 text-xs font-semibold hover:bg-[#f2da9f] transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                    <span>{copied ? "Đã copy!" : "Copy lựa chọn"}</span>
                  </button>
                </div>
              </div>

              {/* 24 Icon Grid — Side by side Red & Purple + click to test as Phys or Magic */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-[#faf3e2]">
                    Tất cả 24 Mẫu Icon Tối Giản (bấm nút Đỏ/Tím ở từng ô để ghép thử lên khung trên)
                  </h2>
                  <span className="text-xs text-[#94a3b8]">100% phẳng • Không đổ bóng • Chỉ Đỏ & Tím</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {MINIMAL_ICONS.map((icon) => {
                    const isPhys = physIcon === icon.id
                    const isMagic = magicIcon === icon.id
                    return (
                      <div
                        key={icon.id}
                        className={`rounded-xl border bg-[#0f172a] p-3.5 space-y-3 transition-colors ${
                          isPhys || isMagic
                            ? "border-[#e5c98b]/70"
                            : "border-white/10 hover:border-white/25"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#e5c98b]">#{icon.id} — {icon.name}</span>
                        </div>

                        {/* Flat Orange-Gold & Flat Neon Purple paired with Font 9 */}
                        <div className="flex items-center justify-between rounded-lg bg-[#090e1a] px-3 py-2.5">
                          <div className="inline-flex items-center gap-1.5">
                            <FlatCritIcon id={icon.id} color="#ff941a" size={24} />
                            <span className="text-2xl" style={{ ...font9Style, color: "#ff941a" }}>
                              2,100
                            </span>
                          </div>
                          <div className="inline-flex items-center gap-1.5">
                            <FlatCritIcon id={icon.id} color="#e066ff" size={24} />
                            <span className="text-2xl" style={{ ...font9Style, color: "#e066ff" }}>
                              2,260
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[#94a3b8] truncate">{icon.hint}</span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPhysIcon(icon.id)}
                              title="Chọn làm Crit Vật lý"
                              className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium cursor-pointer border transition-colors ${
                                isPhys
                                  ? "border-[#ef4444] bg-[#ef4444] text-white"
                                  : "border-[#ef4444]/40 text-[#ef4444] hover:bg-[#ef4444]/15"
                              }`}
                            >
                              <Swords className="size-3" />
                              <span>Đỏ</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setMagicIcon(icon.id)}
                              title="Chọn làm Crit Phép"
                              className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium cursor-pointer border transition-colors ${
                                isMagic
                                  ? "border-[#a855f7] bg-[#a855f7] text-white"
                                  : "border-[#a855f7]/40 text-[#a855f7] hover:bg-[#a855f7]/15"
                              }`}
                            >
                              <Wand2 className="size-3" />
                              <span>Tím</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </section>
          )}

          {activeTab === "sheets" && (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {MINIMAL_SHEETS.map((sheet) => (
                <article
                  key={sheet.id}
                  className="group rounded-xl border border-[#e5c98b]/25 bg-[#121a26] overflow-hidden shadow-lg"
                >
                  <button
                    type="button"
                    onClick={() => setZoomedImg({ title: sheet.title, src: sheet.src })}
                    className="relative block w-full aspect-video bg-[#080c12] overflow-hidden cursor-zoom-in"
                  >
                    <img
                      src={sheet.src}
                      alt={sheet.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      referrerPolicy="no-referrer"
                    />
                    <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-md bg-black/75 border border-white/20 px-2 py-1 text-[11px] text-white opacity-85 group-hover:opacity-100">
                      <Maximize2 className="size-3" />
                      <span>Phóng to</span>
                    </span>
                  </button>
                  <div className="p-4 space-y-1">
                    <h2 className="text-sm sm:text-base font-semibold text-[#f7eed8]">{sheet.title}</h2>
                    <p className="text-xs text-[#aeb8c6]">{sheet.desc}</p>
                  </div>
                </article>
              ))}
            </section>
          )}

          {activeTab === "fonts" && (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {FONT_SHEETS.map((sheet) => (
                <article
                  key={sheet.id}
                  className="group rounded-xl border border-[#e5c98b]/25 bg-[#121a26] overflow-hidden shadow-lg"
                >
                  <button
                    type="button"
                    onClick={() => setZoomedImg({ title: sheet.title, src: sheet.src })}
                    className="relative block w-full aspect-video bg-[#080c12] overflow-hidden cursor-zoom-in"
                  >
                    <img
                      src={sheet.src}
                      alt={sheet.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      referrerPolicy="no-referrer"
                    />
                    <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-md bg-black/75 border border-white/20 px-2 py-1 text-[11px] text-white opacity-85 group-hover:opacity-100">
                      <Maximize2 className="size-3" />
                      <span>Phóng to</span>
                    </span>
                  </button>
                  <div className="p-4 space-y-1">
                    <h2 className="text-sm sm:text-base font-semibold text-[#f7eed8]">{sheet.title}</h2>
                    <p className="text-xs text-[#aeb8c6]">{sheet.desc}</p>
                  </div>
                </article>
              ))}
            </section>
          )}
        </div>

        {/* Lightbox Modal */}
        {zoomedImg && (
          <div
            className="fixed inset-0 z-50 bg-black/88 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setZoomedImg(null)}
          >
            <div
              className="relative max-w-6xl w-full rounded-xl border border-[#e5c98b]/40 bg-[#0d121b] p-3 space-y-2"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-1">
                <h3 className="text-sm font-semibold text-[#f7eed8]">{zoomedImg.title}</h3>
                <button
                  type="button"
                  onClick={() => setZoomedImg(null)}
                  className="rounded-md p-1 text-[#c5ccd6] hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>
              <img
                src={zoomedImg.src}
                alt={zoomedImg.title}
                className="w-full h-auto max-h-[82vh] object-contain rounded-lg"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        )}
      </main>
    </>
  )
}
