# Bproo Team

**Bproo Team** est une messagerie d’équipe locale inspirée des grands espaces de
travail collaboratifs, avec une identité propre : bleu nuit, violet et une
interface pensée pour rester simple.

> Projet indépendant. Aucun logo, aucune marque et aucun élément visuel de Slack
> n’est utilisé. Les couleurs et le signe Bproo sont originaux.

## Lancer l’application

Depuis un clone du dépôt :

```bash
git clone https://github.com/getesys-source/Get-Team.git
cd Get-Team
npm install
npm start
```

Puis ouvrir **http://127.0.0.1:4173**.

Dans le workspace de développement actuel, le projet se trouve dans le dossier
`bproo-team`. Node.js 18 ou supérieur est requis ; les dépendances sont Express 5
et Socket.IO 4.

## Notice d’utilisation

Une notice complète destinée aux débutants est disponible dans `docs/` :

- [Notice d’utilisation — DOCX](docs/Notice-Bproo-Team-Utilisateur.docx)
- [Notice d’utilisation — PDF](docs/Notice-Bproo-Team.pdf)

Elle couvre le vocabulaire, la prise en main, les canaux, les messages directs,
l’envoi de fichiers, les fils, les fichiers, la recherche, le mobile,
l’administration locale et le dépannage. Les sources de génération sont
`scripts/build-manual.py` et `scripts/build-manual-html.py`.

## Fonctionnalités

- **Barre latérale** : canaux, messages directs, présence, compteurs de non-lus.
- **Création de canal** : nom, description et option privée.
- **Messagerie** : envoi instantané, réactions emoji, réponses en fil.
- **Fil de discussion** : panneau à droite, réponses contextualisées, compteur.
- **Fichiers** : pièces jointes dans les messages et les fils, aperçu, téléchargement,
  bibliothèque globale et onglet Fichiers par conversation.
- **Recherche globale** : messages, canaux, coéquipiers et fichiers.
- **Données d’exemple en français** : équipe Bproo Studio, canaux, conversations,
  brief PDF, moodboard, planning CSV, budget XLSX et notes d’atelier.
- **Temps réel** : Socket.IO synchronise les onglets ouverts et affiche les
  indicateurs de saisie.

## Parcours de démonstration conseillé

1. Ouvrir **#projet-orion** et cliquer sur **« 4 réponses »** sous le point de
   situation de Sofia : le fil s’ouvre à droite.
2. Envoyer un message ou répondre dans le fil.
3. Cliquer sur le trombone, joindre une image ou un document, puis envoyer.
4. Ouvrir l’onglet **Fichiers** du canal, ou **Fichiers** dans le rail pour voir la
   bibliothèque complète.
5. Créer un canal avec le **+** de la section Canaux.
6. Ouvrir **Nouveau message** pour démarrer une conversation directe.
7. Taper `/` ou `Ctrl/Cmd + K` pour la recherche globale.

## Données et stockage

- Les données sont conservées dans `data/store.json`.
- Les fichiers envoyés sont stockés dans `uploads/`.
- Supprimer `data/store.json` puis relancer le serveur régénère les données
  d’exemple françaises.
- Les fichiers de démonstration sont dans `public/sample-files/` et peuvent être
  régénérés avec `scripts/generate-assets.py`.

## Étude préalable avec REA

Avant l’implémentation, REA a été utilisé sur l’application de bureau Microsoft
Teams présente sur la machine :

- inventaire de l’archive `app.asar` (1 223 nœuds, 1 291 occurrences) ;
- extraction contrôlée de l’application Electron et examen du bundle principal ;
- lecture des ressources de localisation françaises, notamment les libellés de
  réponse en fil, de gestion des fichiers et de conversation ;
- observation de la structure de navigation : rail d’application, canaux,
  conversations directes, espace de conversation et gestionnaire de fichiers.

Cette étude a servi à confirmer les invariants du produit — identité de
conversation, message parent, fil contextualisé, fichier rattaché à un message —
sans reprendre l’interface ni l’identité visuelle de Teams ou de Slack.

## Notes techniques

- Serveur Node.js avec Express 5 et Socket.IO.
- Front-end sans framework : HTML, CSS et JavaScript natifs, aucune police ou
  ressource distante.
- Téléversement en base64 via l’API locale, limite de 5 fichiers et 10 Mo par
  fichier.
- Accessibilité : rôles ARIA, navigation clavier, focus visible, contrastes
  soutenus, respect de `prefers-reduced-motion`.
