import { listerProjetsOuverts } from "@/lib/services/projet";
import { filtresProjetsSchema } from "@/lib/validation/projets";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const regions = searchParams.getAll("region");
  const resultat = filtresProjetsSchema.safeParse({ region: regions.length > 1 ? regions : regions[0] });
  if (!resultat.success) {
    return Response.json({ erreur: "Filtre de région invalide." }, { status: 400 });
  }

  const projets = await listerProjetsOuverts(resultat.data);
  return Response.json({ data: projets });
}
