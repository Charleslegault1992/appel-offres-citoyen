import { Prisma } from "@prisma/client";

/**
 * Règles des webhooks Stripe sans accès à la base : elles sont testées avec Vitest.
 * Le service lib/services/webhooks.ts les applique.
 */

/**
 * Vrai seulement pour un P2002 sur la clé primaire de webhook_events, c'est-à-dire un
 * événement Stripe (evt_...) déjà enregistré : c'est un doublon, pas une panne (RM-06, CA-08).
 * Selon la version de Prisma, `meta.target` est la liste des colonnes (["id"]) ou le nom
 * de la contrainte ("webhook_events_pkey") : on accepte les deux. Quand Prisma fournit
 * `meta.modelName`, il doit être WebhookEvent : un P2002 sur la clé `id` d'une autre table
 * (ajoutée plus tard dans la même transaction) n'est pas un doublon d'événement.
 */
export function estEvenementDejaRecu(erreur: unknown): boolean {
  if (!(erreur instanceof Prisma.PrismaClientKnownRequestError) || erreur.code !== "P2002") {
    return false;
  }
  const modele = erreur.meta?.modelName;
  if (modele !== undefined && modele !== "WebhookEvent") return false;

  const target = erreur.meta?.target;
  if (Array.isArray(target)) return target.length === 1 && target[0] === "id";
  return String(target ?? "").toLowerCase() === "webhook_events_pkey";
}
