import { z } from "zod";

/**
 * Schéma Zod pour la sélection du rôle post-inscription.
 * Accepte uniquement CITIZEN ou CONTRACTOR.
 */
export const choixRoleSchema = z.strictObject({
  role: z.enum(["CITIZEN", "CONTRACTOR"], {
    message: "Rôle invalide. Choisissez CITIZEN ou CONTRACTOR.",
  }),
});
