import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BalisongTracker",
  description:
    "Community balisong flipping trick tracker, catalog, and marketplace.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
