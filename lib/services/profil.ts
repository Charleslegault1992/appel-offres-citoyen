import "server-only";
import { ProfileStatus, type ContractorProfile, type UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { estRbqDejaPris, motifRefusProfil } from "@/lib/services/regles-profil";

/** Erreur métier prévue : son message peut être affiché tel quel à l'entrepreneur. */
export class ProfilError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProfilError";
  }
}

export type EnregistrementProfil = {
  utilisateur: { id: string; role: UserRole };
  rbqNumber: string;
  specialty: string;
};

export async function lireProfil(userId: string): Promise<ContractorProfile | null> {
  return prisma.contractorProfile.findUnique({ where: { userId } });
}

/**
 * US-05 : crée ou corrige le profil RBQ de l'entrepreneur.
 *
 * Le statut n'est jamais lu du formulaire : le serveur impose PENDING. Seul un administrateur
 * pourra le passer à VERIFIED (L2-A8). Tant que le profil n'est pas VERIFIED, deposerSoumission
 * refuse les offres sans consommer de crédit (RM-01, CA-04).
 */
export async function enregistrerProfil({ utilisateur, rbqNumber, specialty }: EnregistrementProfil): Promise<void> {
  const existant = await lireProfil(utilisateur.id);

  const motif = motifRefusProfil(utilisateur.role, existant?.status ?? null);
  if (motif) throw new ProfilError(motif);

  try {
    if (!existant) {
      await prisma.contractorProfile.create({
        data: { userId: utilisateur.id, rbqNumber, specialty, status: ProfileStatus.PENDING },
      });
      return;
    }

    // Mise à jour conditionnelle : si un administrateur a vérifié le profil entre la lecture
    // ci-dessus et cette écriture, le filtre sur le statut ne trouve rien (count === 0)
    // et le profil vérifié reste intact.
    const { count } = await prisma.contractorProfile.updateMany({
      where: { userId: utilisateur.id, status: { in: [ProfileStatus.PENDING, ProfileStatus.REJECTED] } },
      data: { rbqNumber, specialty, status: ProfileStatus.PENDING, verifiedAt: null },
    });
    if (count !== 1) {
      throw new ProfilError(motifRefusProfil(utilisateur.role, ProfileStatus.VERIFIED) ?? "Profil introuvable.");
    }
  } catch (erreur) {
    // Contrainte unique rbq_number : un autre compte utilise déjà ce numéro.
    if (estRbqDejaPris(erreur)) {
      throw new ProfilError("Ce numéro RBQ est déjà associé à un autre compte.");
    }
    throw erreur;
  }
}
