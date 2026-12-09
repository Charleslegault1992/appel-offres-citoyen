/**
 * L2-A15 : prépare un essai manuel de l'attribution (US-08, US-09, CA-11) dans le navigateur.
 *
 * Crée, pour un citoyen déjà inscrit sur le site, un projet OPEN de 18 000 $ et trois offres
 * d'entrepreneurs fictifs vérifiés. Les offres passent par deposerSoumission : les règles
 * RM-01, RM-03 et RM-13 et les déclencheurs SQL s'appliquent comme pour un vrai dépôt.
 *
 * Avant : se connecter au site une fois et choisir le rôle « citoyen » (la ligne User est créée).
 *
 * Lancer avec (Git Bash) :
 *   ESSAI_CONFIRME=1 npm run essai:attribution -- ton.courriel@exemple.ca
 * Supprimer les données créées :
 *   ESSAI_CONFIRME=1 npm run essai:attribution -- --nettoyer
 *
 * Toutes les données créées ont un id qui commence par « demo-attribution- ». Ce préfixe est
 * différent de « essai- » : scripts/essai-concurrence.ts ne les supprime donc pas.
 * Le courriel est passé en argument pour ne jamais être écrit dans le code.
 */
import { CreditSource, ProfileStatus, ProjectStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { deposerSoumission } from "@/lib/services/soumissions";

const PREFIXE = "demo-attribution-";
const PROJET_ID = `${PREFIXE}projet`;
const BUDGET_CENTS = 1_800_000; // 18 000,00 $

const entrepreneurs = [
  { cle: "a", name: "Démo Rénovations Laurier", specialty: "salle de bain", amountCents: 1_750_000, availability: "Dès janvier" },
  { cle: "b", name: "Démo Construction Boréale", specialty: "salle de bain", amountCents: 1_690_000, availability: "En février" },
  { cle: "c", name: "Démo Habitat Saint-Roch", specialty: "plomberie", amountCents: 1_795_000, availability: "Dans deux semaines" },
];

/** Supprime toutes les données « demo-attribution-* », dans l'ordre imposé par onDelete: Restrict. */
async function nettoyer() {
  const demo = { startsWith: PREFIXE };
  await prisma.bid.deleteMany({ where: { projectId: PROJET_ID } });
  await prisma.credit.deleteMany({ where: { contractorId: demo } });
  await prisma.orderItem.deleteMany({ where: { orderId: demo } });
  await prisma.order.deleteMany({ where: { id: demo } });
  await prisma.project.deleteMany({ where: { id: PROJET_ID } });
  await prisma.contractorProfile.deleteMany({ where: { userId: demo } });
  await prisma.user.deleteMany({ where: { id: demo } });
}

/** Un entrepreneur vérifié avec un crédit à l'unité (commande PENDING : aucun paiement simulé). */
async function creerEntrepreneur({ cle, name, specialty }: (typeof entrepreneurs)[number]) {
  const id = `${PREFIXE}entrepreneur-${cle}`;
  await prisma.user.create({
    data: {
      id,
      clerkId: `${PREFIXE}clerk-${cle}`,
      email: `${PREFIXE}${cle}@exemple.ca`,
      name,
      role: UserRole.CONTRACTOR,
      region: "Québec",
      contractorProfile: {
        create: { rbqNumber: `DEMO-0000-0000-0${cle}`, specialty, status: ProfileStatus.VERIFIED, verifiedAt: new Date() },
      },
    },
  });

  // Un crédit à l'unité doit venir d'une ligne de commande (CHECK credits_source_has_one_origin).
  const montants = { subtotalCents: 500, gstCents: 25, qstCents: 50, totalCents: 575 };
  await prisma.order.create({ data: { id: `${PREFIXE}commande-${cle}`, contractorId: id, ...montants } });
  await prisma.orderItem.create({
    data: {
      id: `${PREFIXE}ligne-${cle}`,
      orderId: `${PREFIXE}commande-${cle}`,
      productCodeSnapshot: "BID_CREDIT",
      productNameSnapshot: "Crédit de soumission",
      unitPriceCents: 500,
      quantity: 1,
      ...montants,
    },
  });
  await prisma.credit.create({
    data: { contractorId: id, orderItemId: `${PREFIXE}ligne-${cle}`, source: CreditSource.UNIT_PURCHASE },
  });
  return id;
}

async function preparer(courriel: string) {
  const citoyen = await prisma.user.findUnique({ where: { email: courriel } });
  if (!citoyen || citoyen.role !== UserRole.CITIZEN) {
    throw new Error(
      "Aucun citoyen avec ce courriel. Connecte-toi d'abord au site (npm run dev) et choisis le rôle « citoyen ».",
    );
  }

  await nettoyer();

  await prisma.project.create({
    data: {
      id: PROJET_ID,
      citizenId: citoyen.id,
      title: "Démo : rénover une salle de bain",
      description: "Projet fictif créé par scripts/preparer-essai-attribution.ts.",
      region: "Québec",
      budgetCents: BUDGET_CENTS,
      status: ProjectStatus.OPEN,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  for (const entrepreneur of entrepreneurs) {
    const contractorId = await creerEntrepreneur(entrepreneur);
    await deposerSoumission({
      contractorId,
      projectId: PROJET_ID,
      amountCents: entrepreneur.amountCents,
      availability: entrepreneur.availability,
    });
  }

  console.log(`Projet créé pour ${citoyen.name}, avec ${entrepreneurs.length} offres.`);
  console.log(`Ouvre : http://localhost:3000/mes-projets/${PROJET_ID}`);
  console.log("Pour tout supprimer : ESSAI_CONFIRME=1 npm run essai:attribution -- --nettoyer");
}

const argument = process.argv[2];

if (process.env.ESSAI_CONFIRME !== "1") {
  console.error(
    "Annulé : ce script écrit des données « demo-attribution-* » dans la base partagée.\n" +
      "Pour confirmer (Git Bash) : ESSAI_CONFIRME=1 npm run essai:attribution -- ton.courriel@exemple.ca",
  );
  process.exitCode = 1;
} else if (!argument) {
  console.error("Indique ton courriel (ou --nettoyer) après « -- ».");
  process.exitCode = 1;
} else {
  (argument === "--nettoyer" ? nettoyer().then(() => console.log("Données de démonstration supprimées.")) : preparer(argument))
    .catch((erreur) => {
      console.error(erreur instanceof Error ? erreur.message : erreur);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
