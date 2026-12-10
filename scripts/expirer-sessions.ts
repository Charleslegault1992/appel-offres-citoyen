/**
 * L3-B5 : expire les commandes PENDING dont la session Stripe est périmée.
 *
 * Lancer avec : npm run stripe:expirer
 * (tsx --env-file=.env --conditions=react-server, parce que lib/services importe "server-only").
 *
 * Cherche les commandes PENDING créées il y a plus de 35 minutes
 * (marge de 4 min au-delà du expires_at de 31 min de Stripe)
 * et les passe à CANCELED via expirerCommande().
 */
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { expirerCommande } from "@/lib/services/commandes";

const DELAI_EXPIRATION_MS = 35 * 60 * 1000; // 35 minutes

async function main() {
  const limite = new Date(Date.now() - DELAI_EXPIRATION_MS);

  const commandesPending = await prisma.order.findMany({
    where: {
      status: "PENDING",
      createdAt: { lt: limite },
    },
    select: { id: true, createdAt: true, stripeCheckoutSessionId: true },
  });

  if (commandesPending.length === 0) {
    console.log("Aucune commande PENDING périmée trouvée.");
    return;
  }

  console.log(
    `${commandesPending.length} commande(s) PENDING périmée(s) trouvée(s).`
  );

  let expirees = 0;
  let ignorees = 0;
  for (const cmd of commandesPending) {
    if (cmd.stripeCheckoutSessionId) {
      try {
        const session = await stripe.checkout.sessions.retrieve(
          cmd.stripeCheckoutSessionId
        );

        // RM-05 : seul le webhook signé peut marquer PAID.
        // Si la session est payée, le webhook finira par arriver — ne pas confirmer ici.
        if (session.payment_status === "paid") {
          console.log(`  ⚠ ${cmd.id} : session Stripe payée, en attente du webhook (RM-05). Laissée PENDING.`);
          ignorees++;
          continue;
        }

        // Si la session n'est pas encore expirée côté Stripe, ne pas annuler
        if (session.status !== "expired") {
          console.log(`  — ${cmd.id} : session Stripe encore active (${session.status}), laissée PENDING.`);
          ignorees++;
          continue;
        }
      } catch {
        // Impossible de vérifier côté Stripe — laisser PENDING par prudence
        console.log(`  ⚠ ${cmd.id} : impossible de vérifier la session Stripe, laissée PENDING.`);
        ignorees++;
        continue;
      }
    }

    const issue = await prisma.$transaction((tx) => expirerCommande(tx, cmd.id));
    if (issue.statut === "PROCESSED") {
      console.log(`  ✓ ${cmd.id} (créée ${cmd.createdAt.toISOString()}) → CANCELED`);
      expirees++;
    } else {
      console.log(`  — ${cmd.id} : ${issue.message}`);
    }
  }

  console.log(
    `\nTerminé : ${expirees} expirée(s), ${ignorees} ignorée(s) (en attente du webhook ou erreur Stripe).`
  );
}

main()
  .catch((err) => {
    console.error("Erreur fatale :", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
