import type { Metadata } from "next";
import { Bodoni_Moda, Jost } from "next/font/google";
import { CartProvider } from "@/components/cart-provider";
import "./globals.css";

// Self-hosted at build time by next/font (no request to Google from the
// browser, so the CSP's font-src 'self' holds).
const body = Jost({
  variable: "--font-body",
  subsets: ["latin"],
});

const heading = Bodoni_Moda({
  variable: "--font-heading",
  subsets: ["latin"],
  axes: ["opsz"],
});

export const metadata: Metadata = {
  title: "Íntimo y Casual",
  description:
    "Lencería y ropa interior para Colombia. Envíos discretos, pago seguro.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: browser extensions (e.g. LanguageTool adds
    // data-lt-installed) write attributes onto <html> before React hydrates.
    // It only silences attribute mismatches on this one element, not children.
    <html
      lang="es"
      className={`${body.variable} ${heading.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
