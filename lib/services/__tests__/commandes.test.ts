import { describe, expect, it } from "vitest";
import {
  validerPaiementStripe,
  validerTransitionPaid,
  validerSessionCommande,
  construireCredits,
  CODE_PRODUIT_CREDIT,
} from "../validations-commande";
import type { OrderItem } from "@prisma/client";

/**
 * Crée un OrderItem fictif pour les tests.
 */
function creerItem(overrides: Partial<OrderItem> = {}): OrderItem {
  return {
    id: "item-1",
    orderId: "order-1",
    productCodeSnapshot: CODE_PRODUIT_CREDIT,
    productNameSnapshot: "Crédit de soumission",
    unitPriceCents: 500,
    quantity: 5,
    subtotalCents: 2500,
    gstCents: 125,
    qstCents: 249,
    totalCents: 2874,
    ...overrides,
  };
}

describe("B5 : validerPaiementStripe", () => {
  it("accepte un paiement valide (paid, cad, montant exact)", () => {
    const result = validerPaiementStripe(
      { payment_status: "paid", currency: "cad", amount_total: 575 },
      575
    );
    expect(result).toBeNull();
  });

  it("refuse si payment_status !== paid", () => {
    const result = validerPaiementStripe(
      { payment_status: "unpaid", currency: "cad", amount_total: 575 },
      575
    );
    expect(result).toContain("unpaid");
  });

  it("refuse si currency !== cad", () => {
    const result = validerPaiementStripe(
      { payment_status: "paid", currency: "usd", amount_total: 575 },
      575
    );
    expect(result).toContain("usd");
  });

  it("refuse si currency est null", () => {
    const result = validerPaiementStripe(
      { payment_status: "paid", currency: null, amount_total: 575 },
      575
    );
    expect(result).toContain("null");
  });

  it("refuse si amount_total ne correspond pas", () => {
    const result = validerPaiementStripe(
      { payment_status: "paid", currency: "cad", amount_total: 999 },
      575
    );
    expect(result).toContain("999");
    expect(result).toContain("575");
  });

  it("accepte currency en majuscules (CAD)", () => {
    const result = validerPaiementStripe(
      { payment_status: "paid", currency: "CAD", amount_total: 575 },
      575
    );
    expect(result).toBeNull();
  });
});

describe("B5 : validerTransitionPaid", () => {
  it('retourne "ok" si status est PENDING', () => {
    expect(validerTransitionPaid("PENDING")).toBe("ok");
  });

  it('retourne "skip" si status est déjà PAID (idempotent)', () => {
    expect(validerTransitionPaid("PAID")).toBe("skip");
  });

  it("refuse CANCELED → PAID avec un motif", () => {
    const result = validerTransitionPaid("CANCELED");
    expect(result).not.toBe("ok");
    expect(result).not.toBe("skip");
    expect(result).toContain("CANCELED");
  });

  it("refuse REFUNDED → PAID avec un motif", () => {
    const result = validerTransitionPaid("REFUNDED");
    expect(result).not.toBe("ok");
    expect(result).not.toBe("skip");
    expect(result).toContain("REFUNDED");
  });
});

describe("B5 : construireCredits", () => {
  it("CA-06 : un item BID_CREDIT × 1 (code réel du seed) donne exactement 1 crédit", () => {
    const item = creerItem({ productCodeSnapshot: "BID_CREDIT", quantity: 1 });
    const credits = construireCredits("contractor-1", [item]);

    expect(credits).toHaveLength(1);
    expect(credits[0]).toEqual({
      contractorId: "contractor-1",
      orderItemId: "item-1",
      source: "UNIT_PURCHASE",
      status: "AVAILABLE",
    });
  });

  it("crée 1 crédit par quantité pour un item BID_CREDIT", () => {
    const item = creerItem({ quantity: 3 });
    const credits = construireCredits("contractor-1", [item]);

    expect(credits).toHaveLength(3);
    for (const c of credits) {
      expect(c.contractorId).toBe("contractor-1");
      expect(c.orderItemId).toBe("item-1");
      expect(c.source).toBe("UNIT_PURCHASE");
      expect(c.status).toBe("AVAILABLE");
    }
  });

  it("ignore les items dont le code n'est pas BID_CREDIT", () => {
    const item = creerItem({
      productCodeSnapshot: "PRO_MONTHLY",
      quantity: 1,
    });
    const credits = construireCredits("contractor-1", [item]);

    expect(credits).toHaveLength(0);
  });

  it("gère plusieurs items avec des types mixtes", () => {
    const creditItem = creerItem({ id: "item-credit", quantity: 2 });
    const proItem = creerItem({
      id: "item-pro",
      productCodeSnapshot: "PRO_MONTHLY",
      quantity: 1,
    });
    const credits = construireCredits("contractor-1", [creditItem, proItem]);

    expect(credits).toHaveLength(2);
    expect(credits.every((c) => c.orderItemId === "item-credit")).toBe(true);
  });

  it("retourne un tableau vide si aucun item", () => {
    const credits = construireCredits("contractor-1", []);
    expect(credits).toHaveLength(0);
  });
});

describe("B5 : validerSessionCommande", () => {
  it("accepte si les session IDs correspondent", () => {
    const result = validerSessionCommande("cs_test_abc123", "cs_test_abc123");
    expect(result).toBeNull();
  });

  it("refuse si les session IDs ne correspondent pas", () => {
    const result = validerSessionCommande("cs_test_abc123", "cs_test_xyz789");
    expect(result).not.toBeNull();
    expect(result).toContain("incohérente");
  });

  it("refuse si la commande n'a pas de session ID (null)", () => {
    const result = validerSessionCommande(null, "cs_test_abc123");
    expect(result).not.toBeNull();
    expect(result).toContain("incohérente");
  });
});
