import { describe, expect, it } from "vitest";
import { decisionProfilSchema } from "./admin";

describe("L2-A8 RM-01 : validation de la décision sur un profil RBQ", () => {
  const decision = { profileId: "cm1profil123", rbqNumber: "5555-1234-01", decision: "VERIFIER" };

  it("accepte une vérification ou un refus", () => {
    expect(decisionProfilSchema.parse(decision)).toEqual(decision);
    expect(decisionProfilSchema.parse({ ...decision, decision: "REFUSER" }).decision).toBe("REFUSER");
  });

  it("refuse une décision inconnue, un identifiant mal formé ou un numéro RBQ invalide", () => {
    for (const donnees of [
      { ...decision, decision: "VERIFIED" },
      { ...decision, profileId: "a/b" },
      { ...decision, rbqNumber: "123" },
      { profileId: decision.profileId, rbqNumber: decision.rbqNumber },
    ]) {
      expect(decisionProfilSchema.safeParse(donnees).success).toBe(false);
    }
  });

  it("ENF-06 : refuse un champ en trop, comme un status envoyé par le navigateur", () => {
    expect(decisionProfilSchema.safeParse({ ...decision, status: "VERIFIED" }).success).toBe(false);
  });
});
