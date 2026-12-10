import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { env } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { verifierEvenement } from "@/lib/services/signature-webhook";
import { traiterEvenement } from "@/lib/services/webhooks";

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

  // Enregistrement dans WebhookEvent et traitement dans une seule transaction (RM-06, ENF-07).
  // Doublon → « déjà traité » et 200. Une autre erreur n'est pas attrapée : 500 voulu,
  // et Stripe renverra l'événement.
  const resultat = await traiterEvenement(prisma, evenement);
  console.log(`Webhook ${evenement.type} ${evenement.id} : ${resultat}`);

  return NextResponse.json({ recu: true, resultat });
}
