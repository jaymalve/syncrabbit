import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "syncrabbit — Real-time sync for PostgreSQL",
  description:
    "Real-time sync for PostgreSQL. No backend changes. Just React hooks that stay alive.",
  openGraph: {
    title: "syncrabbit",
    description: "Real-time sync for PostgreSQL.",
    type: "website",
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
        className={`${GeistSans.variable} ${GeistMono.variable} min-h-screen antialiased font-sans`}
      >
        <div className="noise-overlay" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
