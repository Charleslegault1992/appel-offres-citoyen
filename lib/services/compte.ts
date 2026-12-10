import "server-only";
import { prisma } from "@/lib/prisma";
import { creditUtilisable } from "./regles-compte";

/**
 * L2-A13 : données de la page /compte.
 * L'identifiant reçu vient toujours de la session (obtenirUtilisateurCourant), jamais de l'URL :
 * chaque personne ne voit que ses propres données (ENF-06).
 */

const NOMBRE_MAX_LIGNES = 20;

/** Citoyen : ses projets, du plus récent au plus ancien, avec le nombre d'offres reçues. */
export async function lireCompteCitoyen(userId: string) {
  return prisma.project.findMany({
    where: { citizenId: userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      region: true,
      budgetCents: true,
      status: true,
      expiresAt: true,
      _count: { select: { bids: true } },
    },
  });
}

/** Entrepreneur : profil RBQ, crédits utilisables, abonnement Pro, soumissions et achats. */
export async function lireCompteEntrepreneur(userId: string, maintenant: Date = new Date()) {
  const [profil, creditsDisponibles, abonnement, soumissions, commandes] = await Promise.all([
    prisma.contractorProfile.findUnique({
      where: { userId },
      select: { rbqNumber: true, status: true },
    }),
    prisma.credit.findMany({
      where: { contractorId: userId, status: "AVAILABLE" },
      select: { status: true, expiresAt: true },
    }),
    // Le dernier abonnement suffit : c'est lui qui décrit l'état actuel de Pro.
    prisma.subscription.findFirst({
      where: { contractorId: userId },
      orderBy: { createdAt: "desc" },
      select: { status: true, periodEndAt: true, cancelAtPeriodEnd: true },
    }),
    prisma.bid.findMany({
      where: { contractorId: userId },
      orderBy: { createdAt: "desc" },
      take: NOMBRE_MAX_LIGNES,
      select: {
        id: true,
        amountCents: true,
        status: true,
        createdAt: true,
        project: { select: { id: true, title: true, status: true } },
      },
    }),
    prisma.order.findMany({
      where: { contractorId: userId },
      orderBy: { createdAt: "desc" },
      take: NOMBRE_MAX_LIGNES,
      select: {
        id: true,
        status: true,
        totalCents: true,
        createdAt: true,
        paidAt: true,
        items: { select: { productNameSnapshot: true, quantity: true } },
      },
    }),
  ]);

  return {
    profil,
    // RM-11 : un crédit Pro dont la période est finie ne compte pas.
    nombreCreditsDisponibles: creditsDisponibles.filter((credit) => creditUtilisable(credit, maintenant)).length,
    abonnement,
    soumissions,
    commandes,
  };
}
