import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
const title = "CommonGround";
const description =
  "Find Indian startup founders whose work matches yours, and write a short introduction grounded in evidence.";

export const metadata: Metadata = {
  ...(siteUrl
    ? { metadataBase: new URL(siteUrl), alternates: { canonical: "./" } }
    : {}),
  title: { default: title, template: "%s | CommonGround" },
  description,
  applicationName: "CommonGround",
  openGraph: {
    type: "website",
    siteName: "CommonGround",
    locale: "en_IN",
    title,
    description,
  },
  twitter: {
    card: "summary",
    title,
    description,
  },
};

export const viewport: Viewport = {
  themeColor: "#F5FAFF",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
