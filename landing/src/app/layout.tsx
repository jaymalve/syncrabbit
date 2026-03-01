import type { Metadata } from "next";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";

export const metadata: Metadata = {
  title: "syncrabbit — Real-time sync for PostgreSQL",
  description:
    "Real-time sync for PostgreSQL. No backend changes. Just React hooks that stay alive.",
  icons: {
    icon: "/syncrabbit-white.png",
  },
  openGraph: {
    title: "syncrabbit",
    description: "Real-time sync for PostgreSQL.",
    type: "website",
    images: ["/syncrabbit-white.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className="min-h-screen antialiased font-sans"
      >
        {/* Full-page backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0"
          style={{
            backgroundImage: "url(/hero-backdrop1.png)",
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
          }}
        />
        <div className="noise-overlay" aria-hidden="true" />
        <div className="relative z-10">
          <TooltipProvider>{children}</TooltipProvider>
        </div>
      </body>
    </html>
  );
}
