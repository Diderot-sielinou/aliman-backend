# Alimana POS Backend

<p align="center">
  <img src="https://img.shields.io/badge/NestJS-11.1.6-red?style=flat-square&logo=nestjs" />
  <img src="https://img.shields.io/badge/TypeScript-5.9.2-blue?style=flat-square&logo=typescript" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-blue?style=flat-square&logo=postgresql" />
  <img src="https://img.shields.io/badge/TypeORM-0.3.25-orange?style=flat-square" />
</p>

Système de Point de Vente (POS) complet pour les commerces de détail au Cameroun et en Afrique.

## 🚀 Fonctionnalités

### ✅ Gestion des Utilisateurs & Authentification
- Authentification JWT avec refresh tokens
- Google OAuth 2.0
- Système de rôles et permissions (RBAC)
- Multi-tenancy (plusieurs boutiques par utilisateur)

### ✅ Gestion des Produits
- CRUD complet des produits
- Génération automatique de codes-barres
- Catégories et sous-catégories
- Gestion des stocks en temps réel
- Alertes de stock bas

### ✅ Ventes & Paiements
- Traitement des ventes
- Multiple moyens de paiement
- Génération de reçus (PDF)
- Historique des transactions

### ✅ Caisse
- Ouverture/fermeture de sessions de caisse
- Mouvements de caisse (entrées/sorties)
- Rapports de fin de journée

### ✅ Gestion des Fournisseurs (NOUVEAU)
- Deux types de fournisseurs : Enregistré / Lié seulement
- Relation boutique-fournisseur avec termes personnalisés
- Prix par fournisseur pour chaque produit
- Système de notation des fournisseurs

### ✅ Commandes Fournisseur (NOUVEAU)
- Workflow complet : Brouillon → En attente → Confirmé → En transit → Livré → Terminé
- Réception avec vérification des articles
- Suivi des paiements avec échéances
- Mise à jour automatique des stocks

### ✅ Rapports & Analytics
- Dashboard en temps réel
- Rapports de ventes
- Analyse des produits
- Tendances et statistiques

## 📁 Structure du Projet

```
src/
├── common/                     # Infrastructure partagée
│   ├── audit/                  # Service de journalisation
│   ├── cloudinary/             # Upload de fichiers
│   ├── context/                # Contexte de requête (AsyncLocalStorage)
│   ├── email/                  # Service email (SendGrid/Resend)
│   ├── filters/                # Filtres d'exceptions
│   ├── guards/                 # Guards personnalisés
│   ├── interceptors/           # Intercepteurs HTTP
│   ├── middleware/             # Middlewares
│   └── security/               # Configuration sécurité
├── config/                     # Configuration de l'application
├── entities/                   # Entités TypeORM (30+)
├── migrations/                 # Migrations de base de données
├── modules/                    # Modules fonctionnels
│   ├── analytics/              # Analytics & dashboard
│   ├── auth/                   # Authentification
│   ├── cash-movement/          # Mouvements de caisse
│   ├── cash-register/          # Caisses enregistreuses
│   ├── cash-register-sessions/ # Sessions de caisse
│   ├── category/               # Catégories de produits
│   ├── invitation/             # Invitations d'employés
│   ├── payment-analytics/      # Analyse des paiements
│   ├── payment-method/         # Moyens de paiement
│   ├── permissions/            # Permissions
│   ├── products/               # Produits
│   ├── purchase-orders/        # Commandes fournisseur (NOUVEAU)
│   ├── reports/                # Génération de rapports
│   ├── roles/                  # Rôles
│   ├── sales/                  # Ventes
│   ├── store/                  # Gestion des boutiques
│   ├── store-setting/          # Paramètres de boutique
│   └── supplier/               # Fournisseurs (NOUVEAU)
└── my-logger/                  # Service de logging personnalisé
```

## 🛠️ Installation

### Prérequis

- Node.js 20+
- PostgreSQL 14+
- npm ou yarn

### Étapes

1. **Cloner le repository**
```bash
git clone <repository-url>
cd Alimana
```

2. **Installer les dépendances**
```bash
npm install
```

3. **Configurer les variables d'environnement**
```bash
cp .env.example .env
# Éditer .env avec vos valeurs
```

4. **Créer la base de données**
```bash
createdb alimana_pos
```

5. **Exécuter les migrations**
```bash
npm run migration:run
```

6. **Démarrer le serveur**
```bash
# Développement
npm run start:dev

# Production
npm run build
npm run start:prod
```

## 📚 API Documentation

### Endpoints Principaux

#### Authentification
| Méthode | Endpoint | Description |
|---------|----------|-------------|
| POST | `/api/auth/register` | Inscription |
| POST | `/api/auth/login` | Connexion |
| POST | `/api/auth/logout` | Déconnexion |
| POST | `/api/auth/refresh` | Rafraîchir le token |
| GET | `/api/auth/select-store/:storeId` | Sélectionner une boutique |

#### Boutiques
| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/api/stores` | Liste des boutiques |
| POST | `/api/stores` | Créer une boutique |
| GET | `/api/stores/:storeId` | Détails boutique |
| PUT | `/api/stores/:storeId` | Modifier boutique |

#### Produits
| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/api/stores/:storeId/products` | Liste des produits |
| POST | `/api/stores/:storeId/products` | Créer un produit |
| GET | `/api/stores/:storeId/products/:id` | Détails produit |
| PUT | `/api/stores/:storeId/products/:id` | Modifier produit |
| PATCH | `/api/stores/:storeId/products/:id/stock` | Ajuster stock |

#### Ventes
| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/api/stores/:storeId/sales` | Liste des ventes |
| POST | `/api/stores/:storeId/sales` | Créer une vente |
| GET | `/api/stores/:storeId/sales/:id` | Détails vente |
| GET | `/api/stores/:storeId/sales/:id/receipt` | Reçu PDF |

#### Fournisseurs (NOUVEAU)
| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/api/stores/:storeId/suppliers` | Liste fournisseurs liés |
| POST | `/api/stores/:storeId/suppliers` | Ajouter fournisseur |
| GET | `/api/stores/:storeId/suppliers/search` | Rechercher fournisseurs |
| POST | `/api/stores/:storeId/suppliers/:id/rate` | Noter fournisseur |
| POST | `/api/suppliers/register` | Auto-inscription fournisseur |

#### Commandes Fournisseur (NOUVEAU)
| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/api/stores/:storeId/purchase-orders` | Liste commandes |
| POST | `/api/stores/:storeId/purchase-orders` | Créer commande |
| POST | `/api/stores/:storeId/purchase-orders/:id/send` | Envoyer au fournisseur |
| POST | `/api/stores/:storeId/purchase-orders/:id/receive` | Réceptionner |
| POST | `/api/stores/:storeId/purchase-orders/:id/payments` | Enregistrer paiement |

#### Portail Fournisseur (NOUVEAU)
| Méthode | Endpoint | Description |
|---------|----------|-------------|
| PUT | `/api/supplier/purchase-orders/:id/confirm` | Confirmer commande |
| PUT | `/api/supplier/purchase-orders/:id/transport` | Info transport |
| POST | `/api/supplier/purchase-orders/:id/dispatch` | Marquer en transit |

## 🔐 Sécurité

- **Rate Limiting**: 100 req/min (défaut), 5 req/min (auth)
- **Helmet**: Headers de sécurité HTTP
- **CORS**: Configuration stricte
- **JWT**: Tokens signés avec expiration
- **Password Hashing**: bcrypt avec salt rounds
- **Audit Logging**: Traçabilité complète des actions

## 📊 Base de Données

### Entités Principales

- `User` - Utilisateurs du système
- `Store` - Boutiques
- `StoreUser` - Relation utilisateur-boutique avec rôle
- `Product` - Produits
- `Category` - Catégories
- `Sale` - Ventes
- `SaleItem` - Lignes de vente
- `Payment` - Paiements
- `CashRegister` - Caisses
- `CashRegisterSession` - Sessions de caisse
- `Supplier` - Fournisseurs (amélioré)
- `StoreSupplierLink` - Relation boutique-fournisseur
- `ProductSupplier` - Prix produit par fournisseur
- `PurchaseOrder` - Commandes fournisseur
- `PurchaseOrderItem` - Lignes de commande
- `InventoryMovement` - Mouvements de stock
- `AuditLogs` - Journal d'audit

### Exécuter les Migrations

```bash
# Générer une migration
npm run migration:generate -- src/migrations/NomMigration

# Exécuter les migrations
npm run migration:run

# Annuler la dernière migration
npm run migration:revert
```

## 🧪 Tests

```bash
# Tests unitaires
npm run test

# Tests e2e
npm run test:e2e

# Couverture
npm run test:cov
```

## 📝 Scripts Disponibles

| Script | Description |
|--------|-------------|
| `npm run start` | Démarrer en mode production |
| `npm run start:dev` | Démarrer en mode développement (watch) |
| `npm run start:debug` | Démarrer en mode debug |
| `npm run build` | Compiler le projet |
| `npm run lint` | Vérifier le code |
| `npm run format` | Formater le code |
| `npm run migration:run` | Exécuter les migrations |
| `npm run migration:revert` | Annuler la dernière migration |

## 🌍 Variables d'Environnement

Voir le fichier `.env.example` pour la liste complète des variables.

## 📄 Licence

Propriétaire - Tous droits réservés

## 👥 Auteur

Développé pour Alimana par Yvan

---

**Version**: 2.0.0  
**Dernière mise à jour**: Janvier 2026
