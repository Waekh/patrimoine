# Atlas

Tableau de bord patrimonial privé, mono-utilisateur, qui tourne uniquement sur ce PC (`127.0.0.1`).

## Démarrage

```powershell
npm install
copy .env.example .env.local   # puis remplir ATLAS_ENCRYPTION_KEY (commande dans le fichier)
npm run db:migrate
npm run atlas:setup            # crée le compte unique : QR TOTP, codes de récupération, lien d'enrôlement
npm run dev
```

Ouvre le lien d'enrôlement affiché par `atlas:setup` (il expire après 15 minutes) pour enregistrer ta passkey.
Utilise toujours `http://localhost:3000` : les passkeys sont liées au nom `localhost`, pas à `127.0.0.1`.

Pour ajouter une autre passkey plus tard : `npm run atlas:enroll`.

## Classeur de suivi

Atlas lit le classeur Excel que Google Drive pour ordinateur synchronise sur ce PC. Son chemin est dans `ATLAS_EXCEL_PATH`, à renseigner dans `.env.local`.

- La page **Synchronisation** compare le fichier au dernier import et liste chaque modification avant de l'importer.
- Seules les cellules de saisie sont lues. Atlas refait les calculs lui-même, en centimes.
- Si un libellé attendu a bougé, l'import est refusé : rien n'est lu au mauvais endroit. La correspondance est dans `src/lib/excel/mapping.ts`.
- Chaque import est stocké chiffré. Atlas garde les 20 derniers.
- `npm test` compare aussi le moteur de calcul au tableau d'amortissement de la banque, ligne par ligne, quand `ATLAS_EXCEL_PATH` est défini. Ce test ne s'exécute que sur ce PC : le dépôt ne contient aucune donnée réelle.

## Sécurité

- Connexion par passkey, avec TOTP et codes de récupération en secours. Aucune inscription publique : `atlas:setup` refuse de recréer un compte.
- Toute page et toute action vérifient la session côté serveur. Les sessions sont courtes (15 min d'inactivité, 12 h maximum), et « Déconnecter partout » les révoque toutes.
- Verrouillage de 15 minutes après 5 échecs. Les connexions et les échecs sont consignés dans un journal d'audit.
- Secrets chiffrés en AES-256-GCM avec une clé lue dans `.env.local`. Active aussi BitLocker sur le disque.
- CSP stricte avec nonce, en-têtes de sécurité, `noindex`, aucune télémétrie.
- Le hook pré-commit (`scripts/secret-scan.mjs`) bloque les fichiers privés et les secrets. Mets tes chaînes sensibles (SIREN, références…) dans `.secrets-denylist.local`, une par ligne.

## Commandes

| Commande | Rôle |
|---|---|
| `npm test` | Tests unitaires (Vitest) |
| `npm run test:coverage` | Tests avec couverture (100 % exigé sur `src/lib/finance`) |
| `npm run typecheck` | Vérification TypeScript |
| `npm run lint` | ESLint |
