import "server-only";
import Stripe from "stripe";
import { env } from "@/lib/validation/env";

export const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
  apiVersion: "2026-11-18.endive",
});
