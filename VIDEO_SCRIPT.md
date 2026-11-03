# ShopDesk — Script de la vidéo

Durée visée : **25 à 35 minutes**. Webcam visible en permanence (incrustation dans un coin, avec OBS).
Pour chaque user story : **démo d'abord** (en suivant `DEMO_CHECKLIST.md`), **puis le code**, dans l'ordre controller → DTO → service → test E2E.

Les chemins de fichiers sont relatifs à la racine du dépôt.

---

## 0. Introduction (2 min)

- Présentation : nom, projet choisi (🔴 Advanced, E-commerce Dashboard), stack.
- Montrer le `README.md` : schéma de la base (diagramme Mermaid), structure des dossiers.
- Montrer `docker-compose.yml` : Postgres de dev, Postgres de test, Mailpit.
- Montrer Swagger (`/api/docs`) : toutes les routes sont documentées.

## 1. Architecture générale (4 min)

| Fichier | Ce qu'il faut dire |
|---|---|
| `api/src/main.ts` | Démarrage du serveur, fichiers statiques des uploads. |
| `api/src/app.setup.ts` | `configureApp` : préfixe `/api`, `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`), Helmet, CORS avec credentials, cookie-parser, Swagger. **Partagé avec les tests**, donc les tests tournent avec exactement la même configuration. |
| `api/src/app.module.ts` | Liste des modules ; config validée au démarrage ; rate limiting désactivé en test. |
| `api/src/config/environment.validation.ts` | L'API refuse de démarrer s'il manque une variable. |
| `api/prisma/schema.prisma` | Modèles, relations, `onDelete`, index ; argent en centimes. |
| `api/src/common/filters/prisma-exception.filter.ts` | P2025 → 404, P2002 → 409, P2003 → 400. |

Organisation de chaque module : `module` (câblage), `controller` (HTTP), `service` (règles métier), `dto/` (validation et Swagger).

## 2. Authentification et autorisation (5 min)

**Démo** : inscription d'un vendeur, connexion, onglet Réseau du navigateur (cookie `refresh_token` en HttpOnly), puis rechargement de la page : la session reste ouverte.

| Fichier | Ce qu'il faut dire |
|---|---|
| `api/src/auth/dto/register.dto.ts` | Validation : email, force du mot de passe, rôle limité à CUSTOMER/SELLER, `storeName` obligatoire seulement pour un vendeur (`@ValidateIf`), `trim` et email en minuscules. |
| `api/src/auth/auth.service.ts` | bcrypt pour les mots de passe ; même message pour un email inconnu et un mauvais mot de passe ; compte suspendu → 403. |
| `api/src/auth/refresh-token.service.ts` | Token opaque haché en SHA-256 (et pourquoi pas bcrypt : limite de 72 octets). **Rotation**, et la réutilisation d'un vieux token révoque toutes les sessions. `updateMany` conditionnel contre la course entre deux refresh. |
| `api/src/auth/auth.controller.ts` | Cookie `httpOnly`, `sameSite`, `path=/api/auth` ; access token dans le body. |
| `api/src/auth/strategies/jwt.strategy.ts` | L'utilisateur est rechargé à chaque requête : un compte suspendu perd l'accès immédiatement. |
| `api/src/auth/guards/jwt-auth.guard.ts` + `roles.guard.ts` | Guards **globaux** (`APP_GUARD`), `@Public()` et `@Roles()` → 401 / 403. |
| `web/src/api/http-client.ts` | Intercepteur : sur un 401, un seul refresh partagé (promesse commune), puis la requête est rejouée. Expliquer le cas StrictMode. |
| `web/src/lib/token-store.ts` | Access token en mémoire uniquement. |
| `api/test/auth.e2e-spec.ts` | Montrer le test de détection de réutilisation du refresh token. |

## 3. US1 — Produits, SKU, images (4 min)

**Démo** : US1 de la checklist.

| Fichier | Ce qu'il faut dire |
|---|---|
| `api/src/products/products.controller.ts` | Routes publiques et routes vendeur, `ParseUUIDPipe`. |
| `api/src/products/dto/update-product.dto.ts` | `PartialType(OmitType(..., ['stockQuantity']))` : le stock ne peut pas être modifié ici. |
| `api/src/products/products.service.ts` → `create` | Transaction : incrément atomique de `productSequence`, puis `formatSku` (`api/src/products/sku.ts`). |
| `products.service.ts` → `remove` | Archivage si le produit a déjà été commandé, suppression réelle sinon. |
| `api/src/products/images/product-images.controller.ts` | `FilesInterceptor` + `memoryStorage` + limite de taille → 413. |
| `api/src/products/images/image-file-validation.pipe.ts` | Vérification des magic bytes (JPEG, PNG, WEBP). |
| `api/src/products/images/product-images.service.ts` | Écriture sur disque, puis en base ; nettoyage des fichiers en cas d'échec. |
| `api/test/product-images.e2e-spec.ts` | Tests du faux `.png`, du fichier trop lourd (413) et de la sixième image. |

## 4. US2 — Recherche, filtres, pagination (2 min)

| Fichier | Ce qu'il faut dire |
|---|---|
| `api/src/products/dto/product-query.dto.ts` | `@ToBoolean()` (pourquoi `@Type(() => Boolean)` est un piège), liste blanche pour le tri. |
| `products.service.ts` → `buildCatalogueFilter` | Construction du `where` Prisma ; produits archivés et vendeurs suspendus exclus (`VISIBLE_PRODUCT_FILTER`). |
| `api/src/common/utils/pagination.ts` | Format `{ data, meta }`. |
| `web/src/pages/catalog/CatalogPage.tsx` | Filtres synchronisés avec l'URL, debounce, `keepPreviousData`. |

## 5. US3 — Panier (2 min)

| Fichier | Ce qu'il faut dire |
|---|---|
| `api/src/cart/cart.service.ts` | Panier créé au premier accès (`upsert`), cumul des quantités, contrôle du stock (409), ligne d'un autre client → 404 (on ne révèle pas son existence), indicateur `isAvailable`. |
| `web/src/hooks/useCart.ts` | Chaque mutation renvoie le panier complet, écrit directement dans le cache TanStack Query. |

## 6. US4 — Checkout (5 min, le cœur du projet)

**Démo** : US4 avec deux vendeurs.

| Fichier | Ce qu'il faut dire |
|---|---|
| `api/src/orders/checkout.service.ts` | Tout dans **une transaction** ; tri par `productId` (pas de deadlock) ; `reserveStock` = `UPDATE … WHERE stock >= n` (pas de survente) ; une commande par vendeur ; snapshots ; panier vidé ; **événements émis après le commit**. |
| `api/src/orders/order-number.generator.ts` | `upsert` + `increment` sur `DailyOrderCounter` → verrou de ligne Postgres. |
| `api/test/orders.e2e-spec.ts` | Montrer les deux tests de concurrence : `Promise.all` sur le dernier article (201 + 409), et l'ordre inverse des produits (deux 201, pas de deadlock). |

## 7. US5 et US9 — Statuts et machine à états (3 min)

| Fichier | Ce qu'il faut dire |
|---|---|
| `api/src/orders/order-status-transitions.ts` | Table `ALLOWED_TRANSITIONS` par rôle, fonction pure `assertStatusTransition` → 409. |
| `api/src/orders/order-status.service.ts` | Partagé entre l'annulation client et la mise à jour vendeur ; mise à jour conditionnelle (`WHERE status = ancien`) ; historique ; stock restauré en cas d'annulation. |
| `api/src/orders/orders.service.ts` | Le champ propriétaire fait partie de chaque requête → 404 pour la commande d'un autre utilisateur. |
| `web/src/lib/order-status.ts` | Le front n'affiche que les boutons des transitions autorisées. |

## 8. US6 — Historique (1 min)

`api/src/common/utils/date-range.ts` : dates en UTC, `to` inclus (`< to + 1 jour`). Montrer le filtre dans `MyOrdersPage`.

## 9. US7 — Dashboard (4 min)

**Démo** : US7.

| Fichier | Ce qu'il faut dire |
|---|---|
| `api/src/dashboard/period-bounds.ts` | Fonction pure : périodes calendaires UTC, semaine qui commence le lundi. |
| `api/src/dashboard/sales-statistics.service.ts` | `aggregate` et `groupBy` Prisma ; partagé avec le rapport hebdomadaire. |
| `api/src/dashboard/dashboard.service.ts` → `getSalesTrend` | SQL brut : `generate_series` pour les périodes à 0, paramètres liés (pas d'injection SQL), `::int` contre le `BigInt`. |
| `api/test/dashboard.e2e-spec.ts` | Chiffres exacts, tentative d'injection SQL refusée (400). |
| `web/src/pages/seller/DashboardPage.tsx` | Recharts, une série par graphique, pas de double axe, infobulles. |

## 10. US8 — Inventaire et alertes (2 min)

| Fichier | Ce qu'il faut dire |
|---|---|
| `api/src/products/stock-alert.service.ts` | Deux temps : évaluation dans la transaction (`lowStockAlertSentAt`), émission après le commit → un seul email, réarmé quand le stock remonte. |
| `api/src/products/inventory/inventory.service.ts` | Seul point d'entrée pour modifier le stock (avec le checkout et l'annulation). |

## 11. US10 — Emails par événements (3 min)

**Démo** : Mailpit.

| Fichier | Ce qu'il faut dire |
|---|---|
| `api/src/events/shop-events.ts` | Noms et contenus des événements. |
| `api/src/notifications/order-notifications.listener.ts` | `@OnEvent(..., { async: true })` ; une erreur d'envoi est loguée et ne casse jamais la requête. |
| `api/src/notifications/weekly-sales-report.job.ts` | `@Cron('0 8 * * 1', { timeZone: 'UTC' })`, méthode `sendWeeklyReports(now)` testable. |
| `api/src/mail/mail.service.ts` + `templates/` | Handlebars (échappement HTML automatique), layout commun, `nest-cli.json` → `assets`. |
| `api/test/notifications.e2e-spec.ts` | `MailService` mocké avec `overrideProvider`, `waitForMockCall`. |
| `api/test/mail.e2e-spec.ts` | Vrai envoi SMTP vers Mailpit. |

## 12. Admin (1 min)

`api/src/admin/admin.service.ts` : la suspension révoque les refresh tokens ; un admin ne peut pas se suspendre lui-même. Démo : suspendre Style Corner fait disparaître ses produits du catalogue.

## 13. Tests et qualité (3 min)

- `api/test/utils/create-test-app.ts` : vraie application, seul l'envoi d'emails est mocké.
- `api/test/setup/global-setup.ts` : chargement de `.env.test` et garde-fou qui refuse toute base qui n'est pas celle de test.
- Cycle de vie : `beforeAll` / `beforeEach` (`resetDatabase` + création d'utilisateurs) / `afterAll`. Pattern AAA.
- `api/test/purchase-flow.e2e-spec.ts` : le parcours complet.
- Lancer `pnpm test:cov` en direct et montrer le résumé (plus de 98 % des lignes).
- Conventions : aucun commentaire dans les fonctions, docstrings TSDoc, règle ESLint `id-length`, `pnpm lint` propre.

## 14. Conclusion (1 min)

Rappeler les points forts : transaction de checkout sûre en concurrence, machine à états, événements → emails, sécurité des tokens, 183 tests E2E. Puis les limites et les pistes : paiement réel, déploiement, stockage des images sur S3.
