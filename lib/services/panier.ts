import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { calculerTaxes, type DetailTaxes } from "@/lib/services/taxes";
import { creerCommandePending } from "@/lib/services/commandes";
import { QUANTITE_MAX_PANIER } from "@/lib/validation/panier";
import type { Order, OrderItem } from "@prisma/client";

/** Erreur métier prévue : son message est fait pour l'entrepreneur. */
export class PanierError extends Error {}

export interface LignePanier {
  code: string;
  nom: string;
  quantite: number;
  quantiteMax: number;
  mensuel: boolean;
  /** Prix relu dans la base à chaque lecture (UC-08), null si le produit n'est plus offert. */
  prixUnitaireCents: number | null;
  sousTotalCents: number;
}

export interface Panier {
  lignes: LignePanier[];
  taxes: DetailTaxes;
  contientAbonnement: boolean;
  contientIndisponible: boolean;
}

/** Le Pro est un abonnement : une seule unité. Les crédits : au plus 100 par ligne. */
function quantiteMax(mensuel: boolean): number {
  return mensuel ? 1 : QUANTITE_MAX_PANIER;
}

/** Produit actif et son prix actif en dollars canadiens, lus dans la base. */
async function trouverProduit(client: Prisma.TransactionClient, code: string) {
  const produit = await client.product.findUnique({
    where: { code },
    select: {
      id: true,
      active: true,
      prices: {
        where: { active: true, currency: "cad" },
        orderBy: { amountCents: "asc" },
        take: 1,
        select: { interval: true },
      },
    },
  });
  if (!produit || !produit.active || produit.prices.length === 0) {
    throw new PanierError("Ce produit n'est pas offert pour le moment.");
  }
  return { id: produit.id, mensuel: produit.prices[0].interval === "MONTH" };
}

/**
 * Lit le panier de l'utilisateur. Les prix et les taxes sont recalculés à partir de la base
 * (UC-08, RM-04) : le panier ne garde que le produit et la quantité (L2-A6).
 */
export async function lirePanier(userId: string): Promise<Panier> {
  const items = await prisma.cartItem.findMany({
    where: { cart: { userId } },
    orderBy: { createdAt: "asc" },
    select: {
      quantity: true,
      product: {
        select: {
          code: true,
          name: true,
          active: true,
          prices: {
            where: { active: true, currency: "cad" },
            orderBy: { amountCents: "asc" },
            take: 1,
            select: { amountCents: true, interval: true },
          },
        },
      },
    },
  });

  const lignes = items.map(({ quantity, product }): LignePanier => {
    const prix = product.active ? product.prices[0] : undefined;
    const mensuel = prix?.interval === "MONTH";
    return {
      code: product.code,
      nom: product.name,
      quantite: quantity,
      quantiteMax: quantiteMax(mensuel),
      mensuel,
      prixUnitaireCents: prix?.amountCents ?? null,
      sousTotalCents: prix ? prix.amountCents * quantity : 0,
    };
  });

  // RM-04 : les taxes sont calculées ligne par ligne, comme dans la commande (creerCommandePending).
  const taxes = lignes.reduce<DetailTaxes>(
    (total, ligne) => {
      const t = calculerTaxes(ligne.sousTotalCents);
      return {
        subtotalCents: total.subtotalCents + t.subtotalCents,
        gstCents: total.gstCents + t.gstCents,
        qstCents: total.qstCents + t.qstCents,
        totalCents: total.totalCents + t.totalCents,
      };
    },
    { subtotalCents: 0, gstCents: 0, qstCents: 0, totalCents: 0 },
  );

  return {
    lignes,
    taxes,
    contientAbonnement: lignes.some((l) => l.mensuel),
    contientIndisponible: lignes.some((l) => l.prixUnitaireCents === null),
  };
}

/**
 * Ajoute un produit au panier, ou augmente sa quantité s'il y est déjà.
 * Mise à jour conditionnelle : la quantité n'augmente que si le total reste sous le maximum,
 * même si deux ajouts arrivent en même temps (la condition est vérifiée par la base).
 */
export async function ajouterAuPanier(userId: string, code: string, quantite: number): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const produit = await trouverProduit(tx, code);
    const max = quantiteMax(produit.mensuel);
    if (quantite > max) throw new PanierError(`La quantité maximale est ${max}.`);

    const cart = await tx.cart.upsert({
      where: { userId },
      create: { userId },
      update: {},
      select: { id: true },
    });

    const augmente = await tx.cartItem.updateMany({
      where: { cartId: cart.id, productId: produit.id, quantity: { lte: max - quantite } },
      data: { quantity: { increment: quantite } },
    });
    if (augmente.count === 1) return;

    const existe = await tx.cartItem.findUnique({
      where: { cartId_productId: { cartId: cart.id, productId: produit.id } },
      select: { id: true },
    });
    if (existe) {
      throw new PanierError(
        produit.mensuel
          ? "L'abonnement Pro est déjà dans votre panier."
          : `Votre panier ne peut pas contenir plus de ${max} crédits.`,
      );
    }

    await tx.cartItem.create({ data: { cartId: cart.id, productId: produit.id, quantity: quantite } });
  }).catch((erreur: unknown) => {
    // Deux premiers ajouts simultanés du même produit : la contrainte unique (cartId, productId) refuse le second.
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2002") {
      throw new PanierError("Ce produit vient d'être ajouté. Rechargez la page.");
    }
    throw erreur;
  });
}

/** Remplace la quantité d'une ligne du panier de l'utilisateur (ENF-06 : filtrée par userId). */
export async function modifierQuantite(userId: string, code: string, quantite: number): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const produit = await trouverProduit(tx, code);
    const max = quantiteMax(produit.mensuel);
    if (quantite > max) throw new PanierError(`La quantité maximale est ${max}.`);

    const modifie = await tx.cartItem.updateMany({
      where: { productId: produit.id, cart: { userId } },
      data: { quantity: quantite },
    });
    if (modifie.count === 0) throw new PanierError("Ce produit n'est plus dans votre panier.");
  });
}

/** Retire une ligne du panier de l'utilisateur. Retirer une ligne absente ne fait rien. */
export async function retirerDuPanier(userId: string, code: string): Promise<void> {
  await prisma.cartItem.deleteMany({ where: { product: { code }, cart: { userId } } });
}

/**
 * L2-A5, UC-08 : transforme le panier en commande PENDING. Les prix sont relus dans la base
 * dans la même transaction que la création de la commande ; aucun montant ne vient du navigateur.
 * Retourne la commande et les lignes du panier à vider une fois la session Stripe créée.
 */
export async function creerCommandeDepuisPanier(
  userId: string,
): Promise<{ order: Order & { items: OrderItem[] }; cartItemIds: string[] }> {
  return prisma.$transaction(async (tx) => {
    const items = await tx.cartItem.findMany({
      where: { cart: { userId } },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        quantity: true,
        product: {
          select: {
            code: true,
            name: true,
            active: true,
            prices: {
              where: { active: true, currency: "cad" },
              orderBy: { amountCents: "asc" },
              take: 1,
              select: { amountCents: true, interval: true },
            },
          },
        },
      },
    });

    if (items.length === 0) throw new PanierError("Votre panier est vide.");

    const articles = items.map(({ quantity, product }) => {
      const prix = product.active ? product.prices[0] : undefined;
      if (!prix) throw new PanierError(`« ${product.name} » n'est plus offert. Retirez-le du panier.`);
      if (prix.interval === "MONTH") {
        throw new PanierError(
          "L'abonnement Pro n'est pas encore disponible au paiement. Retirez-le du panier pour payer vos crédits.",
        );
      }
      return {
        productCode: product.code,
        productName: product.name,
        unitPriceCents: prix.amountCents,
        quantity,
      };
    });

    const order = await creerCommandePending(userId, articles, tx);
    return { order, cartItemIds: items.map((item) => item.id) };
  });
}

/** Vide les lignes commandées, seulement après la création de la session Stripe. */
export async function viderLignesCommandees(userId: string, cartItemIds: string[]): Promise<void> {
  await prisma.cartItem.deleteMany({ where: { id: { in: cartItemIds }, cart: { userId } } });
}
