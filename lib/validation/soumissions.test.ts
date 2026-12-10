import { describe, expect, it } from "vitest";
import { soumissionSchema } from "./soumissions";

describe("US-07 : validation des soumissions", () => {
  const soumission = {
    projectId: "projet123",
    montant: "17500",
    availability: "Disponible en janvier",
  };

  it("accepte une soumission valide", () => {
    const resultat = soumissionSchema.parse(soumission);

    expect(resultat.amountCents).toBe(1750000);
  });

  it("refuse un montant invalide", () => {
    expect(soumissionSchema.safeParse({
      ...soumission,
      montant: "-100",
    }).success).toBe(false);
  });

  it("refuse une disponibilité vide", () => {
    expect(soumissionSchema.safeParse({
      ...soumission,
      availability: "",
    }).success).toBe(false);
  });

  it("A3 : un montant de 0 $ donne un message en français sous le champ montant", () => {
    const resultat = soumissionSchema.safeParse({ ...soumission, montant: "0" });

    expect(resultat.success).toBe(false);
    if (!resultat.success) {
      expect(resultat.error.issues.map((p) => [p.path[0], p.message])).toEqual([
        ["montant", "Le montant doit être supérieur à 0 $."],
      ]);
    }
  });

  it("A3 : un montant vide donne une erreur sous le champ montant seulement", () => {
    const resultat = soumissionSchema.safeParse({ ...soumission, montant: "" });

    expect(resultat.success).toBe(false);
    if (!resultat.success) {
      expect(resultat.error.issues.map((p) => [p.path[0], p.message])).toEqual([["montant", "Montant invalide."]]);
    }
  });

  it("CA-15 : le schéma convertit 19 000,00 $ en cents exacts (le budget est vérifié par le service)", () => {
    expect(soumissionSchema.parse({ ...soumission, montant: "19000,00" }).amountCents).toBe(1900000);
  });

  it("ENF-06 : refuse une identité entrepreneur imposée", () => {
    expect(soumissionSchema.safeParse({
      ...soumission,
      contractorId: "autre-utilisateur",
    }).success).toBe(false);
  });
});