import "server-only";
import { ProfileStatus, type User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { obtenirUtilisateurCourant } from "@/lib/services/auth";
import { estAdmin } from "@/lib/services/regles-admin";
import type { DecisionProfil } from "@/lib/validation/admin";

/** Erreur métier prévue : son message peut être affiché tel quel à l'administrateur. */
export class AdminError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdminError";
  }
}

/**
 * ENF-06, critère A7 : renvoie l'utilisateur de la session s'il est ADMIN, sinon null.
 * Chaque page et chaque Server Action d'administration l'appelle : cacher un lien ne suffit pas,
 * puisqu'on peut ouvrir l'URL ou envoyer le formulaire directement.
 */
export async function obtenirAdmin(): Promise<User | null> {
  const utilisateur = await obtenirUtilisateurCourant();
  return utilisateur && estAdmin(utilisateur.role) ? utilisateur : null;
}

/** Page 1 : profils RBQ en attente de vérification (RM-01, US-05). */
export async function lireProfilsEnAttente() {
  return prisma.contractorProfile.findMany({
    where: { status: ProfileStatus.PENDING },
    select: {
      id: true,
      rbqNumber: true,
      specialty: true,
      user: { select: { name: true, email: true, region: true, createdAt: true } },
    },
    orderBy: { user: { createdAt: "asc" } },
  });
}

/**
 * Vérifie ou refuse un profil PENDING.
 *
 * Mise à jour conditionnelle (même méthode que pour les crédits, unité 06) : le filtre
 * `status: PENDING` fait que deux administrateurs qui cliquent en même temps ne décident
 * qu'une fois (le deuxième obtient count === 0). Le filtre `rbqNumber` fait qu'un profil
 * n'est jamais vérifié avec un numéro que l'administrateur n'a pas vu.
 */
export async function deciderProfil({ profileId, rbqNumber, decision }: DecisionProfil): Promise<void> {
  const verifier = decision === "VERIFIER";
  const { count } = await prisma.contractorProfile.updateMany({
    where: { id: profileId, rbqNumber, status: ProfileStatus.PENDING },
    data: verifier
      ? { status: ProfileStatus.VERIFIED, verifiedAt: new Date() }
      : { status: ProfileStatus.REJECTED, verifiedAt: null },
  });
  if (count !== 1) {
    throw new AdminError(
      "Ce profil n'est plus en attente ou son numéro RBQ a changé. Rechargez la page pour voir son état actuel.",
    );
  }
}

/** Page 2 : commandes et statut de paiement, les plus récentes d'abord (lecture seule). */
export async function lireCommandes() {
  return prisma.order.findMany({
    select: {
      id: true,
      status: true,
      totalCents: true,
      createdAt: true,
      paidAt: true,
      contractor: { select: { name: true, email: true } },
      items: { select: { productNameSnapshot: true, quantity: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}
