import { NextResponse } from "next/server";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import { obtenirRecapitulatif } from "@/lib/services/tarifs";
import { creerCommandePending } from "@/lib/services/commandes";
import { creerSessionCheckout } from "@/lib/services/checkout";
import { recapitulatifSchema } from "@/lib/validation/recapitulatif";

/**
 * POST /api/checkout — crée une commande PENDING puis redirige vers Stripe.
 * UC-08 : les prix sont relus depuis la base, jamais du navigateur.
 * RM-01 : entrepreneur connecté requis.
 */
export async function POST(request: Request) {
  const user = await obtenirUtilisateurCourant();
  if (!user) {
    return NextResponse.json(
      { error: "Connexion requise." },
      { status: 401 }
    );
  }
  if (user.role !== "CONTRACTOR") {
    return NextResponse.json(
      { error: "Seul un entrepreneur peut effectuer un achat." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Corps de la requête invalide." },
      { status: 400 }
    );
  }

  const resultat = recapitulatifSchema.safeParse(body);
  if (!resultat.success) {
    return NextResponse.json(
      { error: "Produit ou quantité invalide." },
      { status: 400 }
    );
  }

  if (resultat.data.produit === "PRO_MONTHLY") {
    return NextResponse.json(
      { error: "L'abonnement Pro sera disponible prochainement." },
      { status: 400 }
    );
  }

  const recap = await obtenirRecapitulatif(resultat.data.produit, resultat.data.quantite);
  if (!recap) {
    return NextResponse.json(
      { error: "Produit introuvable." },
      { status: 404 }
    );
  }

  const order = await creerCommandePending(user.id, [
    {
      productCode: recap.produit.code,
      productName: recap.produit.name,
      unitPriceCents: recap.prix.amountCents,
      quantity: recap.quantite,
    },
  ]);

  const origin = new URL(request.url).origin;
  const url = await creerSessionCheckout(order, user.email, origin);

  return NextResponse.json({ url });
}
