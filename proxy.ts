import { clerkMiddleware } from "@clerk/nextjs/server";
import { routePublique } from "@/lib/validation/routes-publiques";

export default clerkMiddleware(async (auth, request) => {
  if (!routePublique(request.nextUrl.pathname, request.method)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
