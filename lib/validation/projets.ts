import { z } from "zod";
import { montantEnCentsSchema } from "./montants";

export const filtresProjetsSchema = z.strictObject({
  region: z
    .string()
    .trim()
    .min(1, "La région est requise.")
    .max(100, "La région est trop longue.")
    .optional(),
});

export const projetIdSchema = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{1,128}$/, "Identifiant de projet invalide.");

export const creationProjetSchema = z
  .strictObject({
    title: z.string().trim().min(1, "Le titre est obligatoire."),
    description: z.string().trim().min(1, "La description est obligatoire."),
    region: z.string().trim().min(1, "La région est obligatoire."),
    budget: montantEnCentsSchema,
    images: z
      .array(
        z.url({
          protocol: /^https$/,
          message: "L'adresse de la photo doit être une URL HTTPS valide.",
        }),
      )
      .max(3, "Un maximum de 3 photos est autorisé.")
      .default([]),
  })
  .transform(({ budget, ...projet }) => ({
    ...projet,
    budgetCents: budget,
  }));

export function validerFormulaireProjet(formData: FormData) {
  const donnees: unknown = {
    title: formData.get("title"),
    description: formData.get("description"),
    region: formData.get("region"),
    budget: formData.get("budget"),
    images: formData.getAll("images").filter((image) => image !== ""),
  };

  return creationProjetSchema.safeParse(donnees);
}
