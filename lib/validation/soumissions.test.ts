import { describe, expect, it } from "vitest";
import { soumissionSchema } from "./soumissions";

describe("US-07 : validation des soumissions", () => {
  const soumission = {
    projectId: "projet123",
    amountCents: "17500",
    availability: "Disponible en janvier",
  };

  it("accepte une soumission valide", () => {
    const resultat = soumissionSchema.parse(soumission);

    expect(resultat.amountCents).toBe(1750000);
  });

  it("refuse un montant invalide", () => {
    expect(soumissionSchema.safeParse({
      ...soumission,
      amountCents: "-100",
    }).success).toBe(false);
  });

  it("refuse une disponibilité vide", () => {
    expect(soumissionSchema.safeParse({
      ...soumission,
      availability: "",
    }).success).toBe(false);
  });

  it("refuse une identité entrepreneur imposée", () => {
    expect(soumissionSchema.safeParse({
      ...soumission,
      contractorId: "autre-utilisateur",
    }).success).toBe(false);
  });
});