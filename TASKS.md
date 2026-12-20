# TodoShare — Checklist d'implémentation

## Consignes pour l'IA (à lire avant chaque session)

1. Lis `PLAN.md` en entier une fois au début. C'est la référence : modèle de données, endpoints, codes HTTP. Ne le modifie jamais.
2. Travaille **dans l'ordre**, une tâche à la fois, en commençant par la première case non cochée `- [ ]`.
3. Une tâche est finie quand ses critères « Fini quand » sont vrais **et** que, dans le dossier concerné, `pnpm lint` et `pnpm build` passent. Côté API, à partir de B0.6, `pnpm test:e2e` doit aussi passer (avec `docker compose up -d` lancé à la racine).
4. Quand c'est fini : coche la case (`- [x]`), puis fais un commit à la racine (ce fichier inclus) avec un message en anglais au format Conventional Commits (`feat(tasks): add search filters`).
5. Si tu es bloqué, n'invente pas de solution qui contredit `PLAN.md` : ajoute une ligne `> BLOCKED: <raison>` sous la tâche et arrête-toi.
6. Les tâches marquées **[HUMAN]** sont pour l'étudiant : ne les coche pas.
7. **La règle la plus importante : rester simple.** L'étudiant doit pouvoir expliquer chaque ligne. Pas de bibliothèque, d'abstraction ou de fichier en plus de ce que demande la tâche. En cas de doute, choisis la version la plus courte et la plus lisible.
8. Règles de code : `PLAN.md` § 2 (anglais, noms clairs, constantes nommées, courte docstring sur les méthodes de service et de controller).

### Emplacements

- Racine du dépôt : `final_project/`
- API : `final_project/api/` — port `3000`, préfixe `/api`
- Web : `final_project/web/` — port `5173`
- Postgres dev `5432`, Postgres test `5433`, Mailpit SMTP `1025` / UI `8025`

### Pièges connus

- **Paquets ESM-only** (`nanoid`, `uuid` récents, `file-type`) : ils cassent Jest. Utiliser `randomUUID()` de `node:crypto`.
- **Dossier d'upload** : `diskStorage` ne crée pas le dossier quand `destination` est une fonction. Le créer au démarrage avec `mkdirSync(uploadDir, { recursive: true })`.
- **`UPLOAD_DIR` dans un décorateur** : `@UseInterceptors(FileInterceptor(...))` est évalué à l'import, avant le chargement de `.env`. Lire `process.env.UPLOAD_DIR` **dans** la fonction `destination`, pas en dehors.
- **Booléens en query string** : `"false"` est une chaîne non vide. Si un filtre booléen est ajouté, utiliser `@Transform(({ value }) => value === 'true')`.
- **Prisma 6** : installer `prisma@6` et `@prisma/client@6`, pas la version 7.
- **Paquets `@nestjs/*` en v12** (`config`, `jwt`, `schedule`, `mapped-types`) : ils sont ESM-only et visent NestJS 12, ce qui casse Jest. Rester sur `@nestjs/config@4`, `@nestjs/jwt@11`, `@nestjs/schedule@6` et `@nestjs/mapped-types@2`.
- **pnpm bloque les scripts de build** (`bcrypt`, `prisma`) : ils sont autorisés dans `api/pnpm-workspace.yaml` (`allowBuilds`).

---

## T0 — Repartir de zéro

- [x] **T0.1 Archiver ShopDesk**
  - `git tag shopdesk-final` sur le commit actuel, pour pouvoir retrouver l'ancien projet.
  - Supprimer les dossiers `api/` et `web/`, ainsi que `DEMO_CHECKLIST.md` (remplacé par `VIDEO_SCRIPT.md`).
  - Dans `docker-compose.yml`, remplacer `shopdesk` par `todoshare` (noms des conteneurs, utilisateur, mot de passe et bases `todoshare` / `todoshare_test`).
  - Mettre à jour le `.gitignore` racine : `node_modules/`, `dist/`, `coverage/`, `.env`, `.env.test`, `api/uploads/`, `api/uploads-test/`.
  - Fini quand : le commit `chore: archive shopdesk and start todoshare` est fait et `docker compose up -d` lance les trois services.
  > NOTE : le volume Postgres de dev est renommé `todoshare-data`. L'ancien volume `postgres-data` contient encore la base ShopDesk.

---

## API

### B0 — Socle

- [x] **B0.1 Projet NestJS**
  - `pnpm dlx @nestjs/cli new api --package-manager pnpm --strict --skip-git`.
  - Supprimer `app.controller.ts`, `app.service.ts`, leurs specs et `test/app.e2e-spec.ts`.
  - Fini quand : `pnpm start:dev` démarre.

- [x] **B0.2 Configuration**
  - Installer `@nestjs/config`. `ConfigModule.forRoot({ isGlobal: true })` dans `AppModule`. Pas de schéma de validation.
  - Créer `.env.example`, `.env` et `.env.test` avec : `PORT=3000`, `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_TTL=15m`, `JWT_REFRESH_TTL=7d`, `CORS_ORIGIN=http://localhost:5173`, `SMTP_HOST=localhost`, `SMTP_PORT=1025`, `MAIL_FROM="TodoShare <no-reply@todoshare.local>"`, `UPLOAD_DIR` (`uploads`, ou `uploads-test` dans `.env.test`). `.env.test` pointe sur la base du port 5433.
  - Fini quand : les trois fichiers existent et `.env.example` est commité.

- [x] **B0.3 Prisma**
  - Installer `prisma@6` et `@prisma/client@6`, puis `pnpm prisma init`.
  - Écrire `prisma/schema.prisma` exactement comme `PLAN.md` § 4 : enum `Priority`, modèles `User`, `Category`, `Task`, `Attachment`, IDs `@default(uuid())`, `@@unique([userId, name])` sur `Category`, `onDelete` (`Cascade` et `SetNull`).
  - `src/prisma/prisma.service.ts` (`extends PrismaClient implements OnModuleInit`, avec `$connect` dans `onModuleInit`) et `src/prisma/prisma.module.ts` marqué `@Global()`.
  - `pnpm prisma migrate dev --name init`.
  - Fini quand : la migration est appliquée.

- [x] **B0.4 Configuration partagée**
  - `src/app.setup.ts` exporte `configureApp(app: NestExpressApplication)` : préfixe `api`, `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`, `enableCors({ origin: process.env.CORS_ORIGIN })`, création du dossier d'upload (`mkdirSync`, `recursive: true`) et `useStaticAssets(uploadDir, { prefix: '/uploads' })`.
  - `main.ts` : `NestFactory.create<NestExpressApplication>(AppModule)`, puis `configureApp(app)` et `listen(process.env.PORT ?? 3000)`.
  - Fini quand : l'API démarre et `/api/xxx` répond 404 en JSON.

- [x] **B0.5 Petits utilitaires communs**
  - `src/constants.ts` : `BCRYPT_SALT_ROUNDS = 10`, `DEFAULT_PAGE_SIZE = 10`, `MAX_PAGE_SIZE = 50`, `MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024`, `ALLOWED_FILE_TYPES = ['image/jpeg', 'image/png', 'application/pdf']`.
  - `src/common/pagination.dto.ts` : `PaginationQueryDto` avec `page` (`@Type(() => Number)`, `@IsInt`, `@Min(1)`, défaut 1) et `limit` (défaut `DEFAULT_PAGE_SIZE`, `@Max(MAX_PAGE_SIZE)`).
  - `src/common/paginate.ts` : `toPage(data, total, page, limit)` renvoie `{ data, meta: { page, limit, total, totalPages } }`.
  - `src/common/current-user.decorator.ts` : `@CurrentUser()` renvoie `request.user` (type `{ id: string; email: string }`).
  - Installer `class-validator` et `class-transformer`.
  - Fini quand : les fichiers existent.

- [x] **B0.6 Infrastructure de tests**
  - Installer `dotenv` (dev). `test/jest-e2e.json` : `rootDir: ".."`, `testRegex: ".e2e-spec.ts$"`, `globalSetup: "<rootDir>/test/global-setup.ts"`, `setupFiles: ["<rootDir>/test/load-env.ts"]`, `collectCoverageFrom: ["src/**/*.ts", "!src/main.ts", "!src/**/*.module.ts", "!src/**/*.dto.ts"]`, `coverageThreshold.global` à 70 pour `lines`, `branches`, `functions` et `statements`.
  - `test/load-env.ts` : `config({ path: '.env.test', override: true })`.
  - `test/global-setup.ts` : charge `.env.test` lui-même, puis lance `prisma migrate deploy` avec `execSync` (si `.env.test` n'est pas chargé, la commande vise la base de dev).
  - `test/utils.ts` : trois fonctions, chacune avec une docstring.
    - `createTestApp()` : `Test.createTestingModule({ imports: [AppModule] })`, avec `MailService` remplacé par `{ send: jest.fn() }` (à ajouter en B6). Appelle `configureApp` et renvoie `{ app, prisma, mailMock }`.
    - `resetDatabase(prisma)` : `deleteMany` sur `attachment`, `task`, `category` et `user`, dans cet ordre.
    - `registerAndLogin(app, name)` : inscrit `<name>@test.local` avec `Password123!`, se connecte et renvoie `{ user, accessToken, refreshToken }`.
  - Scripts dans `package.json` : `"test:e2e": "jest --config ./test/jest-e2e.json --runInBand"`, `"test:cov": "jest --config ./test/jest-e2e.json --runInBand --coverage"`.
  - Fini quand : un premier test (`GET /api/unknown` → 404) passe.

### B1 — Authentification

- [x] **B1.1 Inscription et connexion**
  - Installer `@nestjs/jwt`, `bcrypt` et `@types/bcrypt`.
  - Module `auth` : `auth.module.ts`, `auth.controller.ts`, `auth.service.ts`, `dto/register.dto.ts`, `dto/login.dto.ts`, `dto/refresh.dto.ts`.
  - `RegisterDto` : `@IsEmail`, `@MinLength(8)` + `@Matches(/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)` avec un message clair, `name` `@IsNotEmpty` `@MaxLength(50)`. Trim sur `name`, `trim` + minuscules sur `email`.
  - `register` : email déjà utilisé → `ConflictException` (409), hachage bcrypt, renvoie l'utilisateur **sans** `passwordHash` (utiliser un `select`).
  - `login` : utilisateur absent ou `bcrypt.compare` faux → `UnauthorizedException('Invalid email or password')`. Renvoie `{ accessToken, refreshToken, user }`.
  - `generateTokens(user)` : deux `jwtService.signAsync({ sub: user.id, email: user.email }, { secret, expiresIn })`, l'un avec le secret d'accès et l'autre avec le secret de refresh.
  - `POST /auth/refresh` avec `{ refreshToken }` : `verifyAsync` avec `JWT_REFRESH_SECRET`. Échec → 401. Succès → nouvelle paire de tokens.
  - Fini quand : les trois routes répondent avec curl.

- [x] **B1.2 Guard et `GET /auth/me`**
  - `src/auth/auth.guard.ts` : `AuthGuard implements CanActivate`. Lit `Authorization`, vérifie que le header commence par `Bearer `, puis `verifyAsync` avec `JWT_ACCESS_SECRET`. Échec → `UnauthorizedException`. Succès → `request.user = { id: payload.sub, email: payload.email }`.
  - `AuthModule` exporte `AuthGuard` et `JwtModule` pour que les autres modules puissent utiliser le guard.
  - `GET /auth/me` protégé par `@UseGuards(AuthGuard)` : renvoie l'utilisateur courant (sans `passwordHash`).
  - Fini quand : `/auth/me` renvoie 401 sans token et 200 avec un token.

- [x] **B1.3 Tests E2E** (`test/auth.e2e-spec.ts`)
  - Inscription valide (201, pas de `passwordHash` dans la réponse) ; email invalide (400) ; mot de passe faible (400) ; champ manquant (400) ; champ inconnu (400) ; email déjà pris (409).
  - Connexion valide (200, deux tokens) ; mauvais mot de passe (401) ; email inconnu (401).
  - `/auth/me` avec token (200), sans token (401), avec un token bidon (401).
  - Refresh valide (200, nouvel access token utilisable sur `/auth/me`) ; refresh invalide (401) ; access token utilisé comme refresh token (401, car le secret est différent).
  - Fini quand : tous les tests passent.

### B2 — Catégories

- [x] **B2.1 CRUD des catégories**
  - `dto/category.dto.ts` : `CategoryDto` avec `name` (`@IsNotEmpty`, `@MaxLength(30)`, trim). Le même DTO sert à la création et au renommage.
  - Toutes les routes sont protégées et ne voient que les catégories de l'utilisateur courant.
  - `GET /categories` : liste triée par nom, avec le nombre de tâches (`_count: { select: { tasks: true } }`).
  - `POST` : nom déjà utilisé par cet utilisateur → 409 (vérifier avant avec `findFirst`).
  - `PATCH /:id` et `DELETE /:id` : catégorie introuvable **ou** appartenant à un autre utilisateur → 404 (`findFirst({ where: { id, userId } })`).
  - Fini quand : le CRUD fonctionne avec curl.

- [x] **B2.2 Tests E2E** (`test/categories.e2e-spec.ts`)
  - Création (201), nom vide (400), doublon (409), liste (ne contient pas les catégories de Bob), renommage (200), suppression (200, et la tâche liée garde sa place avec `categoryId = null`), catégorie de Bob → 404, sans token → 401.
  - Fini quand : tous les tests passent.

### B3 — Tâches

- [x] **B3.1 Création et lecture**
  - `CreateTaskDto` : `title` (`@IsNotEmpty`, `@MaxLength(100)`, trim), `description` (optionnelle, `@MaxLength(1000)`), `priority` (`@IsEnum(Priority)`, optionnelle), `dueDate` (optionnelle, `@IsDateString`), `categoryId` (optionnel, `@IsUUID`), `isPublic` (optionnel, `@IsBoolean`).
  - `UpdateTaskDto = PartialType(CreateTaskDto)` (importer `PartialType` depuis `@nestjs/mapped-types`).
  - `POST /tasks` : si `categoryId` est fourni, vérifier que la catégorie appartient à l'utilisateur, sinon 404. Convertir `dueDate` avec `new Date(dueDate)`.
  - `findTaskOrFail(taskId, userId, { allowPublic })` : introuvable → 404 ; autre propriétaire → 403, sauf si `allowPublic` est vrai et que la tâche est publique.
  - `GET /tasks/:id` (`ParseUUIDPipe`) : renvoie la tâche avec sa catégorie, ses pièces jointes (chacune avec une `url` = `/uploads/<storedName>`) et le nom du propriétaire. Utilise `allowPublic: true`.
  - Fini quand : on peut créer puis relire une tâche.

- [x] **B3.2 Liste, recherche et filtres**
  - `TaskQueryDto extends PaginationQueryDto` : `search`, `priority`, `categoryId`, `status` (`@IsIn(['todo', 'done'])`), `dueFrom`, `dueTo` (`@IsDateString`), tous optionnels.
  - `GET /tasks` : seulement les tâches de l'utilisateur. Une méthode `buildWhere(userId, query)` construit le `where` Prisma (une condition par filtre fourni). `dueTo` inclus : `lte` sur la date de fin.
  - Tri : `[{ dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }]`.
  - `findMany` et `count` dans `prisma.$transaction([...])`, puis `toPage`.
  - Fini quand : chaque filtre fonctionne avec curl.

- [x] **B3.3 Modification, terminer, suppression**
  - `PATCH /tasks/:id` : propriétaire seulement (403 sinon), même vérification de catégorie qu'à la création.
  - `PATCH /tasks/:id/toggle` : inverse `isCompleted` et renvoie la tâche.
  - `DELETE /tasks/:id` : propriétaire seulement. Supprime les fichiers des pièces jointes sur le disque (`rm` de `node:fs/promises` avec `force: true`), puis la tâche. Renvoie `{ deleted: true }`.
  - Fini quand : les trois routes fonctionnent.

- [x] **B3.4 Tests E2E** (`test/tasks.e2e-spec.ts`)
  - Création valide (201) ; sans titre (400) ; priorité invalide (400) ; catégorie de Bob (404) ; sans token (401).
  - Lecture : existante (200), inexistante (404), id non UUID (400), tâche privée de Bob (403), tâche publique de Bob (200).
  - Liste : pagination (`meta.total`, `meta.totalPages`, deuxième page) ; recherche par titre, insensible à la casse ; filtres par priorité, catégorie, statut et intervalle d'échéance ; les tâches de Bob n'apparaissent jamais.
  - Modification par le propriétaire (200) ou par Bob (403) ; toggle aller-retour ; toggle par Bob (403) ; suppression par le propriétaire (200, puis 404 à la relecture) ou par Bob (403).
  - Fini quand : tous les tests passent.

### B4 — Pièces jointes

- [x] **B4.1 Upload et suppression**
  - `src/tasks/upload-options.ts` exporte `uploadOptions` (`MulterOptions`) :
    - `storage: diskStorage({ destination: (request, file, callback) => callback(null, process.env.UPLOAD_DIR ?? 'uploads'), filename: ... randomUUID() + extname(file.originalname) })` ;
    - `limits: { fileSize: MAX_FILE_SIZE_BYTES }` ;
    - `fileFilter` : type absent de `ALLOWED_FILE_TYPES` → `callback(new BadRequestException('Only JPEG, PNG and PDF files are allowed'), false)`.
  - `src/tasks/attachments.controller.ts` (dans `TasksModule`) : `POST /tasks/:id/attachments` avec `@UseInterceptors(FileInterceptor('file', uploadOptions))` ; pas de fichier → 400.
  - `src/tasks/attachments.service.ts` :
    - l'ajout vérifie que l'utilisateur est propriétaire. Si ce n'est pas le cas, supprimer le fichier déjà écrit, puis lever 403. Sinon, enregistrer la ligne `Attachment` et la renvoyer avec son `url` ;
    - `DELETE /tasks/:id/attachments/:attachmentId` : propriétaire seulement, pièce jointe d'une autre tâche → 404. Supprime le fichier puis la ligne.
  - Fini quand : on peut uploader une image et l'ouvrir sur `http://localhost:3000/uploads/<storedName>`.

- [x] **B4.2 Tests E2E** (`test/attachments.e2e-spec.ts`)
  - Fichiers de test dans `test/fixtures/` : un petit `sample.png` valide, un `sample.pdf` et un `sample.txt`.
  - PNG avec token (201, fichier présent dans `uploads-test/`) ; PDF (201) ; sans token (401) ; `.txt` (400) ; buffer de `MAX_FILE_SIZE_BYTES + 1` octets envoyé comme PNG (413) ; sans fichier (400) ; tâche de Bob (403) ; tâche inexistante (404).
  - Le fichier uploadé est servi sur `/uploads/...` (200).
  - Suppression par le propriétaire (200, fichier disparu du disque) ; par Bob (403).
  - Fini quand : tous les tests passent.

### B5 — Autres utilisateurs

- [x] **B5.1 Parcourir les utilisateurs**
  - `UserQueryDto extends PaginationQueryDto` avec `search` optionnel.
  - `GET /users` : tous les utilisateurs sauf soi-même. `search` sur le nom **ou** l'email (`OR`, insensible à la casse). Renvoie `id`, `name` et le nombre de tâches publiques (`_count: { select: { tasks: { where: { isPublic: true } } } }`), paginé.
  - `GET /users/:id` : `id` et `name` (404 si introuvable).
  - `GET /users/:id/tasks` : tâches **publiques** de cet utilisateur, paginées, avec leur catégorie. Aucune route d'écriture.
  - Fini quand : les trois routes fonctionnent.

- [x] **B5.2 Tests E2E** (`test/users.e2e-spec.ts`)
  - Liste sans soi-même ; recherche par nom et par email ; pagination ; utilisateur inexistant (404) ; tâches publiques uniquement (une tâche privée de Bob n'apparaît pas) ; sans token (401). Vérifier qu'aucune réponse ne contient `passwordHash` ni `email` dans la liste.
  - Fini quand : tous les tests passent.

### B6 — Emails de rappel

- [x] **B6.1 MailService**
  - Installer `nodemailer` et `@types/nodemailer`.
  - `src/mail/mail.service.ts` : crée un transport SMTP (`host`, `port`, `secure: false`) dans le constructeur et expose `send(to, subject, text)`. Le module est `@Global()`.
  - Ajouter l'`overrideProvider(MailService)` dans `createTestApp` (voir B0.6).
  - Fini quand : un appel manuel envoie un email visible dans Mailpit.

- [x] **B6.2 RemindersService et cron**
  - Installer `@nestjs/schedule`, puis ajouter `ScheduleModule.forRoot()` dans `AppModule`.
  - `src/reminders/reminders.service.ts` :
    - `sendDueTomorrowReminders(userId?)` : tâches non terminées dont `dueDate` est demain (minuit UTC de demain ≤ dueDate < minuit UTC d'après-demain) ; un email par tâche (`Reminder: "<title>" is due tomorrow`) ;
    - `sendDailySummaries(userId?)` : utilisateurs ayant au moins une tâche non terminée ; un email par utilisateur (`You have N pending tasks`), avec une ligne par tâche ;
    - `runDailyEmails()` décorée par `@Cron(CronExpression.EVERY_DAY_AT_8AM)`, qui appelle les deux méthodes.
  - `src/reminders/reminders.controller.ts` : `POST /reminders/send-now` (protégé) appelle les deux méthodes avec l'utilisateur courant et renvoie `{ reminders, summaries }` (le nombre d'emails envoyés).
  - Fini quand : `send-now` fait apparaître les emails dans Mailpit.

- [x] **B6.3 Tests E2E** (`test/reminders.e2e-spec.ts`)
  - Une tâche due demain → un rappel adressé au bon email, avec le titre dans le sujet. Pas de rappel pour une tâche terminée, ni pour une tâche due dans 3 jours.
  - Résumé : un email par utilisateur ayant des tâches en cours ; aucun pour un utilisateur dont toutes les tâches sont terminées.
  - `POST /reminders/send-now` (201, ne concerne que l'utilisateur courant) ; sans token (401).
  - `runDailyEmails()` appelée directement.
  - Fini quand : tous les tests passent.

### B7 — Finitions API

- [ ] **B7.1 Parcours complet** (`test/user-flow.e2e-spec.ts`)
  - Un seul `it` : register → login → créer une catégorie → créer une tâche publique dans cette catégorie → uploader une image → `GET /tasks/:id` (catégorie et pièce jointe présentes) → toggle → un autre utilisateur la voit dans `/users/:id/tasks`, mais ne peut pas la modifier (403).
  - Fini quand : le test passe.

- [ ] **B7.2 Couverture**
  - `pnpm test:cov` passe les seuils de 70 %. Si ce n'est pas le cas, ajouter les tests manquants (pas d'exclusion de fichiers en plus).
  - Fini quand : le rapport est vert.

- [ ] **B7.3 Seed**
  - `prisma/seed.ts` (exécuté avec `ts-node`, déclaré dans `package.json` → `prisma.seed`). Vide les tables, puis crée :
    - Alice (`alice@todoshare.local`) et Bob (`bob@todoshare.local`), mot de passe `Password123!` ;
    - 3 catégories pour chacun (Work, Personal, Shopping) ;
    - environ 12 tâches pour Alice (priorités, statuts et échéances variés, dont une **due demain**, 3 publiques et au moins 2 dont le titre contient « report ») et 5 pour Bob (dont 2 publiques).
  - Fini quand : `pnpm prisma db seed` remplit la base.

---

## Web

### F0 — Mise en place

- [ ] **F0.1 Projet Vite**
  - `pnpm create vite web --template react-ts`, puis installer `react-router-dom`.
  - Supprimer le contenu de démo (logos, `App.css`). Un seul `src/index.css`, avec des styles simples (largeur max, formulaires, tableau, boutons, badges de priorité).
  - `.env` : `VITE_API_URL=http://localhost:3000`.
  - Fini quand : `pnpm dev` affiche une page vide.

- [ ] **F0.2 Client API et types**
  - `src/types.ts` : `User`, `Category`, `Task`, `Attachment`, `Page<T>`, `Priority`.
  - `src/api.ts` :
    - `getTokens` / `saveTokens` / `clearTokens` (dans `localStorage`) ;
    - `apiRequest<T>(path, options)` : ajoute `Authorization` et `Content-Type: application/json` (sauf pour un `FormData`). Sur un 401, appelle `refreshTokens()` une seule fois et rejoue la requête. Si le refresh échoue : `clearTokens()` et redirection vers `/login`. Toute autre erreur lève une `Error` avec le `message` de l'API ;
    - `API_URL` exporté pour construire les URL des fichiers.
  - Fini quand : le fichier compile.

- [ ] **F0.3 Auth et routes**
  - `src/auth.tsx` : `AuthProvider` (au démarrage, appelle `/auth/me` s'il y a un token), `useAuth()`, `RequireAuth`.
  - `src/App.tsx` : routes de `PLAN.md` § 7, toutes dans `RequireAuth` sauf `/login` et `/register` ; `/` redirige vers `/tasks`.
  - `src/components/Layout.tsx` : barre de navigation (My tasks, Categories, Users, nom de l'utilisateur, Logout).
  - Fini quand : une route protégée redirige vers `/login`.

### F1 — Pages

- [ ] **F1.1 Login et Register**
  - Formulaires contrôlés (`useState`). Champs `required` et `type="email"` côté navigateur ; l'erreur renvoyée par l'API (mot de passe faible, email pris) est affichée sous le formulaire. Après connexion → `/tasks`.
  - Fini quand : on peut créer un compte, se connecter et se déconnecter.

- [ ] **F1.2 Liste des tâches**
  - `src/pages/TasksPage.tsx` : les filtres (search, priority, category, status, dueFrom, dueTo, page) sont lus et écrits avec `useSearchParams`, et un `useEffect` recharge la liste quand ils changent.
  - Tableau : case à cocher (toggle), titre (lien vers le détail), badge de priorité, catégorie, échéance (en rouge si elle est dépassée et que la tâche n'est pas terminée), icône 🌐 si publique, boutons Edit et Delete (avec `confirm`).
  - `src/components/Pagination.tsx` : Previous / « Page X of Y » / Next.
  - Bouton « New task », et un bouton « Send reminders now » qui appelle `POST /reminders/send-now` et affiche le nombre d'emails envoyés.
  - Fini quand : chaque filtre et la pagination fonctionnent.

- [ ] **F1.3 Formulaire de tâche**
  - `src/pages/TaskFormPage.tsx` sert à la création et à la modification (`/tasks/new` et `/tasks/:id/edit`) : title, description, priority (select), dueDate (`type="date"`), category (select alimenté par `/categories`, plus une option « No category »), isPublic (case à cocher). Après l'enregistrement → page de détail.
  - Fini quand : création et modification fonctionnent.

- [ ] **F1.4 Détail et pièces jointes**
  - `src/pages/TaskDetailPage.tsx` : tous les champs, plus la liste des pièces jointes (miniature pour une image, lien pour un PDF). Si on est le propriétaire : un `<input type="file" accept=".jpg,.jpeg,.png,.pdf">`, un bouton Upload (`FormData`) et un bouton de suppression par pièce jointe. L'erreur de l'API (400, 413) est affichée.
  - Si la tâche appartient à quelqu'un d'autre : lecture seule, avec la mention « Shared by <name> ».
  - Fini quand : upload, affichage et suppression fonctionnent.

- [ ] **F1.5 Catégories**
  - `src/pages/CategoriesPage.tsx` : liste avec le nombre de tâches, formulaire d'ajout, renommage en ligne, suppression (avec `confirm`). Les erreurs (doublon) sont affichées.
  - Fini quand : le CRUD fonctionne.

- [ ] **F1.6 Utilisateurs**
  - `src/pages/UsersPage.tsx` : recherche et liste paginée (nom, nombre de tâches publiques, lien).
  - `src/pages/UserTasksPage.tsx` : nom de l'utilisateur et ses tâches publiques, en lecture seule (pas de case à cocher ni de bouton), paginées.
  - Fini quand : on peut parcourir les tâches publiques de Bob en étant connecté avec Alice.

---

## Fin — Documentation et livrables

- [ ] **D1 README**
  - Réécrire `README.md` en anglais :
    - idée du projet et les 8 user stories ;
    - stack ;
    - schéma de la base (diagramme Mermaid `erDiagram`) ;
    - tableau des endpoints ;
    - lancement (`docker compose up -d`, `.env`, migrate, seed, `pnpm start:dev`, `pnpm dev`) ;
    - tests (`pnpm test:e2e`, `pnpm test:cov`, avec le résultat de la couverture) ;
    - choix de simplicité et leurs limites (refresh token dans `localStorage`, pas de révocation).
  - Fini quand : un lecteur peut lancer le projet en suivant le README.

- [ ] **D2 Mettre les slides à jour**
  - Dans `presentation/slides.html`, slide « Tests » : remplacer les `—` par les vrais chiffres de `pnpm test:cov` (nombre de tests, nombre de suites, % de lignes, % de branches).
  - Fini quand : les chiffres sont à jour.

- [ ] **D3 [HUMAN] Vidéo**
  - Relancer le seed, puis enregistrer avec OBS (webcam en incrustation) en suivant `presentation/script.html` (ou `VIDEO_SCRIPT.md`).
  - Upload sur YouTube en non répertorié.

- [ ] **D4 [HUMAN] `youtube.link`**
  - Créer `youtube.link` à la racine avec le lien, puis commit et push.
