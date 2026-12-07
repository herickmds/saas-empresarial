import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Gestor B2B · SaaS Empresarial", template: "%s · Gestor B2B" },
  description:
    "Projeto autoral de Herick Marçal: gestão de clientes, produtos e pedidos B2B com perfis de acesso, regras de negócio, dashboard e API REST.",
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
