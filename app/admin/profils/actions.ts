"use server";

import { revalidatePath } from "next/cache";
import { AdminError, deciderProfil, obtenirAdmin } from "@/lib/services/admin";
import { MESSAGE_REFUS_ADMIN } from "@/lib/services/regles-admin";
import { decisionProfilSchema } from "@/lib/validation/admin";

export type EtatDecision = { erreur: string } | null;

/**
 * L2-A8 (RM-01, US-05) : un administrateur vérifie ou refuse un profil RBQ.
 *
 * Critère A7, ENF-06 : une Server Action est une route POST que n'importe qui peut appeler,
 * même sans passer par la page. Le rôle est donc revérifié ici, dans la base.
 */
export async function deciderProfilAction(_etatPrecedent: EtatDecision, formData: FormData): Promise<EtatDecision> {
  const admin = await obtenirAdmin();
  if (!admin) return { erreur: MESSAGE_REFUS_ADMIN };

  const resultat = decisionProfilSchema.safeParse({
    profileId: formData.get("profileId"),
    rbqNumber: formData.get("rbqNumber"),
    decision: formData.get("decision"),
  });
  if (!resultat.success) {
    return { erreur: "La décision est invalide. Rechargez la page et réessayez." };
  }

  try {
    await deciderProfil(resultat.data);
  } catch (erreur) {
    if (erreur instanceof AdminError) return { erreur: erreur.message };
    // Erreur imprévue : on ne montre pas les détails techniques.
    throw erreur;
  }

  revalidatePath("/admin/profils");
  return null;
}
