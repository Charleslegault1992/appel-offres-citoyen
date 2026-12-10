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
import { expirerCommande, confirmerCommande } from "@/lib/services/commandes";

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
  let confirmees = 0;
  for (const cmd of commandesPending) {
    // Vérifier le statut réel de la session Stripe avant d'annuler
    if (cmd.stripeCheckoutSessionId) {
      try {
        const session = await stripe.checkout.sessions.retrieve(
          cmd.stripeCheckoutSessionId
        );

        // Le webhook est peut-être en retard — confirmer si la session est payée
        if (session.payment_status === "paid") {
          console.log(`  ⚠ ${cmd.id} : session Stripe payée mais webhook manqué, confirmation…`);
          await confirmerCommande(cmd.id, session);
          confirmees++;
          continue;
        }
      } catch (err) {
        console.log(`  ⚠ ${cmd.id} : impossible de vérifier la session Stripe, expiration…`);
      }
    }

    const count = await expirerCommande(cmd.id);
    if (count > 0) {
      console.log(`  ✓ ${cmd.id} (créée ${cmd.createdAt.toISOString()}) → CANCELED`);
      expirees++;
    } else {
      console.log(`  — ${cmd.id} déjà traitée (ignorée)`);
    }
  }

  console.log(
    `\nTerminé : ${expirees} expirée(s), ${confirmees} confirmée(s) (webhook rattrapé).`
  );
}

main()
  .catch((err) => {
    console.error("Erreur fatale :", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
