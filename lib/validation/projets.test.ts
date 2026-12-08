import { describe, expect, it } from "vitest";
import {
  filtresProjetsSchema,
  projetIdSchema,
  creationProjetSchema,
  validerFormulaireProjet,
} from "./projets";

describe("US-04 : validation des URL de projets", () => {
  it("accepte un filtre valide ou absent", () => {
    expect(filtresProjetsSchema.safeParse({}).success).toBe(true);
    expect(filtresProjetsSchema.parse({ region: " Laval " }).region).toBe(
      "Laval",
    );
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

describe("US-02 : validation de la création d'un projet", () => {
  const projet = {
    title: "Rénover une cuisine",
    description: "Changer les armoires",
    region: "Québec",
    budgetCents: "25000",
  };

  it("accepte un projet valide", () => {
    const resultat = creationProjetSchema.parse(projet);

    expect(resultat.budgetCents).toBe(2500000);
  });

  it("refuse un budget invalide", () => {
    expect(
      creationProjetSchema.safeParse({
        ...projet,
        budgetCents: "-50",
      }).success,
    ).toBe(false);
  });

  it("refuse un titre vide", () => {
    expect(
      creationProjetSchema.safeParse({
        ...projet,
        title: "",
      }).success,
    ).toBe(false);
  });

  it("refuse une identité citoyenne imposée", () => {
    expect(
      creationProjetSchema.safeParse({
        ...projet,
        citizenId: "autre-utilisateur",
      }).success,
    ).toBe(false);
  });

  it("accepte un projet sans photo", () => {
    expect(creationProjetSchema.parse(projet).images).toEqual([]);
  });

  it("accepte une photo HTTPS", () => {
    expect(
      creationProjetSchema.safeParse({
        ...projet,
        images: ["https://exemple.com/photo.jpg"],
      }).success,
    ).toBe(true);
  });

  it("refuse une URL de photo invalide", () => {
    expect(
      creationProjetSchema.safeParse({
        ...projet,
        images: ["bonjour"],
      }).success,
    ).toBe(false);
  });

  it("refuse plus de trois photos", () => {
    expect(
      creationProjetSchema.safeParse({
        ...projet,
        images: [
          "https://exemple.com/1.jpg",
          "https://exemple.com/2.jpg",
          "https://exemple.com/3.jpg",
          "https://exemple.com/4.jpg",
        ],
      }).success,
    ).toBe(false);
  });
});

describe("US-02 : validation du formulaire", () => {
  function creerFormulaire() {
    const formulaire = new FormData();

    formulaire.set("title", "Rénover une cuisine");
    formulaire.set("description", "Changer les armoires");
    formulaire.set("region", "Québec");
    formulaire.set("budgetCents", "18000");

    return formulaire;
  }

  it("convertit correctement le budget du formulaire", () => {
    const resultat = validerFormulaireProjet(creerFormulaire());

    expect(resultat.success).toBe(true);

    if (resultat.success) {
      expect(resultat.data.budgetCents).toBe(1800000);
    }
  });

  it("refuse un budget de zéro", () => {
    const formulaire = creerFormulaire();
    formulaire.set("budgetCents", "0");

    expect(validerFormulaireProjet(formulaire).success).toBe(false);
  });

  it("ignore les champs de photos vides", () => {
    const formulaire = creerFormulaire();

    formulaire.append("images", "https://exemple.com/photo.jpg");
    formulaire.append("images", "");

    const resultat = validerFormulaireProjet(formulaire);

    expect(resultat.success).toBe(true);

    if (resultat.success) {
      expect(resultat.data.images).toEqual(["https://exemple.com/photo.jpg"]);
    }
  });
});
