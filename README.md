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

## Installation complète

À partir d'un ordinateur neuf :

```powershell
git clone https://github.com/Charleslegault1992/appel-offres-citoyen.git
Set-Location appel-offres-citoyen
Copy-Item .env.example .env
# Remplir .env avec votre base PostgreSQL, vos clés Clerk et vos clés Stripe de test.
npm install
npx prisma migrate deploy
npx prisma generate
npx prisma db seed
npm run build
npm test
npm run dev
```

L'application répond sur `http://localhost:3000`. Le webhook Stripe doit être lancé dans un deuxième terminal selon la section [Webhook Stripe](#webhook-stripe-l3-b3). Les commandes Prisma doivent être exécutées depuis la racine afin que la configuration du projet soit chargée.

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

Ces comptes n'ont pas de vrai compte Clerk : ils servent de données (auteurs de projets, commandes), mais on ne peut pas s'y connecter.

### Accéder à l'administration

Les pages `/admin/profils` (vérification des numéros RBQ) et `/admin/commandes` (statut de paiement) sont réservées au rôle `ADMIN`, vérifié sur le serveur. L'inscription ne propose pas ce rôle. Pour l'obtenir :

1. Inscrivez-vous avec un nouveau compte Clerk de test, par exemple `nom.admin+clerk_test@example.com` (code de vérification `424242` en développement).
2. Choisissez un rôle sur `/inscription/choix-role`.
3. Lancez dans Git Bash :

```bash
ADMIN_CONFIRME=1 npm run admin:promouvoir -- nom.admin+clerk_test@example.com
```

Le script refuse un compte qui a déjà des données (profil RBQ, projets, offres, crédits, commandes ou abonnements).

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

## Scénario de démonstration

1. Ouvrir `/catalogue` et vérifier que le crédit de soumission et l'abonnement Pro viennent de la base.
2. Ouvrir `/tarifs` et vérifier les montants québécois : crédit à 5,75 $ taxes comprises et Pro à 34,48 $ par mois.
3. Créer un compte entrepreneur, choisir le rôle `CONTRACTOR`, puis remplir le profil RBQ dans `/profil`.
4. Avec un compte administrateur, ouvrir `/admin/profils` et approuver le profil RBQ.
5. Revenir au compte entrepreneur, ajouter un crédit au panier, régler explicitement la quantité finale à 2, puis recharger la page : le panier doit rester présent avec deux crédits.
6. Avec un nouveau compte Clerk citoyen (rôle `CITIZEN`), publier un projet via `/projets/nouveau` et conserver ce compte pour l'étape 10. Revenir au compte entrepreneur, ouvrir `/projets`, filtrer par région et consulter ce projet ouvert, à utiliser aussi aux étapes 9 et 10; l'adresse précise du citoyen ne doit pas être affichée.
7. Effectuer le paiement de test avec la carte `4242 4242 4242 4242`, puis attendre la confirmation du webhook.
8. Vérifier dans `/compte` que la commande est `PAID` et que deux crédits `AVAILABLE` ont été ajoutés une seule fois.
9. Déposer une offre sous le budget d'un projet; vérifier qu'un seul crédit passe à `USED` et qu'une deuxième offre au même projet est refusée.
10. Avec le citoyen propriétaire, comparer les offres dans `/mes-projets/[id]`, attribuer le projet et vérifier qu'une deuxième attribution est refusée.

## Webhook Stripe (L3-B3)

Adresse du webhook : `POST /api/webhooks/stripe` (en local : `http://localhost:3000/api/webhooks/stripe`).

C'est la seule preuve d'un paiement (RM-05). La route lit le corps brut, vérifie l'en-tête `stripe-signature` avec `STRIPE_WEBHOOK_SECRET` et répond 400 si la signature est absente ou invalide, sans rien modifier dans la base. Un événement dont la signature est valide reçoit une réponse 200, même si son type n'est pas traité.

Pour recevoir les événements de Stripe en local, avec la [Stripe CLI](https://docs.stripe.com/stripe-cli) (mode test) :

```powershell
stripe login
stripe listen --events checkout.session.completed,checkout.session.expired,checkout.session.async_payment_succeeded,invoice.paid,invoice.payment_failed,customer.subscription.updated,customer.subscription.deleted,charge.refunded --forward-to localhost:3000/api/webhooks/stripe
```

Les versions récentes de la Stripe CLI exigent `--events` : la liste reprend les événements de la section 3.4 du cahier des charges.

`stripe listen` affiche un secret `whsec_...` : copiez-le dans `STRIPE_WEBHOOK_SECRET` du fichier `.env`, puis redémarrez `npm run dev`. Dans un autre terminal, `stripe trigger checkout.session.completed` envoie un événement de test.

## Cycle de vie des commandes (L3-B5)

```mermaid
stateDiagram-v2
    [*] --> PENDING : creerCommandePending()
    PENDING --> PAID : checkout.session.completed (webhook)
    PENDING --> PAID : checkout.session.async_payment_succeeded (webhook, paiement différé)
    PENDING --> CANCELED : checkout.session.expired (webhook)
    PENDING --> CANCELED : npm run stripe:expirer (script)
    PAID --> [*]
    CANCELED --> [*]
```

- **PENDING → PAID** : uniquement via le webhook signé `checkout.session.completed`, ou `checkout.session.async_payment_succeeded` pour un paiement différé (RM-05). La fonction `confirmerCommande` vérifie le `payment_status`, la devise, le montant et le `stripeCheckoutSessionId`, puis crée les crédits dans la même transaction (RM-06).
- **PENDING → CANCELED** : via le webhook `checkout.session.expired` ou le script d'expiration ci-dessous.
- **PAID** et **CANCELED** sont des états terminaux — aucune transition sortante.

### Script d'expiration (`npm run stripe:expirer`)

Expire les commandes PENDING dont la session Stripe a dépassé 35 minutes (marge de 4 min au-delà du `expires_at` de 31 min de Stripe).

```powershell
npm run stripe:expirer
```

Le script vérifie chaque commande auprès de l'API Stripe avant d'agir :
- **Session payée** : laissée PENDING — le webhook signé finira par arriver (RM-05).
- **Session encore active** : laissée PENDING — le client peut encore payer.
- **Erreur API Stripe** : laissée PENDING par prudence.
- **Session expirée** : passée à CANCELED.

## Scénarios de test Stripe (L3-B7)

Tous les tests se font en **mode test** de Stripe. Aucune carte réelle n'est utilisée.

### Prérequis

1. Lancer l'application (`npm run dev`).
2. Dans un autre terminal, démarrer la Stripe CLI :

```powershell
stripe login
stripe listen --events checkout.session.completed,checkout.session.expired,checkout.session.async_payment_succeeded,invoice.paid,invoice.payment_failed,customer.subscription.updated,customer.subscription.deleted,charge.refunded --forward-to localhost:3000/api/webhooks/stripe
```

3. Copier le secret `whsec_...` affiché par `stripe listen` dans `STRIPE_WEBHOOK_SECRET` du fichier `.env`, puis redémarrer `npm run dev`.
4. Se connecter en tant qu'entrepreneur avec un profil RBQ vérifié.

### Scénario 1 — Paiement réussi (carte 4242)

1. Aller sur `/tarifs` → cliquer « Acheter un crédit ».
2. Sur la page Stripe Checkout, entrer la carte de test : `4242 4242 4242 4242`, date future, CVC quelconque.
3. **Résultat attendu :**
   - Le terminal `stripe listen` affiche `checkout.session.completed` avec `[200]`.
   - La commande passe de `PENDING` à `PAID` dans `/admin/commandes`.
   - Un crédit `AVAILABLE` est créé pour l'entrepreneur.

### Scénario 2 — Carte refusée (carte 9995)

1. Aller sur `/tarifs` → cliquer « Acheter un crédit ».
2. Sur la page Stripe Checkout, entrer la carte de test : `4000 0000 0000 9995`, date future, CVC quelconque.
3. **Résultat attendu :**
   - Stripe affiche « Votre carte a des fonds insuffisants. »
   - La commande reste `PENDING` — aucun webhook `checkout.session.completed` n'est envoyé.
   - Aucun crédit n'est créé (RM-05, CA-07).

### Scénario 3 — Abandon

1. Aller sur `/tarifs` → cliquer « Acheter un crédit ».
2. Sur la page Stripe Checkout, cliquer la flèche « ← » pour revenir au site.
3. **Résultat attendu :**
   - L'utilisateur est redirigé vers `/checkout/annulation`.
   - La commande reste `PENDING` tant que la session Stripe n'a pas expiré.
   - Aucun crédit n'est créé.
   - Note : fermer l'onglet directement ne déclenche pas de redirection.

### Scénario 4 — Expiration de la session

1. Créer un achat (scénario 1 ou 3), puis ne pas compléter le paiement.
2. Attendre 31 minutes (délai configuré dans `checkout.ts`) pour que la session expire.
3. **Résultat attendu :**
   - Stripe envoie `checkout.session.expired` → le terminal affiche `[200]`.
   - La commande passe de `PENDING` à `CANCELED`.
   - Aucun crédit n'est créé (CA-07).
   - Le script `npm run stripe:expirer` traite uniquement les commandes dont la session est déjà expirée côté Stripe.

Le produit vendu est un droit de soumission numérique : il n'existe aucun stock physique ni aucune place réservée à remettre. Tant que la commande est `PENDING`, aucun crédit n'est créé. L'expiration compense donc l'achat en passant atomiquement la commande à `CANCELED`; aucun crédit n'est accordé et aucun inventaire n'a à être restauré.

## Captures de la partie A

| Capture | Preuve | Fichier |
| --- | --- | --- |
| 1 | Accueil et navigation globale | [docs/captures/accueil.png](docs/captures/accueil.png) |
| 2 | Catalogue chargé depuis la base | [docs/captures/catalogue.png](docs/captures/catalogue.png) |
| 3 | Projets ouverts, budgets et filtres régionaux | [docs/captures/projets.png](docs/captures/projets.png) |
| 4 | Tarifs avec TPS, TVQ et totaux calculés côté serveur | [docs/captures/tarifs.png](docs/captures/tarifs.png) |

### Captures de preuve

Les captures suivantes démontrent le bon fonctionnement du paiement en mode test :

| Capture | Description | Fichier |
| --- | --- | --- |
| 1 | Dashboard Stripe montrant la session avec l'`orderId` en metadata | [docs/captures/stripe-dashboard-orderid.png](docs/captures/stripe-dashboard-orderid.png) |
| 2 | Terminal `stripe listen` affichant la réponse `[200]` du webhook | [docs/captures/terminal-webhook-200.png](docs/captures/terminal-webhook-200.png) |
| 3 | Table `Order` (Prisma Studio) montrant la commande `PAID` | [docs/captures/commande-paid.png](docs/captures/commande-paid.png) |

## Essais de concurrence (L2-A4 et L2-A15)

Le projet compte deux transactions Prisma protégées contre la concurrence :

- le dépôt d'une offre (`lib/services/soumissions.ts`), qui consomme un crédit et crée l'offre dans une seule transaction (RM-03, ENF-07) ;
- l'attribution d'un projet (`lib/services/attribution.ts`), qui passe le projet à `AWARDED`, l'offre choisie à `ACCEPTED` et les autres offres à `REJECTED` dans une seule transaction (RM-02, RM-09, CA-11).

Le script ci-dessous lance 20 opérations simultanées par scénario, puis vérifie le résultat en base.

```powershell
$env:ESSAI_CONFIRME=1; npm run essai:concurrence
```

Avec Git Bash :

```bash
ESSAI_CONFIRME=1 npm run essai:concurrence
```

Le script écrit dans la base configurée par `.env`, qui est la base Neon partagée de l'équipe. Sans `ESSAI_CONFIRME=1`, il s'arrête sans rien modifier. Il crée des données fictives dont les identifiants commencent par `essai-`, puis les supprime à la fin. Si le script plante et que ce nettoyage échoue aussi, des données `essai-*` peuvent rester en base : elles sont supprimées au début de l'exécution suivante, avant la création des nouvelles données.

Sortie obtenue :

```text
=== Scénario 1 : 3 crédits, 20 projets différents ===
20 dépôts simultanés, 3 crédits disponibles au départ.
Dépôts réussis : 3 (en 1139 ms)
Refusés (17) : Vous n'avez aucun crédit disponible. Achetez un crédit ou abonnez-vous à Pro.
En base : 3 offres, 3 crédits USED, 0 crédit AVAILABLE
OK : aucune survente (attendu 3 offres, chaque offre a consommé un crédit distinct).

=== Scénario 2 : 5 crédits, 20 dépôts sur le même projet ===
20 dépôts simultanés, 5 crédits disponibles au départ.
Dépôts réussis : 1 (en 967 ms)
Refusés (19) : Vous avez déjà soumis une offre pour ce projet. Aucun crédit n'a été utilisé.
En base : 1 offre, 1 crédit USED, 4 crédits AVAILABLE
OK : aucune survente (attendu 1 offre, chaque offre a consommé un crédit distinct).

=== Scénario 3 : 20 attributions simultanées du même projet, une offre différente chacune ===
Attributions réussies : 1 (en 494 ms)
Refusées (19) : Ce projet n'est plus ouvert : il a déjà été attribué ou fermé.
En base : projet AWARDED, 1 offre ACCEPTED, 19 offres REJECTED, 0 offre SUBMITTED
OK : une seule attribution a réussi, une seule offre ACCEPTED, toutes les autres REJECTED.
```

Le crédit est pris par une mise à jour conditionnelle (`updateMany` avec `status: AVAILABLE` dans le `where`, puis vérification de `count === 1`). Quand deux dépôts visent le même crédit, PostgreSQL verrouille la ligne : le second attend, réévalue la condition, ne trouve plus le crédit disponible et passe au suivant. Dans le scénario 2, la contrainte unique `(projectId, contractorId)` refuse les offres en double : la transaction est annulée (`ROLLBACK`) et le crédit redevient disponible.

Dans le scénario 3, l'attribution passe aussi par une mise à jour conditionnelle : `updateMany` avec `status: OPEN` dans le `where`, puis vérification de `count === 1`. La première attribution verrouille la ligne du projet et le passe à `AWARDED`. Les 19 autres attendent, réévaluent la condition, ne trouvent plus le projet `OPEN` et sont refusées : une seule offre peut être acceptée. Le projet est modifié avant les offres, donc un dépôt d'offre simultané attend aussi la fin de l'attribution (le déclencheur `bids_validate_project` lit le projet avec `FOR SHARE`), puis est refusé.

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
