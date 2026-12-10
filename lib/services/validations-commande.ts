import type { OrderItem } from "@prisma/client";

/**
 * Vérifie les conditions de paiement Stripe avant confirmation.
 * RM-05 : payment_status === "paid", currency === "cad", montant exact.
 */
export function validerPaiementStripe(
  session: {
    payment_status: string;
    currency: string | null;
    amount_total: number | null;
  },
  totalCentsCommande: number
): void {
  if (session.payment_status !== "paid") {
    throw new Error(
      `Payment non complété : status "${session.payment_status}"`
    );
  }

  if (session.currency?.toLowerCase() !== "cad") {
    throw new Error(
      `Devise invalide : "${session.currency}" (attendu "cad")`
    );
  }

  if (session.amount_total !== totalCentsCommande) {
    throw new Error(
      `Montant incohérent : Stripe ${session.amount_total} vs commande ${totalCentsCommande}`
    );
  }
}

/**
 * Vérifie la transition d'état d'une commande.
 * Retourne "skip" si la commande est déjà PAID (idempotent), "ok" si PENDING.
 */
export function validerTransitionPaid(status: string): "ok" | "skip" {
  if (status === "PAID") return "skip";
  if (status !== "PENDING") {
    throw new Error(
      `Transition invalide : ${status} → PAID (seul PENDING est permis)`
    );
  }
  return "ok";
}

/**
 * Vérifie que le stripeCheckoutSessionId de la commande correspond à la session reçue.
 */
export function validerSessionCommande(
  sessionIdCommande: string | null,
  sessionIdRecu: string
): void {
  if (sessionIdCommande !== sessionIdRecu) {
    throw new Error(
      `Session Stripe incohérente : commande liée à "${sessionIdCommande}" mais reçu "${sessionIdRecu}"`
    );
  }
}

/**
 * Construit les données de crédits à créer pour une commande confirmée.
 * RM-06 : 1 Credit AVAILABLE par quantité de chaque item CREDIT_.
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
    if (item.productCodeSnapshot.startsWith("CREDIT_")) {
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
