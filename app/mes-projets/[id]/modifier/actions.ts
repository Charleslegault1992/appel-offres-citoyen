"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import { modifierProjet, obtenirProjetModifiable } from "@/lib/services/projet";
import { televerserPhotos, supprimerPhotos } from "@/lib/services/photos";
import {
  projetIdSchema,
  validerFormulaireProjet,
} from "@/lib/validation/projets";
import { photosProjetSchema } from "@/lib/validation/photos";
import type { EtatFormulaire } from "@/app/projets/nouveau/FormulaireProjet";

export async function modifierProjetAction(
  projectId: string,
  _etatPrecedent: EtatFormulaire,
  formData: FormData,
): Promise<EtatFormulaire> {
  const utilisateur = await obtenirUtilisateurCourant();

  if (!utilisateur || utilisateur.role !== "CITIZEN") {
    return { message: "Accès non autorisé." };
  }

  const id = projetIdSchema.safeParse(projectId);

  if (!id.success) {
    return { message: "Projet invalide." };
  }

  formData.delete("images");

  const resultat = validerFormulaireProjet(formData);

  if (!resultat.success) {
    return {
      erreurs: z.flattenError(resultat.error).fieldErrors,
    };
  }

  const projet = await obtenirProjetModifiable(utilisateur.id, id.data);

  if (!projet) {
    return { message: "Ce projet ne peut plus être modifié." };
  }

  const ids = z
    .array(projetIdSchema)
    .max(3)
    .safeParse(
      formData.has("photos") ?
        formData.getAll("photosConservees")
      : projet.images.map((image) => image.id),
    );

  const fichiers = formData
    .getAll("photos")
    .filter(
      (photo) =>
        !(photo instanceof File && photo.name === "" && photo.size === 0),
    );

  const photos = photosProjetSchema.safeParse(fichiers);

  if (
    !ids.success ||
    !photos.success ||
    ids.data.length + photos.data.length > 3 ||
    new Set(ids.data).size !== ids.data.length ||
    !ids.data.every((id) => projet.images.some((image) => image.id === id))
  ) {
    return {
      erreurs: {
        images: ["Sélection invalide. Maximum 3 photos valides."],
      },
    };
  }

  let nouvellesUrls: string[] = [];

  try {
    nouvellesUrls = await televerserPhotos(photos.data);

    const modification = await modifierProjet(
      utilisateur.id,
      id.data,
      resultat.data,
      {
        idsConserves: ids.data,
        nouvellesUrls,
      },
    );

    if (!modification) {
      await supprimerPhotos(nouvellesUrls).catch(console.error);

      return {
        message: "Ce projet ne peut plus être modifié.",
      };
    }

    const blobsRetires = modification.urlsRetirees.filter((url) =>
      /^https:\/\/[^/]+\.public\.blob\.vercel-storage\.com\/projets\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(
        url,
      ),
    );

    await supprimerPhotos(blobsRetires).catch(console.error);
  } catch (erreur) {
    await supprimerPhotos(nouvellesUrls).catch(console.error);
    console.error(erreur);

    return {
      message: "Impossible de modifier le projet.",
    };
  }

  revalidatePath("/compte");
  revalidatePath("/projets");
  revalidatePath(`/projets/${id.data}`);
  revalidatePath(`/mes-projets/${id.data}`);

  redirect(`/mes-projets/${id.data}`);
}
