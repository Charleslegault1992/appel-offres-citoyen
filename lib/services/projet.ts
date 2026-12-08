import "server-only";
import { prisma } from "@/lib/prisma";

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
      images: { orderBy: { position: "asc" }, select: { id: true, url: true, position: true } },
      _count: { select: { bids: true } },
    },
  });
}
