# TodoShare — Plan du projet final (Framework Programming)

Todo list (🟢 Beginner-Friendly) : chaque utilisateur gère ses tâches, les range dans des catégories, y attache des fichiers, peut rendre certaines tâches publiques et reçoit des rappels par email.

**Objectif principal : la simplicité.** Le sujet demande de pouvoir expliquer (presque) chaque ligne. On prend donc toujours la solution la plus simple qui respecte le sujet, même si elle est moins « pro ». Pas de bibliothèque en plus quand quelques lignes suffisent.

> L'ancienne version (ShopDesk, e-commerce) est conservée dans le tag git `shopdesk-final`.

---

## 1. Stack technique

| Couche | Choix |
|---|---|
| Backend | NestJS 11, Prisma **6** (ne pas passer à Prisma 7), PostgreSQL, `@nestjs/jwt`, bcrypt, class-validator, Multer (inclus dans `@nestjs/platform-express`), `@nestjs/schedule`, Nodemailer, `@nestjs/config` |
| Frontend | React + Vite + TypeScript, React Router, `fetch` natif, `useState` / `useEffect`, un seul fichier CSS |
| Infra | `docker-compose.yml` déjà présent : Postgres (dev, 5432), Postgres (test, 5433), Mailpit (SMTP 1025, UI 8025). Exécution en local uniquement |
| Tests | Jest + Supertest + `@nestjs/testing` (tests E2E uniquement) |
| Dépôt | Un seul dépôt git : `api/`, `web/`, `docker-compose.yml`, `README.md`, `youtube.link` |
| Gestionnaire de paquets | pnpm (`pnpm test:cov` exigé par le sujet) |

**Volontairement absents** (pour rester simple) : Passport, Swagger, Helmet, rate limiting, EventEmitter, templates Handlebars, TanStack Query, React Hook Form, Zod, Tailwind, rôles multiples.

---

## 2. Règles de code (version légère)

- Code, noms, messages d'erreur, README et commits en **anglais**. Seuls `PLAN.md` et `TASKS.md` sont en français.
- Noms clairs, sans abréviations : `task`, `category`, `response`, `error` (pas `t`, `cat`, `res`, `err`). Seul `i` est toléré comme index de boucle.
- Pas de nombres magiques : `2 * 1024 * 1024` devient `MAX_FILE_SIZE_BYTES` dans `src/constants.ts`.
- Une courte docstring (`/** ... */`, une ou deux lignes) au-dessus de chaque méthode de service et de controller. Pas de commentaires ailleurs.
- TypeScript `strict`, pas de `any`.
- ESLint et Prettier avec la configuration générée par `nest new` / `create-vite`, sans plugin en plus. `pnpm lint` doit passer.
- Une méthode fait une seule chose et reste courte (environ 30 lignes maximum).

---

## 3. Utilisateurs et accès

Il n'y a **qu'un seul type d'utilisateur**, donc pas de RBAC (le sujet ne l'exige que s'il y a plusieurs types d'utilisateurs).

| Situation | Code HTTP |
|---|---|
| Pas de token, token invalide ou expiré | **401** |
| Modifier, supprimer ou basculer la tâche d'un autre utilisateur | **403** |
| Lire la tâche **privée** d'un autre utilisateur | **403** |
| Lire la tâche **publique** d'un autre utilisateur | 200 (lecture seule) |
| Ressource inexistante | **404** |

Règle unique, appliquée dans `TasksService.findTaskOrFail` : la tâche existe-t-elle ? Sinon 404. L'utilisateur en est-il le propriétaire ? Sinon 403, sauf pour la lecture d'une tâche publique.

Les catégories sont privées : celle d'un autre utilisateur se comporte comme si elle n'existait pas (404).

---

## 4. Modèle de données (Prisma)

| Modèle | Champs |
|---|---|
| **User** | id, email (unique), passwordHash, name, createdAt |
| **Category** | id, name, userId, createdAt — unique sur `(userId, name)` |
| **Task** | id, title, description (optionnel), priority (`LOW` / `MEDIUM` / `HIGH`, défaut `MEDIUM`), dueDate (optionnel), isCompleted (défaut `false`), isPublic (défaut `false`), userId, categoryId (optionnel), createdAt, updatedAt |
| **Attachment** | id, storedName, originalName, mimeType, size, taskId, createdAt |

Relations et suppressions :

- `User 1—n Category`, `User 1—n Task` : suppression en cascade.
- `Category 1—n Task` : `onDelete: SetNull` (supprimer une catégorie ne supprime pas ses tâches).
- `Task 1—n Attachment` : suppression en cascade (et le service supprime aussi les fichiers sur le disque).

Choix à justifier dans la vidéo :

- **IDs en UUID** (`@default(uuid())`) : impossible de deviner l'id d'une autre tâche.
- **Une tâche est privée par défaut** (`isPublic = false`) : on choisit ce qu'on partage.
- **`dueDate` est une date sans heure** : envoyée en `YYYY-MM-DD` et stockée à minuit UTC.

---

## 5. API REST

Préfixe global `/api`. Toutes les routes demandent un access token, sauf `register`, `login` et `refresh`.

| Module | Endpoints |
|---|---|
| **auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `GET /auth/me` |
| **categories** | `GET /categories`, `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id` |
| **tasks** | `GET /tasks`, `GET /tasks/:id`, `POST /tasks`, `PATCH /tasks/:id`, `PATCH /tasks/:id/toggle`, `DELETE /tasks/:id` |
| **attachments** | `POST /tasks/:id/attachments` (un fichier, champ `file`), `DELETE /tasks/:id/attachments/:attachmentId` |
| **users** | `GET /users?search=&page=&limit=`, `GET /users/:id`, `GET /users/:id/tasks?page=&limit=` (tâches publiques seulement) |
| **reminders** | `POST /reminders/send-now` : envoie tout de suite à l'utilisateur connecté les emails du cron (pratique pour la démo) |

### Authentification

- **Inscription** : `email` (format valide), `password` (8 caractères minimum, avec au moins une majuscule, une minuscule et un chiffre), `name` (obligatoire). Mot de passe haché avec bcrypt (`BCRYPT_SALT_ROUNDS = 10`). Email déjà pris → 409. La réponse ne contient jamais `passwordHash`.
- **Connexion** : renvoie `{ accessToken, refreshToken, user }`. Mauvais email ou mauvais mot de passe → 401 avec le même message dans les deux cas.
- **Deux JWT signés avec deux secrets différents** :
  - access token : 15 minutes, secret `JWT_ACCESS_SECRET` ;
  - refresh token : 7 jours, secret `JWT_REFRESH_SECRET`.
- **Refresh** : `POST /auth/refresh` avec `{ refreshToken }` dans le body. Si le token est valide, l'API renvoie une nouvelle paire de tokens, sinon 401. Rien n'est stocké en base.
- **Côté client** : les deux tokens sont dans `localStorage`. C'est la solution la plus simple ; React échappe tout le rendu, ce qui limite le risque XSS. Limite à expliquer dans la vidéo : un refresh token stocké ainsi ne peut pas être révoqué avant son expiration. Une version plus sûre utiliserait un cookie httpOnly et une table de refresh tokens.
- **`AuthGuard`** (un seul fichier, sans Passport) : il lit le header `Authorization: Bearer <token>`, le vérifie avec `JwtService.verifyAsync` et place `{ id, email }` dans `request.user`. Il est appliqué avec `@UseGuards(AuthGuard)` sur chaque controller protégé.

### Recherche, filtres et pagination des tâches

`GET /tasks?search=&priority=&categoryId=&status=&dueFrom=&dueTo=&page=&limit=`

- `search` : titre contenant le texte, sans tenir compte de la casse (`contains` + `mode: 'insensitive'`).
- `priority` : `LOW` | `MEDIUM` | `HIGH`.
- `categoryId` : UUID.
- `status` : `todo` | `done`.
- `dueFrom` / `dueTo` : dates `YYYY-MM-DD`, bornes incluses.
- `page` (défaut 1) et `limit` (défaut 10, maximum 50).
- Tri fixe : date d'échéance croissante (tâches sans date à la fin), puis date de création décroissante.
- Toutes les listes renvoient la même forme : `{ data, meta: { page, limit, total, totalPages } }`.

### Upload de fichiers

- `FileInterceptor('file')` avec `diskStorage` : le fichier est écrit dans `UPLOAD_DIR` (`uploads/`, ou `uploads-test/` pendant les tests) sous un nom aléatoire (`randomUUID()` + extension d'origine).
- Types acceptés : `image/jpeg`, `image/png`, `application/pdf`. Tout autre type est refusé par le `fileFilter` → **400**.
- Taille maximale : 2 Mo (`limits.fileSize`). Au-delà, Multer lève une erreur que NestJS transforme en **413**.
- Seul le propriétaire de la tâche peut ajouter ou supprimer une pièce jointe (403 sinon).
- Les fichiers sont servis en statique sur `/uploads/<storedName>`.

### Sécurité

- `ValidationPipe` global avec `whitelist`, `forbidNonWhitelisted` et `transform` : tout champ inconnu → 400.
- CORS limité à `CORS_ORIGIN` (`http://localhost:5173`).
- Mots de passe hachés avec bcrypt ; jamais renvoyés.
- Prisma n'utilise que des requêtes paramétrées, ce qui protège de l'injection SQL. React échappe le texte affiché, ce qui protège du XSS.
- Champs texte nettoyés avec `@Transform(({ value }) => value?.trim())`.

---

## 6. Emails

Un `MailService` qui appelle Nodemailer (SMTP Mailpit) avec un sujet et un texte construits par des template strings, sans moteur de templates.

| Email | Déclencheur | Contenu |
|---|---|---|
| Rappel d'échéance | Cron tous les jours à 8h (`@Cron(CronExpression.EVERY_DAY_AT_8AM)`) | Une tâche non terminée dont l'échéance est **demain** : un email par tâche |
| Résumé quotidien | Même cron | Pour chaque utilisateur qui a des tâches non terminées : un email avec leur liste |

`RemindersService` expose deux méthodes, `sendDueTomorrowReminders(userId?)` et `sendDailySummaries(userId?)`. Le cron les appelle sans `userId` (tous les utilisateurs) ; `POST /reminders/send-now` les appelle avec l'utilisateur connecté.

---

## 7. Frontend (pages)

| Route | Page |
|---|---|
| `/login`, `/register` | Formulaires de connexion et d'inscription |
| `/tasks` | Mes tâches : recherche, filtres (priorité, catégorie, statut, échéance), pagination, case à cocher pour terminer une tâche, bouton supprimer |
| `/tasks/new`, `/tasks/:id/edit` | Formulaire de tâche (titre, description, priorité, échéance, catégorie, publique) |
| `/tasks/:id` | Détail d'une tâche, avec ses pièces jointes (ajout et suppression si on en est le propriétaire) |
| `/categories` | Liste, création, renommage, suppression |
| `/users` | Recherche d'utilisateurs |
| `/users/:id` | Tâches publiques d'un utilisateur (lecture seule) |

- `src/api.ts` : une fonction `apiRequest` qui ajoute le header `Authorization`. Sur un 401, elle appelle `/auth/refresh` une seule fois et rejoue la requête ; si le refresh échoue, elle déconnecte l'utilisateur.
- `src/auth.tsx` : un `AuthContext` (utilisateur courant, `login`, `logout`) et un composant `RequireAuth` qui redirige vers `/login`.
- Données chargées avec `useEffect` + `useState`, filtres gardés dans l'URL avec `useSearchParams`.

---

## 8. Tests E2E (backend)

- Un fichier par module : `auth`, `categories`, `tasks`, `attachments`, `users`, `reminders`, plus `user-flow.e2e-spec.ts` (register → login → créer une catégorie → créer une tâche → upload → lire la tâche → la terminer).
- Base Postgres de test dédiée (port 5433) et dossier `uploads-test/`, configurés dans `.env.test`.
- `beforeAll` : création de l'application avec la même fonction `configureApp` que `main.ts` (mêmes pipes, CORS et préfixe).
- `beforeEach` : vidage des tables, puis création de deux utilisateurs (Alice, Bob) et de leurs tokens.
- `afterAll` : fermeture de l'application.
- `MailService` remplacé par un mock (`overrideProvider`) : on vérifie le destinataire et le sujet. Les méthodes de `RemindersService` sont appelées directement, sans attendre le cron.
- Pattern AAA (Arrange, Act, Assert), un `describe` par endpoint.
- `pnpm test:cov` : **≥ 70 %** de lignes, de branches, de fonctions et d'instructions, imposé par `coverageThreshold`.

Scénarios du sujet couverts : upload avec auth (201), sans auth (401), mauvais type (400), trop gros (413) ; création valide (201) ou incomplète (400) ; lecture d'une tâche existante (200) ou inexistante (404) ; modification et suppression par le propriétaire (200) ou par quelqu'un d'autre (403) ; recherche avec filtres et pagination (200).

---

## 9. Ordre de travail

1. Archiver ShopDesk (tag git) et repartir de projets vides.
2. API : socle, auth, catégories, tâches, pièces jointes, utilisateurs, rappels, avec les tests au fur et à mesure.
3. Web : auth, tâches, détail et pièces jointes, catégories, utilisateurs.
4. README, seed, couverture.
5. Vidéo (voir `VIDEO_SCRIPT.md`), upload YouTube non répertorié, fichier `youtube.link`.

---

## 10. Livrables

- [ ] Dépôt : `api/`, `web/`, `docker-compose.yml`, `README.md` (idée, fonctionnalités, schéma de la base, lancement)
- [ ] Vidéo : démo des 8 user stories, explication du code, webcam visible tout le long
- [ ] Fichier `youtube.link` à la racine, avec le lien non répertorié
