import { z } from "zod";

export const envSchema = z.object({
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
  }),

  DATABASE_URL_UNPOOLED: z.url({
    protocol: /^postgres(ql)?$/,
  }),

  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().regex(/^pk_(test|live)_.+$/),

  CLERK_SECRET_KEY: z.string().regex(/^sk_(test|live)_.+$/),

  STRIPE_SECRET_KEY: z.string().regex(/^sk_test_.+$/, "Une clé Stripe de test est requise."),

  STRIPE_WEBHOOK_SECRET: z.string().regex(/^whsec_.+$/),

  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().regex(/^pk_test_.+$/),

  NEXT_PUBLIC_APP_URL: z.url({
    protocol: /^https?$/,
  }),
});

export const env = envSchema.parse(process.env); // parse : une erreur ici est un bogue
