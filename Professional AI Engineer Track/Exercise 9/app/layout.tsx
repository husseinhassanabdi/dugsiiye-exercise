import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PricePilot | AI Shopping Research",
  description: "Research and compare real product offers with a coordinated AI agent team.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
