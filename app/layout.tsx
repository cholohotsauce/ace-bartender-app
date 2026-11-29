import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Drinks · The Ace",
  description: "The Ace's cocktail specs, built for a quick lookup mid-shift: type a few letters and the recipe is on screen.",
  applicationName: "The Ace Drinks",
  appleWebApp: { capable: true, title: "Ace Drinks", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-visual",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
