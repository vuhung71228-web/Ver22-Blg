import type { Metadata, Viewport } from "next"
import { Toaster } from "@/components/ui/sonner"
import { MobileLandscapeGuard } from "@/components/mobile-landscape-guard"
import "./globals.css"

const Analytics = () => null

export const metadata: Metadata = {
  title: "Aetheria — Fantasy Turn-Based Saga",
  description:
    "Triệu hồi anh hùng, đào cổ vật, xây dựng đội hình tộc hệ và chinh phục các tầng tháp trong game nhập vai chiến thuật theo lượt.",
  openGraph: {
    title: "Aetheria — Fantasy Turn-Based Saga",
    description:
      "Triệu hồi anh hùng, đào cổ vật, xây dựng đội hình tộc hệ và chinh phục các tầng tháp trong game nhập vai chiến thuật theo lượt.",
  },
}

export const viewport: Viewport = {
  themeColor: "#17202c",
  width: "device-width",
  initialScale: 1,
  maximumScale: 2,
  userScalable: true,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className="dark bg-background"
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Antonio:wght@700&family=Be+Vietnam+Pro:wght@400;500;600;700;800;900&family=Cinzel:wght@600;700;800;900&family=JetBrains+Mono:wght@500;600;700&family=Oswald:wght@700&family=Playfair+Display:ital,wght@0,600;0,700;0,800;1,600;1,700&display=swap"
        />
      </head>
      <body className="font-sans antialiased min-h-screen">
        {children}
        <MobileLandscapeGuard />
        <Toaster richColors position="top-center" />
        {process.env.NODE_ENV === "production" && <Analytics />}
      </body>
    </html>
  )
}
