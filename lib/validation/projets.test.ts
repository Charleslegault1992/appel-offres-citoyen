import { describe, expect, it } from "vitest";
import { filtresProjetsSchema, projetIdSchema } from "./projets";

describe("US-04 : validation des URL de projets", () => {
  it("accepte un filtre valide ou absent", () => {
    expect(filtresProjetsSchema.safeParse({}).success).toBe(true);
    expect(filtresProjetsSchema.parse({ region: " Laval " }).region).toBe("Laval");
  });

  it("refuse les filtres répétés, vides ou trop longs", () => {
    for (const region of [["Laval", "Québec"], " ", "a".repeat(101)]) {
      expect(filtresProjetsSchema.safeParse({ region }).success).toBe(false);
    }
  });

  it("valide les identifiants de projets", () => {
    expect(projetIdSchema.safeParse("seed-project-kitchen").success).toBe(true);
    expect(projetIdSchema.safeParse("a/b").success).toBe(false);
    expect(projetIdSchema.safeParse("").success).toBe(false);
  });
});
