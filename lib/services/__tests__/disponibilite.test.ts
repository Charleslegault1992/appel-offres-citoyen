import { describe, expect, it } from "vitest";
import { disponibiliteProduit } from "../disponibilite";

const prixActif = [{ amountCents: 500 }];

describe("L2-A5 : disponibiliteProduit", () => {
  it("un crédit avec un prix actif est disponible, sans stock limité, jusqu'à 100 par commande", () => {
    const d = disponibiliteProduit({ type: "CREDIT_UNIT", prices: prixActif });
    expect(d.ajoutPermis).toBe(true);
    expect(d.message).toBe("Disponible : aucun stock limité, jusqu'à 100 par commande.");
  });

  it("le Pro est bientôt offert et ne peut pas être ajouté au panier", () => {
    const d = disponibiliteProduit({ type: "SUBSCRIPTION", prices: [{ amountCents: 2999 }] });
    expect(d.ajoutPermis).toBe(false);
    expect(d.message).toBe("Bientôt offert : le paiement en ligne n'est pas encore activé.");
  });

  it("un produit sans prix actif est indisponible", () => {
    const d = disponibiliteProduit({ type: "CREDIT_UNIT", prices: [] });
    expect(d.ajoutPermis).toBe(false);
    expect(d.message).toBe("Indisponible pour le moment.");
  });
});
