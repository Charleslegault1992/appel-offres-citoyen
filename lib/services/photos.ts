import "server-only";
import { put, del } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { verifierContenuPhoto } from "@/lib/validation/photos";

const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function televerserPhotos(photos: File[]) {
  const urls: string[] = [];

  for (const photo of photos) {
    if (!(await verifierContenuPhoto(photo))) {
      throw new Error("Le contenu de la photo est invalide.");
    }
  }

  try {
    for (const photo of photos) {
      const extension = extensions[photo.type];

      if (!extension) {
        throw new Error("Format de photo non autorisé.");
      }

      const blob = await put(`projets/${randomUUID()}.${extension}`, photo, {
        access: "public",
        contentType: photo.type,
      });

      urls.push(blob.url);
    }

    return urls;
  } catch (erreur) {
    await supprimerPhotos(urls);
    throw erreur;
  }
}

export async function supprimerPhotos(urls: string[]) {
  if (urls.length > 0) {
    await del(urls);
  }
}
