import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ClerkProvider, Show, SignInButton, UserButton } from "@clerk/nextjs";
import { frFR } from "@clerk/localizations";
import "./globals.css";

export const metadata: Metadata = {
  title: "Appel d'offres citoyen",
  description: "Projets résidentiels et soumissions d'entrepreneurs vérifiés.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <ClerkProvider localization={frFR}>
      <html lang="fr-CA">
        <body>
          <header className="site-header">
            <nav className="site-nav">
              <a href="/" className="site-logo">Appel d&apos;offres citoyen</a>
              <ul className="nav-links">
                <li><a href="/projets">Projets</a></li>
                <li><a href="/catalogue">Catalogue</a></li>
                <li><a href="/tarifs">Tarifs</a></li>
              </ul>
              <div className="nav-auth">
                <Show when="signed-out">
                  <SignInButton mode="modal">
                    <button className="nav-login-btn">Connexion</button>
                  </SignInButton>
                </Show>
                <Show when="signed-in">
                  <a href="/compte" className="nav-compte">Mon compte</a>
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
