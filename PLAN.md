# ShopDesk — Plan du projet final (Framework Programming)

E-commerce Dashboard (🔴 Advanced, jusqu'à +10 points) : marketplace multi-vendeurs avec NestJS + Prisma/PostgreSQL côté API et React + Vite côté web.

---

## 1. Stack technique

| Couche | Choix |
|---|---|
| Backend | NestJS, Prisma **6** (version épinglée : Prisma 7 impose driver adapter et `prisma.config.ts`), PostgreSQL, Passport-JWT, bcrypt, class-validator, Multer, @nestjs/schedule, @nestjs/event-emitter, Nodemailer, @nestjs/swagger, @nestjs/throttler, Helmet |
| Frontend | React + Vite + TypeScript, React Router, TanStack Query, React Hook Form + Zod, Recharts, Tailwind |
| Infra | `docker-compose.yml` à la racine du dépôt : Postgres (dev), Postgres (test), Mailpit (UI sur `:8025`). Exécution en local uniquement, pas de déploiement |
| Documentation API | Swagger / OpenAPI sur `/api/docs` |
| Dépôt | **Un seul dépôt git** (`final_project/`) : `api/` (NestJS), `web/` (React), `docker-compose.yml`, `README.md`, `youtube.link`, `PLAN.md` et `TASKS.md` à la racine. Les deux applications ont chacune leur `package.json` (pas de workspace pnpm) |
| Gestionnaire de paquets | pnpm (`pnpm test:cov` exigé par le sujet) |

---

## 2. Règles de coding style

**Langue** : code, noms, docstrings, messages d'erreur, README et commits en **anglais** (le correcteur est à l'ITS). Seul ce plan est en français.

**Portée** : les règles de nommage s'appliquent partout. La docstring obligatoire concerne le **code métier** : services, controllers, guards, strategies, filtres, pipes, listeners, DTO, hooks React et fonctions utilitaires (`api/`, `lib/`). Elle est facultative sur les petits composants d'affichage et dans les fichiers de test, où les `describe` / `it` servent de documentation.

### 2.1 Pas de commentaire dans les fonctions

- Aucun commentaire `//` ou `/* */` à l'intérieur du corps d'une fonction, d'une méthode ou d'un composant (y compris dans les tests).
- Toute explication va dans la **docstring TSDoc** (`/** ... */`) placée au-dessus de la fonction : rôle, paramètres, valeur de retour, exceptions levées.
- Si un bloc de code semble avoir besoin d'un commentaire, on l'extrait dans une fonction au nom explicite, avec sa propre docstring.

```ts
/**
 * Decrements a product's stock atomically, refusing to go below zero.
 *
 * @param transaction - Prisma transaction client used for the checkout.
 * @param productId - Identifier of the product being purchased.
 * @param requestedQuantity - Quantity the customer wants to buy.
 * @returns The remaining stock after the decrement.
 * @throws ConflictException if the remaining stock is lower than the requested quantity.
 */
async reserveStock(transaction: Prisma.TransactionClient, productId: string, requestedQuantity: number): Promise<number> {
  const updateResult = await transaction.product.updateMany({
    where: { id: productId, stockQuantity: { gte: requestedQuantity } },
    data: { stockQuantity: { decrement: requestedQuantity }, soldCount: { increment: requestedQuantity } },
  });
  if (updateResult.count === 0) {
    throw new ConflictException(`Insufficient stock for product ${productId}`);
  }
  const updatedProduct = await transaction.product.findUniqueOrThrow({ where: { id: productId } });
  return updatedProduct.stockQuantity;
}
```

### 2.2 Des noms clairs

- Pas d'abréviations ni de noms à une lettre : `d` → `distance`, `T` → `temp`, `p1` → `parent1`, `qty` → `quantity`, `res` → `response`, `err` → `error`, `e` → `event`, `cb` → `callback`.
- Seule exception tolérée : `i` comme index d'une boucle `for` classique.
- Booléens préfixés : `isArchived`, `hasStock`, `canCancel`, `shouldNotifySeller`.
- Fonctions = verbe + complément : `findOwnedProductOrThrow`, `generateSku`, `assertStatusTransition`.
- Constantes globales en `UPPER_SNAKE_CASE` : `LOW_STOCK_THRESHOLD`, `MAX_IMAGES_PER_PRODUCT`.
- Pas de nombres magiques : `10` devient `LOW_STOCK_THRESHOLD`, `2 * 1024 * 1024` devient `MAX_IMAGE_SIZE_BYTES`.
- Fichiers selon la convention NestJS : `orders.service.ts`, `create-product.dto.ts`, `roles.guard.ts` ; composants React en `PascalCase.tsx`.

### 2.3 Outillage

Compromis entre automatisation et simplicité :

- **ESLint + Prettier** dans `api/` et `web/` (config générée par `nest new` et `create-vite`), `pnpm lint` doit passer avant chaque commit.
- **`eslint-plugin-jsdoc`** : règle `jsdoc/require-jsdoc` activée uniquement sur les fichiers métier (`*.service.ts`, `*.controller.ts`, `*.guard.ts`, `*.strategy.ts`, `*.filter.ts`, `*.listener.ts`, `src/hooks/**`, `src/api/**`, `src/lib/**`) via un objet de config ciblé par `files` dans `eslint.config.mjs` (format *flat config* généré par `nest new` et `create-vite`).
- **Règle `id-length`** (`min: 2`, exceptions `_` et `i`) : interdit `d`, `T`, `p`, etc.
- **Pas de husky** : un hook pre-commit ajoute de la configuration à expliquer pour un gain faible sur un projet solo.
- **Swagger / OpenAPI** : chaque DTO et controller est décoré (`@ApiProperty`, `@ApiBearerAuth`, `@ApiResponse`).
- TypeScript en mode `strict`, pas de `any`.
- Une fonction = une responsabilité ; au-delà d'environ 30 lignes, on découpe.

---

## 3. Rôles et permissions

| Rôle | Droits |
|---|---|
| **CUSTOMER** | Parcourir le catalogue, gérer son panier, passer et annuler (si `PENDING`) ses commandes, voir son historique |
| **SELLER** | CRUD sur ses propres produits et images, gestion du stock, gestion du statut de ses commandes, dashboard des ventes |
| **ADMIN** | Gérer les catégories, voir et suspendre les utilisateurs |

Le rôle est choisi à l'inscription (`CUSTOMER` ou `SELLER`) ; `ADMIN` est créé uniquement par le seed.
Trois niveaux de contrôle d'accès, chacun avec son code HTTP :

1. `JwtAuthGuard` : pas de token ou token invalide → **401**
2. `RolesGuard` + `@Roles(Role.SELLER)` : mauvais rôle → **403**
3. Contrôle de propriété dans les services :
   - ressource publique d'un autre utilisateur (modifier ou supprimer le produit d'un autre vendeur, ses images, son stock) → **403** ;
   - ressource privée d'un autre utilisateur (commande, article de panier) → **404**, pour ne pas révéler son existence.

`JwtStrategy` vérifie aussi `isSuspended` à chaque requête : un compte suspendu perd l'accès immédiatement (403), sans attendre l'expiration de l'access token.

Les produits d'un **vendeur suspendu** sont masqués du catalogue (liste et détail → 404), ne peuvent plus être ajoutés au panier (404) et sont refusés au checkout (409). Ses commandes existantes restent visibles par les clients.

---

## 4. Modèle de données (Prisma)

| Modèle | Champs principaux |
|---|---|
| **User** | id, email (unique), passwordHash, fullName, role, storeName (vendeurs), productSequence (compteur de SKU, défaut 0), isSuspended, createdAt |
| **DailyOrderCounter** | date (clé primaire, jour UTC), lastSequence |
| **RefreshToken** | id, userId, tokenHash (unique, SHA-256), expiresAt, revokedAt (rotation à chaque refresh) |
| **Category** | id, name (unique), slug |
| **Product** | id, sku (unique), name, description, priceInCents, stockQuantity, soldCount, isArchived, lowStockAlertSentAt, sellerId, categoryId, createdAt, updatedAt |
| **ProductImage** | id, storedFilename, originalFilename, mimeType, sizeInBytes, position, productId |
| **Cart** | id, customerId (unique) |
| **CartItem** | id, cartId, productId, quantity (unique sur `cartId + productId`) |
| **Order** | id, orderNumber (unique), status, totalInCents, shipping (recipientName, street, city, postalCode, phone), customerId, sellerId, checkoutReference, createdAt, updatedAt |
| **OrderItem** | id, orderId, productId, productNameSnapshot, unitPriceInCents, quantity, subtotalInCents |
| **OrderStatusHistory** | id, orderId, fromStatus, toStatus, changedById, changedAt |

### Décisions de conception (à justifier dans la vidéo)

- **Une commande par vendeur** : au checkout, le panier est découpé en une `Order` par vendeur, toutes reliées par le même `checkoutReference`. Chaque vendeur gère donc le statut de sa propre commande sans conflit avec les autres vendeurs.
- **Snapshot du prix et du nom** dans `OrderItem` : si le vendeur modifie son prix plus tard, les anciennes commandes ne changent pas.
- **Argent en entiers** (`priceInCents`) : aucune erreur d'arrondi des flottants.
- **Archivage au lieu de suppression** : un produit déjà commandé est archivé (`isArchived`) pour ne pas casser l'historique ; un produit jamais commandé est réellement supprimé.
- **SKU auto-généré** : `{CATEGORY_PREFIX}-{SELLER_SHORT_ID}-{SEQUENCE}`, par exemple `ELE-7F3A-00042`. La séquence vient de `User.productSequence`, incrémenté atomiquement (`update ... { increment: 1 }`) : jamais réutilisée, même après une suppression, et sans course entre deux créations simultanées.
- **Numéro de commande** : `ORD-{YYYYMMDD}-{SEQUENCE}`, par exemple `ORD-20261103-000042`. La séquence vient de `DailyOrderCounter` (`upsert` + `increment` dans la transaction du checkout) : Postgres verrouille la ligne, donc deux checkouts simultanés ne peuvent pas obtenir le même numéro.
- **Dates en UTC** partout (numéro de commande, regroupements du dashboard, filtres de dates). Les filtres `from` / `to` reçoivent des dates `YYYY-MM-DD` et `to` est **inclus** : la requête utilise `createdAt >= from` et `createdAt < to + 1 jour`.
- **Refresh token opaque** : une chaîne aléatoire (`crypto.randomBytes(64)`), et non un JWT. Elle est stockée hachée en **SHA-256** et retrouvée directement par son hash. bcrypt n'est pas adapté ici : il ignore tout ce qui dépasse 72 octets, et deux JWT du même utilisateur ont les mêmes 72 premiers octets. bcrypt reste utilisé pour les mots de passe.
- **Périodes du dashboard calendaires** (UTC) : `day` = aujourd'hui depuis minuit, `week` = depuis lundi, `month` = depuis le 1er du mois. Chaque période est comparée à la période calendaire précédente complète (hier, la semaine dernière, le mois dernier).
- **Revenu** = somme des commandes non annulées (`PENDING` comprises).
- **Popularité** = `soldCount`, incrémenté au checkout et décrémenté à l'annulation.
- **Historique des statuts** dans `OrderStatusHistory` : affiché sous forme de timeline dans le détail de commande.

### Machine à états des commandes

```
PENDING ──► PROCESSING ──► SHIPPED ──► DELIVERED
   │             │
   └──► CANCELLED ◄┘ (vendeur uniquement depuis PROCESSING)
```

- Le client peut annuler uniquement depuis `PENDING`.
- Le vendeur peut passer à l'étape suivante, ou annuler depuis `PENDING` / `PROCESSING`.
- Toute autre transition → **409 Conflict**.
- Une annulation restaure le stock et le `soldCount` dans la même transaction, et remet `lowStockAlertSentAt` à nul si le stock repasse au-dessus du seuil.

---

## 5. API REST (modules NestJS)

| Module | Endpoints |
|---|---|
| **auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` |
| **categories** | `GET /categories` (public), `POST/PATCH/DELETE /categories/:id` (ADMIN) |
| **products** | `GET /products` (public : recherche, filtres, tri, pagination), `GET /products/:id`, `POST /products`, `PATCH /products/:id`, `DELETE /products/:id` (SELLER propriétaire) |
| **product-images** | `POST /products/:id/images` (plusieurs fichiers), `DELETE /products/:id/images/:imageId`, `PATCH /products/:id/images/order` |
| **inventory** | `GET /seller/inventory?lowStockOnly=`, `PATCH /products/:id/stock`, `PATCH /products/:id/out-of-stock` |
| **cart** | `GET /cart`, `POST /cart/items`, `PATCH /cart/items/:id`, `DELETE /cart/items/:id`, `DELETE /cart` |
| **orders (client)** | `POST /orders/checkout`, `GET /orders?status=&from=&to=&page=`, `GET /orders/:id`, `PATCH /orders/:id/cancel` |
| **orders (vendeur)** | `GET /seller/orders?status=&from=&to=&search=&page=`, `GET /seller/orders/:id`, `PATCH /seller/orders/:id/status` |
| **dashboard** | `GET /seller/dashboard/summary?period=day\|week\|month`, `GET /seller/dashboard/sales-trend?from=&to=&granularity=`, `GET /seller/dashboard/top-products?limit=`, `GET /seller/dashboard/status-breakdown`, `GET /seller/dashboard/low-stock` |
| **admin** | `GET /admin/users?search=&role=&page=`, `PATCH /admin/users/:id/suspend` |
| **notifications** | Listeners d'événements + crons (voir section 6) |

### Recherche et filtres du catalogue

`GET /products?search=&categoryId=&minPrice=&maxPrice=&inStock=&sortBy=price|createdAt|soldCount&sortOrder=asc|desc&page=&limit=`

- `search` porte sur le nom et la description (`contains`, `mode: 'insensitive'`).
- Produits archivés et produits des vendeurs suspendus exclus.
- Les booléens de query string (`inStock`, `lowStockOnly`) sont convertis avec `@Transform(({ value }) => value === 'true')` : `@Type(() => Boolean)` transformerait la chaîne `"false"` en `true`.
- Chaque image est renvoyée avec une `url` absolue construite à partir de `APP_URL` (`http://localhost:3000/uploads/products/<fichier>`) : le front n'a pas à reconstruire le chemin.
- Réponse paginée : `{ data, meta: { page, limit, totalItems, totalPages } }`.

### Checkout (cœur de la logique métier)

Tout se passe dans une seule `prisma.$transaction` :

1. Charger le panier ; s'il est vide → 400. Si un article pointe vers un produit archivé depuis son ajout, ou vers le produit d'un vendeur suspendu → 409.
2. Trier les articles par `productId` (tous les checkouts verrouillent les produits dans le même ordre, donc pas de deadlock), puis pour chaque article : décrément conditionnel du stock (`updateMany where stockQuantity >= quantity`). Si le stock est insuffisant → 409 et rollback complet, ce qui évite la survente même si deux clients achètent en même temps.
3. Grouper les articles par vendeur, puis créer une `Order` par vendeur avec les snapshots de prix.
4. Vider le panier.
5. Après le commit : émettre `order.placed` et, si un stock est passé sous le seuil, `stock.low`.

### Sécurité et transverse

- `ValidationPipe` global avec `whitelist`, `forbidNonWhitelisted` et `transform`.
- CORS limité à l'origine du front, avec `credentials: true` pour le cookie.
- Helmet avec `crossOriginResourcePolicy: 'cross-origin'` (sinon le navigateur bloque les images de `:3000` affichées sur `:5173`).
- Rate limiting (`@nestjs/throttler`) sur `/auth/login` et `/auth/register`, désactivé quand `NODE_ENV=test` (les tests créent plusieurs comptes par test).
- Mots de passe hachés avec bcrypt (`BCRYPT_SALT_ROUNDS` : 10 en dev, 4 en test pour accélérer les tests) ; refresh tokens hachés en SHA-256.
- Prisma = requêtes paramétrées (injection SQL) ; React échappe le rendu (XSS) ; description produit en texte brut ; les champs texte des DTO sont nettoyés des espaces en trop (`@Transform` avec `trim`).
- Upload d'images : reçues en mémoire (`memoryStorage`), validées, puis écrites sur disque seulement si tout est valide. Jpeg, png, webp uniquement (vérification du type MIME **et** des magic bytes sur le buffer) → 400 sinon ; 2 Mo par image → 413 ; 5 images maximum par produit → 400.
- Le stock ne se modifie **que** par les routes d'inventaire (`/stock`, `/out-of-stock`) : `UpdateProductDto` exclut `stockQuantity` (`PartialType(OmitType(CreateProductDto, ['stockQuantity']))`), sinon un `PATCH /products/:id` contournerait l'alerte de stock faible.
- Filtre d'exceptions global : Prisma `P2025` → 404, `P2002` → 409, `P2003` → 400.
- Utilisateur suspendu : login refusé (403).

---

## 6. Emails (événements et crons)

| Email | Déclencheur | Destinataire |
|---|---|---|
| Confirmation de commande | Événement `order.placed` | Client |
| Nouvelle commande | Événement `order.placed` | Vendeur |
| Changement de statut (expédiée, livrée, annulée) | Événement `order.status-changed` | Client |
| Stock faible (< 10) | Événement `stock.low`, une seule fois tant que le stock ne remonte pas (`lowStockAlertSentAt`). Vérifié à chaque changement de stock **et** à la création d'un produit | Vendeur |
| Rapport hebdomadaire des ventes | Cron chaque lundi à 8h UTC (`timeZone: 'UTC'`), sur la semaine calendaire précédente (lundi → dimanche), comme le dashboard | Chaque vendeur |

Les services métier émettent des événements (`EventEmitter2`) au lieu d'appeler directement le service mail : le module de commandes ne dépend pas du module d'emails. Les templates sont en Handlebars.

---

## 7. Frontend (pages)

| Espace | Pages |
|---|---|
| Public | Catalogue (recherche, filtres, tri, pagination), détail produit (galerie d'images), login, register |
| Client | Panier (quantités, total), checkout (adresse de livraison), confirmation avec numéro de commande, historique des commandes (filtres), détail avec timeline des statuts |
| Vendeur | Mes produits (CRUD, upload multiple), inventaire (alertes de stock faible), commandes reçues (changement de statut), dashboard (cartes de KPI, courbe des ventes, top produits, répartition des statuts) |
| Admin | Catégories, utilisateurs |

Authentification : access token en mémoire, refresh token en cookie httpOnly. Un intercepteur Axios intercepte les 401, appelle `/auth/refresh` puis rejoue la requête. Routes protégées avec `<ProtectedRoute roles={[...]}>`.

---

## 8. Tests E2E (backend)

- Un fichier par module : `auth`, `products`, `product-images`, `inventory`, `cart`, `orders`, `seller-orders`, `dashboard`, `categories`, `admin`, plus `purchase-flow.e2e-spec.ts`.
- Parcours complet testé : vendeur s'inscrit → crée un produit → upload d'images → client s'inscrit → ajoute au panier → checkout → vendeur passe la commande en `SHIPPED` → client voit le statut.
- Base Postgres de test dédiée et dossier d'upload séparé (`uploads-test/`), configurés par `.env.test`.
- `beforeAll` : création de l'application avec `configureApp`, donc les mêmes pipes, filtres et middlewares qu'en dev.
- `beforeEach` : vidage des tables, création d'un client, d'un vendeur, d'un second vendeur et d'un admin avec leurs tokens.
- `afterAll` : nettoyage et fermeture de l'application.
- Service mail remplacé par un mock avec `overrideProvider` : on vérifie que le bon email part au bon destinataire. Les listeners étant asynchrones, les assertions passent par un helper d'attente (`waitForMockCall`). Méthodes des crons appelées directement.
- Pattern AAA (Arrange, Act, Assert), un `describe` par endpoint, des `it` descriptifs.
- Objectif avec `pnpm test:cov` : **≥ 80 % des lignes et ≥ 70 % des branches** (70 % exigés par le sujet), imposé par `coverageThreshold` dans la config Jest.

Scénarios clés en plus de ceux du sujet :

- Client qui crée un produit → 403 ; vendeur qui modifie le produit d'un autre vendeur → 403.
- Checkout avec stock insuffisant → 409, stock inchangé.
- Deux checkouts simultanés sur le dernier article → un seul réussit.
- Panier multi-vendeurs → une commande par vendeur.
- Transition de statut invalide (`DELIVERED` → `PENDING`) → 409.
- Annulation d'une commande `PENDING` → stock restauré ; d'une commande `SHIPPED` → 409.
- Le stock passe sous 10 → email au vendeur, envoyé une seule fois.
- Sixième image sur un produit → 400 ; fichier `.txt` renommé en `.png` → 400.
- Dashboard : chiffres attendus sur un jeu de commandes connu.

---

## 9. Planning (4 semaines)

| Semaine | Backend | Frontend |
|---|---|---|
| **S1** | Dépôt, Docker, ESLint/Prettier, Swagger, schéma Prisma complet, seed, module auth (register, login, refresh, logout, rôles), categories + tests E2E | Init Vite, routing, layout, login/register, intercepteur Axios |
| **S2** | Products (CRUD, SKU, recherche, filtres, tri), images, inventory, cart + tests E2E | Catalogue, détail produit, panier, espace vendeur « mes produits » |
| **S3** | Checkout transactionnel, orders client et vendeur, machine à états, événements et emails, crons + tests E2E | Checkout, historique, commandes vendeur, inventaire |
| **S4** | Dashboard (agrégations SQL), admin, couverture (≥ 80 % lignes, ≥ 70 % branches), README (choix, schéma DB, lancement) | Dashboard Recharts, admin, finitions UI, états de chargement et d'erreur |
| **Fin S4** | Script de la vidéo, enregistrement OBS avec webcam, upload YouTube non répertorié, fichier `youtube.link` | |

Priorité en cas de retard : on coupe dans l'ordre admin → rapport hebdomadaire → réordonnancement des images → historique des statuts. Le socle (auth, CRUD produits, panier, checkout, commandes, upload, recherche, emails de commande, tests) n'est jamais sacrifié.

---

## 10. Livrables

- [x] Dépôt unique : `api/` (code, tests, seed), `web/`, `docker-compose.yml`, `README.md` racine (schéma de la base, choix techniques, lancement)
- [ ] Vidéo : démo de chacune des 10 user stories, explication du code, webcam visible tout le long
- [ ] Fichier `youtube.link` à la racine du dépôt, avec le lien non répertorié
