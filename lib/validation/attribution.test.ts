import { describe, expect, it } from "vitest";
import { attributionSchema } from "./attribution";

describe("US-09 RM-09 : validation de l'attribution d'un projet", () => {
  const attribution = { projectId: "seed-project-kitchen", bidId: "cm1offre123" };

  it("accepte un projet et une offre valides", () => {
    expect(attributionSchema.parse(attribution)).toEqual(attribution);
  });

  it("refuse un identifiant vide, manquant ou mal formé", () => {
    for (const donnees of [
      { ...attribution, bidId: "" },
      { projectId: attribution.projectId },
      { ...attribution, projectId: "a/b" },
      { ...attribution, bidId: null },
    ]) {
      expect(attributionSchema.safeParse(donnees).success).toBe(false);
    }
  });

  it("ENF-06 : refuse un champ en trop, comme un citizenId envoyé par le navigateur", () => {
    const resultat = attributionSchema.safeParse({ ...attribution, citizenId: "autre-citoyen" });

    expect(resultat.success).toBe(false);
  });
});
