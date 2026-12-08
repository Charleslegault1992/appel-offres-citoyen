import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Appel d'offres citoyen",
  description: "Projets résidentiels et soumissions d'entrepreneurs vérifiés.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="fr-CA">
      <body>
        <header className="site-header">
          <nav className="site-nav">
            <Link href="/" className="site-logo">Appel d&apos;offres citoyen</Link>
            <ul className="nav-links">
              <li><Link href="/projets">Projets</Link></li>
              <li><Link href="/catalogue">Catalogue</Link></li>
              <li><Link href="/tarifs">Tarifs</Link></li>
            </ul>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
