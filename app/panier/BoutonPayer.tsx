"use client";

import { useState } from "react";

interface BoutonPayerProps {
  label: string;
  /** Vrai si le panier contient un produit qu'on ne peut pas encore payer (le message est affiché par la page). */
  bloque: boolean;
}

/**
 * Bouton qui POST vers /api/checkout et redirige vers Stripe Checkout.
 * L2-A5 : aucun produit ni quantité n'est envoyé ; le serveur lit le panier en base (UC-08).
 * ENF-01 : le paiement passe uniquement par Stripe Checkout.
 */
export default function BoutonPayer({ label, bloque }: BoutonPayerProps) {
  const [loading, setLoading] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function handleClick() {
    setLoading(true);
    setErreur(null);

    try {
      const res = await fetch("/api/checkout", { method: "POST" });
      const data = await res.json();

      if (!res.ok) {
        setErreur(data.error ?? "Erreur lors de la création du paiement.");
        setLoading(false);
        return;
      }

      // Le bouton reste désactivé pendant la redirection vers Stripe.
      window.location.href = data.url;
    } catch {
      setErreur("Impossible de contacter le serveur.");
      setLoading(false);
    }
  }

  return (
    <>
      <button className="panier-payer" onClick={handleClick} disabled={loading || bloque}>
        {loading ? "Redirection…" : label}
      </button>
      {erreur && <p role="alert" className="panier-erreur">{erreur}</p>}
    </>
  );
}
