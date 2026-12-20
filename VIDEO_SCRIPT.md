# TodoShare — Script de la vidéo

Durée visée : **15 à 20 minutes**. Webcam visible en permanence (incrustation dans un coin, avec OBS).
Pour chaque user story : **démo d'abord, puis le code**, dans l'ordre controller → DTO → service → test.
Texte à lire en anglais : voir `presentation/script.html` (même plan, avec le texte complet). Slides : `presentation/slides.html`.

Les chemins de fichiers sont relatifs à la racine du dépôt.

---

## Avant d'enregistrer

1. `docker compose up -d` à la racine.
2. Dans `api/` : `pnpm prisma db seed`, puis `pnpm start:dev`.
3. Dans `web/` : `pnpm dev`.
4. Ouvrir trois onglets :
   - l'application, <http://localhost:5173> ;
   - Mailpit, <http://localhost:8025> (cliquer sur **Delete all**) ;
   - les slides, `presentation/slides.html`.
5. Préparer une image PNG de moins de 2 Mo, un PDF, un fichier `.txt` et une image de plus de 2 Mo.
6. Dans VS Code, ouvrir à l'avance les fichiers de la section « Code » de chaque partie.

| Compte | Email | Mot de passe |
|---|---|---|
| Alice | `alice@todoshare.local` | `Password123!` |
| Bob | `bob@todoshare.local` | `Password123!` |

---

## 0. Introduction — slides 1 à 3 (1 min 30)

- Nom, projet choisi (🟢 Todo list), pourquoi : un projet simple dont je peux expliquer chaque ligne.
- Les 8 user stories (slide 3).

## 1. Architecture — slides 4 à 6 (2 min)

- Stack : NestJS + Prisma + PostgreSQL, React + Vite, Docker Compose (Postgres de dev, Postgres de test, Mailpit).
- Chemin d'une requête : `AuthGuard` (401) → `ValidationPipe` (400) → controller → service (403 / 404) → Prisma.
- Schéma de la base : 4 tables.

**Code**

| Fichier | Ce qu'il faut dire |
|---|---|
| `api/src/main.ts` | Démarre l'application et appelle `configureApp`. |
| `api/src/app.setup.ts` | Préfixe `/api`, `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`), CORS, fichiers statiques `/uploads`. Partagé avec les tests. |
| `api/src/app.module.ts` | La liste des modules. |
| `api/prisma/schema.prisma` | Les 4 modèles, l'enum `Priority`, `onDelete: Cascade` et `SetNull`. |

## 2. Authentification — slide 7 (3 min)

**Démo**
1. Register : mot de passe `abc` → message d'erreur ; puis un mot de passe valide → compte créé.
2. Login avec Alice.
3. DevTools → Application → Local Storage : `accessToken` et `refreshToken`.
4. Sans être connecté, ouvrir `/tasks` → redirection vers `/login`.

**Code**

| Fichier | Ce qu'il faut dire |
|---|---|
| `api/src/auth/dto/register.dto.ts` | `@IsEmail`, `@MinLength`, `@Matches` pour la force du mot de passe. |
| `api/src/auth/auth.service.ts` | bcrypt ; même message pour un email inconnu et un mauvais mot de passe ; deux JWT avec deux secrets différents. |
| `api/src/auth/auth.guard.ts` | Lit `Bearer`, vérifie le token et remplit `request.user` ; sinon 401. |
| `web/src/api.ts` | Sur un 401 : un refresh, puis la requête est rejouée. |
| `api/test/auth.e2e-spec.ts` | Un test de mot de passe faible (400) et un test d'accès sans token (401). |

Limite à dire : un refresh token dans `localStorage` ne peut pas être révoqué ; une version plus sûre utiliserait un cookie httpOnly et une table en base.

## 3. US1 — Créer une tâche, avec un fichier (2 min)

**Démo**
1. New task : titre, description, priorité High, échéance, catégorie Work, publique → Save.
2. Sur la page de détail : upload d'un PNG, puis d'un PDF.
3. Upload du `.txt` → erreur 400 ; upload de l'image trop lourde → erreur 413.

**Code**

| Fichier | Ce qu'il faut dire |
|---|---|
| `api/src/tasks/dto/create-task.dto.ts` | Un décorateur de validation par champ. |
| `api/src/tasks/tasks.service.ts` → `create` | Vérifie que la catégorie appartient à l'utilisateur. |
| `api/src/tasks/upload-options.ts` | `diskStorage` avec un nom UUID, `fileFilter` (400), `limits.fileSize` (413). |
| `api/src/tasks/attachments.service.ts` | Vérifie le propriétaire avant d'enregistrer. |
| `api/test/attachments.e2e-spec.ts` | Les tests 201 / 400 / 413 / 401. |

## 4. US2 — Voir mes tâches (1 min)

**Démo** : la liste paginée (10 par page), Next / Previous, clic sur une tâche → détail.

**Code** : `tasks.service.ts` → `findAll` (`findMany` + `count` dans une transaction) ; `api/src/common/paginate.ts`.

## 5. US3 — Rechercher et filtrer (1 min 30)

**Démo** : recherche « report », puis filtre High, catégorie Work, statut To do, intervalle d'échéance. Copier l'URL dans un nouvel onglet : les filtres sont conservés.

**Code**

| Fichier | Ce qu'il faut dire |
|---|---|
| `api/src/tasks/dto/task-query.dto.ts` | Tous les filtres sont optionnels et validés. |
| `tasks.service.ts` → `buildWhere` | Une condition Prisma par filtre fourni ; recherche insensible à la casse. |
| `web/src/pages/TasksPage.tsx` | Filtres gardés dans l'URL (`useSearchParams`). |

## 6. US4 — Terminer une tâche (30 s)

**Démo** : cocher, puis décocher une tâche ; filtre Done.

**Code** : `tasks.service.ts` → `toggle`.

## 7. US5 — Modifier et supprimer (1 min 30)

**Démo** : Edit → changer la priorité → Save ; Delete → confirmation → la tâche disparaît.

**Code**

| Fichier | Ce qu'il faut dire |
|---|---|
| `tasks.service.ts` → `findTaskOrFail` | La règle d'accès : 404 si la tâche n'existe pas, 403 si ce n'est pas la mienne. |
| `tasks.service.ts` → `remove` | Supprime aussi les fichiers sur le disque. |
| `api/test/tasks.e2e-spec.ts` | « update as non-owner → 403 ». |

## 8. US6 — Catégories (1 min)

**Démo** : créer « Sport », essayer de créer un doublon (erreur), renommer, supprimer (les tâches liées passent en « No category »).

**Code** : `api/src/categories/categories.service.ts` (le filtre `userId` est présent dans chaque requête), `onDelete: SetNull` dans le schéma.

## 9. US7 — Voir les tâches des autres utilisateurs (1 min 30)

**Démo** : Users → chercher « bob » → ses tâches publiques, en lecture seule (aucun bouton). Ouvrir une tâche de Bob : « Shared by Bob ».

**Code**

| Fichier | Ce qu'il faut dire |
|---|---|
| `api/src/users/users.service.ts` | `isPublic: true` dans le `where` ; `select` sans email ni mot de passe. |
| `api/test/users.e2e-spec.ts` | Une tâche privée n'apparaît pas. |

## 10. US8 — Emails de rappel — slide 8 (1 min 30)

**Démo** : bouton « Send reminders now » (ou `POST /api/reminders/send-now`) → Mailpit : un rappel pour la tâche due demain et le résumé quotidien.

**Code**

| Fichier | Ce qu'il faut dire |
|---|---|
| `api/src/reminders/reminders.service.ts` | `@Cron(EVERY_DAY_AT_8AM)`, calcul de « demain » en UTC, un email par tâche et un résumé par utilisateur. |
| `api/src/mail/mail.service.ts` | Nodemailer vers Mailpit. |
| `api/test/reminders.e2e-spec.ts` | `MailService` mocké ; on appelle les méthodes directement. |

## 11. Tests — slide 9 (2 min)

- `api/test/utils.ts` : `createTestApp`, `resetDatabase`, `registerAndLogin`.
- Un fichier de test : `beforeAll` / `beforeEach` / `afterAll`, puis le pattern AAA.
- `api/test/user-flow.e2e-spec.ts` : le parcours complet.
- Lancer `pnpm test:cov` en direct et montrer le résultat (≥ 70 %).

## 12. Conclusion — slide 10 (30 s)

- Ce que j'ai appris ; ce que j'ajouterais : refresh token en cookie httpOnly, déploiement, notifications dans l'app.
