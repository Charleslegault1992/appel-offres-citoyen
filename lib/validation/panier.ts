import { z } from "zod";

export const ajoutPanierSchema = z.strictObject({
  productId: z.string().trim().min(1, "Le produit est obligatoire."),
  quantite: z.number()
    .int("La quantité doit être entière.")
    .min(1, "La quantité minimale est de 1.")
    .max(100, "La quantité maximale est de 100."),
});