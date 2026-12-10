import type Stripe from "stripe";

export type VerificationWebhook =
  | { ok: true; evenement: Stripe.Event }
  | { ok: false };

/**
 * Vérifie la signature d'un webhook Stripe (RM-05, ENF-01).
 * `corps` doit être le texte brut reçu (`request.text()`) : la signature porte
 * sur les octets exacts, un JSON relu puis réécrit ne correspond plus.
 * Sans `server-only` ni `@/lib/stripe` pour pouvoir être testé avec Vitest.
 */
export function verifierEvenement(
  stripe: Stripe,
  corps: string,
  signature: string | null,
  secret: string
): VerificationWebhook {
  if (!signature) return { ok: false };

  try {
    const evenement = stripe.webhooks.constructEvent(corps, signature, secret);
    return { ok: true, evenement };
  } catch {
    // Signature invalide, autre secret, corps modifié ou horodatage de plus de 5 minutes.
    return { ok: false };
  }
}
