import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Booking Ledger",
  description: "Book a meeting slot — no back-and-forth emails.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans">
        <div className="max-w-4xl mx-auto px-5 py-8 sm:py-12">{children}</div>
      </body>
    </html>
  );
}
