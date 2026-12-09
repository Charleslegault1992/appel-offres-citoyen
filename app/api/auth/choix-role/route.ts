import { NextRequest, NextResponse } from "next/server";
import { currentUser, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import type { UserRole } from "@prisma/client";

const ROLES_VALIDES: UserRole[] = ["CITIZEN", "CONTRACTOR"];

/**
 * POST /api/auth/choix-role
 * Reçoit le rôle choisi par le nouvel utilisateur,
 * le stocke dans publicMetadata Clerk et crée le User Prisma.
 */
export async function POST(req: NextRequest) {
  const clerkUser = await currentUser();
  if (!clerkUser) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }

  const body = await req.json();
  const role = body.role as UserRole;

  if (!ROLES_VALIDES.includes(role)) {
    return NextResponse.json(
      { error: "Rôle invalide. Choisissez CITIZEN ou CONTRACTOR." },
      { status: 400 },
    );
  }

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
