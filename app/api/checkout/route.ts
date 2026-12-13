import { NextResponse } from "next/server";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import { creerSessionCheckout } from "@/lib/services/checkout";
import {
  PanierError,
  creerCommandeDepuisPanier,
  viderLignesCommandees,
} from "@/lib/services/panier";

/**
 * POST /api/checkout — transforme le panier en commande PENDING, puis redirige vers Stripe.
 * L2-A5 : le navigateur n'envoie rien ; le panier est lu en base pour l'utilisateur de la session.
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

  let commande;
  try {
    commande = await creerCommandeDepuisPanier(user.id);
  } catch (erreur) {
    if (erreur instanceof PanierError) {
      return NextResponse.json({ error: erreur.message }, { status: 400 });
    }
    throw erreur;
  }

  const origin = new URL(request.url).origin;
  const url = await creerSessionCheckout(commande.order, user.email, origin);

  // Le panier n'est vidé qu'une fois la session Stripe créée : si Stripe échoue, l'entrepreneur le garde.
  await viderLignesCommandees(user.id, commande.cartItemIds);

  return NextResponse.json({ url });
}
