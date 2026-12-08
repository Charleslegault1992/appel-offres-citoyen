import { listerProjetsOuverts } from "@/lib/services/projet";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const region = searchParams.get("region") || undefined;

  const projets = await listerProjetsOuverts(region ? { region } : undefined);
  return Response.json({ data: projets });
}
