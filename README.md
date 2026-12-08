# Appel d'offres citoyen

Plateforme Web transactionnelle québécoise où les citoyens publient gratuitement leurs travaux résidentiels et où les entrepreneurs paient pour déposer une soumission.

## Équipe

- Eva Bessette
- Marc-André Dufour
- Charles Legault

## Documentation

- [Cahier des charges](docs/cahier-des-charges.md)
- [Diagrammes de classes et de séquence](docs/classes.md)
- [Maquettes](docs/maquettes/)

## Base de données

Le schéma Prisma cible PostgreSQL sur Neon. Les montants sont stockés en cents et la migration initiale ajoute les contraintes financières décrites dans le cahier des charges.

```powershell
npm install
Copy-Item .env.example .env
# Remplir DATABASE_URL_UNPOOLED avec l'URL directe fournie par Neon.
npm run prisma:validate
npm run prisma:generate
npm run db:deploy
npm run db:seed
```

`db:deploy` applique les migrations existantes sans en générer une nouvelle. Ne jamais versionner `.env` ni afficher son contenu dans un terminal partagé.

`db:seed` ajoute ou remet à jour des données fictives de démonstration. Il écrit dans la base configurée par `DATABASE_URL_UNPOOLED`; vérifiez toujours la cible avant de le lancer.

## Comptes de test du seed

| Courriel | Rôle | Usage |
| --- | --- | --- |
| `admin@exemple.ca` | `ADMIN` | Administration |
| `citoyen@exemple.ca` | `CITIZEN` | Publication d'un projet |
| `entrepreneur@exemple.ca` | `CONTRACTOR` | Achat et soumission |

Le seed est idempotent et contient aussi deux produits, leurs prix en cents, un projet ouvert, une commande payée, sa ligne avec snapshot, un crédit disponible et l'événement webhook fictif correspondant. Les identifiants Stripe de prix restent vides : le parcours du Laboratoire 3 utilisera `price_data` avec les montants relus dans la base.

## Développement

```powershell
npm install
npm run prisma:generate
npm run dev
```

L'application répond sur `http://localhost:3000`. Avant une PR :

```powershell
npm run typecheck
npm run lint
npm run build
```

## Essai de concurrence (L2-A4)

Le dépôt d'une offre (`lib/services/soumissions.ts`) consomme un crédit et crée l'offre dans une seule transaction Prisma. Le script ci-dessous lance 20 dépôts simultanés pour le même entrepreneur, puis vérifie en base qu'aucun crédit n'a payé deux offres (RM-03, ENF-07).

```powershell
$env:ESSAI_CONFIRME=1; npm run essai:concurrence
```

Le script écrit dans la base configurée par `.env`, qui est la base Neon partagée de l'équipe. Sans `ESSAI_CONFIRME=1`, il s'arrête sans rien modifier. Il crée des données fictives dont les identifiants commencent par `essai-`, puis les supprime à la fin. Si le script plante et que ce nettoyage échoue aussi, des données `essai-*` peuvent rester en base : elles sont supprimées au début de l'exécution suivante, avant la création des nouvelles données.

Sortie obtenue :

```text
=== Scénario 1 : 3 crédits, 20 projets différents ===
20 dépôts simultanés, 3 crédits disponibles au départ.
Dépôts réussis : 3 (en 1047 ms)
Refusés (17) : Vous n'avez aucun crédit disponible. Achetez un crédit ou abonnez-vous à Pro.
En base : 3 offres, 3 crédits USED, 0 crédit AVAILABLE
OK : aucune survente (attendu 3 offres, chaque offre a consommé un crédit distinct).

=== Scénario 2 : 5 crédits, 20 dépôts sur le même projet ===
20 dépôts simultanés, 5 crédits disponibles au départ.
Dépôts réussis : 1 (en 979 ms)
Refusés (19) : Vous avez déjà soumis une offre pour ce projet. Aucun crédit n'a été utilisé.
En base : 1 offre, 1 crédit USED, 4 crédits AVAILABLE
OK : aucune survente (attendu 1 offre, chaque offre a consommé un crédit distinct).
```

Le crédit est pris par une mise à jour conditionnelle (`updateMany` avec `status: AVAILABLE` dans le `where`, puis vérification de `count === 1`). Quand deux dépôts visent le même crédit, PostgreSQL verrouille la ligne : le second attend, réévalue la condition, ne trouve plus le crédit disponible et passe au suivant. Dans le scénario 2, la contrainte unique `(projectId, contractorId)` refuse les offres en double : la transaction est annulée (`ROLLBACK`) et le crédit redevient disponible.

## Architecture

```text
Navigateur
   |
   v
app/                         Pages et points d'entrée HTTP
   |
   v
lib/services/                Logique métier réutilisable
   |
   v
lib/prisma.ts                Accès unique à PostgreSQL avec Prisma
```

Les pages et Route Handlers restent minces : ils reçoivent la requête, délèguent au service, puis construisent la réponse. Les composants client n'accèdent jamais à Prisma. Les modules serveur qui utilisent la base ou des secrets importent `server-only`.
