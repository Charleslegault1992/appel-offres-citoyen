/**
 * Calcul des taxes québécoises (TPS et TVQ) en cents.
 *
 * RM-04 : tous les montants sont des entiers en cents.
 * La TPS (5 %) et la TVQ (9,975 %) sont calculées chacune sur le prix
 * avant taxes, puis arrondies séparément au cent le plus proche.
 *
 * UC-08 : le serveur recalcule toujours le prix à partir de la base
 * de données. Aucun montant provenant du navigateur ne détermine
 * le prix facturé.
 */

const TAUX_TPS = 0.05;
const TAUX_TVQ = 0.09975;

export interface DetailTaxes {
  subtotalCents: number;
  gstCents: number;
  qstCents: number;
  totalCents: number;
}

/**
 * Calcule la TPS, la TVQ et le total pour un prix avant taxes en cents.
 * @param prixAvantTaxesCents — prix unitaire en cents (entier positif)
 */
export function calculerTaxes(prixAvantTaxesCents: number): DetailTaxes {
  const gstCents = Math.round(prixAvantTaxesCents * TAUX_TPS);
  const qstCents = Math.round(prixAvantTaxesCents * TAUX_TVQ);
  return {
    subtotalCents: prixAvantTaxesCents,
    gstCents,
    qstCents,
    totalCents: prixAvantTaxesCents + gstCents + qstCents,
  };
}

export interface LigneCommande {
  unitPriceCents: number;
  quantity: number;
}

/**
 * Calcule le détail taxes pour une commande à plusieurs lignes.
 * Chaque ligne applique le prix unitaire × quantité, puis les taxes
 * sont calculées sur le sous-total de la ligne et arrondies séparément.
 */
export function calculerTotalCommande(items: LigneCommande[]): DetailTaxes {
  let subtotalCents = 0;
  let gstCents = 0;
  let qstCents = 0;

  for (const item of items) {
    const lignePrix = item.unitPriceCents * item.quantity;
    const ligneTaxes = calculerTaxes(lignePrix);
    subtotalCents += ligneTaxes.subtotalCents;
    gstCents += ligneTaxes.gstCents;
    qstCents += ligneTaxes.qstCents;
  }

  return {
    subtotalCents,
    gstCents,
    qstCents,
    totalCents: subtotalCents + gstCents + qstCents,
  };
}
