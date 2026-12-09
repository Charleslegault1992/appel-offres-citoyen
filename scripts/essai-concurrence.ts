/**
 * L2-A4 et L2-A15 : essais de concurrence pour deposerSoumission (RM-03, ENF-07)
 * et pour attribuerProjet (RM-02, RM-09, CA-11).
 *
 * Lancer avec (PowerShell) : $env:ESSAI_CONFIRME=1; npm run essai:concurrence
 * Sans ESSAI_CONFIRME=1, le script s'arrête sans toucher à la base partagée.
 * (tsx --conditions=react-server, parce que lib/services importe "server-only").
 *
 * Crée des données fictives dont les id commencent par « essai- », lance 20 opérations
 * simultanées avec Promise.allSettled, affiche le résultat, puis supprime les données.
 */
import { BidStatus, CreditSource, CreditStatus, ProfileStatus, ProjectStatus, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { attribuerProjet } from "@/lib/services/attribution";
import { deposerSoumission } from "@/lib/services/soumissions";

const PREFIXE = "essai-";
const TENTATIVES = 20;
const BUDGET_CENTS = 1_800_000; // 18 000,00 $
const OFFRE_CENTS = 1_750_000; // 17 500,00 $

const ids = {
  citoyen: `${PREFIXE}citoyen`,
  entrepreneur: `${PREFIXE}entrepreneur`,
  commande: `${PREFIXE}commande`,
  ligne: `${PREFIXE}ligne`,
};

/** « 1 offre », « 0 offre », « 3 offres » (en français, 0 et 1 sont au singulier). */
function nombre(n: number, mot: string) {
  return `${n} ${mot}${n > 1 ? "s" : ""}`;
}

/** Supprime toutes les données « essai-* », y compris les entrepreneurs du scénario 3. */
async function nettoyer() {
  const essai = { startsWith: PREFIXE };
  await prisma.bid.deleteMany({ where: { contractorId: essai } });
  await prisma.credit.deleteMany({ where: { contractorId: essai } });
  await prisma.orderItem.deleteMany({ where: { orderId: ids.commande } });
  await prisma.order.deleteMany({ where: { id: ids.commande } });
  await prisma.project.deleteMany({ where: { citizenId: ids.citoyen } });
  await prisma.contractorProfile.deleteMany({ where: { userId: essai } });
  await prisma.user.deleteMany({ where: { id: essai } });
}

/** Un citoyen, un entrepreneur vérifié, `nbProjets` projets ouverts et `nbCredits` crédits à l'unité. */
async function preparer(nbProjets: number, nbCredits: number) {
  await nettoyer();

  await prisma.user.create({
    data: {
      id: ids.citoyen,
      clerkId: `${PREFIXE}clerk-citoyen`,
      email: "essai-citoyen@exemple.ca",
      name: "Essai Citoyen",
      role: UserRole.CITIZEN,
      region: "Québec",
    },
  });
  await prisma.user.create({
    data: {
      id: ids.entrepreneur,
      clerkId: `${PREFIXE}clerk-entrepreneur`,
      email: "essai-entrepreneur@exemple.ca",
      name: "Essai Entrepreneur",
      role: UserRole.CONTRACTOR,
      region: "Québec",
      contractorProfile: {
        create: { rbqNumber: "ESSAI-0000-0000-00", specialty: "salle de bain", status: ProfileStatus.VERIFIED, verifiedAt: new Date() },
      },
    },
  });

  const dansUnMois = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const projets = Array.from({ length: nbProjets }, (_, i) => ({
    id: `${PREFIXE}projet-${String(i + 1).padStart(2, "0")}`,
    citizenId: ids.citoyen,
    title: `Essai ${i + 1} : rénover une salle de bain`,
    description: "Projet fictif créé par scripts/essai-concurrence.ts.",
    region: "Québec",
    budgetCents: BUDGET_CENTS,
    status: ProjectStatus.OPEN,
    expiresAt: dansUnMois,
  }));
  await prisma.project.createMany({ data: projets });

  // Un crédit à l'unité doit venir d'une ligne de commande (CHECK credits_source_has_one_origin).
  // La commande fictive reste PENDING : seul un webhook vérifié peut la passer à PAID.
  const sousTotal = 500 * nbCredits;
  const tps = Math.round((sousTotal * 500) / 10_000);
  const tvq = Math.round((sousTotal * 9_975) / 100_000);
  const montants = { subtotalCents: sousTotal, gstCents: tps, qstCents: tvq, totalCents: sousTotal + tps + tvq };
  await prisma.order.create({ data: { id: ids.commande, contractorId: ids.entrepreneur, ...montants } });
  await prisma.orderItem.create({
    data: {
      id: ids.ligne,
      orderId: ids.commande,
      productCodeSnapshot: "BID_CREDIT",
      productNameSnapshot: "Crédit de soumission",
      unitPriceCents: 500,
      quantity: nbCredits,
      ...montants,
    },
  });
  await prisma.credit.createMany({
    data: Array.from({ length: nbCredits }, () => ({
      contractorId: ids.entrepreneur,
      orderItemId: ids.ligne,
      source: CreditSource.UNIT_PURCHASE,
    })),
  });

  return projets.map((p) => p.id);
}

async function lancerDepots(titre: string, projetsVises: string[], nbCredits: number, offresAttendues: number) {
  console.log(`\n=== ${titre} ===`);
  console.log(`${TENTATIVES} dépôts simultanés, ${nbCredits} crédits disponibles au départ.`);

  const debut = Date.now();
  const resultats = await Promise.allSettled(
    projetsVises.map((projectId) =>
      deposerSoumission({
        contractorId: ids.entrepreneur,
        projectId,
        amountCents: OFFRE_CENTS,
        availability: "Dès janvier",
      }),
    ),
  );
  const duree = Date.now() - debut;

  const reussis = resultats.filter((r) => r.status === "fulfilled").length;
  const refus = new Map<string, number>();
  for (const r of resultats) {
    if (r.status === "rejected") {
      const message = r.reason instanceof Error ? r.reason.message : String(r.reason);
      refus.set(message, (refus.get(message) ?? 0) + 1);
    }
  }

  const offres = await prisma.bid.count({ where: { contractorId: ids.entrepreneur } });
  const utilises = await prisma.credit.count({ where: { contractorId: ids.entrepreneur, status: CreditStatus.USED } });
  const disponibles = await prisma.credit.count({
    where: { contractorId: ids.entrepreneur, status: CreditStatus.AVAILABLE },
  });

  console.log(`Dépôts réussis : ${reussis} (en ${duree} ms)`);
  for (const [message, nombre] of refus) console.log(`Refusés (${nombre}) : ${message}`);
  console.log(
    `En base : ${nombre(offres, "offre")}, ${nombre(utilises, "crédit")} USED, ${nombre(disponibles, "crédit")} AVAILABLE`,
  );

  const correct = offres === offresAttendues && utilises === offres && utilises + disponibles === nbCredits;
  console.log(
    correct
      ? `OK : aucune survente (attendu ${nombre(offresAttendues, "offre")}, chaque offre a consommé un crédit distinct).`
      : `ÉCHEC : attendu ${nombre(offresAttendues, "offre")} et autant de crédits USED.`,
  );
  return correct;
}

/**
 * Scénario 3 : un projet OPEN qui a reçu 20 offres SUBMITTED, une par entrepreneur fictif.
 * Les offres sont créées directement (ce n'est pas deposerSoumission qu'on teste ici).
 * Chaque offre a besoin de son propre crédit USED (Bid.creditId est unique).
 */
async function preparerAttribution() {
  const [projectId] = await preparer(1, TENTATIVES);
  const maintenant = new Date();
  const offres: string[] = [];

  for (let i = 1; i <= TENTATIVES; i++) {
    const n = String(i).padStart(2, "0");
    const contractorId = `${PREFIXE}entrepreneur-${n}`;
    await prisma.user.create({
      data: {
        id: contractorId,
        clerkId: `${PREFIXE}clerk-entrepreneur-${n}`,
        email: `essai-entrepreneur-${n}@exemple.ca`,
        name: `Essai Entrepreneur ${n}`,
        role: UserRole.CONTRACTOR,
        region: "Québec",
        contractorProfile: {
          create: { rbqNumber: `ESSAI-0000-0000-${n}`, specialty: "salle de bain", status: ProfileStatus.VERIFIED, verifiedAt: maintenant },
        },
      },
    });
    const credit = await prisma.credit.create({
      data: {
        contractorId,
        orderItemId: ids.ligne,
        source: CreditSource.UNIT_PURCHASE,
        status: CreditStatus.USED,
        usedAt: maintenant,
      },
    });
    const offre = await prisma.bid.create({
      data: {
        projectId,
        contractorId,
        creditId: credit.id,
        amountCents: OFFRE_CENTS - i * 10_000, // montants différents : 17 400 $, 17 300 $...
        availability: "Dès janvier",
      },
    });
    offres.push(offre.id);
  }

  return { projectId, offres };
}

async function lancerAttributions(projectId: string, offres: string[]) {
  console.log("\n=== Scénario 3 : 20 attributions simultanées du même projet, une offre différente chacune ===");

  const debut = Date.now();
  const resultats = await Promise.allSettled(
    offres.map((bidId) => attribuerProjet({ citizenId: ids.citoyen, projectId, bidId })),
  );
  const duree = Date.now() - debut;

  const reussites = resultats.filter((r) => r.status === "fulfilled");
  const refus = new Map<string, number>();
  for (const r of resultats) {
    if (r.status === "rejected") {
      const message = r.reason instanceof Error ? r.reason.message : String(r.reason);
      refus.set(message, (refus.get(message) ?? 0) + 1);
    }
  }

  const projet = await prisma.project.findUniqueOrThrow({ where: { id: projectId }, select: { status: true } });
  const acceptees = await prisma.bid.findMany({
    where: { projectId, status: BidStatus.ACCEPTED },
    select: { id: true },
  });
  const refusees = await prisma.bid.count({ where: { projectId, status: BidStatus.REJECTED } });
  const soumises = await prisma.bid.count({ where: { projectId, status: BidStatus.SUBMITTED } });

  console.log(`Attributions réussies : ${reussites.length} (en ${duree} ms)`);
  for (const [message, n] of refus) console.log(`Refusées (${n}) : ${message}`);
  console.log(
    `En base : projet ${projet.status}, ${nombre(acceptees.length, "offre")} ACCEPTED, ` +
      `${nombre(refusees, "offre")} REJECTED, ${nombre(soumises, "offre")} SUBMITTED`,
  );

  // L'offre ACCEPTED doit être celle de l'attribution qui a réussi.
  const gagnante = reussites[0]?.status === "fulfilled" ? reussites[0].value.bidAccepteeId : null;
  const correct =
    reussites.length === 1 &&
    projet.status === ProjectStatus.AWARDED &&
    acceptees.length === 1 &&
    acceptees[0].id === gagnante &&
    refusees === TENTATIVES - 1 &&
    soumises === 0;
  console.log(
    correct
      ? "OK : une seule attribution a réussi, une seule offre ACCEPTED, toutes les autres REJECTED."
      : `ÉCHEC : attendu 1 attribution réussie, projet AWARDED, 1 offre ACCEPTED et ${TENTATIVES - 1} REJECTED.`,
  );
  return correct;
}

async function main() {
  // Scénario 1 : peu de crédits, beaucoup de projets. Sans la mise à jour conditionnelle,
  // plusieurs dépôts utiliseraient le même crédit.
  const projets = await preparer(TENTATIVES, 3);
  const ok1 = await lancerDepots("Scénario 1 : 3 crédits, 20 projets différents", projets, 3, 3);

  // Scénario 2 : 20 dépôts sur le même projet. Une seule offre doit passer (RM-03),
  // et les dépôts refusés ne doivent garder aucun crédit (CA-10).
  const [projetUnique] = await preparer(1, 5);
  const ok2 = await lancerDepots(
    "Scénario 2 : 5 crédits, 20 dépôts sur le même projet",
    Array.from({ length: TENTATIVES }, () => projetUnique),
    5,
    1,
  );

  // Scénario 3 : 20 attributions simultanées du même projet, chacune avec une offre différente.
  // Une seule doit réussir : sans la mise à jour conditionnelle sur status = OPEN,
  // plusieurs offres pourraient être ACCEPTED pour le même projet.
  const { projectId, offres } = await preparerAttribution();
  const ok3 = await lancerAttributions(projectId, offres);

  if (!ok1 || !ok2 || !ok3) process.exitCode = 1;
}

// Garde : le script écrit et supprime des données dans la base configurée par .env, qui est
// la base Neon partagée de l'équipe. Il ne fait rien sans confirmation explicite.
if (process.env.ESSAI_CONFIRME !== "1") {
  console.error(
    "Essai annulé : ce script écrit et supprime des données « essai-* » dans la base partagée.\n" +
      "Pour confirmer, lance (PowerShell) : $env:ESSAI_CONFIRME=1; npm run essai:concurrence",
  );
  process.exitCode = 1;
} else {
  main()
    .catch((erreur) => {
      console.error(erreur);
      process.exitCode = 1;
    })
    .finally(async () => {
      await nettoyer();
      await prisma.$disconnect();
    });
}
