import { NextRequest, NextResponse } from "next/server";
import { currentUser, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { choixRoleSchema } from "@/lib/validation/choix-role";

/**
 * POST /api/auth/choix-role
 * Reçoit le rôle choisi par le nouvel utilisateur,
 * le stocke dans publicMetadata Clerk et crée le User Prisma.
 * Le body est validé avec Zod (safeParse) conformément à L2-A3.
 */
export async function POST(req: NextRequest) {
  const clerkUser = await currentUser();
  if (!clerkUser) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }

  const body = await req.json();
  const result = choixRoleSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { error: result.error.issues[0]?.message ?? "Données invalides." },
      { status: 400 },
    );
  }

  const { role } = result.data;

  // Vérifier si l'utilisateur Prisma existe déjà
  const existant = await prisma.user.findUnique({
    where: { clerkId: clerkUser.id },
  });

  if (existant) {
    return NextResponse.json(
      { error: "Le profil existe déjà." },
      { status: 409 },
    );
  }

  // Stocker le rôle dans Clerk publicMetadata
  const clerk = await clerkClient();
  await clerk.users.updateUserMetadata(clerkUser.id, {
    publicMetadata: { role },
  });

  // Créer l'utilisateur Prisma avec le rôle choisi
  const utilisateur = await prisma.user.create({
    data: {
      clerkId: clerkUser.id,
      email: clerkUser.emailAddresses[0]?.emailAddress ?? "",
      name:
        `${clerkUser.firstName ?? ""} ${clerkUser.lastName ?? ""}`.trim() ||
        "Utilisateur",
      role,
      region: "",
    },
  });

  return NextResponse.json({ utilisateur }, { status: 201 });
}
