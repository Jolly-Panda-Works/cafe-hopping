import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import "./fonts/face.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "کافه‌گردی",
  icons: { icon: "/assets/cafegard/icon.png", apple: "/assets/cafegard/icon.png" },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#092e33",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body className="antialiased" suppressHydrationWarning>
        <main className="app-frame">{children}</main>
      </body>
    </html>
  );
}
