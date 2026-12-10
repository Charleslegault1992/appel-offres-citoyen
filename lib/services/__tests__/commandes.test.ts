import { describe, expect, it } from "vitest";
import {
  validerPaiementStripe,
  validerTransitionPaid,
  validerSessionCommande,
  construireCredits,
} from "../validations-commande";
import type { OrderItem } from "@prisma/client";

/**
 * Crée un OrderItem fictif pour les tests.
 */
function creerItem(overrides: Partial<OrderItem> = {}): OrderItem {
  return {
    id: "item-1",
    orderId: "order-1",
    productCodeSnapshot: "CREDIT_BID",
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
    expect(() =>
      validerPaiementStripe(
        { payment_status: "paid", currency: "cad", amount_total: 575 },
        575
      )
    ).not.toThrow();
  });

  it("refuse si payment_status !== paid", () => {
    expect(() =>
      validerPaiementStripe(
        { payment_status: "unpaid", currency: "cad", amount_total: 575 },
        575
      )
    ).toThrow('Payment non complété : status "unpaid"');
  });

  it("refuse si currency !== cad", () => {
    expect(() =>
      validerPaiementStripe(
        { payment_status: "paid", currency: "usd", amount_total: 575 },
        575
      )
    ).toThrow('Devise invalide : "usd"');
  });

  it("refuse si currency est null", () => {
    expect(() =>
      validerPaiementStripe(
        { payment_status: "paid", currency: null, amount_total: 575 },
        575
      )
    ).toThrow('Devise invalide : "null"');
  });

  it("refuse si amount_total ne correspond pas", () => {
    expect(() =>
      validerPaiementStripe(
        { payment_status: "paid", currency: "cad", amount_total: 999 },
        575
      )
    ).toThrow("Montant incohérent : Stripe 999 vs commande 575");
  });

  it("accepte currency en majuscules (CAD)", () => {
    expect(() =>
      validerPaiementStripe(
        { payment_status: "paid", currency: "CAD", amount_total: 575 },
        575
      )
    ).not.toThrow();
  });
});

describe("B5 : validerTransitionPaid", () => {
  it('retourne "ok" si status est PENDING', () => {
    expect(validerTransitionPaid("PENDING")).toBe("ok");
  });

  it('retourne "skip" si status est déjà PAID (idempotent)', () => {
    expect(validerTransitionPaid("PAID")).toBe("skip");
  });

  it("refuse CANCELED → PAID", () => {
    expect(() => validerTransitionPaid("CANCELED")).toThrow(
      "Transition invalide : CANCELED → PAID"
    );
  });

  it("refuse REFUNDED → PAID", () => {
    expect(() => validerTransitionPaid("REFUNDED")).toThrow(
      "Transition invalide : REFUNDED → PAID"
    );
  });
});

describe("B5 : construireCredits", () => {
  it("crée 1 crédit par quantité pour un item CREDIT_", () => {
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

  it("ignore les items qui ne commencent pas par CREDIT_", () => {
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
    expect(() =>
      validerSessionCommande("cs_test_abc123", "cs_test_abc123")
    ).not.toThrow();
  });

  it("refuse si les session IDs ne correspondent pas", () => {
    expect(() =>
      validerSessionCommande("cs_test_abc123", "cs_test_xyz789")
    ).toThrow("Session Stripe incohérente");
  });

  it("refuse si la commande n'a pas de session ID (null)", () => {
    expect(() =>
      validerSessionCommande(null, "cs_test_abc123")
    ).toThrow("Session Stripe incohérente");
  });
});
