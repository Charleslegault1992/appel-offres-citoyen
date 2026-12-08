import { describe, expect, it } from "vitest";
import { recapitulatifSchema } from "./recapitulatif";

describe("US-10 : validation du récapitulatif", () => {
  it("accepte une quantité entière et utilise 1 par défaut", () => {
    expect(recapitulatifSchema.parse({ produit: "BID_CREDIT" }).quantite).toBe(1);
    expect(recapitulatifSchema.parse({ produit: "BID_CREDIT", quantite: "3" }).quantite).toBe(3);
  });
  it("refuse les quantités invalides ou répétées", () => {
    for (const quantite of ["0", "-1", "1.5", "2x", "101", "999999", "", ["1", "2"]]) {
      expect(recapitulatifSchema.safeParse({ produit: "BID_CREDIT", quantite }).success).toBe(false);
    }
  });
  it("refuse le prix du navigateur et plusieurs abonnements", () => {
    expect(recapitulatifSchema.safeParse({ produit: "BID_CREDIT", prix: "1" }).success).toBe(false);
    expect(recapitulatifSchema.safeParse({ produit: "PRO_MONTHLY", quantite: "2" }).success).toBe(false);
  });
});
