import { describe, expect, it } from "vitest";
import {
  ajoutPanierSchema,
  formDataVersObjet,
  modificationPanierSchema,
  retraitPanierSchema,
} from "./panier";

describe("L2-A6 : le panier ne reçoit jamais de prix", () => {
  it("refuse un champ price envoyé par le navigateur (z.strictObject)", () => {
    expect(ajoutPanierSchema.safeParse({ produit: "BID_CREDIT", price: "1" }).success).toBe(false);
    expect(ajoutPanierSchema.safeParse({ produit: "BID_CREDIT", prix: "1" }).success).toBe(false);
    expect(modificationPanierSchema.safeParse({ produit: "BID_CREDIT", quantite: "2", price: "1" }).success).toBe(false);
  });

  it("refuse tout autre champ inconnu, dont un identifiant d'utilisateur (ENF-06)", () => {
    expect(ajoutPanierSchema.safeParse({ produit: "BID_CREDIT", userId: "autre" }).success).toBe(false);
    expect(retraitPanierSchema.safeParse({ produit: "BID_CREDIT", cartId: "autre" }).success).toBe(false);
  });
});

describe("L2-A5 : quantités du panier", () => {
  it("accepte une quantité entière de 1 à 100, et 1 par défaut à l'ajout", () => {
    expect(ajoutPanierSchema.parse({ produit: "BID_CREDIT" }).quantite).toBe(1);
    expect(ajoutPanierSchema.parse({ produit: "BID_CREDIT", quantite: "3" }).quantite).toBe(3);
    expect(modificationPanierSchema.parse({ produit: "BID_CREDIT", quantite: "100" }).quantite).toBe(100);
  });

  it("refuse 0, un négatif, un décimal, du texte, plus de 100 et une valeur répétée", () => {
    for (const quantite of ["0", "-1", "1.5", "1,5", "2x", "", "101", "999999", ["1", "2"]]) {
      expect(modificationPanierSchema.safeParse({ produit: "BID_CREDIT", quantite }).success).toBe(false);
      expect(ajoutPanierSchema.safeParse({ produit: "BID_CREDIT", quantite }).success).toBe(false);
    }
  });

  it("exige une quantité pour une modification", () => {
    expect(modificationPanierSchema.safeParse({ produit: "BID_CREDIT" }).success).toBe(false);
  });

  it("limite l'abonnement Pro à une seule unité", () => {
    expect(ajoutPanierSchema.safeParse({ produit: "PRO_MONTHLY" }).success).toBe(true);
    expect(ajoutPanierSchema.safeParse({ produit: "PRO_MONTHLY", quantite: "2" }).success).toBe(false);
    expect(modificationPanierSchema.safeParse({ produit: "PRO_MONTHLY", quantite: "2" }).success).toBe(false);
  });

  it("refuse un code de produit mal formé", () => {
    for (const produit of ["", "bid_credit", "BID CREDIT", "A".repeat(65)]) {
      expect(retraitPanierSchema.safeParse({ produit }).success).toBe(false);
    }
  });
});

describe("formDataVersObjet", () => {
  it("garde tous les champs envoyés, pour que z.strictObject puisse refuser un price", () => {
    const formData = new FormData();
    formData.set("produit", "BID_CREDIT");
    formData.set("price", "1");
    expect(formDataVersObjet(formData)).toEqual({ produit: "BID_CREDIT", price: "1" });
    expect(ajoutPanierSchema.safeParse(formDataVersObjet(formData)).success).toBe(false);
  });

  it("transforme un champ répété en tableau et ignore les champs internes de Next.js", () => {
    const formData = new FormData();
    formData.append("quantite", "1");
    formData.append("quantite", "2");
    formData.set("$ACTION_ID_abc", "");
    expect(formDataVersObjet(formData)).toEqual({ quantite: ["1", "2"] });
  });
});
