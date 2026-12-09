import { describe, expect, it } from "vitest";
import { profilEntrepreneurSchema } from "./profil";

describe("US-05 : validation du profil entrepreneur", () => {
  const profil = {
    rbqNumber: "1234-5678-01",
    specialty: "Rénovation résidentielle",
  };

  it("accepte un profil valide", () => {
    expect(profilEntrepreneurSchema.safeParse(profil).success).toBe(true);
  });

  it("refuse un numéro RBQ invalide", () => {
    expect(profilEntrepreneurSchema.safeParse({
      ...profil,
      rbqNumber: "123",
    }).success).toBe(false);
  });

  it("refuse une spécialité vide", () => {
    expect(profilEntrepreneurSchema.safeParse({
      ...profil,
      specialty: "",
    }).success).toBe(false);
  });

  it("refuse un statut de vérification imposé", () => {
    expect(profilEntrepreneurSchema.safeParse({
      ...profil,
      status: "VERIFIED",
    }).success).toBe(false);
  });
});