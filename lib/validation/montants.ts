import { z } from "zod";

// RM-04 : convertir les dollars en cents entiers.
export const montantEnCentsSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{1,8}([.,][0-9]{1,2})?$/, "Montant invalide.")
  .transform((valeur) => {
    const [dollars, cents = ""] = valeur.replace(",", ".").split(".");

    return Number(dollars) * 100 + Number(cents.padEnd(2, "0"));
  })
  .pipe(
    z
      .number()
      .int("Le montant doit être exprimé en cents entiers.")
      .min(1, "Le montant doit être supérieur à zéro.")
      .max(2147483647, "Le montant est trop élevé."),
  );
