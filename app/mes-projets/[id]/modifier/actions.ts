"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import { modifierProjet } from "@/lib/services/projet";
import {
  projetIdSchema,
  validerFormulaireProjet,
} from "@/lib/validation/projets";
import type { EtatFormulaire } from "@/app/projets/nouveau/FormulaireProjet";

export async function modifierProjetAction(
  projectId: string,
  _etatPrecedent: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const utilisateur = await obtenirUtilisateurCourant();

  if (!utilisateur || utilisateur.role !== "CITIZEN") {
    return { message: "Accès non autorisé." };
  }

  const id = projetIdSchema.safeParse(projectId);

  if (!id.success) {
    return { message: "Projet invalide." };
  }

  const resultat = validerFormulaireProjet(formData);

  if (!resultat.success) {
    return {
      erreurs: z.flattenError(resultat.error).fieldErrors,
    };
  }

  try {
    const modification = await modifierProjet(
      utilisateur.id,
      id.data,
      resultat.data,
    );

    if (!modification) {
      return {
        message: "Ce projet ne peut plus être modifié.",
      };
    }
  } catch (erreur) {
    console.error(erreur);
    return {
      message: "Impossible de modifier le projet.",
    };
  }

  revalidatePath("/compte");
  revalidatePath("/projets");
  revalidatePath(`/projets/${id.data}`);
  revalidatePath(`/mes-projets/${id.data}`);

  redirect(`/mes-projets/${id.data}`);
}
