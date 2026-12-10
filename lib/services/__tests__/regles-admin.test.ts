import { describe, expect, it } from "vitest";
import { estAdmin, motifRefusPromotion, type ComptePourPromotion } from "../regles-admin";

describe("L2-A8 ENF-06 : seul un ADMIN accède à l'administration (critère A7)", () => {
  it("accepte un administrateur", () => {
    expect(estAdmin("ADMIN")).toBe(true);
  });

  it("refuse un citoyen, un entrepreneur ou un utilisateur sans rôle", () => {
    for (const role of ["CITIZEN", "CONTRACTOR", null, undefined] as const) {
      expect(estAdmin(role)).toBe(false);
    }
  });
});

describe("L2-A8 : promotion d'un compte en ADMIN par le script", () => {
  const compteNeuf: ComptePourPromotion = {
    role: "CITIZEN",
    aUnProfilRbq: false,
    nbProjets: 0,
    nbOffres: 0,
    nbCredits: 0,
    nbCommandes: 0,
    nbAbonnements: 0,
  };

  it("permet de promouvoir un compte neuf, citoyen ou entrepreneur", () => {
    expect(motifRefusPromotion(compteNeuf)).toBeNull();
    expect(motifRefusPromotion({ ...compteNeuf, role: "CONTRACTOR" })).toBeNull();
  });

  it("refuse un compte déjà administrateur", () => {
    expect(motifRefusPromotion({ ...compteNeuf, role: "ADMIN" })).toMatch(/déjà administrateur/);
  });

  it("refuse un compte qui a déjà des données (base partagée)", () => {
    for (const donnees of [
      { aUnProfilRbq: true },
      { nbProjets: 1 },
      { nbOffres: 1 },
      { nbCredits: 1 },
      { nbCommandes: 1 },
      { nbAbonnements: 1 },
    ]) {
      expect(motifRefusPromotion({ ...compteNeuf, ...donnees })).toMatch(/déjà des données/);
    }
  });
});
