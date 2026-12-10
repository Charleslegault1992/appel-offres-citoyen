import "server-only";
import { BidStatus, ProjectStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Erreur métier prévue : son message peut être affiché tel quel au citoyen.
 * Lancée dans la transaction, elle provoque le ROLLBACK : le projet reste OPEN
 * et aucune offre ne change de statut.
 */
export class AttributionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AttributionError";
  }
}

export type AttributionProjet = {
  citizenId: string;
  projectId: string;
  bidId: string;
};

/** RM-09 : vrai seulement si ce citoyen a publié ce projet. Sert à afficher le lien vers ses offres. */
export async function estProprietaireDuProjet({ citizenId, projectId }: { citizenId: string; projectId: string }) {
  const projet = await prisma.project.findFirst({
    where: { id: projectId, citizenId },
    select: { id: true },
  });
  return projet !== null;
}

/**
 * US-08 : le citoyen propriétaire compare les offres reçues, de la moins chère à la plus chère.
 *
 * RM-09 et ENF-06 : la propriété est vérifiée côté serveur. Un autre utilisateur reçoit
 * le même message que si le projet n'existait pas, pour ne rien révéler.
 */
export async function listerOffresDuProjet({ citizenId, projectId }: { citizenId: string; projectId: string }) {
  const projet = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, citizenId: true, title: true, budgetCents: true, status: true },
  });
  if (!projet || projet.citizenId !== citizenId) {
    throw new AttributionError("Ce projet n'existe pas ou ne vous appartient pas.");
  }

  const offres = await prisma.bid.findMany({
    where: { projectId },
    orderBy: [{ amountCents: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      amountCents: true,
      availability: true,
      conditions: true,
      status: true,
      createdAt: true,
      contractor: {
        select: { name: true, region: true, contractorProfile: { select: { specialty: true } } },
      },
    },
  });

  return {
    projet: { id: projet.id, title: projet.title, budgetCents: projet.budgetCents, status: projet.status },
    offres,
  };
}

/**
 * US-09 : le citoyen propriétaire choisit une offre (RM-02, RM-09, CA-11).
 *
 * Une seule transaction : le projet passe à AWARDED, l'offre choisie à ACCEPTED et les
 * autres offres SUBMITTED à REJECTED, ou rien ne change. Toutes les requêtes passent par `tx`.
 *
 * Un projet OPEN dont la date d'expiration est passée peut être attribué : RM-10 interdit
 * de soumissionner sur un projet expiré, pas de choisir parmi les offres déjà reçues.
 */
export async function attribuerProjet({ citizenId, projectId, bidId }: AttributionProjet) {
  return prisma.$transaction(async (tx) => {
    // 1. RM-09 et ENF-06 : seul le citoyen propriétaire peut attribuer son projet.
    const projet = await tx.project.findUnique({
      where: { id: projectId },
      select: { citizenId: true },
    });
    if (!projet || projet.citizenId !== citizenId) {
      throw new AttributionError("Ce projet n'existe pas ou ne vous appartient pas.");
    }

    // 2. Mise à jour conditionnelle : la condition « encore OPEN » est DANS la requête.
    // PostgreSQL verrouille la ligne du projet jusqu'à la fin de la transaction. Une
    // attribution simultanée attend, relit la condition, obtient count = 0 et est refusée :
    // deux offres ne peuvent pas être acceptées pour le même projet.
    // Le projet est modifié EN PREMIER : le déclencheur bids_validate_project lit le projet
    // avec FOR SHARE, donc un dépôt d'offre simultané attend la fin de cette transaction,
    // puis voit AWARDED et est refusé (RM-02).
    const projetAttribue = await tx.project.updateMany({
      where: { id: projectId, citizenId, status: ProjectStatus.OPEN },
      data: { status: ProjectStatus.AWARDED },
    });
    if (projetAttribue.count !== 1) {
      throw new AttributionError("Ce projet n'est plus ouvert : il a déjà été attribué ou fermé.");
    }

    // 3. L'offre choisie doit appartenir à ce projet et être encore SUBMITTED.
    // Sinon, l'erreur annule aussi l'étape 2 (ROLLBACK) : le projet redevient OPEN.
    const offreAcceptee = await tx.bid.updateMany({
      where: { id: bidId, projectId, status: BidStatus.SUBMITTED },
      data: { status: BidStatus.ACCEPTED },
    });
    if (offreAcceptee.count !== 1) {
      throw new AttributionError("Cette offre n'existe pas pour ce projet ou n'est plus disponible.");
    }

    // 4. Les autres offres encore SUBMITTED sont refusées. L'offre acceptée n'est plus
    // SUBMITTED depuis l'étape 3, elle n'est donc pas touchée.
    const offresRefusees = await tx.bid.updateMany({
      where: { projectId, status: BidStatus.SUBMITTED },
      data: { status: BidStatus.REJECTED },
    });

    return { projectId, bidAccepteeId: bidId, offresRefusees: offresRefusees.count };
  });
}
