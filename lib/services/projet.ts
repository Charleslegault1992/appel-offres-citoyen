import "server-only";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { creationProjetSchema } from "@/lib/validation/projets";

/**
 * Liste les projets ouverts et non expirés, avec filtre optionnel par région.
 * Ne retourne pas la description (RM-12 : limiter les données exposées dans la liste).
 */
export async function listerProjetsOuverts(filtres?: { region?: string }) {
  const where = {
    status: "OPEN" as const,
    expiresAt: { gt: new Date() },
    ...(filtres?.region ? { region: filtres.region } : {}),
  };

  return prisma.project.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      region: true,
      budgetCents: true,
      createdAt: true,
      expiresAt: true,
      _count: { select: { bids: true } },
    },
  });
}

/**
 * Retourne le détail d'un projet ouvert et non expiré, ou null.
 * Exclut citizenId, email et adresse (RM-12).
 */
export async function obtenirProjet(id: string) {
  return prisma.project.findFirst({
    where: {
      id,
      status: "OPEN",
      expiresAt: { gt: new Date() },
    },
    select: {
      id: true,
      title: true,
      description: true,
      region: true,
      budgetCents: true,
      status: true,
      expiresAt: true,
      createdAt: true,
      citizen: { select: { name: true, region: true } },
      images: {
        orderBy: { position: "asc" },
        select: { id: true, url: true, position: true },
      },
      _count: { select: { bids: true } },
    },
  });
}

type CreationProjet = z.infer<typeof creationProjetSchema>;

export async function creerProjet(citizenId: string, donnees: CreationProjet) {
  const citoyen = await prisma.user.findUnique({
    where: { id: citizenId },
    select: { role: true },
  });

  if (!citoyen || citoyen.role !== "CITIZEN") {
    throw new Error("Seul un citoyen peut publier un projet.");
  }

  const expiration = new Date();
  expiration.setDate(expiration.getDate() + 30);

  return prisma.project.create({
    data: {
      citizenId,
      title: donnees.title,
      description: donnees.description,
      region: donnees.region,
      budgetCents: donnees.budgetCents,
      status: "OPEN",
      expiresAt: expiration,
      images: {
        create: donnees.images.map((url, index) => ({
          url,
          position: index,
        })),
      },
    },
  });
}

type ModificationProjet = Omit<CreationProjet, "images">;

type ModificationPhotos = {
  idsConserves: string[];
  nouvellesUrls: string[];
};

export async function modifierProjet(
  citizenId: string,
  projectId: string,
  donnees: ModificationProjet,
  photos?: ModificationPhotos,
) {
  return prisma.$transaction(async (tx) => {
    const verrou = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM projects
      WHERE id = ${projectId}
      AND citizen_id = ${citizenId}
      FOR UPDATE
    `;

    if (verrou.length !== 1) return false;

    const images = await tx.projectImage.findMany({
      where: { projectId },
      orderBy: { position: "asc" },
    });

    const conservees =
      photos ?
        images.filter((image) => photos.idsConserves.includes(image.id))
      : images;

    if (photos) {
      if (
        conservees.length !== photos.idsConserves.length ||
        conservees.length + photos.nouvellesUrls.length > 3
      ) {
        return false;
      }
    }

    const resultat = await tx.project.updateMany({
      where: {
        id: projectId,
        citizenId,
        status: { in: ["OPEN", "DRAFT"] },
        expiresAt: { gt: new Date() },
        bids: { none: {} },
      },
      data: {
        title: donnees.title,
        description: donnees.description,
        region: donnees.region,
        budgetCents: donnees.budgetCents,
      },
    });

    if (resultat.count !== 1) return false;

    const retirees = images.filter(
      (image) => !conservees.some((c) => c.id === image.id),
    );

    if (photos) {
      await tx.projectImage.deleteMany({
        where: {
          projectId,
          id: { in: retirees.map((image) => image.id) },
        },
      });

      const position =
        Math.max(-1, ...conservees.map((image) => image.position)) + 1;

      if (photos.nouvellesUrls.length > 0) {
        await tx.projectImage.createMany({
          data: photos.nouvellesUrls.map((url, index) => ({
            projectId,
            url,
            position: position + index,
          })),
        });
      }
    }

    return {
      urlsRetirees: retirees.map((image) => image.url),
    };
  });
}

export async function obtenirProjetModifiable(
  citizenId: string,
  projectId: string,
) {
  return prisma.project.findFirst({
    where: {
      id: projectId,
      citizenId,
      status: { in: ["OPEN", "DRAFT"] },
      expiresAt: { gt: new Date() },
      bids: { none: {} },
    },
    select: {
      id: true,
      title: true,
      description: true,
      region: true,
      budgetCents: true,
      images: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          url: true,
        },
      },
    },
  });
}

export async function fermerProjet(citizenId: string, projectId: string) {
  const resultat = await prisma.project.updateMany({
    where: {
      id: projectId,
      citizenId,
      status: { in: ["OPEN", "DRAFT"] },
    },
    data: {
      status: "CLOSED",
    },
  });

  return resultat.count === 1;
}
