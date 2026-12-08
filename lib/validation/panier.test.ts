import { describe, expect, it } from "vitest";
import { ajoutPanierSchema } from "./panier";

describe("A6 : validation du panier", () => {
  it("accepte un article valide", () => {
    const resultat = ajoutPanierSchema.safeParse({
      productId: "abc123",
      quantite: 2,
    });

    expect(resultat.success).toBe(true);
  });

  it("refuse les quantités invalides", () => {
    for (const quantite of [0, -1, 1.5, 101]) {
      const resultat = ajoutPanierSchema.safeParse({
        productId: "abc123",
        quantite,
      });

      expect(resultat.success).toBe(false);
    }
  });

  it("refuse un prix envoyé par le navigateur", () => {
    const resultat = ajoutPanierSchema.safeParse({
      productId: "abc123",
      quantite: 2,
      price: 0.01,
    });

    expect(resultat.success).toBe(false);
  });
});