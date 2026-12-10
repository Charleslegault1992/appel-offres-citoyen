import { UserRole } from "@prisma/client";

/**
 * Règles d'administration (L2-A8, critère A7), sans accès à la base : elles sont testées avec Vitest.
 * Le service lib/services/admin.ts et le script scripts/promouvoir-admin.ts les appliquent.
 */

export const MESSAGE_REFUS_ADMIN = "Cette action est réservée aux administrateurs.";

/** ENF-06 : le rôle vient de la base (User.role), jamais du navigateur. */
export function estAdmin(role: UserRole | null | undefined): boolean {
  return role === UserRole.ADMIN;
}

export type ComptePourPromotion = {
  role: UserRole;
  aUnProfilRbq: boolean;
  nbProjets: number;
  nbOffres: number;
  nbCredits: number;
  nbCommandes: number;
  nbAbonnements: number;
};

/**
 * Renvoie le motif du refus de promotion, ou null si le compte peut devenir ADMIN.
 *
 * La base Neon est partagée par l'équipe : on ne promeut qu'un compte neuf, créé pour l'occasion.
 * Un compte qui a déjà des données sert probablement aux essais d'un coéquipier, et un
 * administrateur ne doit pas garder des projets, des offres ou des crédits d'un autre rôle.
 */
export function motifRefusPromotion(compte: ComptePourPromotion): string | null {
  if (compte.role === UserRole.ADMIN) {
    return "Ce compte est déjà administrateur.";
  }
  const aDesDonnees =
    compte.aUnProfilRbq ||
    compte.nbProjets + compte.nbOffres + compte.nbCredits + compte.nbCommandes + compte.nbAbonnements > 0;
  if (aDesDonnees) {
    return (
      "Ce compte a déjà des données (profil RBQ, projets, offres, crédits, commandes ou abonnements). " +
      "Crée un nouveau compte Clerk de test, choisis un rôle sur /inscription/choix-role, puis relance le script."
    );
  }
  return null;
}
