import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ServiceWorkerRegistration } from "./service-worker-registration";
import { SiteAlertProvider } from "./site-alert";

export const metadata: Metadata = {
  title: "Mainstream House Manager",
  description: "Private workspace for Mainstream House leads, projects, and tasks.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { title: "Mainstream Manager", capable: true },
  other: {
    "apple-mobile-web-app-capable": "yes",
    "codex-preview": "development",
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: { url: "/pwa/apple-touch-icon.png?v=2", sizes: "180x180", type: "image/png" },
  },
};

export const viewport: Viewport = { themeColor: "#241331" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <ServiceWorkerRegistration />
        <SiteAlertProvider>{children}</SiteAlertProvider>
      </body>
    </html>
  );
}
