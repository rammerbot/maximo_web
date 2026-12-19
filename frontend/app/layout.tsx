import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Providers from "@/components/Providers";

export const metadata: Metadata = {
  title: "Inversiones Maximiliano 2024 | Repuestos para Motos",
  description:
    "Repuestos, accesorios y soluciones para mantener tu moto en movimiento. Potencia, precisión y confianza.",
  icons: {
    icon: "/favicon.svg",
    apple: "/logo.jpeg",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body className="min-h-screen flex flex-col bg-brand-black">
        <Providers>
          <Header />
          <main className="flex-1 pt-16 md:pt-20">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
