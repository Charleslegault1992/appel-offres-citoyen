"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import { creerProjet } from "@/lib/services/projet";
import { validerFormulaireProjet } from "@/lib/validation/projets";
import type { EtatFormulaire } from "./FormulaireProjet";

export async function creerProjetAction(
  _etatPrecedent: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const utilisateur = await obtenirUtilisateurCourant();

  if (!utilisateur || utilisateur.role !== "CITIZEN") {
    return {
      message: "Seul un citoyen connecté peut publier un projet.",
    };
  }

  const resultat = validerFormulaireProjet(formData);

  if (!resultat.success) {
    return {
      erreurs: z.flattenError(resultat.error).fieldErrors,
    };
  }

  const projet = await creerProjet(utilisateur.id, resultat.data);

  revalidatePath("/projets");
  revalidatePath("/compte");

  redirect(`/projets/${projet.id}`);
}
