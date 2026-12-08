import "server-only";
import { prisma } from "@/lib/prisma";
import { calculerTaxes, type DetailTaxes } from "@/lib/services/taxes";

/**
 * Produit actif avec son prix et les taxes QC calculées côté serveur.
 */
export interface ProduitAvecTaxes {
  id: string;
  code: string;
  name: string;
  type: string;
  price: {
    id: string;
    amountCents: number;
    currency: string;
    interval: string;
  };
  taxes: DetailTaxes;
}

/**
 * Charge les produits actifs avec leur prix actif et calcule les taxes.
 * Retourne un tableau trié : crédit unitaire en premier, abonnement ensuite.
 */
export async function listerTarifsAvecTaxes(): Promise<ProduitAvecTaxes[]> {
  const produits = await prisma.product.findMany({
    where: { active: true },
    orderBy: { type: "asc" },
    select: {
      id: true,
      code: true,
      name: true,
      type: true,
      prices: {
        where: { active: true, currency: "cad" },
        orderBy: { amountCents: "asc" },
        take: 1,
        select: {
          id: true,
          amountCents: true,
          currency: true,
          interval: true,
        },
      },
    },
  });

  return produits
    .filter((p) => p.prices.length > 0)
    .map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      type: p.type,
      price: p.prices[0],
      taxes: calculerTaxes(p.prices[0].amountCents),
    }));
}

/** Récapitulatif en lecture seule : aucun prix ne vient du navigateur. */
export async function obtenirRecapitulatif(code: string, quantite: number) {
  if (!Number.isInteger(quantite) || quantite < 1 || quantite > 100) return null;
  const produit = (await listerTarifsAvecTaxes()).find((item) => item.code === code);
  if (!produit || (produit.price.interval === "MONTH" && quantite !== 1)) return null;
  return {
    produit,
    prix: produit.price,
    quantite,
    taxes: calculerTaxes(produit.price.amountCents * quantite),
  };
}
