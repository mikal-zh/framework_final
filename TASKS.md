# ShopDesk — Checklist d'implémentation

## Consignes pour l'IA (à lire avant chaque session)

1. Lis `PLAN.md` en entier une fois au début. C'est la référence : modèle de données, endpoints, règles de style, codes HTTP. Ne le modifie jamais.
2. Travaille **dans l'ordre**, une seule tâche à la fois. Commence par la première case non cochée `- [ ]`.
3. Une tâche est finie quand **tous** ses critères « Fini quand » sont vrais **et** que :
   - `pnpm lint` passe sans erreur dans le dossier concerné (`api/` ou `web/`) ;
   - `pnpm build` passe ;
   - côté API, `pnpm test:e2e` passe (à partir de la tâche B0.9). Avant de lancer les tests, vérifie que `docker compose up -d` tourne à la racine.
4. Quand c'est fini : coche la case (`- [x]`) dans ce fichier, puis fais un commit à la racine du dépôt (le commit inclut ce fichier) avec un message en anglais au format Conventional Commits (`feat(products): add SKU generation`). Passe ensuite à la tâche suivante.
5. Si tu es bloqué (dépendance manquante, ambiguïté dans le plan, test impossible à faire passer) : n'invente pas de solution qui contredit `PLAN.md`. Ajoute une ligne `> BLOCKED: <raison>` sous la tâche et arrête-toi pour demander.
6. Les tâches marquées **[HUMAN]** sont pour l'étudiant : ne les coche pas.
7. Respecte toujours les règles de style de `PLAN.md` section 2 :
   - aucun commentaire à l'intérieur des fonctions ;
   - docstring TSDoc sur le code métier ;
   - noms clairs, sans lettres seules ni abréviations ;
   - constantes nommées au lieu de nombres magiques ;
   - code, messages et docstrings en anglais.
8. L'étudiant doit pouvoir expliquer chaque ligne : préfère le code simple et lisible aux astuces.

### Emplacements

- Dépôt git unique : `final_project/` (contient `PLAN.md`, `TASKS.md`, `docker-compose.yml`, `README.md`, `youtube.link`)
- API : `final_project/api/`
- Web : `final_project/web/`
- Ports : API `3000` (préfixe `/api`), Web `5173`, Postgres dev `5432`, Postgres test `5433`, Mailpit SMTP `1025` / UI `8025`

### Pièges connus

- **Paquets ESM-only** (`nanoid`, `file-type`, versions récentes de `uuid`) : ils cassent Jest. Utiliser `crypto.randomUUID()` et `crypto.randomBytes()` de `node:crypto`.
- **`BigInt`** : `COUNT` et `SUM` renvoyés par `$queryRaw` sont des `BigInt`, que `JSON.stringify` refuse. Toujours caster en SQL (`::int`) ou convertir avec `Number()`.
- **Booléens en query string** : utiliser `@Transform(({ value }) => value === 'true')`, jamais `@Type(() => Boolean)`.
- **Fichiers non TypeScript** (templates `.hbs`) : déclarer dans `nest-cli.json` → `compilerOptions.assets`, sinon ils ne sont pas copiés dans `dist/`.
- **bcrypt** ne lit que les 72 premiers octets : ne l'utiliser que pour les mots de passe.

---

## Semaine 1 — Socle et authentification

### B0 — Mise en place de l'API

- [x] **B0.1 Créer le dépôt et le projet NestJS**
  - Dans `final_project/` : `git init` et un `.gitignore` racine (`node_modules/`, `dist/`, `coverage/`, `.env`, `.env.test`, `api/uploads/`, `api/uploads-test/`).
  - `pnpm dlx @nestjs/cli new api --package-manager pnpm --strict --skip-git` : pas de second dépôt git dans `api/`.
  - Supprimer `app.controller.ts`, `app.service.ts` et leurs specs.
  - Ajouter `--passWithNoTests` au script `test` (il n'y a pas de tests unitaires).
  - Fini quand : `pnpm start:dev` démarre dans `api/` et le premier commit (avec `PLAN.md` et `TASKS.md`) est fait.

- [x] **B0.2 Docker Compose**
  - Créer `docker-compose.yml` **à la racine** avec trois services : `postgres` (5432), `postgres-test` (5433), `mailpit` (1025 / 8025).
  - Dans `api/`, créer `.env.example`, `.env` et `.env.test`. Variables : `NODE_ENV`, `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_ACCESS_TTL=15m`, `REFRESH_TOKEN_TTL_DAYS=7`, `BCRYPT_SALT_ROUNDS` (10, et 4 dans `.env.test`), `CORS_ORIGIN=http://localhost:5173`, `SMTP_HOST`, `SMTP_PORT`, `MAIL_FROM`, `UPLOAD_DIR` (`uploads`, et `uploads-test` dans `.env.test`), `APP_URL=http://localhost:3000`.
  - Fini quand : `docker compose up -d` lance les trois services et Mailpit répond sur `http://localhost:8025`.

- [x] **B0.3 ESLint et Prettier**
  - Ajouter `eslint-plugin-jsdoc`. La config est au format *flat* (`eslint.config.mjs`) : les règles ciblées passent par un objet `{ files: [...], rules: {...} }`, pas par `overrides`.
  - Activer `jsdoc/require-jsdoc` (fonctions, méthodes, classes) uniquement sur `*.service.ts`, `*.controller.ts`, `*.guard.ts`, `*.strategy.ts`, `*.filter.ts`, `*.listener.ts`, `*.pipe.ts`, `src/common/**`.
  - Activer `id-length` (`min: 2`, `exceptions: ['_', 'i']`, `properties: 'never'`) et `@typescript-eslint/no-explicit-any: error`.
  - Fini quand : `pnpm lint` passe, et une fonction de service sans docstring déclenche bien une erreur (tester puis retirer).

- [x] **B0.4 Configuration**
  - Installer `@nestjs/config`, rendre `ConfigModule` global et valider les variables d'environnement au démarrage (schéma `class-validator` ou `joi`).
  - Fini quand : l'API refuse de démarrer avec un message clair si `JWT_ACCESS_SECRET` manque.

- [x] **B0.5 Prisma et schéma complet**
  - Installer `prisma@6` et `@prisma/client@6` (version épinglée, voir `PLAN.md` § 1 ; ne pas passer à Prisma 7).
  - Écrire `prisma/schema.prisma` avec **tous** les modèles et enums de `PLAN.md` section 4 : `Role`, `OrderStatus`, les relations, les contraintes d'unicité, `onDelete` adaptés (`Cascade` pour `CartItem → Product`, `ProductImage → Product` et `CartItem → Cart` ; `Restrict` pour `Product → Category` et `OrderItem → Product`) et les index sur les colonnes filtrées (`Product.name`, `Product.categoryId`, `Product.sellerId`, `Order.status`, `Order.createdAt`).
  - Créer `PrismaService` et un `PrismaModule` global.
  - Lancer `prisma migrate dev --name init`.
  - Fini quand : la migration est appliquée et `prisma studio` montre toutes les tables.

- [x] **B0.6 Configuration partagée de l'application**
  - Créer `src/app.setup.ts` qui exporte `configureApp(app)` :
    - préfixe global `/api` ;
    - `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) ;
    - `helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })` et `cookie-parser` ;
    - CORS sur `CORS_ORIGIN` avec `credentials: true` ;
    - filtre d'exceptions global ;
    - Swagger sur `/api/docs` (avec `addBearerAuth`), pour qu'il existe aussi dans l'app de test.
  - `main.ts` appelle `configureApp`, puis sert `UPLOAD_DIR` en statique sous `/uploads` et lance `listen`.
  - Fini quand : `http://localhost:3000/api/docs` affiche Swagger.

- [x] **B0.7 Filtre d'exceptions Prisma**
  - `PrismaExceptionFilter` : `P2025` → 404, `P2002` → 409, `P2003` → 400. Les autres erreurs Prisma passent au filtre par défaut.
  - Fini quand : le filtre est enregistré dans `configureApp`.

- [x] **B0.8 Utilitaires communs**
  - `src/common/constants.ts` : `LOW_STOCK_THRESHOLD = 10`, `MAX_IMAGES_PER_PRODUCT = 5`, `MAX_IMAGE_SIZE_BYTES`, `ALLOWED_IMAGE_MIME_TYPES`, `DEFAULT_PAGE_SIZE`, `MAX_PAGE_SIZE`.
  - `PaginationQueryDto` (`page`, `limit`, validés et transformés en nombres).
  - Helper `buildPaginatedResponse(data, totalItems, page, limit)` qui renvoie `{ data, meta: { page, limit, totalItems, totalPages } }`.
  - Décorateurs `@CurrentUser()` et `@Public()`.
  - Fini quand : les fichiers existent avec leurs docstrings.

- [x] **B0.9 Infrastructure de tests E2E**
  - `test/jest-e2e.json` charge `.env.test` (setup file avec `dotenv`). Ajouter un `globalSetup` qui lance `prisma migrate reset --force --skip-seed` sur la base de test. Le `globalSetup` s'exécute **avant** les setup files : il doit charger `.env.test` lui-même, sinon il réinitialise la base de dev.
  - `test/utils/create-test-app.ts` : construit le module avec `Test.createTestingModule({ imports: [AppModule] })`, appelle `configureApp` et renvoie `app` et `prisma`. Le mock du service mail y sera ajouté en B9.4.
  - `test/utils/reset-database.ts` : `TRUNCATE` de toutes les tables (liste lue dans `pg_tables`, sauf `_prisma_migrations`) avec `RESTART IDENTITY CASCADE`, puis vidage du dossier `uploads-test/`.
  - `test/utils/auth-helpers.ts` : `registerAndLogin(app, role)` renvoie `{ user, accessToken, refreshCookie }`.
  - `test/utils/wait-for-mock-call.ts` : `waitForMockCall(mockFunction, timeoutInMs)` attend qu'un mock ait été appelé (les listeners d'emails sont asynchrones).
  - Les tests tournent en série (`--runInBand`).
  - Modifier `package.json` pour que `pnpm test:cov` lance **les tests E2E** avec la couverture collectée sur `src/**/*.ts` (dans `jest-e2e.json`, `rootDir` doit pointer sur `api/` pour que `collectCoverageFrom` voie `src/`). Exclure `main.ts`, `*.module.ts`, `*.dto.ts` et `prisma/`.
  - Fini quand : un test de fumée `GET /api/docs-json` → 200 passe avec `pnpm test:e2e`, et `pnpm test:cov` produit un rapport.
  > NOTE : le `globalSetup` utilise `prisma migrate deploy` au lieu de `migrate reset`. Prisma refuse `migrate reset` lancé par un agent IA, et `deploy` suffit : la base de test est en `tmpfs` (vide à chaque démarrage du conteneur) et `resetDatabase` vide les tables avant chaque test.

- [x] **B0.10 Seed**
  - `prisma/seed.ts` : un admin, deux vendeurs, deux clients (mot de passe `Password123!`), les catégories Electronics, Fashion, Food, Books et Home, et une vingtaine de produits avec des stocks variés (certains sous 10).
  - Les SKU du seed suivent le format de `PLAN.md` § 4 et `User.productSequence` de chaque vendeur est mis à jour en conséquence. Les commandes seront ajoutées au seed en B7.5.
  - Fini quand : `pnpm prisma db seed` remplit la base de dev.

### B1 — Authentification

- [x] **B1.1 Inscription**
  - `POST /auth/register`. DTO : `email` (format valide), `password` (au moins 8 caractères, avec majuscule, minuscule et chiffre), `fullName`, `role` (`CUSTOMER` ou `SELLER` uniquement), `storeName` (obligatoire si `SELLER`).
  - Hachage bcrypt avec `BCRYPT_SALT_ROUNDS`.
  - Les champs texte sont nettoyés avec `trim`, et l'email est mis en minuscules.
  - La réponse ne contient jamais `passwordHash`.
  - Email déjà pris → 409.
  - Fini quand : la route est documentée dans Swagger.

- [x] **B1.2 Connexion et tokens**
  - `POST /auth/login` renvoie `{ accessToken, user }`.
  - Le refresh token est une chaîne **opaque** (`randomBytes(64).toString('base64url')`), pas un JWT. Il est stocké haché en **SHA-256** (`createHash('sha256')`) dans `RefreshToken.tokenHash`, valable `REFRESH_TOKEN_TTL_DAYS` jours, et envoyé en cookie `refresh_token` (`httpOnly`, `sameSite: 'lax'`, `path: '/api/auth'`, `secure` en production). Ne pas utiliser bcrypt ici (voir « Pièges connus »).
  - Mauvais identifiants → 401 avec un message générique. Compte suspendu → 403.
  - `@nestjs/throttler` sur `login` et `register`, désactivé quand `NODE_ENV=test` (`.env.test` définit `NODE_ENV=test`).
  - Fini quand : la connexion renvoie le token et pose le cookie.

- [x] **B1.3 Guards**
  - `JwtStrategy` et `JwtAuthGuard` enregistrés **globalement** (`APP_GUARD`), avec `@Public()` pour les exceptions.
  - `JwtStrategy.validate` recharge l'utilisateur : supprimé → 401, suspendu → 403.
  - `RolesGuard` global avec `@Roles(...)`.
  - Fini quand : une route sans token renvoie 401 et une route avec un rôle insuffisant renvoie 403.

- [x] **B1.4 Refresh, logout et me**
  - `POST /auth/refresh` lit le cookie, calcule son SHA-256 et cherche la ligne par `tokenHash`. Cookie absent, token inconnu ou expiré → 401. Sinon, il fait la **rotation** : il révoque l'ancien, en crée un nouveau et renvoie un nouvel access token.
  - Réutilisation d'un token déjà révoqué → révoquer tous les tokens de l'utilisateur et renvoyer 401.
  - `POST /auth/logout` révoque le token et efface le cookie (même `path` que lors de sa création).
  - `GET /auth/me` renvoie l'utilisateur courant.
  - Fini quand : les quatre routes fonctionnent dans Swagger ou avec curl.

- [x] **B1.5 Tests E2E de l'authentification** (`test/auth.e2e-spec.ts`)
  - Cas couverts :
    - inscription valide (201) ;
    - email invalide (400) ;
    - mot de passe faible (400) ;
    - email dupliqué (409) ;
    - vendeur sans `storeName` (400) ;
    - tentative d'inscription en `ADMIN` (400) ;
    - connexion valide (200, présence du cookie) ;
    - mauvais mot de passe (401) ;
    - compte suspendu (403) ;
    - `me` avec token (200) et sans token (401) ;
    - refresh valide ;
    - refresh avec un token réutilisé (401) ;
    - logout.
  - Fini quand : tous les tests passent.

### B2 — Catégories

- [x] **B2.1 Module categories**
  - `GET /categories` est public.
  - `POST`, `PATCH` et `DELETE` sont réservés à `ADMIN`. Le `slug` est généré à partir du nom.
  - Supprimer une catégorie qui contient des produits (archivés compris) → 409. Le service compte les produits et lève lui-même la `ConflictException` avant le `delete`, sinon le filtre transforme `P2003` en 400.
  - Fini quand : le CRUD fonctionne.

- [x] **B2.2 Tests E2E catégories**
  - Lecture publique, création en admin (201), création en vendeur (403), nom dupliqué (409), suppression d'une catégorie utilisée (409).

### F0 — Mise en place du web

- [x] **F0.1 Créer le projet**
  - Depuis `final_project/` : `pnpm create vite web --template react-ts` (pas de `git init`, le dépôt existe déjà).
  - Installer Tailwind, React Router, TanStack Query, Axios, React Hook Form, Zod, `@hookform/resolvers`, Recharts et une librairie de toasts (`sonner`).
  - Fini quand : `pnpm dev` affiche une page stylée avec Tailwind.

- [x] **F0.2 ESLint**
  - Mêmes règles que l'API : `id-length`, `no-explicit-any`, et `jsdoc/require-jsdoc` sur `src/hooks/**`, `src/api/**` et `src/lib/**`.
  - Fini quand : `pnpm lint` passe.

- [x] **F0.3 Client API**
  - `src/api/http-client.ts` : instance Axios avec `baseURL = import.meta.env.VITE_API_URL` et `withCredentials: true`.
  - L'access token est stocké dans un module mémoire (`src/lib/token-store.ts`), jamais dans `localStorage`.
  - Un intercepteur de requête ajoute le header `Authorization`.
  - Un intercepteur de réponse intercepte les 401, appelle `/auth/refresh` **une seule fois** pour les requêtes concurrentes (fonction exportée `refreshAccessToken()` qui garde la promesse en cours et la réutilise), puis rejoue la requête. Les 401 de `/auth/refresh` lui-même ne sont jamais rejoués. Si le refresh échoue, il déconnecte l'utilisateur.
  - Types partagés dans `src/api/types.ts`, alignés sur les réponses de l'API.
  - Fini quand : le client compile et l'intercepteur est documenté par sa docstring.

- [x] **F0.4 Routing et layout**
  - `AppLayout` avec une barre de navigation qui dépend du rôle (Catalogue, Panier, Mes commandes / Mes produits, Inventaire, Commandes, Dashboard / Admin).
  - Page 404.
  - `<ProtectedRoute roles={[...]}>` redirige vers `/login` si l'utilisateur n'est pas connecté, et vers `/` si son rôle n'est pas autorisé.
  - Fini quand : la navigation entre des pages vides fonctionne.

### F1 — Authentification web

- [x] **F1.1 AuthProvider**
  - Contexte `useAuth()` : `user`, `login`, `register`, `logout`, `isLoading`.
  - Au chargement de l'application, un appel silencieux à `/auth/refresh` restaure la session.
  - Ce refresh passe par la **même promesse partagée** que l'intercepteur de F0.3 (`refreshAccessToken()` dans `src/api/`). En dev, React StrictMode exécute les effets deux fois : sans cette promesse partagée, le second appel réutilise le token déjà rotaté, l'API y voit une réutilisation (B1.4) et révoque toute la session.
  - Fini quand : un rechargement de la page garde l'utilisateur connecté, en dev (StrictMode actif) comme en build.

- [x] **F1.2 Pages Login et Register**
  - Formulaires React Hook Form + Zod avec les mêmes règles que le backend.
  - Le champ `storeName` n'apparaît que si le rôle choisi est `SELLER`.
  - Les erreurs de l'API sont affichées.
  - Fini quand : on peut s'inscrire, se connecter et se déconnecter depuis l'interface.

---

## Semaine 2 — Produits, images, inventaire, panier

### B3 — Produits

- [x] **B3.1 Génération du SKU**
  - Service `SkuGenerator` : format `{CATEGORY_PREFIX}-{SELLER_SHORT_ID}-{SEQUENCE}` (par exemple `ELE-7F3A-00042`).
  - Le préfixe correspond aux trois premières lettres de la catégorie en majuscules. La séquence est obtenue en incrémentant atomiquement `User.productSequence` (`prisma.user.update({ data: { productSequence: { increment: 1 } } })`), dans la même transaction que la création du produit.
  - Ne pas utiliser « nombre de produits + 1 » : après une suppression, ce nombre redonne un SKU déjà existant.
  - Fini quand : le SKU est généré à la création, jamais fourni par le client.

- [x] **B3.2 CRUD produits**
  - `POST /products` (SELLER) : `name`, `description`, `priceInCents` (entier > 0), `stockQuantity` (entier ≥ 0), `categoryId` (doit exister, sinon 400).
  - `GET /products/:id` est public. Produit inexistant, archivé ou d'un vendeur suspendu → 404.
  - Chaque image renvoyée contient une `url` absolue construite avec `APP_URL` (helper `buildImageUrl(storedFilename)`).
  - `PATCH /products/:id` : le propriétaire seulement, sinon 403. `UpdateProductDto` = `PartialType(OmitType(CreateProductDto, ['stockQuantity']))` : envoyer `stockQuantity` ici → 400 (`forbidNonWhitelisted`), le stock passe par B5.1.
  - `DELETE /products/:id` : propriétaire seulement. Si le produit apparaît dans un `OrderItem`, il est archivé (`isArchived = true`) ; sinon, il est supprimé avec ses images (fichiers compris). Réponse 200.
  - Helper `findOwnedProductOrThrow(productId, sellerId)` pour le contrôle de propriété.
  - Fini quand : le CRUD fonctionne dans Swagger.

- [x] **B3.3 Recherche, filtres et tri**
  - `GET /products` est public. Paramètres : `search` (nom et description, insensible à la casse), `categoryId`, `minPrice`, `maxPrice`, `inStock` (booléen), `sellerId`, `sortBy` (`price`, `createdAt`, `soldCount`), `sortOrder`, `page` et `limit`.
  - Réponse paginée. Chaque produit renvoyé inclut la catégorie, sa première image (avec `url`) et le `storeName` du vendeur.
  - Produits archivés et produits des vendeurs suspendus exclus.
  - `inStock` est converti avec `@Transform(({ value }) => value === 'true')` ; `inStock=false` doit vraiment renvoyer les produits en rupture.
  - `minPrice > maxPrice` → 400.
  - Fini quand : chaque filtre fonctionne seul et combiné aux autres.

- [x] **B3.4 Tests E2E produits**
  - Création par un vendeur (201, SKU au bon format), SKU unique après la suppression d'un produit, par un client (403), sans token (401), avec un champ manquant (400) ou un prix négatif (400).
  - Lecture d'un produit existant (200), inexistant (404) ou archivé (404).
  - Mise à jour par le propriétaire (200), par un autre vendeur (403) ou avec `stockQuantity` dans le body (400).
  - Suppression d'un produit jamais commandé (200, absent en base), jamais commandé mais présent dans un panier (200, article retiré du panier) ou déjà commandé (200, archivé).
  - Recherche, chaque filtre (dont `inStock=true` **et** `inStock=false`), le tri par prix, la pagination (`meta` correct) et `minPrice > maxPrice` (400).

### B4 — Images produit

- [x] **B4.1 Upload multiple**
  - `POST /products/:id/images` (propriétaire) avec `FilesInterceptor('images', MAX_IMAGES_PER_PRODUCT)` et `memoryStorage` (avec `diskStorage`, `file.buffer` est vide et les magic bytes ne sont pas lisibles).
  - La limite Multer `fileSize = MAX_IMAGE_SIZE_BYTES` renvoie 413.
  - Un pipe `ImageFileValidationPipe` vérifie le type MIME **et** les magic bytes du buffer (JPEG `FF D8 FF`, PNG `89 50 4E 47`, WEBP `RIFF....WEBP`) → 400 sinon.
  - Si le total d'images dépasse 5 → 400.
  - Une fois tout validé, le service écrit chaque buffer dans `<UPLOAD_DIR>/products/` (nom de fichier `crypto.randomUUID()` + extension) puis crée les lignes `ProductImage`. Si l'écriture en base échoue, les fichiers écrits sont supprimés.
  - La réponse 201 renvoie les images avec leur `url`.
  - Fini quand : on peut uploader plusieurs images et les voir sous `/uploads/products/...`.

- [x] **B4.2 Suppression et réordonnancement**
  - `DELETE /products/:id/images/:imageId` supprime la ligne en base et le fichier.
  - `PATCH /products/:id/images/order` reçoit `{ imageIds: string[] }` et met à jour `position`.
  - Fini quand : les deux routes fonctionnent.

- [x] **B4.3 Tests E2E images**
  - Upload de JPEG et de PNG valides (201).
  - Sans token (401) ; par un non-propriétaire (403).
  - Fichier texte (400) ; `.txt` renommé en `.png` (400).
  - Fichier de plus de 2 Mo (413) ; sixième image (400).
  - Suppression (200, fichier absent du disque) ; réordonnancement.
  - Utiliser de vrais buffers d'image (par exemple un PNG d'un pixel encodé en base64 dans `test/fixtures`).

### B5 — Inventaire

- [ ] **B5.1 Gestion du stock**
  - `GET /seller/inventory?lowStockOnly=&page=` (SELLER) : les produits du vendeur, avec un indicateur `isLowStock`.
  - `PATCH /products/:id/stock` reçoit `{ stockQuantity }`.
  - `PATCH /products/:id/out-of-stock` met le stock à 0.
  - Logique commune `applyStockChange` :
    - si le stock passe **sous** `LOW_STOCK_THRESHOLD` et que `lowStockAlertSentAt` est nul, émettre l'événement `stock.low` et remplir `lowStockAlertSentAt` ;
    - si le stock remonte au-dessus du seuil, remettre `lowStockAlertSentAt` à nul.
  - Appeler aussi cette vérification à la **création** d'un produit (B3.2) : un produit créé avec 5 unités déclenche l'alerte.
  - `lowStockOnly` est converti avec `@Transform(({ value }) => value === 'true')`.
  - Installer `@nestjs/event-emitter` à cette étape.
  - Fini quand : les routes fonctionnent et l'événement est émis (vérifiable avec un listener de log temporaire, à retirer).

- [ ] **B5.2 Tests E2E inventaire**
  - Mise à jour du stock par le propriétaire (200) ou un non-propriétaire (403) ; stock négatif (400).
  - Mise en rupture de stock.
  - Filtre `lowStockOnly`.
  - Événement `stock.low` émis une seule fois : espionner `EventEmitter2.emit` avec `jest.spyOn`.
  - Création d'un produit avec un stock sous le seuil → `stock.low` émis.

### B6 — Panier

- [ ] **B6.1 Module cart** (CUSTOMER uniquement)
  - Le panier est créé automatiquement au premier accès.
  - `GET /cart` renvoie les articles avec le produit, `lineTotalInCents` et `totalInCents`.
  - `POST /cart/items` reçoit `{ productId, quantity }`. Si le produit est déjà dans le panier, les quantités s'additionnent.
  - Erreurs : quantité supérieure au stock (409) ; produit archivé, inexistant ou d'un vendeur suspendu (404).
  - `PATCH /cart/items/:id` reçoit `{ quantity }`. `DELETE /cart/items/:id` retire un article. `DELETE /cart` vide le panier.
  - Un article d'un autre client → 404.
  - Fini quand : toutes les routes fonctionnent.

- [ ] **B6.2 Tests E2E panier**
  - Ajout (201), cumul des quantités, quantité supérieure au stock (409), quantité 0 (400).
  - Total calculé correctement ; mise à jour ; suppression ; vidage.
  - Accès par un vendeur (403) ; article d'un autre client (404).

### F2 — Catalogue

- [ ] **F2.1 Page Catalogue `/`**
  - Grille de produits, barre de recherche (avec debounce), filtres (catégorie, prix min/max, en stock), tri et pagination.
  - Les filtres sont synchronisés avec l'URL (`useSearchParams`).
  - États de chargement, liste vide et erreur.
  - Fini quand : tous les filtres fonctionnent et l'URL est partageable.

- [ ] **F2.2 Page Détail produit `/products/:id`**
  - Galerie d'images, prix formaté (helper `formatPrice(priceInCents)`), stock, vendeur, SKU.
  - Sélecteur de quantité et bouton « Add to cart » (clients seulement).
  - Fini quand : l'ajout au panier fonctionne et affiche un toast.

### F3 — Panier web

- [ ] **F3.1 Page Panier `/cart`**
  - Liste des articles, modification des quantités, suppression et total.
  - Badge du nombre d'articles dans la barre de navigation.
  - Bouton « Checkout » (la page cible arrive en F5).
  - Fini quand : le panier se met à jour sans rechargement (invalidation TanStack Query).

### F4 — Espace vendeur : produits

- [ ] **F4.1 Page Mes produits `/seller/products`**
  - Tableau des produits du vendeur avec recherche et pagination, alimenté par `GET /products?sellerId=<moi>&search=`.
  - Formulaire de création et de modification (React Hook Form + Zod). Le prix est saisi en unités et converti en centimes.
  - Suppression avec confirmation.
  - Fini quand : le CRUD complet fonctionne depuis l'interface.

- [ ] **F4.2 Gestion des images**
  - Dans le formulaire produit : upload multiple avec aperçu, validation côté client (type, taille, maximum 5) et suppression d'une image.
  - Fini quand : les images uploadées apparaissent dans le catalogue.

---

## Semaine 3 — Commandes, emails

### B7 — Checkout et commandes client

- [ ] **B7.1 Numéro de commande**
  - Service `OrderNumberGenerator` : format `ORD-{YYYYMMDD}-{SEQUENCE sur 6 chiffres}` (date UTC). La séquence vient d'un `upsert` sur `DailyOrderCounter` avec `lastSequence: { increment: 1 }`, ce qui verrouille la ligne et empêche deux checkouts simultanés d'obtenir le même numéro.
  - L'`upsert` doit rester traduisible en `INSERT … ON CONFLICT` par Prisma : `where: { date }` uniquement, la même valeur de `date` dans `create`, aucune relation imbriquée. Sinon Prisma fait une lecture puis une création, et deux premiers checkouts du jour lèvent `P2002`.
  - Le service est utilisé à l'intérieur de la transaction (il reçoit le client de transaction en paramètre).

- [ ] **B7.2 Checkout transactionnel**
  - `POST /orders/checkout` (CUSTOMER) reçoit `{ shippingAddress: { recipientName, street, city, postalCode, phone } }`.
  - Suivre exactement `PLAN.md` § « Checkout » :
    - tout se passe dans `prisma.$transaction` ;
    - les articles sont triés par `productId` avant la réservation, pour que deux checkouts verrouillent les produits dans le même ordre (sinon deadlock Postgres → 500) ;
    - `reserveStock` utilise un `updateMany` conditionnel ;
    - stock insuffisant → 409 et rollback ;
    - une `Order` par vendeur, toutes avec le même `checkoutReference` (UUID) ;
    - `OrderItem` contient le snapshot du nom et du prix ;
    - une entrée `OrderStatusHistory` initiale (`null` → `PENDING`) est créée ;
    - le panier est vidé.
  - **Après** le commit : émettre `order.placed` pour chaque commande, et `stock.low` pour les produits passés sous le seuil (réutiliser la logique de B5.1).
  - Panier vide → 400. Article dont le produit a été archivé depuis son ajout, ou dont le vendeur a été suspendu → 409.
  - Les mises à jour de `lowStockAlertSentAt` se font dans la transaction ; seuls les `emit` ont lieu après le commit.
  - Réponse 201 : `{ checkoutReference, orders: [{ id, orderNumber, sellerStoreName, totalInCents }] }`.
  - Fini quand : un checkout crée les commandes et décrémente les stocks.

- [ ] **B7.3 Historique et détail (client)**
  - `GET /orders?status=&from=&to=&page=` : les commandes du client, de la plus récente à la plus ancienne. `from` et `to` sont des dates `YYYY-MM-DD` en UTC, `to` est inclus (`createdAt < to + 1 jour`). Helper partagé `buildDateRangeFilter(from, to)`, réutilisé par les commandes vendeur. `from > to` → 400.
  - `GET /orders/:id` : articles, adresse, vendeur et historique des statuts. Commande d'un autre client → 404.
  - Fini quand : les deux routes fonctionnent.

- [ ] **B7.4 Annulation (client)**
  - `PATCH /orders/:id/cancel` : uniquement depuis `PENDING`, sinon 409.
  - Dans une même transaction : restaurer le stock, décrémenter `soldCount`, remettre `lowStockAlertSentAt` à nul si le stock repasse au-dessus du seuil, et ajouter une entrée d'historique. Cette logique est partagée avec l'annulation vendeur (B8.2).
  - Émettre `order.status-changed`.
  - Fini quand : l'annulation restaure le stock.

- [ ] **B7.5 Commandes dans le seed**
  - Compléter `prisma/seed.ts` avec une soixantaine de commandes réparties sur les 60 derniers jours, pour les deux vendeurs et les deux clients, avec des statuts variés (dont quelques `CANCELLED`) et des `OrderStatusHistory` cohérents.
  - Les numéros de commande respectent le format, et `DailyOrderCounter` est mis à jour pour chaque jour utilisé. `soldCount` des produits correspond aux commandes non annulées.
  - Les écritures passent directement par Prisma (pas par l'API), et aucun email n'est envoyé.
  - Fini quand : après `prisma migrate reset`, les commandes apparaissent dans l'historique des clients du seed, et un checkout fait juste après obtient un numéro qui ne crée pas de doublon.

### B8 — Commandes vendeur

- [ ] **B8.1 Machine à états**
  - `src/orders/order-status-transitions.ts` : une table `ALLOWED_TRANSITIONS` par rôle (voir `PLAN.md` § « Machine à états ») et la fonction `assertStatusTransition(fromStatus, toStatus, actorRole)`, qui lève une 409.
  - La fonction est pure et documentée.

- [ ] **B8.2 Routes vendeur**
  - `GET /seller/orders?status=&from=&to=&search=&page=` : `search` porte sur le numéro de commande ou le nom du client.
  - `GET /seller/orders/:id` : client (nom, email), articles, quantités, total, adresse et historique. Commande d'un autre vendeur → 404.
  - `PATCH /seller/orders/:id/status` reçoit `{ status }`. Il valide la transition, écrit l'historique et, si le nouveau statut est `CANCELLED`, restaure le stock. Il émet `order.status-changed`.
  - Fini quand : un vendeur peut faire passer une commande de `PENDING` à `DELIVERED`.

- [ ] **B8.3 Tests E2E commandes** (`orders.e2e-spec.ts` et `seller-orders.e2e-spec.ts`)
  - Checkout valide (201, stock décrémenté, panier vide).
  - Panier vide (400) ; stock insuffisant (409, stock inchangé).
  - Panier multi-vendeurs → deux commandes avec le même `checkoutReference`.
  - **Concurrence** : deux clients achètent le dernier article avec `Promise.all` → un 201 et un 409, stock final à 0.
  - **Ordre de verrouillage** : deux clients avec les mêmes produits P1 et P2 ajoutés dans l'ordre inverse font un checkout simultané → deux 201, aucune 500.
  - Snapshot du prix : modifier le prix après la commande, l'ancienne commande ne change pas.
  - Historique filtré par statut et par dates ; commande d'un autre client (404).
  - Annulation depuis `PENDING` (200, stock restauré) ou depuis `SHIPPED` (409).
  - Vendeur : liste et détail ; enchaînement `PENDING` → `PROCESSING` → `SHIPPED` → `DELIVERED` ; transition invalide (409) ; commande d'un autre vendeur (404) ; un client sur la route vendeur (403).

### B9 — Emails

- [ ] **B9.1 Module mail**
  - `MailService` avec Nodemailer (SMTP Mailpit) et des templates Handlebars dans `src/mail/templates/` : `order-confirmation`, `new-order-seller`, `order-status-update`, `low-stock-alert` et `weekly-sales-report`.
  - Une méthode par email, chacune documentée.
  - Les prix sont formatés dans les templates.
  - Dans `nest-cli.json`, ajouter `"assets": ["mail/templates/**/*"]` et `"watchAssets": true` dans `compilerOptions`. Les templates sont chargés depuis `join(__dirname, 'templates')`.
  - Fini quand : un email de test arrive dans Mailpit, en `pnpm start:dev` **et** après `pnpm build && node dist/main`.

- [ ] **B9.2 Listeners**
  - `OrderNotificationsListener` : sur `order.placed`, il envoie la confirmation au client et la nouvelle commande au vendeur. Sur `order.status-changed`, il notifie le client pour `SHIPPED`, `DELIVERED` et `CANCELLED`.
  - `StockNotificationsListener` : sur `stock.low`, il envoie l'alerte au vendeur.
  - Les listeners sont `async`. Une erreur d'envoi est loguée et ne fait jamais échouer la requête.
  - Fini quand : un checkout fait apparaître les deux emails dans Mailpit.

- [ ] **B9.3 Rapport hebdomadaire**
  - `@nestjs/schedule` : `WeeklySalesReportJob`, `@Cron('0 8 * * 1', { timeZone: 'UTC' })`.
  - Pour chaque vendeur : chiffre d'affaires et nombre de commandes de la semaine calendaire précédente, du lundi 00:00 au lundi suivant exclu, en UTC (commandes non annulées), top 3 des produits et produits en stock faible.
  - La logique se trouve dans une méthode publique `sendWeeklyReports()`, testable directement.
  - Fini quand : appeler la méthode envoie un email par vendeur dans Mailpit.

- [ ] **B9.4 Tests E2E emails**
  - Dans `create-test-app`, remplacer `MailService` par un mock (`overrideProvider`).
  - Les listeners étant asynchrones, chaque assertion sur le mock passe par `waitForMockCall` (B0.9). Pour vérifier qu'un email ne part **qu'une fois** (ou pas du tout), attendre ensuite un court délai nommé (`ASYNC_LISTENER_GRACE_MS`) avant d'asserter `toHaveBeenCalledTimes`.
  - Vérifier que le checkout appelle la confirmation client et l'alerte vendeur avec les bons destinataires ; que le passage en `SHIPPED` notifie le client ; que l'alerte de stock faible n'est envoyée qu'une fois ; et que `sendWeeklyReports()` envoie un email par vendeur avec les bons totaux.

### F5 — Commandes côté client

- [ ] **F5.1 Page Checkout `/checkout`**
  - Récapitulatif du panier, formulaire d'adresse (Zod), bouton « Place order ».
  - En cas de 409 (stock insuffisant), afficher le message et revenir au panier.
  - Fini quand : la commande est passée et redirige vers la confirmation.

- [ ] **F5.2 Page Confirmation `/orders/confirmation/:checkoutReference`**
  - Affiche le ou les numéros de commande et les totaux.

- [ ] **F5.3 Pages Mes commandes `/orders` et Détail `/orders/:id`**
  - Liste avec filtres (statut, plage de dates) et pagination.
  - Le détail affiche les articles, l'adresse, une **timeline** des statuts et un bouton « Cancel » visible seulement si la commande est `PENDING`.
  - Fini quand : l'annulation met à jour la page.

### F6 — Espace vendeur : inventaire et commandes

- [ ] **F6.1 Page Inventaire `/seller/inventory`**
  - Tableau avec badge « Low stock », modification du stock sur la ligne, bouton « Mark out of stock » et filtre « Low stock only ».
  - Fini quand : modifier le stock met à jour le badge.

- [ ] **F6.2 Pages Commandes reçues `/seller/orders` et Détail**
  - Liste avec filtres (statut, dates, recherche).
  - Le détail affiche le client, les articles, le total et l'adresse, avec des boutons d'action limités aux transitions autorisées (même table que l'API, dans `src/lib/order-status.ts`).
  - Fini quand : le vendeur fait avancer une commande jusqu'à `DELIVERED`.

---

## Semaine 4 — Dashboard, admin, finitions

### B10 — Dashboard vendeur

- [ ] **B10.1 Résumé**
  - `GET /seller/dashboard/summary?period=day|week|month` : `totalRevenueInCents` et `orderCount` (commandes non annulées) sur la période, avec la comparaison à la période précédente (`previousRevenueInCents`, `previousOrderCount`).
  - Périodes **calendaires en UTC** (`PLAN.md` § 4) : `day` = depuis minuit, comparé à hier entier ; `week` = depuis lundi, comparé à la semaine précédente ; `month` = depuis le 1er, comparé au mois précédent. Le calcul des bornes est une fonction pure `getPeriodBounds(period, now)` qui reçoit la date courante en paramètre, pour être testable.

- [ ] **B10.2 Tendance des ventes**
  - `GET /seller/dashboard/sales-trend?from=&to=&granularity=day|week|month`.
  - `prisma.$queryRaw` avec `date_trunc` et des paramètres liés (jamais de concaténation de chaînes). La granularité est validée par une liste blanche.
  - Les périodes sans vente sont remplies avec 0 (`generate_series` en SQL, ou complété en TypeScript).
  - `COUNT` et `SUM` sont castés en `::int` dans le SQL : sinon Prisma renvoie des `BigInt` et la sérialisation JSON plante.
  - Réponse : `[{ periodStart, revenueInCents, orderCount }]`.

- [ ] **B10.3 Top produits, statuts et stock faible**
  - `GET /seller/dashboard/top-products?limit=5` : à partir des `OrderItem` des commandes non annulées, groupés par produit (quantité vendue et chiffre d'affaires).
  - `GET /seller/dashboard/status-breakdown` : nombre de commandes par statut, en incluant les statuts à 0.
  - `GET /seller/dashboard/low-stock`.

- [ ] **B10.4 Tests E2E dashboard**
  - Créer un jeu de commandes connu avec des dates fixes (en écrivant directement via Prisma dans l'Arrange).
  - Vérifier les chiffres exacts de chaque endpoint, l'exclusion des commandes annulées, l'isolation entre vendeurs (le vendeur A ne voit pas les ventes de B) et l'accès refusé à un client (403).

### B11 — Admin

- [ ] **B11.1 Module admin**
  - `GET /admin/users?search=&role=&page=` : utilisateurs sans `passwordHash`.
  - `PATCH /admin/users/:id/suspend` reçoit `{ isSuspended }`. La suspension révoque aussi tous les refresh tokens. Un admin ne peut pas se suspendre lui-même → 400.

- [ ] **B11.2 Tests E2E admin**
  - Liste avec filtres ; accès par un vendeur (403).
  - Suspendre un utilisateur → il ne peut plus se connecter (403), son refresh renvoie 401 et son access token encore valide renvoie 403.
  - Suspendre un vendeur → ses produits disparaissent de `GET /products`, `GET /products/:id` renvoie 404, l'ajout au panier renvoie 404 et un checkout avec un de ses produits déjà dans le panier renvoie 409.
  - Auto-suspension (400).

### B12 — Couverture et parcours complet

- [ ] **B12.1 Parcours d'achat complet** (`test/purchase-flow.e2e-spec.ts`)
  - Un seul test enchaîné :
    1. inscription d'un vendeur, puis connexion ;
    2. création d'un produit et upload d'une image ;
    3. inscription d'un client, puis connexion ;
    4. recherche du produit et ajout au panier ;
    5. checkout ;
    6. le vendeur passe la commande en `PROCESSING` puis en `SHIPPED` ;
    7. le client voit `SHIPPED` dans son historique ;
    8. le dashboard du vendeur affiche le chiffre d'affaires.

- [ ] **B12.2 Couverture : ≥ 80 % des lignes, ≥ 70 % des branches**
  - Ajouter `coverageThreshold: { global: { lines: 80, branches: 70 } }` dans `jest-e2e.json`.
  - Lancer `pnpm test:cov`. Pour chaque fichier sous ces seuils, ajouter des tests E2E sur les cas non couverts (erreurs, cas limites).
  - Pas de tests artificiels ni d'exclusions supplémentaires pour gonfler le chiffre.
  - Fini quand : `pnpm test:cov` passe avec les seuils. Noter les chiffres dans le README.

- [ ] **B12.3 Revue de style API**
  - Parcourir tout `src/` et vérifier :
    - aucun commentaire dans les corps de fonctions ;
    - une docstring sur chaque méthode publique de service, controller, guard, pipe, filtre et listener ;
    - aucun nom d'une lettre ni abréviation ;
    - aucun nombre magique ;
    - les décorateurs Swagger présents sur toutes les routes et tous les DTO.
  - Corriger ce qui ne respecte pas ces règles.

- [ ] **B12.4 README racine (partie API)**
  - `final_project/README.md`, en anglais :
    - présentation et user stories couvertes ;
    - stack ;
    - schéma de la base (diagramme Mermaid `erDiagram`) ;
    - décisions de conception (reprendre `PLAN.md` § 4) ;
    - machine à états ;
    - tableau des endpoints ;
    - lancement (`docker compose up -d` à la racine, puis dans `api/` : `pnpm install`, `pnpm prisma migrate dev`, `pnpm prisma db seed`, `pnpm start:dev`) ;
    - comptes de démo ;
    - tests et couverture.

### F7 — Dashboard et admin web

- [ ] **F7.1 Page Dashboard `/seller/dashboard`**
  - Cartes de KPI (chiffre d'affaires et nombre de commandes avec le sélecteur jour/semaine/mois, et la variation par rapport à la période précédente).
  - Courbe des ventes (Recharts `LineChart`).
  - Top produits (`BarChart`) et répartition des statuts (`PieChart` ou barres).
  - Liste des produits en stock faible avec un lien vers l'inventaire.
  - Fini quand : les données du seed s'affichent correctement.

- [ ] **F7.2 Pages Admin `/admin/categories` et `/admin/users`**
  - CRUD des catégories ; liste des utilisateurs avec recherche, filtre par rôle et bouton suspendre / réactiver.

### F8 — Finitions

- [ ] **F8.1 États et erreurs**
  - Chaque page gère le chargement (skeletons), l'état vide et les erreurs.
  - Les erreurs de l'API sont affichées en toast avec un message lisible.
  - Les formulaires désactivent le bouton pendant l'envoi.

- [ ] **F8.2 Responsive et accessibilité de base**
  - Utilisable à 375 px de large, avec labels sur tous les champs et focus visible.

- [ ] **F8.3 Revue de style web**
  - Mêmes vérifications que B12.3 sur `src/`.

- [ ] **F8.4 README racine (partie web)**
  - Ajouter au `README.md` racine une section en anglais sur le web : stack, structure des dossiers, gestion des tokens (pourquoi en mémoire + cookie httpOnly), lancement (`cd web && pnpm install && pnpm dev`) et variables d'environnement.

---

## Fin — Vérification et livrables

- [ ] **V1 Recette manuelle**
  - Repartir d'une base vide (`prisma migrate reset`, puis le seed) et dérouler les 10 user stories du sujet dans l'interface, en vérifiant les emails dans Mailpit.
  - Noter dans `final_project/DEMO_CHECKLIST.md` le chemin exact de chaque démo (comptes, clics, résultat attendu).

- [ ] **V2 Script de la vidéo**
  - Rédiger `final_project/VIDEO_SCRIPT.md`. Pour chaque user story : la démo dans l'interface, puis les fichiers de code à montrer, dans l'ordre (controller → DTO → service → test E2E).
  - Ajouter une partie dédiée à l'architecture : guards, checkout transactionnel, machine à états, événements → emails, intercepteur de refresh.

- [ ] **[HUMAN] H1** Relire `VIDEO_SCRIPT.md` et s'entraîner à expliquer chaque fichier.
- [ ] **[HUMAN] H2** Enregistrer avec OBS, webcam visible pendant toute la vidéo.
- [ ] **[HUMAN] H3** Uploader sur YouTube en non répertorié, puis créer `youtube.link` à la racine du dépôt, avec le lien.
- [ ] **[HUMAN] H4** Pousser le dépôt et vérifier qu'un clone propre démarre en suivant le README.
