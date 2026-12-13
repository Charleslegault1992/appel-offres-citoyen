import "server-only";
import { prisma } from "@/lib/prisma";
import { Prisma, WebhookStatus } from "@prisma/client";
import { calculerTaxes } from "@/lib/services/taxes";
import {
  validerPaiementStripe,
  validerTransitionPaid,
  validerSessionCommande,
  construireCredits,
} from "@/lib/services/validations-commande";
import type { Issue } from "@/lib/services/webhooks";
import type { Order, OrderItem } from "@prisma/client";
import type Stripe from "stripe";

interface LigneArticle {
  productCode: string;
  productName: string;
  unitPriceCents: number;
  quantity: number;
}

/**
 * Crée une commande PENDING avec ses lignes et les snapshots prix/taxes.
 * UC-08 : les prix sont relus depuis la base, jamais du navigateur.
 * RM-04 : tous les montants sont en cents, taxes arrondies séparément.
 * `client` permet de l'appeler dans une transaction (L2-A5 : commande créée depuis le panier).
 */
export async function creerCommandePending(
  contractorId: string,
  articles: LigneArticle[],
  client: Prisma.TransactionClient = prisma
): Promise<Order & { items: OrderItem[] }> {
  let subtotalCents = 0;
  let gstCents = 0;
  let qstCents = 0;

  const itemsData = articles.map((a) => {
    const ligneSubtotal = a.unitPriceCents * a.quantity;
    const taxes = calculerTaxes(ligneSubtotal);
    subtotalCents += taxes.subtotalCents;
    gstCents += taxes.gstCents;
    qstCents += taxes.qstCents;

    return {
      productCodeSnapshot: a.productCode,
      productNameSnapshot: a.productName,
      unitPriceCents: a.unitPriceCents,
      quantity: a.quantity,
      subtotalCents: taxes.subtotalCents,
      gstCents: taxes.gstCents,
      qstCents: taxes.qstCents,
      totalCents: taxes.totalCents,
    };
  });

  return client.order.create({
    data: {
      contractorId,
      subtotalCents,
      gstCents,
      qstCents,
      totalCents: subtotalCents + gstCents + qstCents,
      items: { create: itemsData },
    },
    include: { items: true },
  });
}

/**
 * Confirme une commande PENDING → PAID après vérification du paiement Stripe.
 * RM-05 : PAID uniquement après webhook vérifié (payment_status, currency, montant).
 * RM-06 : crédits AVAILABLE créés atomiquement dans la même transaction.
 * Appelée depuis appliquer() dans webhooks.ts, à l'intérieur de la transaction globale.
 */
export async function confirmerCommande(
  tx: Prisma.TransactionClient,
  orderId: string,
  stripeSession: Stripe.Checkout.Session
): Promise<Issue> {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });

  if (!order) {
    return { statut: WebhookStatus.FAILED, message: `commande introuvable : ${orderId}` };
  }

  const transition = validerTransitionPaid(order.status);
  if (transition === "skip") {
    return { statut: WebhookStatus.PROCESSED, message: `commande ${orderId} déjà PAID (idempotent)` };
  }
  if (transition !== "ok") {
    return { statut: WebhookStatus.IGNORED, message: transition };
  }

  const erreurSession = validerSessionCommande(order.stripeCheckoutSessionId, stripeSession.id);
  if (erreurSession) {
    return { statut: WebhookStatus.IGNORED, message: erreurSession };
  }

  const erreurPaiement = validerPaiementStripe(
    {
      payment_status: stripeSession.payment_status,
      currency: stripeSession.currency,
      amount_total: stripeSession.amount_total,
    },
    order.totalCents
  );
  if (erreurPaiement) {
    return { statut: WebhookStatus.IGNORED, message: erreurPaiement };
  }

  const creditsData = construireCredits(order.contractorId, order.items);

  const updated = await tx.order.updateMany({
    where: { id: orderId, status: "PENDING" },
    data: { status: "PAID", paidAt: new Date() },
  });

  if (updated.count === 0) {
    return { statut: WebhookStatus.PROCESSED, message: `commande ${orderId} déjà traitée (course)` };
  }

  if (creditsData.length > 0) {
    await tx.credit.createMany({ data: creditsData });
  }

  return {
    statut: WebhookStatus.PROCESSED,
    message: `commande ${orderId} confirmée, ${creditsData.length} crédit(s) créé(s)`,
  };
}

/**
 * Expire une commande PENDING → CANCELED.
 * Appelée depuis appliquer() pour checkout.session.expired,
 * et depuis le script d'expiration (avec sa propre transaction).
 */
export async function expirerCommande(
  tx: Prisma.TransactionClient,
  orderId: string
): Promise<Issue> {
  const result = await tx.order.updateMany({
    where: { id: orderId, status: "PENDING" },
    data: { status: "CANCELED" },
  });

  if (result.count === 0) {
    return { statut: WebhookStatus.IGNORED, message: `commande ${orderId} plus PENDING (déjà traitée)` };
  }

  return { statut: WebhookStatus.PROCESSED, message: `commande ${orderId} expirée → CANCELED` };
}
