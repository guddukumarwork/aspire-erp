import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ErpDataProvider } from "@/components/layout/erp-data-provider";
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
  title: "Aspire ERP | Business, in sync",
  description: "Aspire Infocom Technology's connected business workspace.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ErpDataProvider>{children}</ErpDataProvider>
      </body>
    </html>
  );
}
