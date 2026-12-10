import "server-only";
import { prisma } from "@/lib/prisma";
import { calculerTaxes } from "@/lib/services/taxes";
import {
  validerPaiementStripe,
  validerTransitionPaid,
  validerSessionCommande,
  construireCredits,
} from "@/lib/services/validations-commande";
import type { Order, OrderItem, Credit } from "@prisma/client";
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
 */
export async function creerCommandePending(
  contractorId: string,
  articles: LigneArticle[]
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

  return prisma.order.create({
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
 * PAID est un état définitif — aucune transition sortante.
 */
export async function confirmerCommande(
  orderId: string,
  stripeSession: Stripe.Checkout.Session
): Promise<Order & { items: (OrderItem & { credits: Credit[] })[] }> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });

  if (!order) {
    throw new Error(`Commande introuvable : ${orderId}`);
  }

  const transition = validerTransitionPaid(order.status);
  if (transition === "skip") {
    return prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { items: { include: { credits: true } } },
    });
  }

  validerSessionCommande(order.stripeCheckoutSessionId, stripeSession.id);

  validerPaiementStripe(
    {
      payment_status: stripeSession.payment_status,
      currency: stripeSession.currency,
      amount_total: stripeSession.amount_total,
    },
    order.totalCents
  );

  const creditsData = construireCredits(order.contractorId, order.items);

  return prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: orderId, status: "PENDING" },
      data: { status: "PAID", paidAt: new Date() },
    });

    if (updated.count === 0) {
      throw new Error(
        `Commande ${orderId} déjà traitée (double webhook probable)`
      );
    }

    if (creditsData.length > 0) {
      await tx.credit.createMany({ data: creditsData });
    }

    return tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { items: { include: { credits: true } } },
    });
  });
}

/**
 * Expire une commande PENDING → CANCELED.
 * Utilisé quand la session Stripe expire (31 min) ou par le script d'expiration.
 * Retourne le nombre de lignes affectées (0 = déjà traitée).
 */
export async function expirerCommande(orderId: string): Promise<number> {
  const result = await prisma.order.updateMany({
    where: { id: orderId, status: "PENDING" },
    data: { status: "CANCELED" },
  });
  return result.count;
}
