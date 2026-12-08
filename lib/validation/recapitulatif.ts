import { z } from "zod";

export const recapitulatifSchema = z.strictObject({
  produit: z.string().regex(/^[A-Z0-9_]{1,64}$/, "Produit invalide."),
  quantite: z.string()
    .regex(/^[1-9][0-9]{0,2}$/, "La quantité doit être un entier positif.")
    .transform(Number)
    .pipe(z.number().int().min(1).max(100))
    .default(1),
}).refine(({ produit, quantite }) => produit !== "PRO_MONTHLY" || quantite === 1, {
  path: ["quantite"],
  message: "Un seul abonnement Pro peut être choisi.",
});
