import { z } from "zod";

export const filtresProjetsSchema = z.strictObject({
  region: z.string().trim().min(1, "La région est requise.").max(100, "La région est trop longue.").optional(),
});

export const projetIdSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/, "Identifiant de projet invalide.");
