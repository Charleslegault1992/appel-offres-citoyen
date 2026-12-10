/** Les pages publiques ne donnent pas de droit d'écriture sur les projets. */
export function routePublique(pathname: string, method: string): boolean {
  if (pathname === "/projets/nouveau") return false;
  if (pathname === "/api/webhooks/stripe") return method === "POST";
  if (pathname === "/api/auth/choix-role") return method === "POST";
  if (/^\/(connexion|inscription)(\/.*)?$/.test(pathname)) return true;
  if (method !== "GET" && method !== "HEAD") return false;
  return (
    [
      "/",
      "/projets",
      "/catalogue",
      "/tarifs",
      "/api/catalogue",
      "/api/projets",
      "/api/tarifs",
    ].includes(pathname) || /^\/projets\/[a-zA-Z0-9_-]{1,128}$/.test(pathname)
  );
}
