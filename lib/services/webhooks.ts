import "server-only";
import type Stripe from "stripe";
import { Prisma, PrismaClient, WebhookStatus } from "@prisma/client";
import { estEvenementDejaRecu } from "@/lib/services/regles-webhook";
import { confirmerCommande, expirerCommande } from "@/lib/services/commandes";

/** Ce que le traitement d'un type d'événement a décidé, écrit dans WebhookEvent.status. */
export type Issue = { statut: WebhookStatus; message: string };

/**
 * Traite un événement Stripe déjà vérifié par sa signature (RM-05), une seule fois (RM-06, ENF-07).
 *
 * Tout se fait dans une seule transaction :
 * 1. insérer l'événement dans WebhookEvent (clé = evt_... de Stripe) — le verrou d'idempotence;
 * 2. appliquer le traitement de son type;
 * 3. noter le statut décidé par le traitement (PROCESSED, IGNORED ou FAILED) et processedAt.
 *
 * - Doublon : l'insertion viole la clé primaire (P2002), rien n'est refait → « déjà traité ».
 *   La route répond 200 et Stripe arrête de renvoyer l'événement (CA-08).
 * - Panne pendant le traitement : ROLLBACK, l'insertion est annulée aussi. L'erreur est
 *   relancée (500 voulu) et Stripe renverra l'événement, qui sera alors traité normalement.
 *   Une panne n'écrit donc jamais FAILED : la ligne n'existerait plus.
 * - Anomalie prévue (ex. commande introuvable) : le traitement renvoie FAILED sans lancer
 *   d'erreur. La transaction est validée, la route répond 200 et Stripe ne renvoie pas
 *   l'événement (un nouvel essai échouerait pareil). FAILED sert à repérer ces anomalies.
 */
export async function traiterEvenement(prisma: PrismaClient, evenement: Stripe.Event): Promise<string> {
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.webhookEvent.create({ data: { id: evenement.id, type: evenement.type } });

      const issue = await appliquer(tx, evenement);

      await tx.webhookEvent.update({
        where: { id: evenement.id },
        data: { status: issue.statut, processedAt: new Date() },
      });
      return issue.message;
    });
  } catch (erreur) {
    if (estEvenementDejaRecu(erreur)) return "déjà traité";
    throw erreur;
  }
}

/** Aiguillage par type d'événement — B5 : cycle de vie des commandes. */
async function appliquer(tx: Prisma.TransactionClient, evenement: Stripe.Event): Promise<Issue> {
  switch (evenement.type) {
    // Paiement différé : completed arrive avec payment_status "unpaid" (ignoré par
    // confirmerCommande), puis async_payment_succeeded avec "paid". Même traitement.
    case "checkout.session.async_payment_succeeded":
    case "checkout.session.completed": {
      const session = evenement.data.object as Stripe.Checkout.Session;
      const orderId = session.metadata?.orderId;
      if (!orderId) {
        return { statut: WebhookStatus.IGNORED, message: `${evenement.type} sans metadata.orderId` };
      }
      return confirmerCommande(tx, orderId, session);
    }

    case "checkout.session.expired": {
      const session = evenement.data.object as Stripe.Checkout.Session;
      const orderId = session.metadata?.orderId;
      if (!orderId) {
        return { statut: WebhookStatus.IGNORED, message: "checkout.session.expired sans metadata.orderId" };
      }
      return expirerCommande(tx, orderId);
    }

    default:
      return { statut: WebhookStatus.IGNORED, message: `ignoré (${evenement.type})` };
  }
}
