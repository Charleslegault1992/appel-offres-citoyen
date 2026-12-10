"use client";

import { useState } from "react";

interface BoutonPayerProps {
  produit: string;
  quantite: number;
  label: string;
}

/**
 * Bouton qui POST vers /api/checkout et redirige vers Stripe Checkout.
 * ENF-01 : le paiement passe uniquement par Stripe Checkout.
 */
export default function BoutonPayer({ produit, quantite, label }: BoutonPayerProps) {
  const [loading, setLoading] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function handleClick() {
    setLoading(true);
    setErreur(null);

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ produit, quantite: String(quantite) }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErreur(data.error ?? "Erreur lors de la création du paiement.");
        return;
      }

      window.location.href = data.url;
    } catch {
      setErreur("Impossible de contacter le serveur.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button className="panier-payer" onClick={handleClick} disabled={loading}>
        {loading ? "Redirection…" : label}
      </button>
      {erreur && <p className="panier-erreur">{erreur}</p>}
    </>
  );
}
