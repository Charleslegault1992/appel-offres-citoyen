import "server-only";
import { currentUser } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import type { User } from "@prisma/client";
import type { UserRole } from "@prisma/client";

/**
 * Récupère l'utilisateur Prisma correspondant au compte Clerk connecté.
 * Le rôle est lu depuis publicMetadata Clerk (défini lors du choix post-inscription).
 * Crée l'enregistrement User s'il n'existe pas encore et que le rôle a été choisi.
 * Retourne null si personne n'est connecté ou si le rôle n'a pas encore été choisi.
 */
export async function obtenirUtilisateurCourant(): Promise<User | null> {
  const clerkUser = await currentUser();
  if (!clerkUser) return null;

  const existing = await prisma.user.findUnique({
    where: { clerkId: clerkUser.id },
  });

  if (existing) return existing;

  // Le rôle doit avoir été choisi via /inscription/choix-role
  const role = (clerkUser.publicMetadata as { role?: UserRole }).role;
  if (!role) return null;

  return prisma.user.create({
    data: {
      clerkId: clerkUser.id,
      email: clerkUser.emailAddresses[0]?.emailAddress ?? "",
      name: `${clerkUser.firstName ?? ""} ${clerkUser.lastName ?? ""}`.trim() || "Utilisateur",
      role,
      region: "",
    },
  });
}
