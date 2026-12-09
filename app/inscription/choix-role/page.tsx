"use client";

import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Page post-inscription : l'utilisateur choisit son rôle
 * (citoyen ou entrepreneur) avant d'accéder à l'application.
 */
export default function ChoixRolePage() {
  const { user, isLoaded } = useUser();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [erreur, setErreur] = useState("");

  if (!isLoaded) {
    return (
      <main className="auth-page">
        <p>Chargement…</p>
      </main>
    );
  }

  if (!user) {
    router.replace("/connexion");
    return null;
  }

  /**
   * Envoie le rôle choisi à l'API, qui met à jour Clerk
   * et crée l'utilisateur Prisma correspondant.
   */
  async function choisirRole(role: "CITIZEN" | "CONTRACTOR") {
    setLoading(true);
    setErreur("");

    try {
      const res = await fetch("/api/auth/choix-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Erreur lors de la sélection du rôle.");
      }

      router.replace("/");
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Erreur inattendue.");
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="choix-role-card">
        <h1>Bienvenue sur Appel d&apos;offres citoyen!</h1>
        <p>Choisissez votre profil pour continuer :</p>

        {erreur && <p className="choix-role-erreur">{erreur}</p>}

        <div className="choix-role-options">
          <button
            className="choix-role-btn choix-role-citoyen"
            onClick={() => choisirRole("CITIZEN")}
            disabled={loading}
          >
            <span className="choix-role-icon">🏠</span>
            <strong>Citoyen</strong>
            <span>Je veux publier un projet et recevoir des soumissions.</span>
          </button>

          <button
            className="choix-role-btn choix-role-entrepreneur"
            onClick={() => choisirRole("CONTRACTOR")}
            disabled={loading}
          >
            <span className="choix-role-icon">🔧</span>
            <strong>Entrepreneur</strong>
            <span>Je veux soumissionner sur des projets résidentiels.</span>
          </button>
        </div>

        {loading && <p className="choix-role-loading">Enregistrement en cours…</p>}
      </div>
    </main>
  );
}
