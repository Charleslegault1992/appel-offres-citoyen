# L2-A5 — Pages et services pour la consultation des projets

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permettre aux entrepreneurs de consulter les projets ouverts, les filtrer par région et voir le budget maximal (US-04, CA-03).

**Architecture:** Service `lib/services/projet.ts` expose deux fonctions de lecture. Les pages serveur RSC (`app/projets/`) et la route API (`app/api/projets/`) délèguent au service sans accéder directement à Prisma. Pattern identique à `catalogue.ts` / `app/catalogue/`.

**Tech Stack:** Next.js App Router, TypeScript, Prisma, PostgreSQL (Neon), `server-only`.

**Spec:** `docs/cahier-des-charges.md` — sections 4.1 (US-04), 4.2 (CA-03), 4.3 (RM-02, RM-12, RM-13).

## Global Constraints

- Montants en `Int` cents, noms suffixés `Cents` (RM-04).
- Pas d'adresse précise ni de coordonnées privées dans la liste publique (RM-12).
- Budget maximal visible aux entrepreneurs (RM-13).
- Seuls les projets `OPEN` sont listés (RM-02).
- Composants serveur uniquement ; `server-only` pour les accès base.
- Français pour les textes UI.
- Pas de nouveau paquet npm (interdit sans approbation — CLAUDE.md).

## Review Focus

1. Un `projectId` inexistant dans `/projets/[id]` doit retourner une 404 Next.js, pas un crash.
2. Un paramètre `region` vide ou absent dans la query string retourne tous les projets ouverts sans erreur.
3. Les projets expirés (`expiresAt < now`) mais encore `OPEN` en base ne devraient pas apparaître — le filtre exclut `expiresAt` passé.
4. Le champ `description` du projet peut être long ; la liste ne doit afficher qu'un extrait tronqué.
5. Le formatage monétaire en `fr-CA` doit fonctionner pour tout montant positif en cents (y compris les gros budgets comme 2 500 000 cents = 25 000 $).

---

### Task 1: Service projet — fonctions de lecture

**Files:**
- Create: `lib/services/projet.ts`

**Interfaces:**
- Consumes: `prisma` depuis `@/lib/prisma`
- Produces:
  - `listerProjetsOuverts(filtres?: { region?: string }): Promise<ProjetResume[]>` — retourne `id`, `title`, `region`, `budgetCents`, `createdAt`, `expiresAt`, `_count.bids`
  - `obtenirProjet(id: string): Promise<ProjetDetail | null>` — retourne le projet avec `citizen.name`, `images`, `_count.bids` ; `null` si introuvable ou pas `OPEN`

- [ ] **Step 1: Créer `lib/services/projet.ts` avec `listerProjetsOuverts`**

```typescript
import "server-only";
import { prisma } from "@/lib/prisma";

export async function listerProjetsOuverts(filtres?: { region?: string }) {
  // where: status OPEN, expiresAt > now, + region si fournie
  // select: id, title, region, budgetCents, createdAt, expiresAt, _count.bids
  // orderBy: createdAt desc
}
```

Le filtre `expiresAt: { gt: new Date() }` exclut les projets expirés. La description n'est **pas** retournée dans la liste (RM-12 esprit : limiter les données exposées).

- [ ] **Step 2: Ajouter `obtenirProjet(id: string)`**

```typescript
export async function obtenirProjet(id: string) {
  // findUnique where id + status OPEN + expiresAt > now
  // select: id, title, description, region, budgetCents, status, expiresAt, createdAt,
  //         citizen: { select: { name: true, region: true } },
  //         images: { orderBy: position asc },
  //         _count: { select: { bids: true } }
  // return null si introuvable
}
```

Pas de `citizenId`, pas d'email, pas d'adresse (RM-12).

- [ ] **Step 3: Vérifier les types**

Run: `npm run typecheck`
Expected: PASS (aucune erreur de type)

- [ ] **Step 4: Commit**

```bash
git add lib/services/projet.ts
git commit -m "feat: US-04 ajouter le service projet (listerProjetsOuverts, obtenirProjet)"
```

---

### Task 2: Route API — GET /api/projets

**Files:**
- Create: `app/api/projets/route.ts`

**Interfaces:**
- Consumes: `listerProjetsOuverts` depuis `@/lib/services/projet`
- Produces: `GET /api/projets?region=Laval` → `{ data: ProjetResume[] }`

- [ ] **Step 1: Créer `app/api/projets/route.ts`**

```typescript
import { listerProjetsOuverts } from "@/lib/services/projet";

export async function GET(request: Request) {
  // Extraire ?region= de request.url
  // Appeler listerProjetsOuverts({ region }) ou listerProjetsOuverts() si absent
  // Retourner Response.json({ data: projets })
}
```

Pattern identique à `app/api/catalogue/route.ts`.

- [ ] **Step 2: Vérifier les types**

Run: `npm run typecheck`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add app/api/projets/route.ts
git commit -m "feat: US-04 ajouter la route API GET /api/projets"
```

---

### Task 3: Page liste des projets — /projets

**Files:**
- Create: `app/projets/page.tsx`
- Create: `app/projets/loading.tsx`

**Interfaces:**
- Consumes: `listerProjetsOuverts` depuis `@/lib/services/projet`
- Produces: Page serveur RSC affichant la grille de projets ouverts

- [ ] **Step 1: Créer `app/projets/loading.tsx`**

Pattern identique à `app/catalogue/loading.tsx` : message « Chargement des projets… ».

- [ ] **Step 2: Créer `app/projets/page.tsx`**

Page serveur avec `export const dynamic = "force-dynamic"`. Affiche :
- Titre « Projets ouverts »
- Filtre région via `searchParams.region` (lien par région ou formulaire basique)
- Grille `.cards` / `.card` avec pour chaque projet : titre, région, budget formaté en `fr-CA`, nombre de soumissions, date limite
- Lien vers `/projets/[id]`
- Budget affiché avec `Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD" })` appliqué à `budgetCents / 100`
- Message « Aucun projet ouvert pour le moment. » si la liste est vide

- [ ] **Step 3: Vérifier les types et le lint**

Run: `npm run typecheck && npm run lint`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add app/projets/loading.tsx app/projets/page.tsx
git commit -m "feat: US-04 ajouter la page de consultation des projets ouverts"
```

---

### Task 4: Page détail du projet — /projets/[id]

**Files:**
- Create: `app/projets/[id]/page.tsx`

**Interfaces:**
- Consumes: `obtenirProjet` depuis `@/lib/services/projet`
- Produces: Page serveur RSC affichant le détail d'un projet

- [ ] **Step 1: Créer `app/projets/[id]/page.tsx`**

Page serveur avec :
- Appel `obtenirProjet(params.id)`
- Si `null` → `notFound()` de `next/navigation`
- Sinon afficher : titre, description complète, région, budget formaté, date limite, nom du citoyen, nombre de soumissions
- Images du projet si présentes (`ProjectImage.url`)
- Lien retour vers `/projets`
- Pas d'email, pas d'adresse précise (RM-12)

- [ ] **Step 2: Vérifier typecheck + lint + build**

Run: `npm run typecheck && npm run lint && npm run build`
Expected: PASS — le build confirme que les pages RSC se rendent correctement

- [ ] **Step 3: Commit**

```bash
git add app/projets/\[id\]/page.tsx
git commit -m "feat: US-04 ajouter la page détail d'un projet"
```

---

### Task 5: Lien navigation + mise à jour page d'accueil

**Files:**
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: rien de nouveau
- Produces: lien « Voir les projets » sur la page d'accueil

- [ ] **Step 1: Ajouter un lien vers `/projets` dans `app/page.tsx`**

Ajouter un `<Link href="/projets">Voir les projets ouverts</Link>` à côté du lien catalogue existant.

- [ ] **Step 2: Build final**

Run: `npm run typecheck && npm run lint && npm run build`
Expected: PASS

- [ ] **Step 3: Commit et push**

```bash
git add app/page.tsx
git commit -m "feat: US-04 ajouter le lien projets sur la page d'accueil"
git push -u origin 25-l2-a5-pages-projets
```

- [ ] **Step 4: Ouvrir la PR vers main**

Titre : `feat: L2-A5 pages et services pour la consultation des projets (US-04)`
Lier l'issue #25.
