import "server-only";
import { CreditStatus, Prisma, ProfileStatus, ProjectStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Erreur métier prévue : son message peut être affiché tel quel à l'entrepreneur.
 * Lancée dans la transaction, elle provoque le ROLLBACK : aucun crédit n'est consommé.
 */
export class SoumissionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SoumissionError";
  }
}

export type DepotSoumission = {
  contractorId: string;
  projectId: string;
  amountCents: number;
  availability: string;
  conditions?: string;
};

const formatDollars = new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" });

function enDollars(cents: number) {
  return formatDollars.format(cents / 100);
}

/**
 * Vrai seulement pour un P2002 sur la contrainte unique (projectId, contractorId) de Bid.
 * Selon la version de Prisma, `meta.target` est la liste des colonnes (["project_id", "contractor_id"])
 * ou le nom de la contrainte ("bids_project_id_contractor_id_key") : on accepte les deux.
 */
function estDoubleDepot(erreur: unknown) {
  if (!(erreur instanceof Prisma.PrismaClientKnownRequestError) || erreur.code !== "P2002") {
    return false;
  }
  const target = erreur.meta?.target;
  const cible = (Array.isArray(target) ? target.join(",") : String(target ?? "")).toLowerCase();
  const nomme = (colonne: string) => cible.includes(colonne) || cible.includes(colonne.replace("_", ""));
  return nomme("project_id") && nomme("contractor_id");
}

/**
 * US-07 : déposer une offre en consommant un crédit (RM-01, RM-02, RM-03, RM-10, RM-13).
 *
 * Tout se passe dans une seule transaction : le crédit passe à USED et l'offre est créée
 * ensemble, ou rien ne change. Toutes les requêtes passent par `tx`, jamais par `prisma`.
 */
export async function deposerSoumission(depot: DepotSoumission) {
  const { contractorId, projectId, amountCents, availability, conditions } = depot;

  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new SoumissionError("Le montant de l'offre doit être un nombre entier de cents positif.");
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const maintenant = new Date();

      // ENF-06 et RM-01 : rôle et profil RBQ vérifiés côté serveur.
      const entrepreneur = await tx.user.findUnique({
        where: { id: contractorId },
        select: { role: true, contractorProfile: { select: { status: true } } },
      });
      if (!entrepreneur || entrepreneur.role !== UserRole.CONTRACTOR) {
        throw new SoumissionError("Seul un entrepreneur peut déposer une offre.");
      }
      if (entrepreneur.contractorProfile?.status !== ProfileStatus.VERIFIED) {
        throw new SoumissionError(
          "Votre profil RBQ doit être vérifié avant de soumissionner. Aucun crédit n'a été utilisé.",
        );
      }

      const projet = await tx.project.findUnique({
        where: { id: projectId },
        select: { citizenId: true, status: true, expiresAt: true, budgetCents: true },
      });
      if (!projet) {
        throw new SoumissionError("Ce projet n'existe pas.");
      }
      // RM-10 : pas d'offre sur son propre projet.
      if (projet.citizenId === contractorId) {
        throw new SoumissionError("Vous ne pouvez pas soumissionner sur votre propre projet.");
      }
      // RM-02 et RM-10 : seul un projet OPEN et non expiré accepte des offres.
      if (projet.status !== ProjectStatus.OPEN || projet.expiresAt <= maintenant) {
        throw new SoumissionError("Ce projet n'accepte plus d'offres.");
      }
      // RM-13 et ENF-08 : l'offre ne dépasse pas le budget, et on le rappelle.
      if (amountCents > projet.budgetCents) {
        throw new SoumissionError(
          `Votre offre de ${enDollars(amountCents)} dépasse le budget maximal de ${enDollars(projet.budgetCents)}. Aucun crédit n'a été utilisé.`,
        );
      }
      // RM-03 et CA-10 : message clair dans le cas habituel. Deux dépôts simultanés passent
      // tous les deux ce test : c'est la contrainte unique (projectId, contractorId) qui tranche (P2002).
      const dejaSoumis = await tx.bid.findUnique({
        where: { projectId_contractorId: { projectId, contractorId } },
        select: { id: true },
      });
      if (dejaSoumis) {
        throw new SoumissionError("Vous avez déjà soumis une offre pour ce projet. Aucun crédit n'a été utilisé.");
      }

      // Crédits utilisables : les crédits Pro qui expirent le plus tôt d'abord (RM-11),
      // puis les crédits achetés à l'unité (expiresAt nul, ils n'expirent pas).
      const utilisable = {
        contractorId,
        status: CreditStatus.AVAILABLE,
        OR: [{ expiresAt: null }, { expiresAt: { gt: maintenant } }],
      } satisfies Prisma.CreditWhereInput;

      const candidats = await tx.credit.findMany({
        where: utilisable,
        orderBy: [{ expiresAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
        select: { id: true },
      });

      // RM-03 et ENF-07 : la condition « encore AVAILABLE » est DANS la requête.
      // PostgreSQL verrouille la ligne modifiée jusqu'à la fin de la transaction : un dépôt
      // simultané qui vise le même crédit attend, relit la condition, obtient count = 0
      // et essaie le crédit suivant au lieu d'utiliser deux fois le même.
      let creditId: string | null = null;
      for (const candidat of candidats) {
        const consommation = await tx.credit.updateMany({
          where: { id: candidat.id, ...utilisable },
          data: { status: CreditStatus.USED, usedAt: maintenant },
        });
        if (consommation.count === 1) {
          creditId = candidat.id;
          break;
        }
      }
      if (!creditId) {
        throw new SoumissionError("Vous n'avez aucun crédit disponible. Achetez un crédit ou abonnez-vous à Pro.");
      }

      // Le déclencheur SQL bids_validate_project revérifie RM-02, RM-10 et RM-13 : dernier filet.
      return tx.bid.create({
        data: { projectId, contractorId, creditId, amountCents, availability, conditions },
        select: { id: true, projectId: true, creditId: true, amountCents: true, status: true },
      });
    });
  } catch (erreur) {
    // P2002 sur (projectId, contractorId) : un autre dépôt du même entrepreneur sur le même
    // projet a gagné la course. La transaction a été annulée, donc le crédit est redevenu
    // AVAILABLE (CA-10). Un P2002 sur une autre contrainte (Bid.creditId) n'est pas un
    // double dépôt : il est relancé tel quel.
    if (estDoubleDepot(erreur)) {
      throw new SoumissionError("Vous avez déjà soumis une offre pour ce projet. Aucun crédit n'a été utilisé.");
    }
    throw erreur;
  }
}
