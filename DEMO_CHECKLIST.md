# ShopDesk — Checklist de démo

Chemin exact de chaque démo, dans l'ordre des 10 user stories du sujet. Tous les comptes utilisent le mot de passe **`Password123!`**.

## Avant d'enregistrer

1. `docker compose up -d` à la racine.
2. Dans `api/` : `pnpm prisma migrate reset --force` (recrée la base et relance le seed : 5 comptes, 20 produits, 60 commandes), puis `pnpm start:dev`.
   - Si Prisma refuse la commande, utiliser `pnpm prisma db seed` : il vide toutes les tables avant de les remplir.
3. Dans `web/` : `pnpm dev`.
4. Ouvrir trois onglets :
   - l'application, <http://localhost:5173> ;
   - Mailpit, <http://localhost:8025> (cliquer sur **Delete all** pour partir d'une boîte vide) ;
   - Swagger, <http://localhost:3000/api/docs>.
5. Préparer une image JPEG ou PNG de moins de 2 Mo, plus un fichier `.txt` renommé en `.png` pour montrer le refus.

| Compte | Email |
|---|---|
| Vendeur TechHub | `seller.tech@shopdesk.local` |
| Vendeuse Style Corner | `seller.style@shopdesk.local` |
| Cliente | `alice@shopdesk.local` |
| Client | `bob@shopdesk.local` |
| Admin | `admin@shopdesk.local` |

---

## US1 — Le vendeur gère ses produits (images multiples, SKU automatique)

1. Se connecter en **TechHub** → arrivée sur le dashboard.
2. **My products** → **New product**.
3. Remplir : `Gaming Mouse`, une description, prix `49.90`, stock `25`, catégorie `Electronics` → **Create product**.
4. **Attendu** :
   - un toast affiche le SKU généré (`ELE-XXXX-00011`) ;
   - la page bascule en mode édition.
5. Dans **Images** :
   - choisir 2 images → aperçu → **Upload** → les images apparaissent, la première porte le libellé « Cover » ;
   - cliquer **Make cover** sur la seconde → l'ordre change.
6. Essayer le faux `.png` (en réalité un `.txt`) : le front laisse passer, car l'extension trompe le navigateur, mais l'API répond **400** « file content does not match its image type ». C'est la vérification des magic bytes.

## US2 — Le client parcourt et cherche le catalogue

1. Se déconnecter, revenir au **Catalogue** (accessible sans compte).
2. Taper `book` dans la recherche → la liste se filtre après une courte pause (debounce).
3. **Category** = Books, **Min $** = 40, **Availability** = In stock, **Sort by** = Price: high to low.
4. **Attendu** : l'URL contient tous les filtres. La recopier dans un nouvel onglet donne exactement la même page.
5. Remettre les filtres à zéro → **Next** pour montrer la pagination (20 produits, 12 par page).
6. Trier par **Most popular** : les best-sellers (Clean Code, Mechanical Keyboard) remontent en tête.

## US3 — Le client gère son panier

1. Se connecter en **Alice**.
2. Ouvrir `Mechanical Keyboard` → quantité 2 → **Add to cart** → toast avec le bouton « View cart ».
3. Ajouter `Denim Jacket` (vendu par Style Corner) → le badge **Cart** du menu affiche 3.
4. **Cart** : passer la quantité du clavier à 1 (le total se met à jour), puis supprimer une ligne et la rajouter.
5. Montrer la limite de stock : demander 999 unités → toast d'erreur **409** « Only N unit(s) in stock ».

## US4 — Le client passe commande

1. Panier avec 2 produits de 2 vendeurs différents → **Proceed to checkout**.
2. **Attendu** : le message « you will receive one order per store » s'affiche.
3. Remplir l'adresse → **Place order**.
4. **Attendu** :
   - la page de confirmation affiche **2 numéros de commande** (`ORD-AAAAMMJJ-NNNNNN`), un par boutique ;
   - le badge du panier est revenu à 0.
5. Dans Mailpit : 1 confirmation pour Alice par commande, et 1 email « New order » pour chaque vendeur.

## US5 — Le vendeur gère ses commandes

1. Se connecter en **TechHub** → **Orders** → la commande d'Alice est en tête.
2. Montrer la recherche par nom (`alice`) ou par numéro de commande, et les filtres statut et dates.
3. Ouvrir la commande : client, articles, quantités, total, adresse, timeline.
4. **Start processing** → **Mark as shipped** → **Mark as delivered**. La timeline s'enrichit à chaque étape et les boutons disparaissent quand la commande est livrée.
5. Dans Mailpit : Alice a reçu « is shipped » puis « is delivered ». PROCESSING n'envoie volontairement rien.
6. Swagger (optionnel) : `PATCH /seller/orders/{id}/status` avec `PENDING` sur une commande livrée → **409**.

## US6 — Le client consulte son historique

1. **Alice** → **My orders** : 60 commandes de démo, paginées.
2. Filtrer **Status** = Delivered, puis une plage de dates. La date de fin est incluse.
3. Ouvrir une commande : articles au prix de l'époque, adresse, timeline avec qui a fait quoi.

## US7 — Dashboard des ventes

1. **TechHub** → **Dashboard**.
2. Cartes de KPI : chiffre d'affaires et nombre de commandes, avec le sélecteur **Day / Week / Month** et la variation en % par rapport à la période précédente.
3. Courbe **Revenue** : passer en **Week** puis en **Month**. Survoler un point affiche le CA et le nombre de commandes.
4. **Top-selling products**, **Orders by status**, puis **Inventory alerts** (produits sous 10 unités).

## US8 — Inventaire

1. **TechHub** → **Inventory** : liste triée du stock le plus bas au plus haut. Les lignes en stock faible sont surlignées.
2. Cocher **Low stock only**.
3. Mettre `Portable SSD 1TB` à 5 → **Save** → le badge passe à « Only 5 left » → Mailpit reçoit **Low stock: Portable SSD 1TB**.
4. Le repasser à 3 → **aucun nouvel email** : l'alerte n'est envoyée qu'une fois.
5. Le remettre à 30, puis à 4 → nouvel email, car l'alerte a été réarmée.
6. **Mark out of stock** sur un produit → stock à 0, badge « Out of stock ».

## US9 — Modifier / supprimer son contenu

1. **TechHub** → **My products** → **Edit** → changer le prix → **Save changes**.
2. Ouvrir une ancienne commande contenant ce produit : le prix payé n'a pas changé (snapshot).
3. **Delete** sur `Gaming Mouse` (jamais commandé) → toast « Product deleted ».
4. **Delete** sur un produit déjà commandé → toast « Product archived » : il disparaît du catalogue, mais l'historique des commandes reste intact.
5. **Alice** : passer une nouvelle commande, puis l'annuler dans **My orders** → bouton **Cancel order** (visible uniquement si PENDING). Le stock est restauré et un email « is cancelled » est envoyé.

## US10 — Emails

Récapitulatif dans Mailpit, tous générés pendant les démos ci-dessus :

| Email | Déclenché par |
|---|---|
| Order … confirmed | US4 (checkout) |
| New order … | US4 (une par vendeur) |
| Order … is shipped / delivered / cancelled | US5, US9 |
| Low stock: … | US8 |
| Your weekly sales report | Cron du lundi 8h UTC. Pour la démo, lancer `pnpm test:e2e -- test/notifications` ou montrer `weekly-sales-report.job.ts` et son test |

## Bonus — Admin

1. **Admin** → **Users** : recherche `style`, filtre par rôle.
2. **Suspend** Style Corner → ses produits disparaissent immédiatement du catalogue. Se connecter avec ce compte → refus « Account is suspended ».
3. **Reactivate** → les produits réapparaissent.
4. **Categories** : créer, renommer. Supprimer une catégorie utilisée → 409 « Category is used by N product(s) ».

## Bonus — Tests

```bash
cd api && pnpm test:cov
```

Montrer le résultat : 14 suites, 183 tests, plus de 98 % des lignes couvertes.
