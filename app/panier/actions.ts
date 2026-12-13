"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import {
  PanierError,
  ajouterAuPanier,
  modifierQuantite,
  retirerDuPanier,
} from "@/lib/services/panier";
import {
  ajoutPanierSchema,
  formDataVersObjet,
  modificationPanierSchema,
  retraitPanierSchema,
} from "@/lib/validation/panier";

export type EtatPanier = { erreur: string } | null;

/**
 * ENF-06 : l'utilisateur vient de la session Clerk, jamais du formulaire,
 * et seul un entrepreneur a un panier (rôle vérifié côté serveur).
 */
async function entrepreneurCourant() {
  const utilisateur = await obtenirUtilisateurCourant();
  if (!utilisateur || utilisateur.role !== "CONTRACTOR") return null;
  return utilisateur;
}

/** Exécute l'opération et transforme une erreur métier prévue en message pour l'entrepreneur. */
async function executer(operation: () => Promise<void>): Promise<EtatPanier> {
  try {
    await operation();
  } catch (erreur) {
    if (erreur instanceof PanierError) return { erreur: erreur.message };
    throw erreur;
  }
  revalidatePath("/panier");
  return null;
}

/** L2-A5 : ajoute un produit au panier (depuis /tarifs ou /catalogue), puis ouvre le panier. */
export async function ajouterAuPanierAction(
  _etatPrecedent: EtatPanier,
  formData: FormData,
): Promise<EtatPanier> {
  const utilisateur = await entrepreneurCourant();
  if (!utilisateur) return { erreur: "Seul un entrepreneur connecté peut remplir un panier." };

  // L2-A6 : z.strictObject refuse un champ `price` ou tout autre champ inconnu.
  const resultat = ajoutPanierSchema.safeParse(formDataVersObjet(formData));
  if (!resultat.success) return { erreur: resultat.error.issues[0]?.message ?? "Demande invalide." };

  const { produit, quantite } = resultat.data;
  const etat = await executer(() => ajouterAuPanier(utilisateur.id, produit, quantite));
  if (etat) return etat;
  redirect("/panier");
}

/** L2-A5 : remplace la quantité d'une ligne du panier. */
export async function modifierQuantiteAction(
  _etatPrecedent: EtatPanier,
  formData: FormData,
): Promise<EtatPanier> {
  const utilisateur = await entrepreneurCourant();
  if (!utilisateur) return { erreur: "Seul un entrepreneur connecté peut modifier un panier." };

  const resultat = modificationPanierSchema.safeParse(formDataVersObjet(formData));
  if (!resultat.success) return { erreur: resultat.error.issues[0]?.message ?? "Quantité invalide." };

  const { produit, quantite } = resultat.data;
  return executer(() => modifierQuantite(utilisateur.id, produit, quantite));
}

/** L2-A5 : retire une ligne du panier. */
export async function retirerDuPanierAction(
  _etatPrecedent: EtatPanier,
  formData: FormData,
): Promise<EtatPanier> {
  const utilisateur = await entrepreneurCourant();
  if (!utilisateur) return { erreur: "Seul un entrepreneur connecté peut modifier un panier." };

  const resultat = retraitPanierSchema.safeParse(formDataVersObjet(formData));
  if (!resultat.success) return { erreur: "Demande invalide." };

  return executer(() => retirerDuPanier(utilisateur.id, resultat.data.produit));
}
