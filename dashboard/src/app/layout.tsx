import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { Space_Grotesk } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SyncRabbit Dashboard",
  description: "Manage projects and CDC pipelines",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider
      appearance={{
        variables: {
          colorPrimary: "#fafafa",
          colorBackground: "#09090b",
          colorInputBackground: "#09090b",
          colorInputText: "#fafafa",
          colorText: "#fafafa",
          colorTextSecondary: "#71717a",
          colorDanger: "#ef4444",
          borderRadius: "6px",
          fontFamily: "var(--font-sans, 'Space Grotesk', sans-serif)",
        },
        elements: {
          card: {
            backgroundColor: "#0a0a0c",
            border: "1px solid rgba(255, 255, 255, 0.1)",
            boxShadow: "none",
          },
          formButtonPrimary: {
            backgroundColor: "#fafafa",
            color: "#09090b",
          },
          footerActionLink: {
            color: "#fafafa",
          },
          headerTitle: {
            color: "#fafafa",
          },
          headerSubtitle: {
            color: "#71717a",
          },
          socialButtonsBlockButton: {
            backgroundColor: "#18181b",
            border: "1px solid rgba(255, 255, 255, 0.1)",
            color: "#fafafa",
          },
          formFieldInput: {
            backgroundColor: "#09090b",
            border: "1px solid rgba(255, 255, 255, 0.1)",
            color: "#fafafa",
          },
        },
      }}
    >
      <html lang="en">
        <body className={`${spaceGrotesk.variable} min-h-screen bg-zinc-950 text-zinc-50`}>
          {children}
        </body>
      </html>
    </ClerkProvider>
  );
}
