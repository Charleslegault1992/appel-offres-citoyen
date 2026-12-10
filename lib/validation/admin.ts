import { z } from "zod";
import { profilEntrepreneurSchema } from "./profil";

/**
 * L2-A8 (RM-01, US-05) : décision d'un administrateur sur un profil RBQ en attente.
 *
 * - L'administrateur n'est jamais dans le formulaire : la Server Action le lit dans la session (ENF-06).
 * - `decision` ne contient pas le statut lui-même : le serveur traduit VERIFIER en VERIFIED.
 * - `rbqNumber` est le numéro affiché à l'administrateur. Le service ne vérifie le profil que si ce
 *   numéro est encore le bon : si l'entrepreneur l'a changé entre-temps, rien n'est modifié.
 * - `strictObject` refuse un champ en trop, comme un `status` ou un `verifiedAt` envoyé par le navigateur.
 */
export const decisionProfilSchema = z.strictObject({
  profileId: z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/, "Identifiant de profil invalide."),
  rbqNumber: profilEntrepreneurSchema.shape.rbqNumber,
  decision: z.enum(["VERIFIER", "REFUSER"], { message: "Décision invalide." }),
});

export type DecisionProfil = z.infer<typeof decisionProfilSchema>;
