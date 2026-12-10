"use server";

import { revalidatePath } from "next/cache";
import { AttributionError, attribuerProjet } from "@/lib/services/attribution";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import { attributionSchema } from "@/lib/validation/attribution";
import { fermerProjet } from "@/lib/services/projet";
import { projetIdSchema } from "@/lib/validation/projets";

export type EtatAttribution = { erreur: string } | null;

/**
 * US-09 : le citoyen propriétaire choisit une offre (RM-09, CA-11).
 *
 * ENF-06 : le citoyen vient de la session Clerk, jamais du formulaire. Le service vérifie
 * ensuite qu'il est bien le propriétaire du projet, dans la transaction.
 */
export async function attribuerOffreAction(
  _etatPrecedent: EtatAttribution,
  formData: FormData,
): Promise<EtatAttribution> {
  const utilisateur = await obtenirUtilisateurCourant();
  if (!utilisateur || utilisateur.role !== "CITIZEN") {
    return {
      erreur: "Seul le citoyen qui a publié ce projet peut l'attribuer.",
    };
  }

  const resultat = attributionSchema.safeParse({
    projectId: formData.get("projectId"),
    bidId: formData.get("bidId"),
  });
  if (!resultat.success) {
    return {
      erreur:
        "La demande d'attribution est invalide. Rechargez la page et réessayez.",
    };
  }

  try {
    await attribuerProjet({ citizenId: utilisateur.id, ...resultat.data });
  } catch (erreur) {
    // Erreur métier prévue : son message est fait pour le citoyen (A4).
    if (erreur instanceof AttributionError) return { erreur: erreur.message };
    // Erreur imprévue : on ne montre pas les détails techniques.
    throw erreur;
  }

  // Le projet n'est plus OPEN : la page du citoyen et la liste publique doivent se mettre à jour.
  revalidatePath(`/mes-projets/${resultat.data.projectId}`);
  revalidatePath("/projets");
  return null;
}

export async function fermerProjetAction(
  _etatPrecedent: EtatAttribution,
  formData: FormData,
): Promise<EtatAttribution> {
  const utilisateur = await obtenirUtilisateurCourant();

  if (!utilisateur || utilisateur.role !== "CITIZEN") {
    return { erreur: "Accès non autorisé." };
  }

  const id = projetIdSchema.safeParse(formData.get("projectId"));

  if (!id.success) {
    return { erreur: "Projet invalide." };
  }

  try {
    const ferme = await fermerProjet(utilisateur.id, id.data);

    if (!ferme) {
      return {
        erreur: "Ce projet ne peut pas être fermé.",
      };
    }
  } catch (erreur) {
    console.error(erreur);

    return {
      erreur: "Impossible de fermer le projet.",
    };
  }

  revalidatePath("/compte");
  revalidatePath("/projets");
  revalidatePath(`/projets/${id.data}`);
  revalidatePath(`/mes-projets/${id.data}`);

  return null;
}
