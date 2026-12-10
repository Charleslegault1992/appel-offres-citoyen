/**
 * L2-A14 : prépare un essai manuel du dépôt de soumission (US-07, CA-09, CA-10, CA-15) dans le navigateur.
 *
 * Pour un entrepreneur déjà inscrit sur le site, ce script :
 *   - lui crée un profil RBQ de démonstration VERIFIED ;
 *   - lui donne 2 crédits à l'unité, liés à des commandes PENDING (aucun paiement n'est simulé) ;
 *   - crée un projet OPEN de 18 000 $ publié par un citoyen fictif.
 *
 * Le script ne modifie jamais les données d'un compte : il refuse un entrepreneur qui a déjà un
 * profil RBQ ou des crédits qui ne viennent pas de la démonstration. Sinon, il pourrait vérifier un
 * vrai profil PENDING ou dépenser un crédit créé par un autre essai, et le nettoyage ne pourrait
 * pas les remettre dans leur état d'origine.
 *
 * Avant : se connecter au site avec un nouveau compte Clerk de test et choisir le rôle
 * « Entrepreneur » sur /inscription/choix-role (la ligne User est alors créée), sans remplir /profil.
 *
 * Lancer avec (Git Bash) :
 *   ESSAI_CONFIRME=1 npm run essai:soumission -- courriel.entrepreneur@exemple.ca
 * Supprimer les données créées :
 *   ESSAI_CONFIRME=1 npm run essai:soumission -- --nettoyer
 *
 * Toutes les données créées ont un id qui commence par « demo-soumission- ». Le courriel est
 * passé en argument pour ne jamais être écrit dans le code.
 */
import { CreditSource, ProfileStatus, ProjectStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const PREFIXE = "demo-soumission-";
const PROJET_ID = `${PREFIXE}projet`;
const CITOYEN_ID = `${PREFIXE}citoyen`;
const RBQ_DEMO = "DEMO-SOUM-0001";
const NB_CREDITS = 2;

/** Supprime les données « demo-soumission-* », dans l'ordre imposé par onDelete: Restrict. */
async function nettoyer() {
  const demo = { startsWith: PREFIXE };
  await prisma.bid.deleteMany({ where: { projectId: PROJET_ID } });
  await prisma.credit.deleteMany({ where: { orderItemId: demo } });
  await prisma.orderItem.deleteMany({ where: { orderId: demo } });
  await prisma.order.deleteMany({ where: { id: demo } });
  await prisma.project.deleteMany({ where: { id: PROJET_ID } });
  await prisma.user.deleteMany({ where: { id: CITOYEN_ID } });
  await prisma.contractorProfile.deleteMany({ where: { rbqNumber: RBQ_DEMO } });
}

async function preparer(courriel: string) {
  const entrepreneur = await prisma.user.findUnique({ where: { email: courriel } });
  if (!entrepreneur || entrepreneur.role !== UserRole.CONTRACTOR) {
    throw new Error(
      "Aucun entrepreneur avec ce courriel. Connecte-toi d'abord au site (npm run dev) avec ce compte " +
        "et choisis le rôle « Entrepreneur » sur /inscription/choix-role.",
    );
  }

  // Supprime d'abord les données d'un essai précédent : ce qui reste ensuite n'appartient pas à la démo.
  await nettoyer();

  const profilExistant = await prisma.contractorProfile.findUnique({ where: { userId: entrepreneur.id } });
  const creditsExistants = await prisma.credit.count({ where: { contractorId: entrepreneur.id } });
  if (profilExistant || creditsExistants > 0) {
    throw new Error(
      "Annulé : ce compte a déjà un profil RBQ ou des crédits qui ne viennent pas de la démonstration. " +
        "Le script ne les modifie pas : crée un nouveau compte Clerk de test, choisis le rôle " +
        "« Entrepreneur », ne remplis pas /profil, puis relance le script avec ce courriel.",
    );
  }

  // RM-01 : seul un profil VERIFIED peut soumissionner. Le profil de démonstration est supprimé au nettoyage.
  await prisma.contractorProfile.create({
    data: {
      userId: entrepreneur.id,
      rbqNumber: RBQ_DEMO,
      specialty: "salle de bain",
      status: ProfileStatus.VERIFIED,
      verifiedAt: new Date(),
    },
  });

  // Un crédit à l'unité doit venir d'une ligne de commande (CHECK credits_source_has_one_origin).
  const montants = { subtotalCents: 500, gstCents: 25, qstCents: 50, totalCents: 575 };
  for (let numero = 1; numero <= NB_CREDITS; numero++) {
    const commandeId = `${PREFIXE}commande-${numero}`;
    const ligneId = `${PREFIXE}ligne-${numero}`;
    await prisma.order.create({ data: { id: commandeId, contractorId: entrepreneur.id, ...montants } });
    await prisma.orderItem.create({
      data: {
        id: ligneId,
        orderId: commandeId,
        productCodeSnapshot: "BID_CREDIT",
        productNameSnapshot: "Crédit de soumission",
        unitPriceCents: 500,
        quantity: 1,
        ...montants,
      },
    });
    await prisma.credit.create({
      data: { contractorId: entrepreneur.id, orderItemId: ligneId, source: CreditSource.UNIT_PURCHASE },
    });
  }

  // Le projet appartient à un citoyen fictif : RM-10 interdit de soumissionner sur son propre projet.
  await prisma.user.create({
    data: {
      id: CITOYEN_ID,
      clerkId: `${PREFIXE}clerk-citoyen`,
      email: `${PREFIXE}citoyen@exemple.ca`,
      name: "Démo Marie Tremblay",
      role: UserRole.CITIZEN,
      region: "Québec",
    },
  });
  await prisma.project.create({
    data: {
      id: PROJET_ID,
      citizenId: CITOYEN_ID,
      title: "Démo : refaire une salle de bain",
      description: "Projet fictif créé par scripts/preparer-essai-soumission.ts.",
      region: "Québec",
      budgetCents: 1_800_000, // 18 000,00 $
      status: ProjectStatus.OPEN,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  console.log(`${entrepreneur.name} est vérifié et a ${NB_CREDITS} crédits de démonstration.`);
  console.log(`Ouvre : http://localhost:3000/projets/${PROJET_ID}`);
  console.log("Essais : 19000 (CA-15, refusé), 17500 (CA-09, accepté), puis 17500 encore (CA-10, refusé).");
  console.log("Pour tout supprimer : ESSAI_CONFIRME=1 npm run essai:soumission -- --nettoyer");
}

const argument = process.argv[2];

if (process.env.ESSAI_CONFIRME !== "1") {
  console.error(
    "Annulé : ce script écrit des données « demo-soumission-* » dans la base partagée.\n" +
      "Pour confirmer (Git Bash) : ESSAI_CONFIRME=1 npm run essai:soumission -- courriel.entrepreneur@exemple.ca",
  );
  process.exitCode = 1;
} else if (!argument) {
  console.error("Indique le courriel de l'entrepreneur (ou --nettoyer) après « -- ».");
  process.exitCode = 1;
} else {
  (argument === "--nettoyer" ? nettoyer().then(() => console.log("Données de démonstration supprimées.")) : preparer(argument))
    .catch((erreur) => {
      console.error(erreur instanceof Error ? erreur.message : erreur);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
