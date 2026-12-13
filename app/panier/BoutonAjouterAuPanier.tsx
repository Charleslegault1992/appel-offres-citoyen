"use client";

import { useActionState } from "react";
import { ajouterAuPanierAction } from "./actions";

/**
 * L2-A5 : ajoute un produit au panier enregistré en base.
 * Seuls le code du produit et la quantité partent au serveur, jamais le prix (L2-A6).
 */
export default function BoutonAjouterAuPanier({ produit, label }: { produit: string; label: string }) {
  const [etat, action, enCours] = useActionState(ajouterAuPanierAction, null);

  return (
    <form action={action}>
      <input type="hidden" name="produit" value={produit} />
      <button type="submit" className="tarif-cta" disabled={enCours}>
        {enCours ? "Ajout en cours…" : label}
      </button>
      {etat?.erreur && <p role="alert" className="panier-erreur">{etat.erreur}</p>}
    </form>
  );
}
