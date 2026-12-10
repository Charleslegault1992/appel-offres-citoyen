import type { OrderItem } from "@prisma/client";
import type Stripe from "stripe";

/**
 * Construit les lignes Stripe à partir d'une commande.
 * Trois lignes par article : sous-total, TPS, TVQ (chacune quantity: 1)
 * pour éviter les écarts d'arrondi entre la commande et Stripe.
 */
export function construireLignesStripe(
  items: OrderItem[]
): Stripe.Checkout.SessionCreateParams.LineItem[] {
  const lignes: Stripe.Checkout.SessionCreateParams.LineItem[] = [];

  for (const item of items) {
    lignes.push({
      price_data: {
        currency: "cad",
        product_data: { name: item.productNameSnapshot },
        unit_amount: item.subtotalCents,
      },
      quantity: 1,
    });
    lignes.push({
      price_data: {
        currency: "cad",
        product_data: { name: `TPS — ${item.productNameSnapshot}` },
        unit_amount: item.gstCents,
      },
      quantity: 1,
    });
    lignes.push({
      price_data: {
        currency: "cad",
        product_data: { name: `TVQ — ${item.productNameSnapshot}` },
        unit_amount: item.qstCents,
      },
      quantity: 1,
    });
  }

  return lignes;
}

/**
 * Vérifie que la somme des lignes Stripe correspond au total de la commande.
 */
export function verifierSommeLignes(
  lignes: Stripe.Checkout.SessionCreateParams.LineItem[],
  totalCents: number
): void {
  const somme = lignes.reduce(
    (total, ligne) =>
      total +
      (ligne.price_data as { unit_amount: number }).unit_amount *
        (ligne.quantity ?? 1),
    0
  );
  if (somme !== totalCents) {
    throw new Error(
      `Le montant envoyé à Stripe (${somme}) ne correspond pas à la commande (${totalCents}).`
    );
  }
}
