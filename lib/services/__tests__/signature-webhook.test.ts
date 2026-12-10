import { describe, expect, it } from "vitest";
import Stripe from "stripe";
import { verifierEvenement } from "../signature-webhook";

// Valeurs fictives : aucun appel réseau, la vérification se fait localement.
const stripe = new Stripe("sk_test_fictif");
const SECRET = "whsec_secret_de_test";
const AUTRE_SECRET = "whsec_autre_secret";

// Corps sur plusieurs lignes, comme ceux que Stripe envoie.
const corps = JSON.stringify(
  {
    id: "evt_test_123",
    object: "event",
    type: "checkout.session.completed",
    data: { object: { id: "cs_test_123", metadata: { orderId: "order-1" } } },
  },
  null,
  2
);

function signer(payload: string, secret = SECRET, timestamp?: number): string {
  return stripe.webhooks.generateTestHeaderString({ payload, secret, timestamp });
}

describe("L3-B3 : signature du webhook Stripe (RM-05, UC-08)", () => {
  it("accepte une signature valide et renvoie l'événement", () => {
    const resultat = verifierEvenement(stripe, corps, signer(corps), SECRET);

    expect(resultat.ok).toBe(true);
    if (resultat.ok) {
      expect(resultat.evenement.id).toBe("evt_test_123");
      expect(resultat.evenement.type).toBe("checkout.session.completed");
    }
  });

  it("refuse une requête sans en-tête stripe-signature", () => {
    expect(verifierEvenement(stripe, corps, null, SECRET).ok).toBe(false);
  });

  it("refuse une signature faite avec un autre secret", () => {
    expect(verifierEvenement(stripe, corps, signer(corps, AUTRE_SECRET), SECRET).ok).toBe(false);
  });

  it("refuse un corps modifié d'un seul caractère après la signature", () => {
    const signature = signer(corps);
    const corpsModifie = corps.replace("order-1", "order-2");

    expect(verifierEvenement(stripe, corpsModifie, signature, SECRET).ok).toBe(false);
  });

  it("refuse un événement signé il y a plus de 5 minutes (rejeu)", () => {
    const ilYaDixMinutes = Math.floor(Date.now() / 1000) - 10 * 60;

    expect(verifierEvenement(stripe, corps, signer(corps, SECRET, ilYaDixMinutes), SECRET).ok).toBe(
      false
    );
  });

  it("refuse un corps relu en JSON puis réécrit (il faut request.text())", () => {
    const signature = signer(corps);
    const corpsReecrit = JSON.stringify(JSON.parse(corps));

    expect(corpsReecrit).not.toBe(corps);
    expect(verifierEvenement(stripe, corpsReecrit, signature, SECRET).ok).toBe(false);
  });
});
