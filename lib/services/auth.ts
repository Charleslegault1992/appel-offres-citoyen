import "server-only";
import { currentUser } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import type { User } from "@prisma/client";

/**
 * Récupère l'utilisateur Prisma correspondant au compte Clerk connecté.
 * Crée l'enregistrement User s'il n'existe pas encore (première connexion).
 * Retourne null si personne n'est connecté.
 */
export async function obtenirUtilisateurCourant(): Promise<User | null> {
  const clerkUser = await currentUser();
  if (!clerkUser) return null;

  const existing = await prisma.user.findUnique({
    where: { clerkId: clerkUser.id },
  });

  if (existing) return existing;

  return prisma.user.create({
    data: {
      clerkId: clerkUser.id,
      email: clerkUser.emailAddresses[0]?.emailAddress ?? "",
      name: `${clerkUser.firstName ?? ""} ${clerkUser.lastName ?? ""}`.trim() || "Utilisateur",
      role: "CITIZEN",
      region: "",
    },
  });
}
