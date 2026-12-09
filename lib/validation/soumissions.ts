import { z } from "zod";
import { montantEnCentsSchema } from "./montants";
import { projetIdSchema } from "./projets";

export const soumissionSchema = z
  .strictObject({
    projectId: projetIdSchema,
    montant: montantEnCentsSchema,
    availability: z.string().trim().min(1, "La disponibilité est obligatoire."),
    conditions: z.string().trim().optional(),
  })
  .transform(({ montant, ...soumission }) => ({
    ...soumission,
    amountCents: montant,
  }));
