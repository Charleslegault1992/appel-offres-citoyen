import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ClerkProvider, Show, SignInButton, UserButton } from "@clerk/nextjs";
import { frFR } from "@clerk/localizations";
import "./globals.css";

export const metadata: Metadata = {
  title: "Appel d'offres citoyen",
  description: "Projets résidentiels et soumissions d'entrepreneurs vérifiés.",
  icons: {
    icon: "/favicon.ico",
    apple: "/logo.jpeg",
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <ClerkProvider localization={frFR}>
      <html lang="fr-CA">
        <body>
          <header className="site-header">
            <nav className="site-nav">
              <Link href="/" className="site-logo">
                <Image
                  src="/logo.jpeg"
                  alt="Logo Appel d'offres citoyen"
                  width={32}
                  height={32}
                  className="site-logo-img"
                />
                Appel d&apos;offres citoyen
              </Link>
              <ul className="nav-links">
                <li><Link href="/projets">Projets</Link></li>
                <li><Link href="/catalogue">Catalogue</Link></li>
                <li><Link href="/tarifs">Tarifs</Link></li>
              </ul>
              <div className="nav-auth">
                <Show when="signed-out">
                  <SignInButton mode="modal">
                    <button className="nav-login-btn">Connexion</button>
                  </SignInButton>
                </Show>
                <Show when="signed-in">
                  <Link href="/compte" className="nav-compte">Mon compte</Link>
                  <UserButton />
                </Show>
              </div>
            </nav>
          </header>
          {children}
        </body>
      </html>
    </ClerkProvider>
  );
}
