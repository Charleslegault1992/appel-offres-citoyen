import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { env } from "@/lib/env";
import { verifierEvenement } from "@/lib/services/signature-webhook";

/**
 * POST /api/webhooks/stripe — seule preuve d'un paiement (RM-05, UC-08).
 * Route publique : la signature Stripe est vérifiée avant toute lecture
 * ou écriture dans la base. Signature absente ou invalide → 400.
 */
export async function POST(request: Request) {
  // Corps brut : surtout pas request.json(), la signature porte sur les octets exacts.
  const corps = await request.text();
  const signature = request.headers.get("stripe-signature");

  const verification = verifierEvenement(stripe, corps, signature, env.STRIPE_WEBHOOK_SECRET);
  if (!verification.ok) {
    // Message vague : on n'aide pas un attaquant à comprendre pourquoi c'est refusé.
    return NextResponse.json({ error: "Requête refusée." }, { status: 400 });
  }

  const { evenement } = verification;

  // L3-B4 : enregistrer l'événement dans WebhookEvent et le traiter dans une transaction.
  // Pour l'instant, aucun type n'est traité : l'événement est ignoré, et la réponse 200
  // évite que Stripe le renvoie.
  console.log(`Webhook ${evenement.type} ${evenement.id} : ignoré`);

  return NextResponse.json({ recu: true });
}
