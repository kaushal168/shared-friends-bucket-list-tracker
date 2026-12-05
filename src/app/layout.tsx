import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import { getAppMode } from "@/lib/app-mode";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const isMulti = getAppMode() === "multi";
  const description = isMulti
    ? "A private shared bucket list, timeline goals tracker, and memory journal for two."
    : "A quiet minimal canvas for horizons and ideas.";

  return {
    title: "Orbit",
    applicationName: "Orbit",
    description,
    openGraph: {
      title: isMulti ? "Orbit for Two" : "Orbit",
      description,
      type: "website",
    },
    twitter: {
      card: "summary",
      title: isMulti ? "Orbit for Two" : "Orbit",
      description,
    },
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [
        { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
        { url: "/icon.svg", type: "image/svg+xml" },
      ],
      apple: [
        { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      ],
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "Orbit",
    },
  };
}

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("orbit-theme");var d=t?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d);var p=localStorage.getItem("orbit-palette");document.documentElement.setAttribute("data-palette",(p==="sunset"||p==="orbit"||p==="matcha")?p:"sunset");}catch(e){}})();`;

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFBF5" },
    { media: "(prefers-color-scheme: dark)", color: "#0F0D17" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${spaceGrotesk.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased selection:bg-rose-400/30">
        {children}
      </body>
    </html>
  );
}
