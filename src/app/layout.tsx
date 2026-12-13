import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

const SITE_URL = "https://musenailsttp.com";
const SITE_DESCRIPTION =
  "Muse Nails TTP is an artisan nail studio at Tea Tree Plus, Modbury, South Australia. Hand-crafted manicures, pedicures and nail art using natural, skin-friendly products.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Muse Nails TTP | Artisan Nail Care at Tea Tree Plus",
    template: "%s | Muse Nails TTP",
  },
  description: SITE_DESCRIPTION,
  applicationName: "Muse Nails TTP",
  keywords: [
    "Muse Nails TTP",
    "nail salon Adelaide",
    "nail salon Modbury",
    "Tea Tree Plus nails",
    "manicure Modbury",
    "gel manicure Adelaide",
    "nail art Adelaide",
    "natural nail care",
    "artisan nails",
  ],
  authors: [{ name: "Muse Nails TTP" }],
  creator: "Muse Nails TTP",
  publisher: "Muse Nails TTP",
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.svg",
    apple: "/favicon.svg",
  },
  openGraph: {
    type: "website",
    locale: "en_AU",
    url: SITE_URL,
    siteName: "Muse Nails TTP",
    title: "Muse Nails TTP | Artisan Nail Care at Tea Tree Plus",
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/og.svg",
        width: 1200,
        height: 630,
        alt: "Muse Nails TTP — artisan nail care at Tea Tree Plus, Modbury",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Muse Nails TTP | Artisan Nail Care at Tea Tree Plus",
    description: SITE_DESCRIPTION,
    images: ["/og.svg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  category: "beauty",
};

export const viewport: Viewport = {
  themeColor: "#fbf7f2",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-AU" suppressHydrationWarning>
      <body
        className={`${cormorant.variable} ${inter.variable} font-sans antialiased bg-base text-leather`}
      >
        {children}
        <Toaster />
        <SonnerToaster richColors position="top-center" />
      </body>
    </html>
  );
}
