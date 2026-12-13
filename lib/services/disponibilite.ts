import { QUANTITE_MAX_PANIER } from "../validation/panier";

export interface Disponibilite {
  ajoutPermis: boolean;
  message: string;
}

/**
 * L2-A5 : disponibilité d'un produit, déduite des données de la base.
 * Les crédits sont numériques : pas de stock, seulement la limite du panier.
 * Le Pro n'a pas de parcours payé (énoncé, section 2 : un seul parcours payé exigé).
 */
export function disponibiliteProduit(produit: { type: string; prices: unknown[] }): Disponibilite {
  if (produit.prices.length === 0) {
    return { ajoutPermis: false, message: "Indisponible pour le moment." };
  }
  if (produit.type === "SUBSCRIPTION") {
    return { ajoutPermis: false, message: "Bientôt offert : le paiement en ligne n'est pas encore activé." };
  }
  return {
    ajoutPermis: true,
    message: `Disponible : aucun stock limité, jusqu'à ${QUANTITE_MAX_PANIER} par commande.`,
  };
}
