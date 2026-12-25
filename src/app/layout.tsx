import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { getCurrentSession } from "@/lib/auth/session";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SkinSherpa India",
  description:
    "INR-first CS2 skin checks, seller trust, direct UPI evidence, and Steam Trade Protection monitoring.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getCurrentSession();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <header className="sticky top-0 z-20 border-b border-[#243027] bg-[#070908]/90 backdrop-blur">
          <nav className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <Link className="flex items-center gap-2 font-semibold text-[#ecfdf5]" href="/">
              <span className="flex h-8 w-8 items-center justify-center rounded-md border border-[#3ee6a4]/35 bg-[#193326] font-mono text-sm text-[#9ff5d0]">SS</span>
              SkinSherpa India
            </Link>
            <div className="flex flex-wrap items-center gap-3 text-sm text-[#c9d8cf]">
              <Link className="hover:text-white" href="/dashboard">Dashboard</Link>
              <Link className="hover:text-white" href="/skin-check">Skin Check</Link>
              <Link className="hover:text-white" href="/listings">Listings</Link>
              <Link className="hover:text-white" href="/deal/deal-demo-live">Deal Room</Link>
              <Link className="hover:text-white" href="/seller/setup">Seller Setup</Link>
              <Link className="hover:text-white" href="/seller/seller-rohan">Seller</Link>
              {session?.role === "ADMIN" ? <Link className="hover:text-white" href="/admin">Admin</Link> : null}
              <Link className="hover:text-white" href="/notifications">Alerts</Link>
              <Link className="hover:text-white" href="/trust-center">Trust Center</Link>
            </div>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
