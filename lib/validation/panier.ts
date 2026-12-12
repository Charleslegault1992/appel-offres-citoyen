import { z } from "zod";

/** L2-A5 : une ligne de panier contient au plus 100 crédits (« maximum raisonnable »). */
export const QUANTITE_MAX_PANIER = 100;

const produit = z.string().regex(/^[A-Z0-9_]{1,64}$/, "Produit invalide.");

const quantite = z.string()
  .regex(/^[1-9][0-9]{0,2}$/, "La quantité doit être un entier positif.")
  .transform(Number)
  .pipe(z.number().int().min(1).max(QUANTITE_MAX_PANIER, `La quantité maximale est ${QUANTITE_MAX_PANIER}.`));

const unSeulPro = ({ produit, quantite }: { produit: string; quantite: number }) =>
  produit !== "PRO_MONTHLY" || quantite === 1;
const messageUnSeulPro = { path: ["quantite"], message: "Un seul abonnement Pro peut être choisi." };

/**
 * L2-A6 : le panier reçoit le code du produit et la quantité, jamais le prix.
 * z.strictObject refuse tout champ inconnu, donc un champ `price` envoyé par le navigateur.
 */
export const ajoutPanierSchema = z.strictObject({
  produit,
  quantite: quantite.default(1),
}).refine(unSeulPro, messageUnSeulPro);

export const modificationPanierSchema = z.strictObject({
  produit,
  quantite,
}).refine(unSeulPro, messageUnSeulPro);

export const retraitPanierSchema = z.strictObject({ produit });

/**
 * Transforme un FormData en objet pour Zod, sans perdre de champ :
 * un champ répété devient un tableau (refusé par le schéma), un fichier reste un fichier.
 * Les champs internes de Next.js (`$ACTION_…`) sont ignorés.
 */
export function formDataVersObjet(formData: FormData): Record<string, unknown> {
  const objet: Record<string, unknown> = {};
  for (const cle of new Set(formData.keys())) {
    if (cle.startsWith("$ACTION")) continue;
    const valeurs = formData.getAll(cle);
    objet[cle] = valeurs.length === 1 ? valeurs[0] : valeurs;
  }
  return objet;
}
