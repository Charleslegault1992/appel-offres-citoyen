"use server";

import { revalidatePath } from "next/cache";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import { ProfilError, enregistrerProfil } from "@/lib/services/profil";
import { profilEntrepreneurSchema } from "@/lib/validation/profil";

export type ChampProfil = "rbqNumber" | "specialty";

export type EtatProfil =
  | { succes: true }
  | {
      succes: false;
      erreur?: string;
      champs?: Partial<Record<ChampProfil, string[]>>;
      // React vide le formulaire après l'envoi : on renvoie ce qui a été saisi pour le réafficher.
      valeurs: Record<ChampProfil, string>;
    }
  | null;

/**
 * US-05 : l'entrepreneur envoie son numéro RBQ et sa spécialité.
 *
 * ENF-06 : l'utilisateur vient de la session Clerk, jamais du formulaire. `strictObject`
 * refuse un `status` ou un `userId` envoyé par le navigateur (assignation de masse, A3).
 */
export async function enregistrerProfilAction(
  _etatPrecedent: EtatProfil,
  formData: FormData,
): Promise<EtatProfil> {
  const texte = (nom: string) => {
    const valeur = formData.get(nom);
    return typeof valeur === "string" ? valeur : "";
  };
  const valeurs = { rbqNumber: texte("rbqNumber"), specialty: texte("specialty") };

  const utilisateur = await obtenirUtilisateurCourant();
  if (!utilisateur || utilisateur.role !== "CONTRACTOR") {
    return { succes: false, erreur: "Seul un entrepreneur connecté peut remplir un profil RBQ.", valeurs };
  }

  const resultat = profilEntrepreneurSchema.safeParse(valeurs);
  if (!resultat.success) {
    // Chaque problème indique le champ en cause (path[0]) : on regroupe les messages par champ.
    const erreursDe = (champ: ChampProfil) =>
      resultat.error.issues.filter((probleme) => probleme.path[0] === champ).map((probleme) => probleme.message);
    return {
      succes: false,
      champs: { rbqNumber: erreursDe("rbqNumber"), specialty: erreursDe("specialty") },
      valeurs,
    };
  }

  try {
    // Protection contre l'assignation de masse : seul resultat.data est transmis.
    await enregistrerProfil({ utilisateur, ...resultat.data });
  } catch (erreur) {
    // Erreur métier prévue (RBQ déjà pris, profil déjà vérifié) : message fait pour l'entrepreneur.
    if (erreur instanceof ProfilError) return { succes: false, erreur: erreur.message, valeurs };
    // Erreur imprévue : on ne montre pas les détails techniques.
    throw erreur;
  }

  revalidatePath("/profil");
  return { succes: true };
}
