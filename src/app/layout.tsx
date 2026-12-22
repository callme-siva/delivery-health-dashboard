import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { ApiKeyDialog } from "@/components/api-key-dialog";
import { HelpDialog } from "@/components/help-dialog";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: "Delivery Health · flow and DORA metrics with coaching questions",
  description:
    "Flow and DORA delivery dashboard that runs in your browser, explains what changed with evidence, and suggests coaching conversations. No backend, no key needed.",
  openGraph: {
    title: "Delivery Health",
    description: "What changed in delivery, why it may have changed, and what to ask the team.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

// Applies the saved theme and text size before first paint so the page never flashes.
const INIT_SCRIPT = `(function(){try{var r=document.documentElement;var t=localStorage.getItem('dh-theme')||'system';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);r.dataset.theme=d?'dark':'light';if(d)r.classList.add('dark');var s=localStorage.getItem('dh-text-size');var px={sm:14,md:16,lg:19}[s]||16;r.style.fontSize=px+'px';}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-background font-sans antialiased text-foreground">
        <Providers>
          {children}
          <HelpDialog />
          <ApiKeyDialog />
        </Providers>
      </body>
    </html>
  );
}
