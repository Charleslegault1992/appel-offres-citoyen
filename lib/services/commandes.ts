import "server-only";
import { prisma } from "@/lib/prisma";
import { calculerTaxes } from "@/lib/services/taxes";
import type { Order, OrderItem } from "@prisma/client";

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
