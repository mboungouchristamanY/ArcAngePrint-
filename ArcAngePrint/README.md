# ArcAngePrint

Atelier d’impression au quartier Diata, à Brazzaville (Congo-Brazzaville), non loin de l’aéroport international de Maya-Maya. Devis clair, dépôt de fichier, suivi de production et messages avec le comptoir. Le mode « groupe électrogène » prévient les clients quand le courant coupe, sans promettre plus que ce que l’atelier peut tenir.

## Démarrage

```bash
npm install

# Terminal 1 — API + Socket.io (port 5000)
cp .env.example .env
npm run server:env

# Terminal 2 — front Vite (port 5173, proxy /api et /socket.io)
npm run dev
```

Sans fichier `.env`, le serveur utilise `ArcAngePrint@2026` et un secret de session aléatoire. Changez ces valeurs avant toute mise en production via `ADMIN_PASSWORD` et `SESSION_SECRET`.

## Scripts

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement Vite |
| `npm run server` | API + Socket.io (lit les variables d’environnement) |
| `npm run server:env` | API + Socket.io avec chargement de `.env` |
| `npm run build` | Build de production dans `dist/` |
| `npm run preview` | Aperçu local du build |
| `npm start` | Production : sert `dist/` + API + Socket.io |
| `npm run lint` | Oxlint |

## Architecture

React (front) → Express 5 + Socket.io (serveur) → stockage persistant minimal (`data.json` + `uploads/`).

- **Fichiers** : `POST /api/upload` (50 Mo max, PDF/Office/images), empreinte SHA-256.
- **Commandes** : prix recalculé côté serveur, jeton client opaque pour consulter le suivi.
- **Chat** : messages relayés en temps réel par Socket.io, historique conservé sur chaque appareil (`localStorage`), pas en base.
- **Atelier** : mot de passe vérifié avec `scrypt`, session HMAC de 8 h, routes admin protégées par `Bearer`.
- **Pilotage** : courant/groupe, tarifs et statuts diffusés instantanément aux clients.

Détail complet : [DEPLOYMENT.md](../DEPLOYMENT.md).

## Parcours

1. **Accueil** : services, simulateur express, état de l’atelier, avis.
2. **Devis & Tirage** : dépôt de fichier, réglages, devis détaillé en direct, validation.
3. **Suivi & Chat** : timeline de production, carte de livraison, messagerie temps réel.
4. **Espace Pro** : file d’impression, pilotage électrique, moteur de tarifs, fichiers reçus et console de messages.

## Accès atelier

- Connexion : onglet « Atelier » de la page `/login`, mot de passe défini par `ADMIN_PASSWORD` (par défaut `ArcAngePrint@2026`).
- Aucun identifiant, code de démonstration ou secret admin n’est présent dans le bundle front.

## Stack

React 19, Vite 8, React Router (hash), Express 5, Socket.io, Oxlint. Aucun service externe n’est requis.
