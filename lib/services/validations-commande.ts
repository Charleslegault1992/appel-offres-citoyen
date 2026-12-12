import type { OrderItem } from "@prisma/client";

/**
 * Vérifie les conditions de paiement Stripe avant confirmation.
 * RM-05 : payment_status === "paid", currency === "cad", montant exact.
 * Retourne null si valide, ou un motif d'ignorance.
 */
export function validerPaiementStripe(
  session: {
    payment_status: string;
    currency: string | null;
    amount_total: number | null;
  },
  totalCentsCommande: number
): string | null {
  if (session.payment_status !== "paid") {
    return `ignoré : payment_status "${session.payment_status}" (pas encore payé)`;
  }

  if (session.currency?.toLowerCase() !== "cad") {
    return `ignoré : devise "${session.currency}" (attendu "cad")`;
  }

  if (session.amount_total !== totalCentsCommande) {
    return `ignoré : montant incohérent Stripe ${session.amount_total} vs commande ${totalCentsCommande}`;
  }

  return null;
}

/**
 * Vérifie la transition d'état d'une commande.
 * Retourne "ok" si PENDING, "skip" si déjà PAID (idempotent),
 * ou un motif si la transition est impossible.
 */
export function validerTransitionPaid(status: string): "ok" | "skip" | string {
  if (status === "PAID") return "skip";
  if (status === "PENDING") return "ok";
  return `ignoré : commande ${status}, transition vers PAID impossible`;
}

/**
 * Vérifie que le stripeCheckoutSessionId de la commande correspond à la session reçue.
 * Retourne null si valide, ou un motif.
 */
export function validerSessionCommande(
  sessionIdCommande: string | null,
  sessionIdRecu: string
): string | null {
  if (sessionIdCommande !== sessionIdRecu) {
    return `ignoré : session Stripe incohérente (commande "${sessionIdCommande}" vs reçu "${sessionIdRecu}")`;
  }
  return null;
}

/** Code du produit « crédit de soumission » (voir prisma/seed.ts). */
export const CODE_PRODUIT_CREDIT = "BID_CREDIT";

/**
 * Construit les données de crédits à créer pour une commande confirmée.
 * RM-06, CA-06 : 1 Credit AVAILABLE par quantité de chaque item BID_CREDIT.
 * On compare au code copié dans la ligne (productCodeSnapshot), pas au produit actuel.
 */
export function construireCredits(
  contractorId: string,
  items: OrderItem[]
): {
  contractorId: string;
  orderItemId: string;
  source: "UNIT_PURCHASE";
  status: "AVAILABLE";
}[] {
  const creditsData: {
    contractorId: string;
    orderItemId: string;
    source: "UNIT_PURCHASE";
    status: "AVAILABLE";
  }[] = [];

  for (const item of items) {
    if (item.productCodeSnapshot === CODE_PRODUIT_CREDIT) {
      for (let i = 0; i < item.quantity; i++) {
        creditsData.push({
          contractorId,
          orderItemId: item.id,
          source: "UNIT_PURCHASE",
          status: "AVAILABLE",
        });
      }
    }
  }

  return creditsData;
}
