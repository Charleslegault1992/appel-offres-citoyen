import { Prisma, ProfileStatus, UserRole } from "@prisma/client";

/**
 * Règles du profil entrepreneur (US-05), sans accès à la base : elles sont testées avec Vitest.
 * Le service lib/services/profil.ts les applique avant d'écrire.
 */

/** Libellés affichés pour chaque statut de vérification. */
export const libelleStatutProfil: Record<ProfileStatus, string> = {
  PENDING: "En attente de vérification",
  VERIFIED: "Vérifié",
  REJECTED: "Refusé",
};

/**
 * Renvoie le motif du refus, ou null si l'enregistrement est permis.
 * - ENF-06 : seul un entrepreneur a un profil RBQ.
 * - Règle d'équipe (#34) : un profil VERIFIED n'est plus modifiable. Sinon, un entrepreneur
 *   pourrait se faire vérifier, puis remplacer son numéro RBQ par un autre.
 */
export function motifRefusProfil(role: UserRole, statutActuel: ProfileStatus | null): string | null {
  if (role !== UserRole.CONTRACTOR) {
    return "Seul un entrepreneur peut remplir un profil RBQ.";
  }
  if (statutActuel === ProfileStatus.VERIFIED) {
    return "Votre profil est déjà vérifié : il ne peut plus être modifié. Contactez l'administration au besoin.";
  }
  return null;
}

/**
 * Vrai seulement pour un P2002 sur la contrainte unique de rbq_number.
 * Selon la version de Prisma, `meta.target` est la liste des colonnes (["rbq_number"])
 * ou le nom de la contrainte ("contractor_profiles_rbq_number_key") : on accepte les deux.
 */
export function estRbqDejaPris(erreur: unknown): boolean {
  if (!(erreur instanceof Prisma.PrismaClientKnownRequestError) || erreur.code !== "P2002") {
    return false;
  }
  const target = erreur.meta?.target;
  const cible = (Array.isArray(target) ? target.join(",") : String(target ?? "")).toLowerCase();
  return cible.includes("rbq_number") || cible.includes("rbqnumber");
}
