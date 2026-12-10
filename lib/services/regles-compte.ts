import type {
  BidStatus,
  CreditStatus,
  OrderStatus,
  ProfileStatus,
  ProjectStatus,
  SubscriptionStatus,
} from "@prisma/client";

/**
 * Règles d'affichage de la page /compte (L2-A13).
 * Fichier sans Prisma ni server-only : il est testé directement par Vitest.
 */

/**
 * RM-11 : un crédit est utilisable s'il est AVAILABLE et que sa date d'expiration n'est pas passée.
 * Un crédit acheté à l'unité n'a pas de date d'expiration (expiresAt = null) : il reste utilisable.
 * Un crédit Pro dont la période est finie ne compte plus, même si son statut n'a pas encore été
 * passé à EXPIRED par un traitement.
 */
export function creditUtilisable(
  credit: { status: CreditStatus; expiresAt: Date | null },
  maintenant: Date,
): boolean {
  if (credit.status !== "AVAILABLE") return false;
  return credit.expiresAt === null || credit.expiresAt > maintenant;
}

export const libelleStatutProjet: Record<ProjectStatus, string> = {
  DRAFT: "Brouillon",
  OPEN: "Ouvert",
  AWARDED: "Attribué",
  CLOSED: "Fermé",
  EXPIRED: "Expiré",
};

export const libelleStatutOffre: Record<BidStatus, string> = {
  SUBMITTED: "Envoyée",
  ACCEPTED: "Acceptée",
  REJECTED: "Refusée",
  WITHDRAWN: "Retirée",
};

export const libelleStatutCommande: Record<OrderStatus, string> = {
  PENDING: "En attente de paiement",
  PAID: "Payée",
  CANCELED: "Annulée",
  REFUNDED: "Remboursée",
};

export const libelleStatutAbonnement: Record<SubscriptionStatus, string> = {
  INCOMPLETE: "Incomplet",
  ACTIVE: "Actif",
  PAST_DUE: "Paiement en retard",
  CANCELED: "Annulé",
};

export const libelleStatutProfilCompte: Record<ProfileStatus, string> = {
  PENDING: "en attente de vérification",
  VERIFIED: "vérifié",
  REJECTED: "refusé",
};
