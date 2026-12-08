import "server-only";
import { envSchema } from "./validation/env";

export const env = envSchema.parse(process.env);
