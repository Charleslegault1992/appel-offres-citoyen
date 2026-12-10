import { describe, expect, it } from "vitest";
import { construireLignesStripe, verifierSommeLignes } from "../lignes-stripe";
import type { OrderItem } from "@prisma/client";
import { calculerTaxes } from "../taxes";

function creerItem(quantite: number, unitPriceCents: number): OrderItem {
  const subtotalCents = unitPriceCents * quantite;
  const taxes = calculerTaxes(subtotalCents);
  return {
    id: "item-1",
    orderId: "order-1",
    productCodeSnapshot: "BID_CREDIT",
    productNameSnapshot: "Crédit de soumission",
    unitPriceCents,
    quantity: quantite,
    subtotalCents: taxes.subtotalCents,
    gstCents: taxes.gstCents,
    qstCents: taxes.qstCents,
    totalCents: taxes.totalCents,
  };
}

describe("B1 : construction des lignes Stripe", () => {
  it("1 crédit → 500 + 25 + 50 = 575", () => {
    const item = creerItem(1, 500);
    const lignes = construireLignesStripe([item]);

    expect(lignes).toHaveLength(3);
    expect(lignes[0].price_data!.unit_amount).toBe(500);
    expect(lignes[1].price_data!.unit_amount).toBe(25);
    expect(lignes[2].price_data!.unit_amount).toBe(50);

    verifierSommeLignes(lignes, 575);
  });

  it("5 crédits → 2500 + 125 + 249 = 2874", () => {
    const item = creerItem(5, 500);
    const lignes = construireLignesStripe([item]);

    const somme = lignes.reduce(
      (t, l) => t + (l.price_data as { unit_amount: number }).unit_amount * (l.quantity ?? 1),
      0
    );
    expect(somme).toBe(item.totalCents);
    verifierSommeLignes(lignes, item.totalCents);
  });

  it("10 crédits → somme exacte sans écart d'arrondi", () => {
    const item = creerItem(10, 500);
    const lignes = construireLignesStripe([item]);

    const somme = lignes.reduce(
      (t, l) => t + (l.price_data as { unit_amount: number }).unit_amount * (l.quantity ?? 1),
      0
    );
    expect(somme).toBe(item.totalCents);
    verifierSommeLignes(lignes, item.totalCents);
  });

  it("100 crédits → somme exacte sans écart d'arrondi", () => {
    const item = creerItem(100, 500);
    const lignes = construireLignesStripe([item]);

    const somme = lignes.reduce(
      (t, l) => t + (l.price_data as { unit_amount: number }).unit_amount * (l.quantity ?? 1),
      0
    );
    expect(somme).toBe(item.totalCents);
    verifierSommeLignes(lignes, item.totalCents);
  });

  it("Pro mensuel → 2999 + 150 + 299 = 3448", () => {
    const item: OrderItem = {
      id: "item-pro",
      orderId: "order-pro",
      productCodeSnapshot: "PRO_MONTHLY",
      productNameSnapshot: "Abonnement Pro",
      unitPriceCents: 2999,
      quantity: 1,
      subtotalCents: 2999,
      gstCents: 150,
      qstCents: 299,
      totalCents: 3448,
    };
    const lignes = construireLignesStripe([item]);
    verifierSommeLignes(lignes, 3448);
  });

  it("lance une erreur si la somme ne correspond pas", () => {
    const item = creerItem(1, 500);
    const lignes = construireLignesStripe([item]);
    expect(() => verifierSommeLignes(lignes, 999)).toThrow(
      "ne correspond pas"
    );
  });
});
