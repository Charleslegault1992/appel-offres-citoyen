import { z } from "zod";

export const profilEntrepreneurSchema = z.strictObject({
  rbqNumber: z.string().trim()
    .regex(/^[0-9]{4}-[0-9]{4}-[0-9]{2}$/, "Le numéro RBQ est invalide."),
  specialty: z.string().trim()
    .min(1, "La spécialité est obligatoire."),
});