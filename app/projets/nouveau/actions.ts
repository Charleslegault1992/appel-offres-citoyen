"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import { creerProjet } from "@/lib/services/projet";
import { validerFormulaireProjet } from "@/lib/validation/projets";
import { photosProjetSchema } from "@/lib/validation/photos";
import { televerserPhotos, supprimerPhotos } from "@/lib/services/photos";
import type { EtatFormulaire } from "./FormulaireProjet";

export async function creerProjetAction(
  _etatPrecedent: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const utilisateur = await obtenirUtilisateurCourant();

  if (!utilisateur || utilisateur.role !== "CITIZEN") {
    return {
      message: "Seul un citoyen connecté peut publier un projet.",
    };
  }

  // Les URL seront générées par Vercel Blob.
  formData.delete("images");

  const resultat = validerFormulaireProjet(formData);

  if (!resultat.success) {
    return {
      erreurs: z.flattenError(resultat.error).fieldErrors,
    };
  }

  const fichiers = formData
    .getAll("photos")
    .filter(
      (photo) =>
        !(photo instanceof File && photo.name === "" && photo.size === 0),
    );

  const photos = photosProjetSchema.safeParse(fichiers);

  if (!photos.success) {
    return {
      erreurs: {
        images: photos.error.issues.map((erreur) => erreur.message),
      },
    };
  }

  let urls: string[] = [];

  try {
    urls = await televerserPhotos(photos.data);
  } catch (erreur) {
    console.error(erreur);

    return {
      erreurs: {
        images: ["Impossible de téléverser les photos. Vérifiez leur format."],
      },
    };
  }

  let projetId: string;

  try {
    const projet = await creerProjet(utilisateur.id, {
      ...resultat.data,
      images: urls,
    });

    projetId = projet.id;
  } catch (erreur) {
    try {
      await supprimerPhotos(urls);
    } catch (erreurNettoyage) {
      console.error(erreurNettoyage);
    }

    console.error(erreur);

    return {
      message: "Impossible de publier le projet. Réessayez.",
    };
  }

  revalidatePath("/projets");
  revalidatePath("/compte");

  redirect(`/projets/${projetId}`);
}
