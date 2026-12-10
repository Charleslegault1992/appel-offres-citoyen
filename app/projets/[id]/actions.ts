"use server";

import { revalidatePath } from "next/cache";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import { SoumissionError, deposerSoumission } from "@/lib/services/soumissions";
import { soumissionSchema } from "@/lib/validation/soumissions";

export type ChampSoumission = "montant" | "availability" | "conditions";

export type EtatSoumission =
  | { succes: true }
  | {
      succes: false;
      erreur?: string;
      champs?: Partial<Record<ChampSoumission, string[]>>;
      // React vide le formulaire après l'envoi : on renvoie ce qui a été saisi pour le réafficher.
      valeurs: Record<ChampSoumission, string>;
    }
  | null;

/**
 * US-07 : l'entrepreneur dépose une offre sur un projet (CA-09, CA-10, CA-15).
 *
 * ENF-06 : l'entrepreneur vient de la session Clerk, jamais du formulaire. `strictObject`
 * refuse d'ailleurs un `contractorId` envoyé par le navigateur. Le service vérifie ensuite,
 * dans la transaction, RM-01, RM-02, RM-03, RM-10 et RM-13 avant de consommer un crédit.
 */
export async function deposerSoumissionAction(
  _etatPrecedent: EtatSoumission,
  formData: FormData,
): Promise<EtatSoumission> {
  const texte = (nom: string) => {
    const valeur = formData.get(nom);
    return typeof valeur === "string" ? valeur : "";
  };
  const valeurs = { montant: texte("montant"), availability: texte("availability"), conditions: texte("conditions") };

  const utilisateur = await obtenirUtilisateurCourant();
  if (!utilisateur || utilisateur.role !== "CONTRACTOR") {
    return { succes: false, erreur: "Seul un entrepreneur connecté peut déposer une offre.", valeurs };
  }

  // A3 : un champ absent devient "" pour recevoir un message en français ; Zod valide tout.
  const resultat = soumissionSchema.safeParse({
    projectId: texte("projectId"),
    montant: valeurs.montant,
    availability: valeurs.availability,
    conditions: valeurs.conditions || undefined,
  });
  if (!resultat.success) {
    // Chaque problème indique le champ en cause (path[0]) : on regroupe les messages par champ.
    const erreursDe = (champ: string) =>
      resultat.error.issues.filter((probleme) => probleme.path[0] === champ).map((probleme) => probleme.message);
    return {
      succes: false,
      erreur: erreursDe("projectId").length ? "Ce projet est invalide. Rechargez la page et réessayez." : undefined,
      champs: {
        montant: erreursDe("montant"),
        availability: erreursDe("availability"),
        conditions: erreursDe("conditions"),
      },
      valeurs,
    };
  }

  try {
    // Protection contre l'assignation de masse : seul resultat.data est transmis.
    await deposerSoumission({ contractorId: utilisateur.id, ...resultat.data });
  } catch (erreur) {
    // Erreur métier prévue (budget dépassé, déjà soumis, aucun crédit...) : message fait pour l'entrepreneur (A4).
    if (erreur instanceof SoumissionError) return { succes: false, erreur: erreur.message, valeurs };
    // Erreur imprévue : on ne montre pas les détails techniques.
    throw erreur;
  }

  // Le nombre d'offres change sur la fiche du projet, et le citoyen voit une nouvelle offre.
  revalidatePath(`/projets/${resultat.data.projectId}`);
  revalidatePath(`/mes-projets/${resultat.data.projectId}`);
  return { succes: true };
}
