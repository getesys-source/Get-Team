# Notes d’étude REA — Bproo Team

Étude réalisée **avant l’implémentation**, sur l’application de bureau Microsoft
Teams installée localement, afin d’identifier les invariants d’une messagerie
d’équipe. Aucun élément visuel, texte de marque ou code de l’application étudiée
n’a été repris.

## Cible observée

- Application : `C:\Users\pcgetesys19\AppData\Local\Microsoft\Teams\current`
- Archive principale : `resources/app.asar`
- SHA-256 de l’archive : `81634d89248b3e3b1069b9c11a32e114fa04918c9143b613acc8b70967449dd3`
- Inventaire REA : 1 223 nœuds, 1 291 occurrences, 1 290 relations
- Extraction contrôlée : `main.bundle.js` (4 492 177 octets), ressources de
  localisation et assets de présence.

## Observations utiles

### 1. Séparation entre navigation et conversation

L’inventaire fait apparaître un rail applicatif, des assets d’état de présence
(`12x12-available.png`, `12x12-away.png`, etc.), des vues de canaux et de
conversations, ainsi qu’un espace de fichiers. Le modèle retenu pour Bproo Team
sépare donc clairement :

- la navigation d’espace (canaux + messages directs) ;
- la conversation active ;
- le contexte du fil ;
- la bibliothèque de fichiers.

### 2. Fil contextualisé

Les ressources françaises contiennent notamment :

- `reply_band_text_notification = Répondre`
- `reply_band_text_notification_mtma = Répondre dans {0}`
- `notification_reply_button_accessible_text = répondre`
- `child_window_load_fail = Nous n’avons pas pu charger votre conversation…`

Cela confirme qu’une réponse doit rester rattachée à un message parent et que le
fil possède son propre contexte de chargement. Bproo Team matérialise ce principe
par un panneau latéral droit, un message parent, un compteur de réponses et un
composeur dédié.

### 3. Fichiers traités comme objets de premier rang

Les libellés observés incluent :

- `files_fileDownloadStartedCountSingular`
- `files_fileDownloadStartedWithName`
- `files_fileDownloadFinishedWithName`
- `download_manager_open_file_dialog_title`
- `download_manager_open_file_dialog_text`

Le fichier est donc un objet avec un nom, un état de transfert et une action
d’ouverture/téléchargement, pas une simple chaîne dans un message. Bproo Team
conserve cette idée avec des métadonnées de fichier, un aperçu, un téléchargement
et un onglet Fichiers qui agrège messages et réponses de fil.

### 4. Identité de conversation

L’interface distingue le canal (nom, sujet, membres) du message direct
(interlocuteur, présence). Bproo Team applique cette distinction dans l’en-tête,
le composeur, les fichiers et les compteurs de non-lus.

## Choix propres à Bproo Team

- Marque et signe « B » originaux, construits en SVG dans l’application.
- Palette bleu nuit `#070B16` et violet `#8B5CF6`, sans reprise des couleurs de
  Slack ou de Teams.
- Aucun logo, aucune typographie de marque et aucun texte de Slack/Teams copié.
- Architecture locale autonome : Express 5, Socket.IO, stockage JSON et
  téléversements locaux.
- Données d’exemple entièrement françaises et fictives (Bproo Studio).
