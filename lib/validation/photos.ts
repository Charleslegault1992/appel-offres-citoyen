import { z } from "zod";

export const photosProjetSchema = z
  .array(
    z
      .file()
      .min(1, "La photo est vide.")
      .max(1_000_000, "La photo ne doit pas dépasser 1 Mo.")
      .mime(
        ["image/jpeg", "image/png", "image/webp"],
        "Seuls les formats JPEG, PNG et WEBP sont autorisés.",
      ),
  )
  .max(3, "Un maximum de 3 photos est autorisé.");

export async function verifierContenuPhoto(photo: File) {
  const octets = new Uint8Array(await photo.slice(0, 12).arrayBuffer());

  switch (photo.type) {
    case "image/jpeg":
      return octets[0] === 0xff && octets[1] === 0xd8 && octets[2] === 0xff;

    case "image/png":
      return [137, 80, 78, 71, 13, 10, 26, 10].every(
        (octet, index) => octets[index] === octet,
      );

    case "image/webp":
      return (
        String.fromCharCode(...octets.slice(0, 4)) === "RIFF" &&
        String.fromCharCode(...octets.slice(8, 12)) === "WEBP"
      );

    default:
      return false;
  }
}
