import { describe, it, expect } from "vitest";
import { calculerTaxes, calculerTotalCommande } from "../taxes";

describe("calculerTaxes", () => {
  it("calcule correctement pour un crédit (500 cents)", () => {
    const result = calculerTaxes(500);
    expect(result).toEqual({
      subtotalCents: 500,
      gstCents: 25,
      qstCents: 50,
      totalCents: 575,
    });
  });

  it("calcule correctement pour un abonnement pro (2999 cents)", () => {
    const result = calculerTaxes(2999);
    expect(result).toEqual({
      subtotalCents: 2999,
      gstCents: 150,
      qstCents: 299,
      totalCents: 3448,
    });
  });

  it("retourne zéro pour un montant de 0", () => {
    const result = calculerTaxes(0);
    expect(result).toEqual({
      subtotalCents: 0,
      gstCents: 0,
      qstCents: 0,
      totalCents: 0,
    });
  });

  it("arrondit TPS et TVQ indépendamment (1 cent)", () => {
    // 1 cent × 0.05 = 0.05 → arrondi à 0
    // 1 cent × 0.09975 = 0.09975 → arrondi à 0
    const result = calculerTaxes(1);
    expect(result).toEqual({
      subtotalCents: 1,
      gstCents: 0,
      qstCents: 0,
      totalCents: 1,
    });
  });

  it("arrondit correctement pour un montant impair (999 cents)", () => {
    // 999 × 0.05 = 49.95 → arrondi à 50
    // 999 × 0.09975 = 99.65025 → arrondi à 100
    const result = calculerTaxes(999);
    expect(result).toEqual({
      subtotalCents: 999,
      gstCents: 50,
      qstCents: 100,
      totalCents: 1149,
    });
  });
});

describe("calculerTotalCommande", () => {
  it("cumule les taxes de plusieurs lignes", () => {
    const result = calculerTotalCommande([
      { unitPriceCents: 500, quantity: 2 },
      { unitPriceCents: 2999, quantity: 1 },
    ]);
    // Ligne 1: 1000 cents → TPS 50, TVQ 100 → total 1150
    // Ligne 2: 2999 cents → TPS 150, TVQ 299 → total 3448
    expect(result).toEqual({
      subtotalCents: 3999,
      gstCents: 200,
      qstCents: 399,
      totalCents: 4598,
    });
  });

  it("retourne zéro pour une commande vide", () => {
    const result = calculerTotalCommande([]);
    expect(result).toEqual({
      subtotalCents: 0,
      gstCents: 0,
      qstCents: 0,
      totalCents: 0,
    });
  });
});
