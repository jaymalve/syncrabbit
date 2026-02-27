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
        <div className="noise-overlay" aria-hidden="true" />
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
