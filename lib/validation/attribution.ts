import { z } from "zod";
import { projetIdSchema } from "./projets";

export const offreIdSchema = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{1,128}$/, "Identifiant d'offre invalide.");

/**
 * US-09 : données envoyées par le bouton « Attribuer ».
 * Le citoyen n'est jamais dans le formulaire : la Server Action le lit dans la session Clerk (ENF-06).
 */
export const attributionSchema = z.strictObject({
  projectId: projetIdSchema,
  bidId: offreIdSchema,
});
