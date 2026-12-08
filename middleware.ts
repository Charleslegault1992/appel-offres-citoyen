import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

/**
 * Routes publiques accessibles sans connexion.
 * Tout le reste exige un compte Clerk.
 */
const isPublicRoute = createRouteMatcher([
  "/",
  "/connexion(.*)",
  "/inscription(.*)",
  "/projets(.*)",
  "/catalogue(.*)",
  "/tarifs(.*)",
  "/api/catalogue(.*)",
  "/api/projets(.*)",
  "/api/tarifs(.*)",
]);

export default clerkMiddleware(async (auth, request) => {
  if (!isPublicRoute(request)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
