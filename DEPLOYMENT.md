# ArcAngePrint — architecture et déploiement Render

## 1. Architecture 3 niveaux

```text
Navigateur (client / atelier)
   │  HTTPS + WebSocket
   ▼
Render Web Service (Node/Express + Socket.io)
   │  API REST protégée + relais temps réel
   ▼
Stockage persistant Render (/var/data)
   ├── data.json      → commandes, clients, fichiers, réglages
   └── uploads/       → fichiers reçus (50 Mo max)
```

- **Niveau 1 — frontend** : React/Vite servi par Express. Aucun secret admin dans le bundle.
- **Niveau 2 — backend** : Express 5 + Socket.io. Le serveur vérifie le mot de passe, signe les sessions et protège toutes les routes atelier.
- **Niveau 3 — données** : `server/db.js` conserve uniquement les données utiles : fichiers reçus, identité/contacts de l’expéditeur, date/heure, prix estimé et statut de commande.

### Flux bidirectionnel client ↔ atelier

- Le client dépose un fichier via `POST /api/upload`, puis crée sa commande via `POST /api/orders`.
- Le serveur calcule le prix (source unique de vérité) et diffuse `order:created` à l’atelier.
- L’atelier fait avancer la commande : `PATCH /api/admin/orders/:id/status` → diffusion `order:updated` au client.
- Les messages du chat sont relayés par Socket.io (`chat:message`) et **restent dans le `localStorage` de chaque appareil**, comme WhatsApp. Rien n’est stocké côté serveur pour saturer la base.
- L’état du courant/groupe et les tarifs sont diffusés via `settings:updated`.

## 2. Données conservées

| Donnée | Où | Pourquoi |
| --- | --- | --- |
| Fichier original + empreinte SHA-256 | `uploads/` + `data.json` | impression et contrôle d’intégrité |
| Nom / téléphone du client | `data.json` | rappeler l’expéditeur |
| Date et heure du dépôt | `data.json` | ordonner la file |
| Pages, copies, options, prix estimé | `data.json` | devis visible côté atelier |
| Statut de production | `data.json` | suivi client |
| Messages du chat | `localStorage` navigateur | historique local, pas de saturation serveur |

## 3. Sécurité

- Mot de passe atelier vérifié côté serveur avec `scrypt` + sel, jamais renvoyé au navigateur.
- Session admin signée HMAC-SHA256, valide 8 heures, stockée en `sessionStorage`.
- `PUT /api/admin/settings`, `PATCH /api/admin/orders/:id/status`, `POST /api/admin/reset`, `GET /api/admin/*` et les téléchargements exigent un jeton `Bearer`.
- Téléchargement d’une commande client protégé par un jeton opaque propre à la commande.
- Masquage des mots de passe dans l’interface, limitation des tentatives de connexion, en-têtes `nosniff`, `no-referrer` et `SAMEORIGIN`.
- Les anciens secrets de démonstration (`ADMIN_DEMO`, code OTP fixe) ont été supprimés.

> Changez `ADMIN_PASSWORD` et `SESSION_SECRET` avant la mise en production. Ne les commitez jamais.

## 4. Lancer en local

```bash
# dans ArcAngePrint/
cp .env.example .env          # puis éditer les valeurs
npm install
npm run server:env            # API + Socket.io sur http://localhost:5000
npm run dev                   # front Vite sur http://localhost:5173
```

Sans fichier `.env`, le serveur utilise `ArcAngePrint@2026` et un secret aléatoire (sessions invalidées à chaque redémarrage).

Production locale :

```bash
npm run build
npm start
```

## 5. Déployer sur Render

### Option A — Blueprint `render.yaml` (recommandé)

Le fichier `render.yaml` à la racine du dépôt décrit le service web, le disque persistant et les variables. Sur le tableau de bord Render :

1. **New → Blueprint**.
2. Connecter le dépôt Git.
3. Render lit `render.yaml`, crée le service `arcangeprint` et demande `ADMIN_PASSWORD`.
4. Déployer.

Le disque persistant monte `/var/data`. Sans disque (offre gratuite), `data.json` et les fichiers sont perdus à chaque redéploiement.

### Option B — Render CLI (pas à pas)

Le CLI n’est pas installé dans cet environnement et aucun jeton Render n’est disponible ici : l’installation et la connexion doivent donc être faites par vous.

```powershell
# Windows (PowerShell)
winget install render.cli
render --version

# Connexion : ouvre le navigateur, puis choisir le workspace
render login
render workspace set

# Vérifier le blueprint avant de déployer
render blueprints validate

# Lister les services pour récupérer l'ID srv-...
render services

# Déployer le service et attendre la fin
render deploys create srv-xxxxxxxx --wait --confirm

# Suivre les logs
render logs srv-xxxxxxxx --tail
```

Sur macOS/Linux, remplacez l’installation par `brew install render` ou par le script `curl` officiel.

### Variables Render

| Clé | Valeur |
| --- | --- |
| `NODE_VERSION` | `22` |
| `NODE_ENV` | `production` |
| `ADMIN_PASSWORD` | mot de passe atelier (secret) |
| `SESSION_SECRET` | généré par Render ou secret long |
| `DATA_DIR` | `/var/data` |
| `CORS_ORIGIN` | uniquement si le front est servi par un autre domaine |

## 6. Vérifications après déploiement

```bash
curl https://<service>.onrender.com/api/health
curl https://<service>.onrender.com/api/config
```

Puis, dans le navigateur :

1. Connexion atelier avec `ADMIN_PASSWORD`.
2. Modifier le mode courant : le badge et les devis se mettent à jour.
3. Déposer un fichier côté client : il apparaît dans « Fichiers reçus » avec nom, téléphone, date/heure et prix estimé.
4. Envoyer un message client : il arrive dans « Messages du comptoir » ; la réponse de l’atelier revient dans le suivi client.

## 7. Limites connues

- Le stockage JSON convient à un petit atelier. Pour plusieurs instances Render, migrer `server/db.js` vers PostgreSQL (Render Postgres) et les fichiers vers un stockage objet.
- Les messages ne sont pas persistés côté serveur par choix : un nouvel appareil ne voit pas l’historique des autres appareils.
- Le disque persistant Render nécessite une offre payante (Starter ou supérieure).
