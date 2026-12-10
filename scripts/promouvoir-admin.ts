/**
 * L2-A8 (critère A7) : donne le rôle ADMIN à un compte neuf, pour essayer les pages /admin.
 *
 * Personne ne peut devenir administrateur par l'inscription : /inscription/choix-role n'accepte que
 * CITIZEN et CONTRACTOR (lib/validation/choix-role.ts). Ce script est le seul moyen prévu.
 *
 * Garde-fous (base Neon partagée) :
 *   - il ne modifie qu'un compte, celui du courriel donné, et seulement son champ `role` ;
 *   - il refuse un compte qui a déjà des données (profil RBQ, projets, offres, crédits, commandes,
 *     abonnements) : voir motifRefusPromotion dans lib/services/regles-admin.ts ;
 *   - il affiche le rôle avant et après.
 *
 * Le rôle choisi à l'inscription reste aussi dans publicMetadata Clerk, mais l'application ne le lit
 * que pour créer la ligne User. Ensuite, c'est User.role, dans la base, qui décide (ENF-06).
 *
 * Avant : se connecter au site (npm run dev) avec un nouveau compte Clerk de test et choisir un rôle
 * sur /inscription/choix-role, pour que la ligne User existe.
 *
 * Lancer avec (Git Bash) :
 *   ADMIN_CONFIRME=1 npm run admin:promouvoir -- courriel.admin@exemple.ca
 *
 * Le courriel est passé en argument pour ne jamais être écrit dans le code.
 */
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { motifRefusPromotion } from "@/lib/services/regles-admin";

async function promouvoir(courriel: string) {
  const compte = await prisma.user.findUnique({
    where: { email: courriel },
    select: {
      id: true,
      name: true,
      role: true,
      contractorProfile: { select: { id: true } },
      _count: { select: { projects: true, bids: true, credits: true, orders: true, subscriptions: true } },
    },
  });
  if (!compte) {
    throw new Error(
      "Aucun compte avec ce courriel. Connecte-toi d'abord au site (npm run dev) avec ce compte " +
        "et choisis un rôle sur /inscription/choix-role.",
    );
  }

  const motif = motifRefusPromotion({
    role: compte.role,
    aUnProfilRbq: compte.contractorProfile !== null,
    nbProjets: compte._count.projects,
    nbOffres: compte._count.bids,
    nbCredits: compte._count.credits,
    nbCommandes: compte._count.orders,
    nbAbonnements: compte._count.subscriptions,
  });
  if (motif) throw new Error(`Annulé : ${motif}`);

  // Mise à jour conditionnelle : si le rôle a changé depuis la lecture, rien n'est modifié.
  const { count } = await prisma.user.updateMany({
    where: { id: compte.id, role: compte.role },
    data: { role: UserRole.ADMIN },
  });
  if (count !== 1) throw new Error("Annulé : le compte a changé pendant l'opération. Relance le script.");

  console.log(`${compte.name} : ${compte.role} → ${UserRole.ADMIN}.`);
  console.log("Ouvre : http://localhost:3000/admin/profils et http://localhost:3000/admin/commandes");
}

const courriel = process.argv[2];

if (process.env.ADMIN_CONFIRME !== "1") {
  console.error(
    "Annulé : ce script modifie le rôle d'un compte dans la base partagée.\n" +
      "Pour confirmer (Git Bash) : ADMIN_CONFIRME=1 npm run admin:promouvoir -- courriel.admin@exemple.ca",
  );
  process.exitCode = 1;
} else if (!courriel) {
  console.error("Indique le courriel du compte après « -- ».");
  process.exitCode = 1;
} else {
  promouvoir(courriel)
    .catch((erreur) => {
      console.error(erreur instanceof Error ? erreur.message : erreur);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
