import { describe, expect, it } from "vitest";
import { envSchema } from "./env";

describe("A3 : validation des variables d'environnement", () => {
  const environnement = {
    DATABASE_URL: "postgresql://test:test@localhost:5432/test",
    DATABASE_URL_UNPOOLED: "postgresql://test:test@localhost:5432/test",
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_test_fictive",
    CLERK_SECRET_KEY: "sk_test_fictive",
    STRIPE_SECRET_KEY: "sk_test_fictive",
    STRIPE_WEBHOOK_SECRET: "whsec_fictive",
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_fictive",
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  };

  it("accepte un environnement valide", () => {
    expect(envSchema.safeParse(environnement).success).toBe(true);
  });

  it("refuse une variable manquante", () => {
    expect(envSchema.safeParse({
      ...environnement,
      DATABASE_URL: undefined,
    }).success).toBe(false);
  });

  it("refuse une URL de base de données invalide", () => {
    expect(envSchema.safeParse({
      ...environnement,
      DATABASE_URL: "https://exemple.com",
    }).success).toBe(false);
  });

  it("refuse une clé Stripe de production", () => {
    expect(envSchema.safeParse({
      ...environnement,
      STRIPE_SECRET_KEY: "sk_live_fictive",
    }).success).toBe(false);
  });
});