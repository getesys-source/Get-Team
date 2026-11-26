'use strict';

const fs = require('fs');
const path = require('path');

const PUBLIC_DIR = path.join(__dirname, 'public');
const SAMPLE_DIR = path.join(PUBLIC_DIR, 'sample-files');

const USERS = [
  {
    id: 'u-nora',
    name: 'Nora Lefèvre',
    initials: 'NL',
    role: 'Cheffe de produit',
    team: 'Produit',
    accent: '#8B5CF6',
    accent2: '#4C1D95',
    status: 'online',
    statusLabel: 'En ligne',
    location: 'Paris',
  },
  {
    id: 'u-sofia',
    name: 'Sofia Rossi',
    initials: 'SR',
    role: 'Cheffe de projet',
    team: 'Studio',
    accent: '#F59E0B',
    accent2: '#9A3412',
    status: 'online',
    statusLabel: 'En ligne',
    location: 'Lyon',
  },
  {
    id: 'u-malik',
    name: 'Malik Benali',
    initials: 'MB',
    role: 'Développeur front-end',
    team: 'Technique',
    accent: '#38BDF8',
    accent2: '#1D4ED8',
    status: 'online',
    statusLabel: 'En ligne',
    location: 'Paris',
  },
  {
    id: 'u-lea',
    name: 'Léa Moreau',
    initials: 'LM',
    role: 'Product designer',
    team: 'Design',
    accent: '#F472B6',
    accent2: '#9D174D',
    status: 'online',
    statusLabel: 'En ligne',
    location: 'Nantes',
  },
  {
    id: 'u-ines',
    name: 'Inès Dupont',
    initials: 'ID',
    role: 'Développeuse back-end',
    team: 'Technique',
    accent: '#34D399',
    accent2: '#047857',
    status: 'away',
    statusLabel: 'Absente · revient à 14 h',
    location: 'Bordeaux',
  },
  {
    id: 'u-thomas',
    name: 'Thomas Bernard',
    initials: 'TB',
    role: 'Growth marketing',
    team: 'Marketing',
    accent: '#A78BFA',
    accent2: '#6D28D9',
    status: 'offline',
    statusLabel: 'Hors ligne',
    location: 'Lille',
  },
  {
    id: 'u-hugo',
    name: 'Hugo Petit',
    initials: 'HP',
    role: 'Customer success',
    team: 'Clients',
    accent: '#FBBF24',
    accent2: '#B45309',
    status: 'online',
    statusLabel: 'En ligne',
    location: 'Marseille',
  },
];

const SAMPLE_FILES = {
  brief: {
    name: 'Brief-lancement-Orion.pdf',
    storedName: 'Brief-lancement-Orion.pdf',
    mime: 'application/pdf',
  },
  moodboard: {
    name: 'Moodboard-Orion.svg',
    storedName: 'Moodboard-Orion.svg',
    mime: 'image/svg+xml',
  },
  planning: {
    name: 'Planning-lancement-Q4.csv',
    storedName: 'Planning-lancement-Q4.csv',
    mime: 'text/csv',
  },
  atelier: {
    name: 'Compte-rendu-atelier-design.md',
    storedName: 'Compte-rendu-atelier-design.md',
    mime: 'text/markdown',
  },
  budget: {
    name: 'Budget-campagne-Bproo.xlsx',
    storedName: 'Budget-campagne-Bproo.xlsx',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
  logo: {
    name: 'Bproo-mark.svg',
    storedName: 'Bproo-mark.svg',
    mime: 'image/svg+xml',
  },
};

function fileKind(mime, name = '') {
  const ext = path.extname(name).toLowerCase();
  if (mime.startsWith('image/')) return 'image';
  if (mime === 'application/pdf' || ext === '.pdf') return 'pdf';
  if (
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    ext === '.csv' ||
    ext === '.xlsx' ||
    ext === '.xls'
  ) {
    return 'sheet';
  }
  if (
    mime.includes('word') ||
    mime.includes('document') ||
    ext === '.docx' ||
    ext === '.doc' ||
    ext === '.md' ||
    ext === '.txt'
  ) {
    return 'document';
  }
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.startsWith('video/')) return 'video';
  if (ext === '.zip' || ext === '.rar' || ext === '.7z') return 'archive';
  return 'file';
}

function sampleFile(id, key) {
  const spec = SAMPLE_FILES[key];
  const fullPath = path.join(SAMPLE_DIR, spec.storedName);
  let size = 0;
  try {
    size = fs.statSync(fullPath).size;
  } catch {
    size = 0;
  }
  return {
    id,
    name: spec.name,
    mime: spec.mime,
    size,
    kind: fileKind(spec.mime, spec.name),
    url: `/sample-files/${encodeURIComponent(spec.storedName)}`,
    storage: 'sample',
  };
}

function minutesAgo(now, minutes) {
  return new Date(now - minutes * 60 * 1000).toISOString();
}

function buildSeed() {
  const now = Date.now();

  const reactions = (entries) =>
    entries.map(([emoji, users]) => ({ emoji, users }));

  const messages = [
    // ── #général ────────────────────────────────────────────────────────────
    {
      id: 'm-general-1',
      conversationId: 'c-general',
      authorId: 'u-sofia',
      body:
        "Bonjour l’équipe 👋 On démarre la semaine avec un point rapide à 10 h. Objectif : caler les derniers détails du lancement Orion et se répartir les sujets de la semaine. Le compte-rendu sera partagé ici.",
      createdAt: minutesAgo(now, 215),
      files: [],
      reactions: reactions([
        ['👋', ['u-lea', 'u-malik', 'u-ines', 'u-nora']],
        ['🔥', ['u-thomas', 'u-lea']],
      ]),
      replies: [
        {
          id: 'r-general-1-1',
          parentId: 'm-general-1',
          conversationId: 'c-general',
          authorId: 'u-lea',
          body: 'Présente ! Je viendrai avec les dernières maquettes.',
          createdAt: minutesAgo(now, 202),
          files: [],
          reactions: [],
        },
        {
          id: 'r-general-1-2',
          parentId: 'm-general-1',
          conversationId: 'c-general',
          authorId: 'u-hugo',
          body: 'Je serai là aussi. Je peux faire un point sur les retours clients de la semaine.',
          createdAt: minutesAgo(now, 198),
          files: [],
          reactions: reactions([['🙌', ['u-sofia']]]),
        },
      ],
    },
    {
      id: 'm-general-2',
      conversationId: 'c-general',
      authorId: 'u-malik',
      body:
        "Petit rappel : le nouvel environnement de préproduction est en ligne. Les URLs changent, je les ai déposées dans le canal #développement. Si vous voyez quelque chose de cassé, ouvrez un fil ici ou pinguer @Malik.",
      createdAt: minutesAgo(now, 170),
      files: [],
      reactions: reactions([['✅', ['u-nora', 'u-sofia', 'u-ines']]]),
      replies: [],
    },
    {
      id: 'm-general-3',
      conversationId: 'c-general',
      authorId: 'u-lea',
      body:
        "J’ai ajouté la nouvelle version de la page d’accueil dans le moodboard Orion. Les couleurs sont plus profondes, et le violet sert maintenant d’accent plutôt que de fond. Vos avis m’intéressent 💜",
      createdAt: minutesAgo(now, 126),
      files: [sampleFile('f-moodboard-general', 'moodboard')],
      reactions: reactions([
        ['💜', ['u-nora', 'u-sofia', 'u-hugo']],
        ['✨', ['u-ines']],
      ]),
      replies: [],
    },
    {
      id: 'm-general-4',
      conversationId: 'c-general',
      authorId: 'u-nora',
      body:
        "Merci Léa ! J’aime beaucoup la direction. On garde ce niveau de contraste pour l’accessibilité, c’est exactement ce qu’il nous faut. Je fais un retour détaillé dans #projet-orion.",
      createdAt: minutesAgo(now, 118),
      files: [],
      reactions: reactions([['🙏', ['u-lea']]]),
      replies: [],
    },
    {
      id: 'm-general-5',
      conversationId: 'c-general',
      authorId: 'u-thomas',
      body:
        "Le planning de lancement Q4 est validé ✅ On part sur une annonce publique le 12 novembre, avec la newsletter le 13 et le webinar le 19. Tous les détails sont dans le fichier ci-dessous.",
      createdAt: minutesAgo(now, 74),
      files: [sampleFile('f-planning-general', 'planning')],
      reactions: reactions([
        ['🎯', ['u-sofia', 'u-nora']],
        ['🗓️', ['u-lea']],
      ]),
      replies: [],
    },

    // ── #projet-orion ───────────────────────────────────────────────────────
    {
      id: 'm-orion-1',
      conversationId: 'c-orion',
      authorId: 'u-sofia',
      body:
        "Point de situation Orion — on est à J-15 du lancement. Trois sujets à verrouiller cette semaine : la narration de la landing, le parcours de démo et la communication interne. Le brief complet est en pièce jointe. Qui peut relire la partie positionnement avant vendredi ?",
      createdAt: minutesAgo(now, 185),
      files: [sampleFile('f-brief-orion', 'brief')],
      reactions: reactions([
        ['👀', ['u-nora', 'u-malik']],
        ['💪', ['u-lea']],
      ]),
      replies: [
        {
          id: 'r-orion-1-1',
          parentId: 'm-orion-1',
          conversationId: 'c-orion',
          authorId: 'u-lea',
          body:
            "Je relis le positionnement ce matin. Première impression : on peut assumer plus clairement le côté « espace de travail qui reste simple ». C’est notre différence.",
          createdAt: minutesAgo(now, 172),
          files: [],
          reactions: reactions([['💯', ['u-sofia', 'u-nora']]]),
        },
        {
          id: 'r-orion-1-2',
          parentId: 'm-orion-1',
          conversationId: 'c-orion',
          authorId: 'u-malik',
          body:
            "Je m’occupe du parcours de démo. J’ai besoin des accès au nouvel espace pour préparer les données de test.",
          createdAt: minutesAgo(now, 166),
          files: [],
          reactions: [],
        },
        {
          id: 'r-orion-1-3',
          parentId: 'm-orion-1',
          conversationId: 'c-orion',
          authorId: 'u-nora',
          body:
            "Je t’envoie ça dans la journée, Malik. Sofia, je fais une passe sur la narration cet après-midi et je te partage mes notes dans ce fil.",
          createdAt: minutesAgo(now, 159),
          files: [],
          reactions: reactions([['✅', ['u-sofia']]]),
        },
        {
          id: 'r-orion-1-4',
          parentId: 'm-orion-1',
          conversationId: 'c-orion',
          authorId: 'u-sofia',
          body:
            "Parfait. On se retrouve vendredi à 9 h 30 pour la revue finale. D’ici là, tout se passe dans ce fil pour garder une trace.",
          createdAt: minutesAgo(now, 153),
          files: [],
          reactions: reactions([['👌', ['u-lea', 'u-malik']]]),
        },
      ],
    },
    {
      id: 'm-orion-2',
      conversationId: 'c-orion',
      authorId: 'u-malik',
      body:
        "Côté technique, la landing est en préprod. J’ai corrigé le responsive sur mobile et les transitions de la navigation. Il reste deux points : le chargement des polices et l’état actif des liens. Je m’en occupe demain matin.",
      createdAt: minutesAgo(now, 108),
      files: [],
      reactions: reactions([['🚀', ['u-sofia', 'u-lea', 'u-nora']]]),
      replies: [],
    },
    {
      id: 'm-orion-3',
      conversationId: 'c-orion',
      authorId: 'u-lea',
      body:
        "Voici la dernière version du moodboard. J’ai retravaillé la hiérarchie et les contrastes. Le bleu nuit domine, le violet est réservé aux actions et aux moments de respiration. Les deux variantes de logo sont en bas du fichier.",
      createdAt: minutesAgo(now, 64),
      files: [sampleFile('f-moodboard-orion', 'moodboard')],
      reactions: reactions([
        ['💜', ['u-nora', 'u-sofia', 'u-malik', 'u-hugo']],
        ['🤌', ['u-thomas']],
      ]),
      replies: [
        {
          id: 'r-orion-3-1',
          parentId: 'm-orion-3',
          conversationId: 'c-orion',
          authorId: 'u-nora',
          body:
            "La variante 2 est plus lisible à petite taille. On part là-dessus pour l’avatar et le favicon. Très bon travail sur les contrastes 👏",
          createdAt: minutesAgo(now, 51),
          files: [],
          reactions: reactions([['❤️', ['u-lea']]]),
        },
        {
          id: 'r-orion-3-2',
          parentId: 'm-orion-3',
          conversationId: 'c-orion',
          authorId: 'u-malik',
          body:
            "Je peux l’intégrer dès que le SVG final est prêt. Il me faut juste les versions claire et sombre.",
          createdAt: minutesAgo(now, 44),
          files: [],
          reactions: [],
        },
      ],
    },
    {
      id: 'm-orion-4',
      conversationId: 'c-orion',
      authorId: 'u-nora',
      body:
        "On valide la variante 2 du logo et la nouvelle palette. Prochaine étape : intégrer tout ça dans la landing avant vendredi, puis préparer les visuels pour l’annonce. Je mets à jour le brief et je vous pinge si besoin. Belle avancée à tous 💜",
      createdAt: minutesAgo(now, 21),
      files: [],
      reactions: reactions([
        ['💜', ['u-lea', 'u-sofia', 'u-malik']],
        ['🎉', ['u-hugo']],
      ]),
      replies: [],
    },

    // ── #design ─────────────────────────────────────────────────────────────
    {
      id: 'm-design-1',
      conversationId: 'c-design',
      authorId: 'u-lea',
      body:
        "J’ai préparé un compte-rendu de l’atelier de lundi. On y retrouve les trois pistes d’identité, les retours de l’équipe et les prochaines étapes. N’hésitez pas à annoter directement dans le fichier.",
      createdAt: minutesAgo(now, 240),
      files: [sampleFile('f-atelier-design', 'atelier')],
      reactions: reactions([['📝', ['u-sofia', 'u-nora']]]),
      replies: [],
    },
    {
      id: 'm-design-2',
      conversationId: 'c-design',
      authorId: 'u-hugo',
      body:
        "J’aime beaucoup la piste « chaleureuse et précise ». C’est exactement ce que les clients nous renvoient : on est carrés, mais on reste humains. Ça se ressent dans les visuels.",
      createdAt: minutesAgo(now, 192),
      files: [],
      reactions: reactions([['💬', ['u-lea']]]),
      replies: [],
    },
    {
      id: 'm-design-3',
      conversationId: 'c-design',
      authorId: 'u-lea',
      body:
        "Merci Hugo ! Je vais explorer une version plus éditoriale pour les pages de contenu, en gardant le même système de couleurs. Je partage deux écrans demain.",
      createdAt: minutesAgo(now, 177),
      files: [],
      reactions: [],
      replies: [],
    },

    // ── #développement ──────────────────────────────────────────────────────
    {
      id: 'm-dev-1',
      conversationId: 'c-dev',
      authorId: 'u-malik',
      body:
        "Mise à jour préprod : les URLs sont maintenant `preprod.bproo.app`. Le correctif de connexion est déployé, et le cache des avatars est réglé. Si vous aviez un onglet ouvert, un rechargement forcé suffit.",
      createdAt: minutesAgo(now, 150),
      files: [],
      reactions: reactions([['✅', ['u-ines', 'u-nora', 'u-sofia']]]),
      replies: [],
    },
    {
      id: 'm-dev-2',
      conversationId: 'c-dev',
      authorId: 'u-ines',
      body:
        "Je regarde le problème de synchronisation des fichiers. Pour l’instant, je n’arrive pas à le reproduire sur Safari. Si quelqu’un a encore le bug, envoyez-moi l’heure et le navigateur dans un fil.",
      createdAt: minutesAgo(now, 97),
      files: [],
      reactions: reactions([['🔍', ['u-malik']]]),
      replies: [],
    },
    {
      id: 'm-dev-3',
      conversationId: 'c-dev',
      authorId: 'u-malik',
      body:
        "Petit point positif : le temps de chargement initial est passé sous 1,2 s sur la landing. On va pouvoir se concentrer sur le parcours de démo.",
      createdAt: minutesAgo(now, 39),
      files: [],
      reactions: reactions([['⚡', ['u-ines', 'u-nora', 'u-lea']]]),
      replies: [],
    },

    // ── #marketing ──────────────────────────────────────────────────────────
    {
      id: 'm-marketing-1',
      conversationId: 'c-marketing',
      authorId: 'u-thomas',
      body:
        "Le budget de la campagne est validé. On a une enveloppe de 18 k€ pour le lancement, dont 6 k€ pour le webinar et 4 k€ pour les partenariats. Le détail est dans le fichier.",
      createdAt: minutesAgo(now, 205),
      files: [sampleFile('f-budget-marketing', 'budget')],
      reactions: reactions([['💰', ['u-sofia', 'u-nora']]]),
      replies: [],
    },
    {
      id: 'm-marketing-2',
      conversationId: 'c-marketing',
      authorId: 'u-sofia',
      body:
        "Merci Thomas. On cale un point budget jeudi à 11 h pour valider les derniers arbitrages. Nora, tu peux te joindre à nous ?",
      createdAt: minutesAgo(now, 190),
      files: [],
      reactions: reactions([['🗓️', ['u-nora']]]),
      replies: [],
    },

    // ── #pause-café ─────────────────────────────────────────────────────────
    {
      id: 'm-cafe-1',
      conversationId: 'c-cafe',
      authorId: 'u-ines',
      body:
        "Question du jour : quelle série vous a le plus surprise cette année ? J’ai besoin de recommandations pour le week-end 🍿",
      createdAt: minutesAgo(now, 130),
      files: [],
      reactions: reactions([
        ['🍿', ['u-lea', 'u-malik', 'u-hugo']],
        ['👀', ['u-thomas']],
      ]),
      replies: [],
    },
    {
      id: 'm-cafe-2',
      conversationId: 'c-cafe',
      authorId: 'u-malik',
      body:
        "Severance, sans hésiter. Et si tu veux quelque chose de plus léger : The Bear pour l’énergie (et les sandwichs).",
      createdAt: minutesAgo(now, 117),
      files: [],
      reactions: reactions([['🔥', ['u-ines', 'u-lea']]]),
      replies: [],
    },
    {
      id: 'm-cafe-3',
      conversationId: 'c-cafe',
      authorId: 'u-hugo',
      body:
        "Je plussoie Severance. Sinon, la saison 2 de Shrinking est très douce, parfaite pour décompresser après une semaine de lancement.",
      createdAt: minutesAgo(now, 89),
      files: [],
      reactions: reactions([['💜', ['u-ines']]]),
      replies: [],
    },

    // ── DM Léa ──────────────────────────────────────────────────────────────
    {
      id: 'm-dm-lea-1',
      conversationId: 'dm-u-lea',
      authorId: 'u-lea',
      body:
        "Salut Nora ! Tu as cinq minutes pour regarder la version 2 du moodboard ? Je voudrais valider les contrastes avant de l’envoyer à Sofia.",
      createdAt: minutesAgo(now, 92),
      files: [],
      reactions: [],
      replies: [],
    },
    {
      id: 'm-dm-lea-2',
      conversationId: 'dm-u-lea',
      authorId: 'u-nora',
      body:
        "Oui, je regarde ça tout de suite. La direction est très forte, surtout la façon dont le violet reste discret. Je te fais un retour précis dans 10 minutes.",
      createdAt: minutesAgo(now, 86),
      files: [],
      reactions: [],
      replies: [],
    },
    {
      id: 'm-dm-lea-3',
      conversationId: 'dm-u-lea',
      authorId: 'u-lea',
      body:
        "Merci ! Et si tu peux me dire ce que tu penses du logo dans le coin inférieur droit, je prends aussi 😊",
      createdAt: minutesAgo(now, 79),
      files: [sampleFile('f-logo-dm', 'logo')],
      reactions: reactions([['👀', ['u-nora']]]),
      replies: [],
    },

    // ── DM Malik ────────────────────────────────────────────────────────────
    {
      id: 'm-dm-malik-1',
      conversationId: 'dm-u-malik',
      authorId: 'u-malik',
      body:
        "Tu as les accès au nouvel espace de démo ? J’aimerais créer deux comptes de test pour le parcours Orion.",
      createdAt: minutesAgo(now, 132),
      files: [],
      reactions: [],
      replies: [],
    },
    {
      id: 'm-dm-malik-2',
      conversationId: 'dm-u-malik',
      authorId: 'u-nora',
      body:
        "Je t’envoie ça dans l’après-midi. Je te préviens dès que c’est prêt.",
      createdAt: minutesAgo(now, 121),
      files: [],
      reactions: [],
      replies: [],
    },
    {
      id: 'm-dm-malik-3',
      conversationId: 'dm-u-malik',
      authorId: 'u-malik',
      body:
        "Top, merci ! Je vais préparer les données pendant ce temps.",
      createdAt: minutesAgo(now, 115),
      files: [],
      reactions: [],
      replies: [],
    },

    // ── DM Sofia ────────────────────────────────────────────────────────────
    {
      id: 'm-dm-sofia-1',
      conversationId: 'dm-u-sofia',
      authorId: 'u-sofia',
      body:
        "Nora, je te partage le brief Orion avant la revue de vendredi. Rien d’urgent, mais si tu vois une incohérence dans la partie objectifs, dis-moi.",
      createdAt: minutesAgo(now, 300),
      files: [],
      reactions: [],
      replies: [],
    },

    // ── DM Thomas ───────────────────────────────────────────────────────────
    {
      id: 'm-dm-thomas-1',
      conversationId: 'dm-u-thomas',
      authorId: 'u-thomas',
      body:
        "Hello ! Est-ce que je peux te pinguer demain matin pour la validation du budget ? J’ai deux options à te montrer.",
      createdAt: minutesAgo(now, 244),
      files: [],
      reactions: [],
      replies: [],
    },
  ];

  const channels = [
    {
      id: 'c-general',
      name: 'général',
      description: 'La vie du studio, les annonces et les infos à ne pas manquer.',
      isPrivate: false,
      memberIds: USERS.map((u) => u.id),
      createdAt: minutesAgo(now, 60 * 24 * 120),
    },
    {
      id: 'c-orion',
      name: 'projet-orion',
      description: 'Lancement de la nouvelle identité Bproo · J-15 avant l’annonce.',
      isPrivate: false,
      memberIds: ['u-nora', 'u-sofia', 'u-malik', 'u-lea', 'u-thomas'],
      createdAt: minutesAgo(now, 60 * 24 * 24),
    },
    {
      id: 'c-design',
      name: 'design',
      description: 'Maquettes, retours, inspiration et système de design.',
      isPrivate: false,
      memberIds: ['u-nora', 'u-lea', 'u-malik', 'u-hugo'],
      createdAt: minutesAgo(now, 60 * 24 * 80),
    },
    {
      id: 'c-dev',
      name: 'développement',
      description: 'Produit, releases, bugs et coulisses techniques.',
      isPrivate: false,
      memberIds: ['u-nora', 'u-malik', 'u-ines', 'u-sofia'],
      createdAt: minutesAgo(now, 60 * 24 * 75),
    },
    {
      id: 'c-marketing',
      name: 'marketing',
      description: 'Campagnes, contenus, événements et lancement.',
      isPrivate: false,
      memberIds: ['u-nora', 'u-thomas', 'u-sofia', 'u-hugo'],
      createdAt: minutesAgo(now, 60 * 24 * 44),
    },
    {
      id: 'c-cafe',
      name: 'pause-café',
      description: 'Séries, musique, bonnes adresses et conversations sans filtre.',
      isPrivate: false,
      memberIds: USERS.map((u) => u.id),
      createdAt: minutesAgo(now, 60 * 24 * 100),
    },
  ];

  const dms = [
    { id: 'dm-u-lea', userId: 'u-lea', createdAt: minutesAgo(now, 60 * 24 * 30) },
    { id: 'dm-u-malik', userId: 'u-malik', createdAt: minutesAgo(now, 60 * 24 * 22) },
    { id: 'dm-u-sofia', userId: 'u-sofia', createdAt: minutesAgo(now, 60 * 24 * 18) },
    { id: 'dm-u-thomas', userId: 'u-thomas', createdAt: minutesAgo(now, 60 * 24 * 9) },
  ];

  const reads = {
    'c-general': minutesAgo(now, 100),
    'c-orion': minutesAgo(now, 20),
    'c-design': minutesAgo(now, 200),
    'c-dev': minutesAgo(now, 120),
    'c-marketing': minutesAgo(now, 230),
    'c-cafe': minutesAgo(now, 140),
    'dm-u-lea': minutesAgo(now, 75),
    'dm-u-malik': minutesAgo(now, 110),
    'dm-u-sofia': minutesAgo(now, 280),
    'dm-u-thomas': minutesAgo(now, 240),
  };

  return {
    workspace: {
      name: 'Bproo Team',
      company: 'Bproo Studio',
      plan: 'Espace Studio',
      createdAt: minutesAgo(now, 60 * 24 * 365),
    },
    currentUserId: 'u-nora',
    users: USERS,
    channels,
    dms,
    messages,
    reads,
    version: 1,
    createdAt: new Date(now).toISOString(),
  };
}

module.exports = { buildSeed, fileKind };
