"use client"

import { useId } from "react"
import { cn } from "@/lib/utils"

/**
 * Bespoke hand-drawn calligraphic & sculpted fantasy art lettering for "AETHERIA".
 * Plotted with organic tapered Bezier stems, flared blade-serifs, engraved inner
 * highlight veins, and flanking filigree tendrils (not typed font glyphs).
 */
export function AetheriaArtTitle({
  variant = "hero",
  subtitle,
  className,
}: {
  variant?: "hero" | "auth" | "compact" | "corner"
  subtitle?: string
  className?: string
}) {
  const uid = useId().replace(/:/g, "")
  const goldGradId = `aetheria-gold-${uid}`
  const bevelGradId = `aetheria-bevel-${uid}`
  const flourishGradId = `aetheria-fl-${uid}`
  const shadowFilterId = `aetheria-shadow-${uid}`

  const isHero = variant === "hero" || variant === "auth"

  return (
    <div
      className={cn(
        "flex flex-col select-none",
        variant === "corner" ? "items-start" : "items-center",
        className
      )}
    >
      <svg
        viewBox={isHero ? "0 0 960 206" : "86 24 788 142"}
        fill="none"
        role="img"
        aria-label="AETHERIA"
        className={cn(
          "overflow-visible",
          variant === "hero"
            ? "w-[min(90vw,640px)] h-auto"
            : variant === "auth"
              ? "w-[min(56vw,250px)] sm:w-[300px] md:w-[340px] [@media(max-height:540px)]:w-[210px] h-auto"
              : variant === "corner"
                ? "w-[82px] sm:w-[112px] h-auto"
                : "w-full max-w-[152px] h-auto"
        )}
      >
        <defs>
          {/* Multi-stop burnished antique gold & warm parchment catchlight */}
          <linearGradient id={goldGradId} x1="0" y1="28" x2="0" y2="162" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFBEF" />
            <stop offset="22%" stopColor="#F8DF8E" />
            <stop offset="50%" stopColor="#DFAA44" />
            <stop offset="76%" stopColor="#A66E1D" />
            <stop offset="100%" stopColor="#D49E42" />
          </linearGradient>

          {/* Incised specular inner edge */}
          <linearGradient id={bevelGradId} x1="90" y1="28" x2="870" y2="160" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFDF5" stopOpacity="0.88" />
            <stop offset="50%" stopColor="#F5D782" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#FFF9E2" stopOpacity="0.85" />
          </linearGradient>

          {/* Ornamental filigree fade */}
          <linearGradient id={flourishGradId} x1="10" y1="100" x2="950" y2="100" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E2B154" stopOpacity="0" />
            <stop offset="16%" stopColor="#F2CE74" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#FFF6D6" stopOpacity="0.95" />
            <stop offset="84%" stopColor="#F2CE74" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#E2B154" stopOpacity="0" />
          </linearGradient>

          <filter id={shadowFilterId} x="-10%" y="-18%" width="120%" height="145%">
            <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#020306" floodOpacity="0.92" />
            <feDropShadow dx="0" dy="1" stdDeviation="1.5" floodColor="#000000" floodOpacity="0.95" />
          </filter>
        </defs>

        {/* Hand-inked calligraphic filigree wings & celestial crown (hero only) */}
        {isHero && (
          <g aria-hidden="true">
            {/* Left calligraphic scroll & double wing */}
            <path
              d="M 102 150 C 70 162, 42 150, 28 130 C 18 114, 27 94, 47 95 C 62 96, 69 108, 61 119 C 55 127, 44 124, 43 116"
              stroke={`url(#${flourishGradId})`}
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            <path
              d="M 94 98 C 66 95, 38 102, 14 116 M 112 72 C 88 64, 62 66, 44 76"
              stroke={`url(#${flourishGradId})`}
              strokeWidth="1.05"
              strokeLinecap="round"
              opacity="0.72"
            />
            {/* Right calligraphic scroll & double wing */}
            <path
              d="M 858 150 C 890 162, 918 150, 932 130 C 942 114, 933 94, 913 95 C 898 96, 891 108, 899 119 C 905 127, 916 124, 917 116"
              stroke={`url(#${flourishGradId})`}
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            <path
              d="M 866 98 C 894 95, 922 102, 946 116 M 848 72 C 872 64, 898 66, 916 76"
              stroke={`url(#${flourishGradId})`}
              strokeWidth="1.05"
              strokeLinecap="round"
              opacity="0.72"
            />
            {/* Celestial crest arc & four-point star above central T-H */}
            <path
              d="M 346 28 Q 480 4 614 28"
              stroke={`url(#${flourishGradId})`}
              strokeWidth="1.15"
              strokeLinecap="round"
              opacity="0.72"
            />
            <path
              d="M 480 5 L 484.5 15 L 494.5 19.5 L 484.5 24 L 480 34 L 475.5 24 L 465.5 19.5 L 475.5 15 Z"
              fill="#FFF6D6"
              opacity="0.94"
            />
            {/* Sweeping calligraphic underline blade */}
            <path
              d="M 184 180 Q 332 170 480 183 Q 628 170 776 180"
              stroke={`url(#${flourishGradId})`}
              strokeWidth="1.45"
              strokeLinecap="round"
              opacity="0.8"
            />
            <path d="M 480 177 L 486 183 L 480 189 L 474 183 Z" fill="#F8DE82" />
          </g>
        )}

        {/* Hand-plotted organic calligraphic glyphs: A E T H E R I A */}
        <g
          filter={isHero ? `url(#${shadowFilterId})` : undefined}
          stroke="#06070C"
          strokeWidth={isHero ? "4.6" : "5.6"}
          strokeLinejoin="round"
          paintOrder="stroke fill"
        >
          {/* 1. A — asymmetric soaring apex & flared calligraphic spur */}
          <path
            d="M 148 28 C 152 28, 155 31, 157 38 C 166 72, 179 111, 196 144 C 200 151, 205 154, 211 155 C 198 158, 183 157, 170 154 C 176 150, 177 145, 174 137 L 164 114 Q 147 106 128 115 L 118 139 C 115 147, 118 152, 125 154 C 110 158, 95 160, 82 158 C 92 152, 99 144, 106 130 C 122 96, 136 58, 148 28 Z M 148 56 C 141 75, 135 91, 132 103 Q 147 97 161 103 C 157 90, 152 73, 148 56 Z"
            fill={`url(#${goldGradId})`}
          />

          {/* 2. E — concave chiseled spine & crescent arms */}
          <path
            d="M 212 46 C 234 48, 260 46, 286 41 C 290 50, 289 60, 284 68 C 276 58, 262 56, 238 58 Q 235 76 237 92 C 251 92, 263 90, 274 84 C 277 92, 277 102, 274 109 C 263 103, 251 101, 237 101 Q 235 121 238 141 C 264 143, 278 140, 289 127 C 292 137, 290 147, 284 155 C 258 151, 232 151, 212 153 C 220 148, 222 141, 222 131 Q 225 98 222 65 C 222 55, 220 50, 212 46 Z"
            fill={`url(#${goldGradId})`}
          />

          {/* 3. T — sweeping bow crest & tapered blade pillar */}
          <path
            d="M 294 39 C 324 46, 366 46, 396 39 C 399 49, 396 59, 390 67 C 381 56, 369 54, 352 55 Q 349 96 352 137 C 352 145, 355 151, 362 155 C 349 152, 339 152, 326 155 C 333 151, 336 145, 336 137 Q 339 96 336 55 C 319 54, 307 56, 298 67 C 292 59, 290 49, 294 39 Z"
            fill={`url(#${goldGradId})`}
          />

          {/* 4. H — twin curved pillars & arched bridge */}
          <path
            d="M 405 45 C 417 47, 427 47, 439 45 C 433 49, 431 55, 431 64 Q 428 79 430 93 Q 454 87 478 93 Q 480 79 477 64 C 477 55, 475 49, 469 45 C 481 47, 491 47, 503 45 C 497 49, 494 55, 494 64 Q 491 98 494 134 C 494 143, 497 149, 503 153 C 491 151, 481 151, 469 153 C 475 149, 477 143, 477 134 Q 480 118 478 104 Q 454 98 430 104 Q 428 118 431 134 C 431 143, 433 149, 439 153 C 427 151, 417 151, 405 153 C 411 149, 414 143, 414 134 Q 417 98 414 64 C 414 55, 411 49, 405 45 Z"
            fill={`url(#${goldGradId})`}
          />

          {/* 5. E — harmonious twin to first E */}
          <path
            d="M 516 46 C 538 48, 564 46, 590 41 C 594 50, 593 60, 588 68 C 580 58, 566 56, 542 58 Q 539 76 541 92 C 555 92, 567 90, 578 84 C 581 92, 581 102, 578 109 C 567 103, 555 101, 541 101 Q 539 121 542 141 C 568 143, 582 140, 593 127 C 596 137, 594 147, 588 155 C 562 151, 536 151, 516 153 C 524 148, 526 141, 526 131 Q 529 98 526 65 C 526 55, 524 50, 516 46 Z"
            fill={`url(#${goldGradId})`}
          />

          {/* 6. R — sculpted crest bowl & sweeping calligraphic leg */}
          <path
            d="M 608 45 C 626 47, 646 44, 662 45 C 686 47, 699 59, 699 76 C 699 91, 688 102, 670 106 C 681 120, 693 139, 706 151 C 710 155, 715 156, 720 157 C 706 160, 693 159, 682 154 C 674 143, 663 123, 651 107 L 635 107 Q 634 121 636 134 C 636 143, 638 149, 645 153 C 632 151, 621 151, 608 153 C 614 149, 617 143, 617 134 Q 620 98 617 64 C 617 55, 614 49, 608 45 Z M 635 56 Q 634 76 635 97 L 654 97 C 671 97, 680 89, 680 76 C 680 63, 670 56, 653 56 Z"
            fill={`url(#${goldGradId})`}
          />

          {/* 7. I — slender chiseled lance with flared diamond serifs */}
          <path
            d="M 716 45 C 729 47, 739 47, 752 45 C 745 50, 742 56, 742 64 Q 739 98 742 134 C 742 142, 745 148, 752 153 C 739 151, 729 151, 716 153 C 723 148, 726 142, 726 134 Q 729 98 726 64 C 726 56, 723 50, 716 45 Z"
            fill={`url(#${goldGradId})`}
          />

          {/* 8. A — mirroring soaring apex & sweeping wing tail */}
          <path
            d="M 812 28 C 824 58, 838 96, 854 130 C 861 144, 868 152, 878 158 C 865 160, 850 158, 835 154 C 842 152, 845 147, 842 139 L 832 115 Q 813 106 796 114 L 786 137 C 783 145, 784 150, 790 154 C 777 157, 762 158, 749 155 C 755 154, 760 151, 764 144 C 781 111, 794 72, 803 38 C 805 31, 808 28, 812 28 Z M 812 56 C 808 73, 803 90, 799 103 Q 813 97 828 103 C 825 91, 819 75, 812 56 Z"
            fill={`url(#${goldGradId})`}
          />
        </g>

        {/* Engraved calligraphic highlight veins inside glyphs */}
        <g
          fill="none"
          stroke={`url(#${bevelGradId})`}
          strokeWidth={isHero ? "1" : "1.25"}
          strokeLinecap="round"
          opacity="0.72"
          aria-hidden="true"
        >
          <path d="M 150 36 C 160 70, 174 108, 190 142 M 112 132 C 126 100, 138 66, 148 36" />
          <path d="M 225 53 C 245 54, 264 52, 280 48 M 227 59 Q 229 98 227 142" />
          <path d="M 300 46 C 328 51, 362 51, 389 46 M 342 58 Q 344 98 342 144" />
          <path d="M 419 52 Q 421 98 419 144 M 482 52 Q 484 98 482 144" />
          <path d="M 529 53 C 549 54, 568 52, 584 48 M 531 59 Q 533 98 531 142" />
          <path d="M 622 52 Q 624 98 622 144 M 626 52 L 656 52 C 678 52, 691 61, 691 75" />
          <path d="M 731 52 Q 733 98 731 144" />
          <path d="M 812 36 C 822 66, 834 100, 848 132 M 770 142 C 786 108, 800 70, 810 36" />
        </g>

        {/* Tiny jewel diamond pips in H & A crossbars (hero only) */}
        {isHero && (
          <g aria-hidden="true">
            <path d="M 454 91 L 458.5 97 L 454 103 L 449.5 97 Z" fill="#FFF8E2" opacity="0.92" />
            <path d="M 147 108 L 150.5 112.5 L 147 117 L 143.5 112.5 Z" fill="#FFF8E2" opacity="0.86" />
            <path d="M 812 108 L 815.5 112.5 L 812 117 L 808.5 112.5 Z" fill="#FFF8E2" opacity="0.86" />
          </g>
        )}
      </svg>

      {subtitle && (
        <p
          className={cn(
            "font-sans font-semibold uppercase text-[#e6d5ad]/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.92)]",
            variant === "hero"
              ? "text-xs tracking-[0.22em] mt-2"
              : "text-[10px] sm:text-[11px] tracking-[0.16em] mt-1"
          )}
        >
          {subtitle}
        </p>
      )}
    </div>
  )
}

/**
 * Compact drawn-art "A" calligraphic monogram used only when the sidebar is collapsed.
 */
export function AetheriaArtMonogram({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label="Aetheria"
      className={cn("size-7 shrink-0", className)}
    >
      <defs>
        <linearGradient id="aetheria-mono-gold" x1="32" y1="6" x2="32" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFBEF" />
          <stop offset="42%" stopColor="#F5D67D" />
          <stop offset="100%" stopColor="#A66E1D" />
        </linearGradient>
      </defs>
      <path
        d="M 32 8 C 33.5 8, 34.5 9.5, 35.5 12 C 39.5 24, 46 40, 54 53 C 49 54.5, 44 54.5, 41 53 C 43 51, 43.5 48, 42 44 L 38 36 Q 32 32 26 36 L 22 44 C 20.5 48, 21 51, 23 53 C 19 54.5, 14 55, 10 53 C 16 46, 23 28, 32 8 Z M 32 20 C 29.5 26, 27.5 31, 27 33 Q 32 30 37 33 C 36 30, 34 25, 32 20 Z"
        fill="url(#aetheria-mono-gold)"
        stroke="#06070C"
        strokeWidth="2.5"
        strokeLinejoin="round"
        paintOrder="stroke fill"
      />
    </svg>
  )
}
