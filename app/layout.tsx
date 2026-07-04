import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Jaiyana'Adore's Royal 4th Birthday · You're Invited",
  description:
    "By royal decree — join us to celebrate Jaiyana'Adore turning four! Candy-land royal party at Slick City Action Park, Ontario. RSVP inside.",
  openGraph: {
    title: "Jaiyana'Adore's Royal 4th Birthday",
    description:
      "By royal decree — join the celebration and RSVP to the royal court. 👑",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FFEAF6",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700&family=Parisienne&family=Mulish:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
