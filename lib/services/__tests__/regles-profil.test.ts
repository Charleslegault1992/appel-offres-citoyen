import { describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import { estRbqDejaPris, motifRefusProfil } from "../regles-profil";

function erreurP2002(target: unknown) {
  return new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
    code: "P2002",
    clientVersion: "test",
    meta: { target },
  });
}

describe("US-05 ENF-06 : qui peut enregistrer un profil RBQ", () => {
  it("permet à un entrepreneur sans profil de l'enregistrer", () => {
    expect(motifRefusProfil("CONTRACTOR", null)).toBeNull();
  });

  it("refuse un citoyen", () => {
    expect(motifRefusProfil("CITIZEN", null)).toMatch(/entrepreneur/);
  });

  it("permet de corriger un profil PENDING ou REJECTED", () => {
    expect(motifRefusProfil("CONTRACTOR", "PENDING")).toBeNull();
    expect(motifRefusProfil("CONTRACTOR", "REJECTED")).toBeNull();
  });

  it("refuse de modifier un profil VERIFIED", () => {
    expect(motifRefusProfil("CONTRACTOR", "VERIFIED")).toMatch(/déjà vérifié/);
  });
});

describe("US-05 : numéro RBQ déjà pris (P2002)", () => {
  it("reconnaît la contrainte unique rbq_number, sous forme de colonnes ou de nom", () => {
    expect(estRbqDejaPris(erreurP2002(["rbq_number"]))).toBe(true);
    expect(estRbqDejaPris(erreurP2002("contractor_profiles_rbq_number_key"))).toBe(true);
  });

  it("ignore un P2002 sur une autre contrainte (user_id)", () => {
    expect(estRbqDejaPris(erreurP2002(["user_id"]))).toBe(false);
  });

  it("ignore une erreur qui n'est pas un P2002", () => {
    expect(estRbqDejaPris(new Error("panne"))).toBe(false);
  });
});
