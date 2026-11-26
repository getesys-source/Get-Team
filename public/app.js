(() => {
  'use strict';

  const EMOJIS = [
    '😀', '😂', '🥰', '😍', '😎', '🤔', '🙌', '👏',
    '👍', '🔥', '💜', '✨', '🎉', '🚀', '✅', '👀',
    '🙏', '💡', '📌', '☕', '🍿', '🤝', '💪', '😅',
    '🤯', '🥳', '❤️', '😊', '👋', '🎯', '⚡', '💬',
  ];

  const FILE_ICONS = {
    image: 'image',
    pdf: 'file',
    sheet: 'sheet',
    document: 'file',
    archive: 'archive',
    audio: 'file',
    video: 'file',
    file: 'file',
  };

  const FILE_KIND_LABEL = {
    image: 'Image',
    pdf: 'PDF',
    sheet: 'Tableur',
    document: 'Document',
    archive: 'Archive',
    audio: 'Audio',
    video: 'Vidéo',
    file: 'Fichier',
  };

  const view = {
    data: null,
    active: { type: 'channel', id: 'c-orion' },
    mode: 'chat',
    threadId: null,
    filesScope: 'all',
    filesType: 'all',
    filesChannel: 'all',
    filesQuery: '',
    pendingMain: [],
    pendingThread: [],
    typing: new Map(),
    newMessageId: null,
    searchItems: [],
    searchIndex: 0,
    initialized: false,
    mobileSidebarOpen: false,
  };

  const els = {};
  let socket = null;
  let typingSentAt = 0;
  let typingStopTimer = null;

  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    cacheElements();
    bindStaticEvents();
    renderEmojiGrid();
    showLoading();

    try {
      await fetchState();
    } catch (error) {
      els.messagesList.innerHTML = `
        <div class="files-empty">
          <div class="empty-icon">${icon('info')}</div>
          <strong>Impossible de charger l’espace</strong>
          <p>${escapeHTML(error.message)}. Vérifiez que le serveur Bproo Team est démarré.</p>
          <button class="btn primary" style="margin-top:14px" onclick="location.reload()">Réessayer</button>
        </div>`;
      toast('Le serveur ne répond pas.', 'error');
      return;
    }

    setupSocket();

    const saved = loadSavedConversation();
    if (saved && conversationExists(saved.type, saved.id)) {
      view.active = saved;
    } else if (!conversationExists(view.active.type, view.active.id)) {
      view.active = { type: 'channel', id: 'c-general' };
    }

    view.initialized = true;
    selectConversation(view.active.type, view.active.id, { silent: true });
  }

  function cacheElements() {
    els.channelList = document.getElementById('channel-list');
    els.dmList = document.getElementById('dm-list');
    els.sidebar = document.getElementById('sidebar');
    els.sidebarUser = document.getElementById('sidebar-user');
    els.sidebarBackdrop = document.getElementById('sidebar-backdrop');
    els.channelHeader = document.getElementById('channel-header');
    els.chatView = document.getElementById('chat-view');
    els.filesView = document.getElementById('files-view');
    els.messagesScroll = document.getElementById('messages-scroll');
    els.messagesList = document.getElementById('messages-list');
    els.typingLine = document.getElementById('typing-line');
    els.threadPanel = document.getElementById('thread-panel');
    els.threadMessages = document.getElementById('thread-messages');
    els.threadToggle = document.getElementById('thread-toggle');
    els.threadInput = document.getElementById('thread-input');
    els.threadAttachments = document.getElementById('thread-attachments');
    els.sendThread = document.getElementById('send-thread');
    els.messageInput = document.getElementById('message-input');
    els.mainAttachments = document.getElementById('main-attachments');
    els.sendMain = document.getElementById('send-main');
    els.composerWrap = document.getElementById('composer-wrap');
    els.fileMain = document.getElementById('file-main');
    els.fileThread = document.getElementById('file-thread');
    els.channelFilesCount = document.getElementById('channel-files-count');
    els.subnav = document.querySelector('.subnav');
    els.filesEyebrow = document.getElementById('files-eyebrow');
    els.filesTitle = document.getElementById('files-title');
    els.filesSubtitle = document.getElementById('files-subtitle');
    els.filesBack = document.getElementById('files-back');
    els.filesStats = document.getElementById('files-stats');
    els.filesSearchInput = document.getElementById('files-search-input');
    els.filesChannelFilter = document.getElementById('files-channel-filter');
    els.filesContent = document.getElementById('files-content');
    els.filesUploadButton = document.getElementById('files-upload-button');
    els.emojiPopover = document.getElementById('emoji-popover');
    els.emojiGrid = document.getElementById('emoji-grid');
    els.activityPanel = document.getElementById('activity-panel');
    els.activityList = document.getElementById('activity-list');
    els.activityBadge = document.getElementById('activity-badge');
    els.toastStack = document.getElementById('toast-stack');
    els.channelModal = document.getElementById('channel-modal');
    els.dmModal = document.getElementById('dm-modal');
    els.searchModal = document.getElementById('search-modal');
    els.previewModal = document.getElementById('preview-modal');
  }

  // ── Données ───────────────────────────────────────────────────────────────

  async function fetchState() {
    const response = await fetch('/api/state', { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Le chargement de l’espace a échoué');
    view.data = await response.json();
  }

  function currentUser() {
    return view.data.users.find((user) => user.id === view.data.currentUserId);
  }

  function userById(id) {
    return view.data.users.find((user) => user.id === id) || {
      id,
      name: 'Membre Bproo',
      initials: 'BP',
      role: 'Membre',
      team: 'Studio',
      accent: '#8B5CF6',
      accent2: '#4C1D95',
      status: 'offline',
      statusLabel: 'Hors ligne',
    };
  }

  function channelById(id) {
    return view.data.channels.find((channel) => channel.id === id) || null;
  }

  function dmById(id) {
    return view.data.dms.find((dm) => dm.id === id) || null;
  }

  function conversationExists(type, id) {
    if (!view.data) return false;
    return type === 'channel' ? Boolean(channelById(id)) : Boolean(dmById(id));
  }

  function activeConversation() {
    if (!view.data) return null;
    if (view.active.type === 'channel') return channelById(view.active.id);
    const dm = dmById(view.active.id);
    return dm ? { ...dm, user: userById(dm.userId) } : null;
  }

  function conversationLabel(conversationId) {
    const channel = channelById(conversationId);
    if (channel) return `#${channel.name}`;
    const dm = dmById(conversationId);
    if (dm) return userById(dm.userId).name;
    return 'Conversation';
  }

  function conversationMeta(conversationId) {
    const channel = channelById(conversationId);
    if (channel) return { kind: 'channel', label: `#${channel.name}`, channel };
    const dm = dmById(conversationId);
    if (dm) return { kind: 'dm', label: userById(dm.userId).name, dm, user: userById(dm.userId) };
    return { kind: 'channel', label: 'Conversation' };
  }

  function messagesFor(conversationId) {
    return view.data.messages
      .filter((message) => message.conversationId === conversationId)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  }

  function findMessage(messageId) {
    for (const message of view.data.messages) {
      if (message.id === messageId) return message;
      const reply = (message.replies || []).find((item) => item.id === messageId);
      if (reply) return reply;
    }
    return null;
  }

  function allFiles() {
    const files = [];
    for (const message of view.data.messages) {
      const add = (item, source) => {
        for (const file of item.files || []) {
          const meta = conversationMeta(item.conversationId);
          files.push({
            file,
            messageId: item.id,
            conversationId: item.conversationId,
            authorId: item.authorId,
            createdAt: item.createdAt,
            source,
            conversationLabel: meta.label,
            conversationKind: meta.kind,
          });
        }
      };
      add(message, 'message');
      for (const reply of message.replies || []) add(reply, 'thread');
    }
    return files.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  function filesForConversation(conversationId) {
    return allFiles().filter((item) => item.conversationId === conversationId);
  }

  function unreadCount(conversationId) {
    const readAt = view.data.reads?.[conversationId];
    if (!readAt) return messagesFor(conversationId).length;
    const readTime = new Date(readAt).getTime();
    let count = 0;
    for (const message of messagesFor(conversationId)) {
      if (new Date(message.createdAt).getTime() > readTime && message.authorId !== view.data.currentUserId) count++;
      for (const reply of message.replies || []) {
        if (new Date(reply.createdAt).getTime() > readTime && reply.authorId !== view.data.currentUserId) count++;
      }
    }
    return count;
  }

  function latestActivity(conversationId) {
    let latest = 0;
    for (const message of messagesFor(conversationId)) {
      latest = Math.max(latest, new Date(message.createdAt).getTime());
      for (const reply of message.replies || []) latest = Math.max(latest, new Date(reply.createdAt).getTime());
    }
    return latest;
  }

  function totalUnread() {
    return [...view.data.channels, ...view.data.dms].reduce((total, item) => total + unreadCount(item.id), 0);
  }

  // ── Navigation ────────────────────────────────────────────────────────────

  function selectConversation(type, id, options = {}) {
    if (!conversationExists(type, id)) return;
    view.active = { type, id };
    view.threadId = null;
    view.pendingMain = [];
    view.pendingThread = [];
    view.newMessageId = null;
    view.mode = 'chat';
    closeThread({ resetFiles: false });
    clearPendingAttachments('main');
    clearPendingAttachments('thread');
    saveConversation();
    closeMobileSidebar();
    switchToChat({ skipRenderSidebar: Boolean(options.silent) });
    markRead(id);
  }

  function switchToChat(options = {}) {
    view.mode = 'chat';
    els.filesView.hidden = true;
    els.chatView.hidden = false;
    updateRail();
    renderSidebar();
    renderHeader();
    renderMessages({ stickToBottom: true });
    renderThread();
    updateComposerContext();
    if (view.threadId) {
      els.threadToggle.hidden = false;
    } else {
      els.threadToggle.hidden = true;
    }
    document.title = `${conversationLabel(view.active.id)} · Bproo Team`;
    if (!options.skipRenderSidebar) renderSidebar();
  }

  function openFiles(scope) {
    view.mode = 'files';
    view.filesScope = scope === 'active' ? 'active' : 'all';
    if (view.filesScope === 'active') view.filesChannel = view.active.id;
    else view.filesChannel = 'all';
    view.filesQuery = els.filesSearchInput ? els.filesSearchInput.value : '';
    els.chatView.hidden = true;
    els.filesView.hidden = false;
    updateRail();
    renderFiles();
    closeMobileSidebar();
  }

  function openThread(messageId) {
    const message = view.data.messages.find((item) => item.id === messageId);
    if (!message) return;
    view.threadId = messageId;
    renderThread();
    els.threadPanel.classList.add('open');
    els.threadPanel.setAttribute('aria-hidden', 'false');
    els.threadToggle.hidden = false;
    requestAnimationFrame(() => {
      els.threadMessages.scrollTop = 0;
    });
  }

  function closeThread(options = {}) {
    view.threadId = null;
    els.threadPanel.classList.remove('open');
    els.threadPanel.setAttribute('aria-hidden', 'true');
    els.threadToggle.hidden = true;
    if (options.resetFiles !== false) {
      view.pendingThread = [];
      renderAttachmentTray('thread');
    }
    els.threadMessages.innerHTML = '';
  }

  function toggleSidebar() {
    view.mobileSidebarOpen = !view.mobileSidebarOpen;
    els.sidebar.classList.toggle('is-mobile-open', view.mobileSidebarOpen);
    els.sidebarBackdrop.hidden = !view.mobileSidebarOpen;
  }

  function closeMobileSidebar() {
    view.mobileSidebarOpen = false;
    els.sidebar.classList.remove('is-mobile-open');
    els.sidebarBackdrop.hidden = true;
  }

  function updateRail() {
    document.querySelectorAll('[data-rail]').forEach((button) => {
      const target = button.dataset.rail;
      const active = (target === 'chat' && view.mode === 'chat') || (target === 'files' && view.mode === 'files');
      button.classList.toggle('is-active', active);
    });
  }

  function saveConversation() {
    try {
      localStorage.setItem('bproo-active-conversation', JSON.stringify(view.active));
    } catch {
      // local storage is optional
    }
  }

  function loadSavedConversation() {
    try {
      const value = JSON.parse(localStorage.getItem('bproo-active-conversation') || 'null');
      if (value && (value.type === 'channel' || value.type === 'dm') && typeof value.id === 'string') return value;
    } catch {
      // ignore malformed storage
    }
    return null;
  }

  // ── Barre latérale ────────────────────────────────────────────────────────

  function renderSidebar() {
    if (!view.data) return;
    els.channelList.innerHTML = view.data.channels
      .map((channel) => {
        const active = view.active.type === 'channel' && view.active.id === channel.id;
        const unread = unreadCount(channel.id);
        return `
          <button class="nav-item ${active ? 'is-active' : ''} ${unread > 0 ? 'is-unread' : ''}"
            data-conversation-type="channel" data-conversation-id="${escapeAttr(channel.id)}"
            aria-current="${active ? 'page' : 'false'}" title="#${escapeAttr(channel.name)}">
            ${icon('hash', 'hash-icon')}
            <span class="nav-name">${escapeHTML(channel.name)}</span>
            ${unread > 0 ? `<span class="nav-unread">${unread > 99 ? '99+' : unread}</span>` : ''}
          </button>`;
      })
      .join('');

    els.dmList.innerHTML = view.data.dms
      .map((dm) => {
        const user = userById(dm.userId);
        const active = view.active.type === 'dm' && view.active.id === dm.id;
        const unread = unreadCount(dm.id);
        return `
          <button class="nav-item dm-item ${active ? 'is-active' : ''} ${unread > 0 ? 'is-unread' : ''}"
            data-conversation-type="dm" data-conversation-id="${escapeAttr(dm.id)}"
            aria-current="${active ? 'page' : 'false'}" title="${escapeAttr(user.name)}">
            <span class="dm-avatar-wrap">
              ${avatar(user, 'sm')}
              <span class="presence-dot ${user.status}"></span>
            </span>
            <span class="dm-copy">
              <strong>${escapeHTML(user.name)}</strong>
              <small>${escapeHTML(user.statusLabel)}</small>
            </span>
            ${unread > 0 ? `<span class="nav-unread">${unread > 99 ? '99+' : unread}</span>` : ''}
          </button>`;
      })
      .join('');

    const me = currentUser();
    els.sidebarUser.innerHTML = `
      ${avatar(me, '')}
      <span class="user-copy">
        <strong>${escapeHTML(me.name)}</strong>
        <small><span class="presence-dot online"></span>${escapeHTML(me.statusLabel)}</small>
      </span>
      <button class="icon-btn user-more" id="profile-button" aria-label="Profil et préférences">
        ${icon('more')}
      </button>`;

    const count = totalUnread();
    els.activityBadge.textContent = count > 9 ? '9+' : String(count);
    els.activityBadge.hidden = count === 0;
  }

  function renderHeader() {
    const conversation = activeConversation();
    if (!conversation) return;
    const isChannel = view.active.type === 'channel';
    const fileCount = filesForConversation(view.active.id).length;

    if (isChannel) {
      const members = conversation.memberIds.map(userById);
      const facepile = members.slice(0, 4).map((user) => avatar(user, 'sm')).join('');
      const extra = members.length > 4 ? `<span class="facepile-more">+${members.length - 4}</span>` : '';
      els.channelHeader.innerHTML = `
        <div class="channel-heading">
          <div class="channel-breadcrumb">
            <span>Bproo Studio</span>${icon('chevron')}<span>Canaux</span>
          </div>
          <div class="channel-title-line">
            <button class="icon-btn mobile-menu-btn" data-action="toggle-sidebar" aria-label="Ouvrir la navigation">${icon('messages')}</button>
            <span class="channel-hash">#</span>
            <h1 class="channel-title">${escapeHTML(conversation.name)}</h1>
            ${conversation.isPrivate ? `<span class="lock-pill">${icon('lock')}Privé</span>` : ''}
          </div>
          <p class="channel-topic">${escapeHTML(conversation.description)}</p>
        </div>
        <div class="channel-actions">
          <div class="facepile" title="${members.length} membres">${facepile}${extra}</div>
          <button class="icon-btn" data-action="header-search" aria-label="Rechercher">${icon('search')}</button>
          <button class="icon-btn" data-action="header-info" aria-label="Détails du canal">${icon('info')}</button>
        </div>`;
      els.subnav.querySelector('.subnav-hint').innerHTML = `${icon(conversation.isPrivate ? 'lock' : 'users')}${conversation.isPrivate ? 'Canal privé' : `${members.length} membres`}`;
    } else {
      const user = conversation.user;
      els.channelHeader.innerHTML = `
        <div class="channel-heading">
          <div class="channel-breadcrumb">
            <span>Bproo Studio</span>${icon('chevron')}<span>Messages directs</span>
          </div>
          <div class="channel-title-line">
            <button class="icon-btn mobile-menu-btn" data-action="toggle-sidebar" aria-label="Ouvrir la navigation">${icon('messages')}</button>
            ${avatar(user, 'sm')}
            <h1 class="channel-title">${escapeHTML(user.name)}</h1>
            <span class="presence-dot ${user.status}" style="margin-left:2px"></span>
          </div>
          <p class="channel-topic">${escapeHTML(user.role)} · ${escapeHTML(user.statusLabel)}</p>
        </div>
        <div class="channel-actions">
          <button class="icon-btn" data-action="header-search" aria-label="Rechercher">${icon('search')}</button>
          <button class="icon-btn" data-action="header-info" aria-label="Détails de la conversation">${icon('info')}</button>
        </div>`;
      els.subnav.querySelector('.subnav-hint').innerHTML = `${icon('lock')}Conversation privée`;
    }

    els.channelFilesCount.textContent = String(fileCount);
    els.threadToggle.hidden = !view.threadId;
  }

  function updateComposerContext() {
    const isChannel = view.active.type === 'channel';
    const conversation = activeConversation();
    if (!conversation) return;
    els.messageInput.placeholder = isChannel
      ? `Message dans #${conversation.name}`
      : `Message à ${conversation.user.name.split(' ')[0]}`;
    document.title = `${conversationLabel(view.active.id)} · Bproo Team`;
  }

  // ── Messages ──────────────────────────────────────────────────────────────

  function renderMessages(options = {}) {
    if (!view.data) return;
    const scroller = els.messagesScroll;
    const wasNearBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 120;
    const previousTop = scroller.scrollTop;
    const messages = messagesFor(view.active.id);
    const conversation = activeConversation();
    let html = renderIntro(conversation);
    let lastDay = '';

    for (const message of messages) {
      const day = dayKey(message.createdAt);
      if (day !== lastDay) {
        html += `<div class="date-divider"><span>${formatDateLabel(message.createdAt)}</span></div>`;
        lastDay = day;
      }
      if (message.system) {
        const author = userById(message.authorId);
        html += `<div class="system-message" data-message-id="${escapeAttr(message.id)}">${icon('sparkle')}<span><strong>${escapeHTML(author.name)}</strong> ${escapeHTML(message.body)}</span></div>`;
      } else {
        html += renderMessage(message, { withId: true });
      }
    }

    if (messages.length === 0) {
      html += `<div class="files-empty" style="min-height:180px">
        <div class="empty-icon">${icon('messages')}</div>
        <strong>La conversation commence ici</strong>
        <p>Envoyez un premier message pour lancer la discussion.</p>
      </div>`;
    }

    els.messagesList.innerHTML = html;
    renderTypingIndicator();

    const shouldStick = options.stickToBottom || wasNearBottom;
    maintainBottomOnImageLoad(els.messagesList, scroller, shouldStick);
    requestAnimationFrame(() => {
      if (shouldStick) scrollMessagesToBottom();
      else scroller.scrollTop = previousTop;
      if (view.newMessageId) {
        const element = document.getElementById(`msg-${view.newMessageId}`);
        if (element) element.classList.add('is-new');
        window.setTimeout(() => element?.classList.remove('is-new'), 700);
        view.newMessageId = null;
      }
    });
  }

  function renderIntro(conversation) {
    if (!conversation) return '';
    if (view.active.type === 'dm') {
      const user = conversation.user;
      return `<div class="channel-intro">
        <div style="display:flex;align-items:center;gap:12px">
          ${avatar(user)}
          <div><div class="eyebrow">Conversation privée</div><h2 style="margin:2px 0 0">${escapeHTML(user.name)}</h2></div>
        </div>
        <p style="margin-top:12px">C’est le début de votre conversation privée avec ${escapeHTML(user.name.split(' ')[0])}. Les messages restent visibles uniquement entre vous.</p>
        <div class="intro-meta"><span>${icon('info')}${escapeHTML(user.role)}</span><span><span class="presence-dot ${user.status}" style="box-shadow:none"></span>${escapeHTML(user.statusLabel)}</span><span>${icon('users')}${escapeHTML(user.team)}</span></div>
      </div>`;
    }
    const members = conversation.memberIds.map(userById);
    return `<div class="channel-intro">
      <div class="intro-icon">${icon('hash')}</div>
      <h2>Bienvenue dans #${escapeHTML(conversation.name)}</h2>
      <p>${escapeHTML(conversation.description)}</p>
      <div class="intro-meta">
        <span>${icon(conversation.isPrivate ? 'lock' : 'users')}${members.length} membre${members.length > 1 ? 's' : ''}</span>
        <span>${icon('folder')}${filesForConversation(conversation.id).length} fichier${filesForConversation(conversation.id).length > 1 ? 's' : ''}</span>
        <span>${icon('messages')}${messagesFor(conversation.id).length} message${messagesFor(conversation.id).length > 1 ? 's' : ''}</span>
        <span class="intro-avatars">${members.slice(0, 5).map((user) => avatar(user, 'xs')).join('')}</span>
      </div>
    </div>`;
  }

  function renderMessage(message, options = {}) {
    const author = userById(message.authorId);
    const isOwn = author.id === view.data.currentUserId;
    const replies = message.replies || [];
    const parentId = message.parentId || '';
    const withId = options.withId ? ` id="msg-${escapeAttr(message.id)}"` : '';
    const previewClass = options.preview ? 'thread-parent-preview' : '';
    const actions = options.inThread ? '' : `
      <div class="message-actions">
        <button data-action="react-menu" data-message-id="${escapeAttr(message.id)}" data-parent-id="${escapeAttr(parentId)}" aria-label="Réagir avec un emoji" title="Réagir">${icon('smile')}</button>
        <button data-action="reply" data-message-id="${escapeAttr(message.id)}" aria-label="Répondre dans un fil" title="Répondre dans un fil">${icon('reply')}</button>
        <button data-action="copy-message" data-message-id="${escapeAttr(message.id)}" aria-label="Copier le message" title="Copier le texte">${icon('more')}</button>
      </div>`;

    return `<article class="message ${previewClass}"${withId} data-message-id="${escapeAttr(message.id)}">
      ${avatar(author)}
      <div class="message-main">
        <div class="message-meta">
          <span class="message-author">${escapeHTML(author.name)}</span>
          <span class="message-time">${formatTime(message.createdAt)}</span>
          ${isOwn ? '<span class="author-role">Vous</span>' : ''}
        </div>
        <div class="message-body">${formatMessageBody(message.body)}</div>
        ${renderAttachments(message)}
        ${renderReactions(message)}
        ${!options.inThread && !options.preview ? renderThreadSummary(message) : ''}
      </div>
      ${actions}
    </article>`;
  }

  function renderAttachments(message) {
    const files = message.files || [];
    if (files.length === 0) return '';
    const items = files.map((file) => {
      if (file.kind === 'image') {
        return `<button class="image-attachment" data-action="preview-file" data-file-id="${escapeAttr(file.id)}" aria-label="Aperçu de ${escapeAttr(file.name)}">
          <img src="${escapeAttr(file.url)}" alt="${escapeAttr(file.name)}" loading="lazy" />
          <span class="image-caption">
            <span class="file-icon kind-image">${icon('image')}</span>
            <span>${escapeHTML(file.name)}</span>
            <small>${formatBytes(file.size)}</small>
          </span>
        </button>`;
      }
      return `<div class="file-attachment">
        <button class="file-main-cell" style="padding:0;border:0;background:none;gap:10px" data-action="preview-file" data-file-id="${escapeAttr(file.id)}" aria-label="Aperçu de ${escapeAttr(file.name)}">
          <span class="file-icon kind-${escapeAttr(file.kind)}">${icon(FILE_ICONS[file.kind] || 'file')}</span>
          <span class="file-attachment-copy"><strong>${escapeHTML(file.name)}</strong><small>${FILE_KIND_LABEL[file.kind] || 'Fichier'} · ${formatBytes(file.size)}</small></span>
        </button>
        <a class="file-download" href="${escapeAttr(file.url)}" download="${escapeAttr(file.name)}" aria-label="Télécharger ${escapeAttr(file.name)}">${icon('download')}</a>
      </div>`;
    });
    return `<div class="message-files">${items.join('')}</div>`;
  }

  function renderReactions(message) {
    const reactions = message.reactions || [];
    if (reactions.length === 0 && !message.reactions) return '';
    const parentId = message.parentId || '';
    const chips = reactions.map((reaction) => {
      const reacted = reaction.users.includes(view.data.currentUserId);
      return `<button class="reaction ${reacted ? 'is-reacted' : ''}" data-action="react" data-emoji="${escapeAttr(reaction.emoji)}" data-message-id="${escapeAttr(message.id)}" data-parent-id="${escapeAttr(parentId)}" aria-label="${reacted ? 'Retirer' : 'Ajouter'} la réaction ${escapeAttr(reaction.emoji)}" title="${reaction.users.map((id) => userById(id).name).join(', ')}">
        <span class="emoji">${escapeHTML(reaction.emoji)}</span><span class="count">${reaction.users.length}</span>
      </button>`;
    }).join('');
    return `<div class="reactions">${chips}<button class="reaction-add" data-action="react-menu" data-message-id="${escapeAttr(message.id)}" data-parent-id="${escapeAttr(parentId)}" aria-label="Ajouter une réaction">${icon('plus')}</button></div>`;
  }

  function renderThreadSummary(message) {
    const replies = message.replies || [];
    if (replies.length === 0) return '';
    const unique = [...new Set(replies.map((reply) => reply.authorId))].slice(0, 3).map(userById);
    const last = replies[replies.length - 1];
    return `<button class="thread-summary" data-action="open-thread" data-message-id="${escapeAttr(message.id)}">
      <span class="thread-mini-avatars">${unique.map((user) => avatar(user, 'xs')).join('')}</span>
      <span>${replies.length} réponse${replies.length > 1 ? 's' : ''}</span>
      ${icon('reply', 'thread-arrow')}
      <time>${formatRelative(last.createdAt)}</time>
    </button>`;
  }

  function renderThread() {
    if (!view.threadId) {
      els.threadPanel.classList.remove('open');
      els.threadPanel.setAttribute('aria-hidden', 'true');
      els.threadToggle.hidden = true;
      els.threadMessages.innerHTML = '';
      return;
    }
    const parent = view.data.messages.find((message) => message.id === view.threadId);
    if (!parent) {
      closeThread();
      return;
    }
    const replies = (parent.replies || []).slice().sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    const author = userById(parent.authorId);
    const header = els.threadPanel.querySelector('.thread-header');
    if (header) {
      const eyebrow = header.querySelector('.eyebrow');
      const title = header.querySelector('h2');
      if (eyebrow) eyebrow.textContent = conversationLabel(parent.conversationId);
      if (title) title.textContent = replies.length ? `${replies.length} réponse${replies.length > 1 ? 's' : ''}` : 'Fil de discussion';
    }
    const wasNearBottom = els.threadMessages.scrollHeight - els.threadMessages.scrollTop - els.threadMessages.clientHeight < 100;
    els.threadMessages.innerHTML = `
      ${renderMessage(parent, { inThread: true, preview: true })}
      <div class="thread-replies-divider">${replies.length ? `${replies.length} réponse${replies.length > 1 ? 's' : ''} dans le fil` : 'Aucune réponse pour le moment'}</div>
      ${replies.map((reply) => renderMessage(reply, { inThread: true })).join('')}
      ${replies.length === 0 ? `<div class="thread-empty">Soyez la première personne à répondre à ${escapeHTML(author.name.split(' ')[0])}.</div>` : ''}`;
    els.threadInput.placeholder = `Répondre à ${author.name.split(' ')[0]}…`;
    els.threadPanel.classList.add('open');
    els.threadPanel.setAttribute('aria-hidden', 'false');
    els.threadToggle.hidden = false;
    requestAnimationFrame(() => {
      if (wasNearBottom) els.threadMessages.scrollTop = els.threadMessages.scrollHeight;
    });
    updateSendState();
  }

  function scrollMessagesToBottom() {
    els.messagesScroll.scrollTop = els.messagesScroll.scrollHeight;
  }

  function maintainBottomOnImageLoad(container, scroller, initiallyStuck) {
    let shouldStick = initiallyStuck;
    const cancel = () => { shouldStick = false; };
    scroller.addEventListener('wheel', cancel, { once: true, passive: true });
    scroller.addEventListener('touchmove', cancel, { once: true, passive: true });
    container.querySelectorAll('img').forEach((image) => {
      if (image.complete) return;
      image.addEventListener('load', () => {
        if (shouldStick) requestAnimationFrame(() => { scroller.scrollTop = scroller.scrollHeight; });
      }, { once: true });
    });
  }

  function scrollToMessage(messageId) {
    const element = document.getElementById(`msg-${messageId}`);
    if (!element) return;
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    element.classList.add('is-flash');
    window.setTimeout(() => element.classList.remove('is-flash'), 1600);
  }

  function renderTypingIndicator() {
    if (!view.data) return;
    const entries = [...view.typing.entries()].filter(([conversationId]) => conversationId === view.active.id);
    if (entries.length === 0) {
      els.typingLine.innerHTML = '';
      return;
    }
    const names = entries.map(([, item]) => item.name.split(' ')[0]);
    const phrase = names.length === 1 ? `${names[0]} est en train d’écrire` : `${names.slice(0, 2).join(' et ')} sont en train d’écrire`;
    els.typingLine.innerHTML = `${escapeHTML(phrase)}<span class="dots"><i></i><i></i><i></i></span>`;
  }

  // ── Réactions, fichiers, composeur ───────────────────────────────────────

  async function toggleReaction(messageId, emoji, parentId = '') {
    try {
      const result = await api('/api/reactions', {
        method: 'POST',
        body: JSON.stringify({ messageId, emoji, parentId }),
      });
      view.data = result.state;
      renderMessages({ stickToBottom: false });
      if (view.threadId) renderThread();
      renderSidebar();
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  function insertAtCursor(textarea, value) {
    const start = textarea.selectionStart ?? textarea.value.length;
    const end = textarea.selectionEnd ?? textarea.value.length;
    textarea.value = `${textarea.value.slice(0, start)}${value}${textarea.value.slice(end)}`;
    textarea.selectionStart = textarea.selectionEnd = start + value.length;
    textarea.focus();
    autoResizeTextarea(textarea);
    updateSendState();
    if (textarea === els.messageInput) emitTyping();
  }

  function autoResizeTextarea(textarea) {
    textarea.style.height = 'auto';
    const max = textarea === els.threadInput ? 140 : 180;
    textarea.style.height = `${Math.min(textarea.scrollHeight, max)}px`;
  }

  function updateSendState() {
    if (!els.sendMain || !els.sendThread) return;
    els.sendMain.disabled = !els.messageInput.value.trim() && view.pendingMain.length === 0;
    els.sendThread.disabled = !els.threadInput.value.trim() && view.pendingThread.length === 0;
  }

  function renderAttachmentTray(target) {
    const tray = target === 'main' ? els.mainAttachments : els.threadAttachments;
    const files = target === 'main' ? view.pendingMain : view.pendingThread;
    if (!tray) return;
    if (files.length === 0) {
      tray.hidden = true;
      tray.innerHTML = '';
      updateSendState();
      return;
    }
    tray.hidden = false;
    tray.innerHTML = files.map((file) => `
      <div class="attachment-chip">
        ${file.preview ? `<img src="${escapeAttr(file.preview)}" alt="" />` : `<span class="file-icon kind-${escapeAttr(file.kind)}">${icon(FILE_ICONS[file.kind] || 'file')}</span>`}
        <span><strong>${escapeHTML(file.name)}</strong><small>${formatBytes(file.size)}</small></span>
        <button class="attachment-remove" data-remove-attachment="${escapeAttr(file.id)}" data-target="${target}" aria-label="Retirer ${escapeAttr(file.name)}">${icon('x')}</button>
      </div>`).join('');
    updateSendState();
  }

  async function addFiles(target, fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    const list = target === 'main' ? view.pendingMain : view.pendingThread;
    for (const file of files) {
      if (list.length >= 5) {
        toast('Vous pouvez joindre 5 fichiers maximum.', 'error');
        break;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast(`« ${file.name} » dépasse la limite de 10 Mo.`, 'error');
        continue;
      }
      try {
        const data = await readFileAsDataURL(file);
        list.push({
          id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          type: file.type || 'application/octet-stream',
          size: file.size,
          data,
          preview: file.type.startsWith('image/') ? data : null,
          kind: fileKindFromMime(file.type, file.name),
        });
      } catch {
        toast(`Impossible de lire « ${file.name} ».`, 'error');
      }
    }
    renderAttachmentTray(target);
    if (target === 'main') els.fileMain.value = '';
    else els.fileThread.value = '';
  }

  function clearPendingAttachments(target) {
    if (target === 'main') view.pendingMain = [];
    else view.pendingThread = [];
    renderAttachmentTray(target);
    if (target === 'main' && els.fileMain) els.fileMain.value = '';
    if (target === 'thread' && els.fileThread) els.fileThread.value = '';
  }

  function removeAttachment(target, id) {
    if (target === 'main') view.pendingMain = view.pendingMain.filter((file) => file.id !== id);
    else view.pendingThread = view.pendingThread.filter((file) => file.id !== id);
    renderAttachmentTray(target);
  }

  async function sendMessage(parentId = null) {
    const input = parentId ? els.threadInput : els.messageInput;
    const files = parentId ? view.pendingThread : view.pendingMain;
    const text = input.value.trim();
    if (!text && files.length === 0) return;
    const button = parentId ? els.sendThread : els.sendMain;
    button.disabled = true;
    button.classList.add('is-sending');

    try {
      const result = await api('/api/messages', {
        method: 'POST',
        body: JSON.stringify({
          conversationId: view.active.id,
          body: text,
          parentId: parentId || undefined,
          files: files.map((file) => ({ name: file.name, type: file.type, data: file.data })),
        }),
      });
      view.data = result.state;
      view.newMessageId = result.message.id;
      input.value = '';
      input.style.height = 'auto';
      clearPendingAttachments(parentId ? 'thread' : 'main');
      if (parentId) view.threadId = parentId;
      renderSidebar();
      renderHeader();
      renderMessages({ stickToBottom: true });
      if (view.threadId) renderThread();
      updateComposerContext();
      toast(parentId ? 'Réponse ajoutée au fil.' : 'Message envoyé.');
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      button.classList.remove('is-sending');
      updateSendState();
      input.focus();
    }
  }

  function emitTyping() {
    if (!socket || !socket.connected) return;
    const now = Date.now();
    if (now - typingSentAt > 900) {
      socket.emit('typing', { conversationId: view.active.id, isTyping: true });
      typingSentAt = now;
    }
    window.clearTimeout(typingStopTimer);
    typingStopTimer = window.setTimeout(() => {
      socket.emit('typing', { conversationId: view.active.id, isTyping: false });
      typingSentAt = 0;
    }, 1300);
  }

  // ── Fichiers ──────────────────────────────────────────────────────────────

  function renderFiles() {
    if (!view.data) return;
    const all = view.filesScope === 'active'
      ? filesForConversation(view.active.id)
      : allFiles();
    const scopeIsActive = view.filesScope === 'active';
    const conversation = activeConversation();

    if (scopeIsActive && conversation) {
      els.filesEyebrow.textContent = view.active.type === 'channel' ? 'Fichiers du canal' : 'Conversation privée';
      els.filesTitle.textContent = conversationLabel(view.active.id);
      els.filesSubtitle.textContent = `${all.length} fichier${all.length > 1 ? 's' : ''} partagé${all.length > 1 ? 's' : ''} ${view.active.type === 'channel' ? 'dans ce canal' : 'dans cette conversation'}.`;
    } else {
      els.filesEyebrow.textContent = 'Bibliothèque partagée';
      els.filesTitle.textContent = 'Tous les fichiers';
      els.filesSubtitle.textContent = 'Tous les documents, visuels et ressources partagés par l’équipe.';
    }
    els.filesBack.hidden = false;
    els.filesBack.innerHTML = `${icon('arrow-left')}Retour à la conversation`;

    const totalSize = all.reduce((total, item) => total + (item.file.size || 0), 0);
    const channelsCount = new Set(all.map((item) => item.conversationId)).size;
    els.filesStats.innerHTML = `
      <div class="stat-card"><span class="stat-icon">${icon('folder')}</span><div><strong>${all.length}</strong><small>fichier${all.length > 1 ? 's' : ''} partagé${all.length > 1 ? 's' : ''}</small></div></div>
      <div class="stat-card"><span class="stat-icon">${icon('archive')}</span><div><strong>${formatBytes(totalSize)}</strong><small>espace utilisé</small></div></div>
      <div class="stat-card"><span class="stat-icon">${icon('hash')}</span><div><strong>${channelsCount}</strong><small>conversation${channelsCount > 1 ? 's' : ''} concernée${channelsCount > 1 ? 's' : ''}</small></div></div>`;

    if (scopeIsActive) {
      els.filesChannelFilter.innerHTML = `<option value="${escapeAttr(view.active.id)}">${escapeHTML(conversationLabel(view.active.id))}</option>`;
      els.filesChannelFilter.value = view.active.id;
      els.filesChannelFilter.disabled = true;
      view.filesChannel = view.active.id;
    } else {
      els.filesChannelFilter.disabled = false;
      const options = [
        '<option value="all">Tous les canaux</option>',
        ...view.data.channels.map((channel) => `<option value="${escapeAttr(channel.id)}">#${escapeHTML(channel.name)}</option>`),
        ...view.data.dms.map((dm) => `<option value="${escapeAttr(dm.id)}">${escapeHTML(userById(dm.userId).name)}</option>`),
      ];
      els.filesChannelFilter.innerHTML = options.join('');
      els.filesChannelFilter.value = view.filesChannel;
    }

    const query = normalize(view.filesQuery);
    const filtered = all.filter((item) => {
      if (view.filesType !== 'all' && item.file.kind !== view.filesType) return false;
      if (!scopeIsActive && view.filesChannel !== 'all' && item.conversationId !== view.filesChannel) return false;
      if (query && !normalize(item.file.name).includes(query) && !normalize(conversationLabel(item.conversationId)).includes(query)) return false;
      return true;
    });

    document.querySelectorAll('[data-file-type]').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.fileType === view.filesType);
    });

    if (filtered.length === 0) {
      els.filesContent.innerHTML = `<div class="files-empty">
        <div class="empty-icon">${icon('folder')}</div>
        <strong>${all.length === 0 ? 'Aucun fichier pour le moment' : 'Aucun fichier ne correspond'}</strong>
        <p>${all.length === 0 ? 'Partagez un document, un visuel ou une ressource depuis une conversation.' : 'Essayez de modifier votre recherche ou vos filtres.'}</p>
      </div>`;
      return;
    }

    els.filesContent.innerHTML = `
      <div class="file-table-head"><div>Fichier</div><div>Conversation</div><div>Partagé par</div><div>Date</div><div></div></div>
      ${filtered.map((item) => renderFileRow(item)).join('')}`;
  }

  function renderFileRow(item) {
    const file = item.file;
    const author = userById(item.authorId);
    const meta = conversationMeta(item.conversationId);
    const thumb = file.kind === 'image'
      ? `<img src="${escapeAttr(file.url)}" alt="" loading="lazy" />`
      : icon(FILE_ICONS[file.kind] || 'file');
    return `<div class="file-row" data-file-id="${escapeAttr(file.id)}">
      <div class="file-main-cell" data-action="preview-file" data-file-id="${escapeAttr(file.id)}" tabindex="0" role="button" aria-label="Aperçu de ${escapeAttr(file.name)}">
        <span class="file-thumb ${file.kind === 'image' ? 'has-image' : ''}">${thumb}</span>
        <span class="file-name-wrap"><strong>${escapeHTML(file.name)}</strong><small>${FILE_KIND_LABEL[file.kind] || 'Fichier'} · ${formatBytes(file.size)}${item.source === 'thread' ? ' · dans un fil' : ''}</small></span>
      </div>
      <div><span class="file-channel">${icon(meta.kind === 'channel' ? 'hash' : 'messages')}${escapeHTML(item.conversationLabel)}</span></div>
      <div class="file-uploader">${avatar(author, 'xs')}<span>${escapeHTML(author.name)}</span></div>
      <div class="file-date">${formatDateShort(item.createdAt)}</div>
      <div class="file-actions">
        <button class="file-action" data-action="preview-file" data-file-id="${escapeAttr(file.id)}" aria-label="Aperçu">${icon('external')}</button>
        <a class="file-action" href="${escapeAttr(file.url)}" download="${escapeAttr(file.name)}" aria-label="Télécharger">${icon('download')}</a>
      </div>
    </div>`;
  }

  function openFilePreview(fileId) {
    const item = allFiles().find((entry) => entry.file.id === fileId);
    if (!item) {
      toast('Fichier introuvable.', 'error');
      return;
    }
    const file = item.file;
    const author = userById(item.authorId);
    document.getElementById('preview-title').textContent = file.name;
    document.getElementById('preview-meta').textContent = `${FILE_KIND_LABEL[file.kind] || 'Fichier'} · ${formatBytes(file.size)} · partagé par ${author.name} dans ${item.conversationLabel}`;
    const iconBox = document.getElementById('preview-icon');
    iconBox.className = `preview-file-icon kind-${file.kind}`;
    iconBox.innerHTML = icon(FILE_ICONS[file.kind] || 'file');
    const download = document.getElementById('preview-download');
    download.href = file.url;
    download.setAttribute('download', file.name);
    const body = document.getElementById('preview-body');
    if (file.kind === 'image') {
      body.innerHTML = `<img src="${escapeAttr(file.url)}" alt="${escapeAttr(file.name)}" />`;
    } else if (file.kind === 'pdf') {
      body.innerHTML = `<iframe src="${escapeAttr(file.url)}#toolbar=0&navpanes=0" title="${escapeAttr(file.name)}"></iframe>`;
    } else if (isTextFile(file)) {
      body.innerHTML = `<div class="preview-fallback"><div class="preview-big-icon">${icon('file')}</div><strong>Chargement de l’aperçu…</strong></div>`;
      fetch(file.url)
        .then((response) => response.text())
        .then((text) => {
          body.innerHTML = `<pre class="preview-text">${escapeHTML(text.slice(0, 120000))}</pre>`;
        })
        .catch(() => renderPreviewFallback(body, file));
    } else {
      renderPreviewFallback(body, file);
    }
    openModal('preview-modal');
  }

  function renderPreviewFallback(body, file) {
    body.innerHTML = `<div class="preview-fallback">
      <div class="preview-big-icon">${icon(FILE_ICONS[file.kind] || 'file')}</div>
      <strong>Aperçu non disponible</strong>
      <p>Ce format ne peut pas être affiché directement dans Bproo Team. Téléchargez le fichier pour l’ouvrir.</p>
      <a class="btn primary" href="${escapeAttr(file.url)}" download="${escapeAttr(file.name)}">${icon('download')}Télécharger le fichier</a>
    </div>`;
  }

  function isTextFile(file) {
    return file.mime?.startsWith('text/') || /\.(md|txt|csv|json|log)$/i.test(file.name);
  }

  // ── Recherche & activité ─────────────────────────────────────────────────

  function openSearch() {
    openModal('search-modal');
    const input = document.getElementById('search-input');
    input.value = '';
    view.searchItems = [];
    view.searchIndex = 0;
    renderSearchResults('');
    window.setTimeout(() => input.focus(), 60);
  }

  function renderSearchResults(rawQuery) {
    const query = rawQuery.trim();
    const container = document.getElementById('search-results');
    if (!query) {
      container.innerHTML = `<div class="search-empty">${icon('sparkle')}<span>Recherchez un message, un fichier ou un canal dans tout l’espace Bproo.</span></div>`;
      view.searchItems = [];
      return;
    }
    const needle = normalize(query);
    const items = [];

    for (const channel of view.data.channels) {
      if (normalize(`${channel.name} ${channel.description}`).includes(needle)) {
        items.push({
          type: 'channel',
          conversationId: channel.id,
          title: `#${channel.name}`,
          subtitle: channel.description,
          iconType: 'hash',
          meta: `${channel.memberIds.length} membres`,
        });
      }
    }
    for (const dm of view.data.dms) {
      const user = userById(dm.userId);
      if (normalize(`${user.name} ${user.role} ${user.team}`).includes(needle)) {
        items.push({
          type: 'dm',
          conversationId: dm.id,
          title: user.name,
          subtitle: `${user.role} · ${user.statusLabel}`,
          user,
          meta: 'Message direct',
        });
      }
    }

    const messageMatches = [];
    for (const message of view.data.messages) {
      const consider = (entry, inThread) => {
        const author = userById(entry.authorId);
        const fileNames = (entry.files || []).map((file) => file.name).join(' ');
        if (normalize(`${entry.body} ${author.name} ${fileNames}`).includes(needle)) {
          messageMatches.push({
            type: 'message',
            conversationId: message.conversationId,
            messageId: message.id,
            threadMessageId: inThread ? entry.id : null,
            title: inThread ? `Réponse de ${author.name}` : author.name,
            subtitle: entry.body || fileNames,
            user: author,
            date: entry.createdAt,
            meta: `${conversationLabel(message.conversationId)}${inThread ? ' · fil' : ''}`,
          });
        }
      };
      consider(message, false);
      for (const reply of message.replies || []) consider(reply, true);
    }
    items.push(...messageMatches.slice(0, 8));

    const fileMatches = allFiles()
      .filter((item) => normalize(`${item.file.name} ${conversationLabel(item.conversationId)}`).includes(needle))
      .slice(0, 6)
      .map((item) => ({
        type: 'file',
        fileId: item.file.id,
        conversationId: item.conversationId,
        title: item.file.name,
        subtitle: `${FILE_KIND_LABEL[item.file.kind] || 'Fichier'} · ${formatBytes(item.file.size)}`,
        user: userById(item.authorId),
        date: item.createdAt,
        meta: conversationLabel(item.conversationId),
        iconType: 'folder',
      }));
    items.push(...fileMatches);

    view.searchItems = items;
    view.searchIndex = 0;

    if (items.length === 0) {
      container.innerHTML = `<div class="search-empty">${icon('search')}<span>Aucun résultat pour « ${escapeHTML(query)} ». Essayez un autre mot-clé.</span></div>`;
      return;
    }

    let html = '';
    if (items.some((item) => item.type === 'channel' || item.type === 'dm')) {
      html += `<div class="search-group-label">Conversations</div>`;
      html += items.map((item, index) => item.type === 'channel' || item.type === 'dm' ? searchResultHTML(item, index, query) : '').join('');
    }
    if (items.some((item) => item.type === 'message')) {
      html += `<div class="search-group-label">Messages</div>`;
      html += items.map((item, index) => item.type === 'message' ? searchResultHTML(item, index, query) : '').join('');
    }
    if (items.some((item) => item.type === 'file')) {
      html += `<div class="search-group-label">Fichiers</div>`;
      html += items.map((item, index) => item.type === 'file' ? searchResultHTML(item, index, query) : '').join('');
    }
    container.innerHTML = html;
    updateSearchSelection();
  }

  function searchResultHTML(item, index, query) {
    const isConversation = item.type === 'channel' || item.type === 'dm';
    const avatarHTML = item.user
      ? avatar(item.user, 'xs')
      : `<span class="file-icon" style="width:28px;height:28px;border-radius:8px">${icon(item.iconType || 'hash')}</span>`;
    return `<button class="search-result ${index === view.searchIndex ? 'is-selected' : ''}" data-search-index="${index}" type="button">
      ${avatarHTML}
      <span class="search-result-copy">
        <strong>${highlightText(item.title, query)}</strong>
        <p>${highlightText(item.subtitle, query)}</p>
        <span class="search-result-meta">${item.meta ? `<span>${isConversation ? icon(item.type === 'channel' ? 'hash' : 'messages') : icon('messages')}${escapeHTML(item.meta)}</span>` : ''}</span>
      </span>
      ${item.date ? `<span class="search-result-date">${formatDateShort(item.date)}</span>` : ''}
    </button>`;
  }

  function updateSearchSelection() {
    const elements = document.querySelectorAll('[data-search-index]');
    elements.forEach((element) => {
      element.classList.toggle('is-selected', Number(element.dataset.searchIndex) === view.searchIndex);
    });
    const selected = document.querySelector(`[data-search-index="${view.searchIndex}"]`);
    selected?.scrollIntoView({ block: 'nearest' });
  }

  function activateSearchItem(index) {
    const item = view.searchItems[index];
    if (!item) return;
    closeModal('search-modal');
    if (item.type === 'file') {
      openFiles('all');
      openFilePreview(item.fileId);
      return;
    }
    if (item.type === 'message') {
      selectConversation(conversationType(item.conversationId), item.conversationId);
      window.setTimeout(() => scrollToMessage(item.threadMessageId || item.messageId), 260);
      return;
    }
    selectConversation(item.type, item.conversationId);
  }

  function conversationType(conversationId) {
    return channelById(conversationId) ? 'channel' : 'dm';
  }

  function renderActivity() {
    const items = [];
    for (const message of view.data.messages) {
      if (message.system) continue;
      for (const reply of message.replies || []) {
        items.push({ entry: reply, conversationId: message.conversationId, thread: true });
      }
      items.push({ entry: message, conversationId: message.conversationId, thread: false });
    }
    items.sort((a, b) => new Date(b.entry.createdAt) - new Date(a.entry.createdAt));
    els.activityList.innerHTML = items.slice(0, 7).map(({ entry, conversationId, thread }) => {
      const author = userById(entry.authorId);
      return `<button class="activity-item" data-activity-conversation="${escapeAttr(conversationId)}">
        ${avatar(author, 'xs')}
        <span><p><strong>${escapeHTML(author.name)}</strong> a écrit dans ${escapeHTML(conversationLabel(conversationId))}${thread ? ' · fil' : ''}</p>
        <p style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted-2)">${escapeHTML((entry.body || 'Fichier partagé').slice(0, 80))}</p>
        <time>${formatRelative(entry.createdAt)}</time></span>
      </button>`;
    }).join('');
    els.activityBadge.hidden = totalUnread() === 0;
  }

  function toggleActivity() {
    const isHidden = els.activityPanel.hidden;
    els.activityPanel.hidden = !isHidden;
    if (isHidden) renderActivity();
  }

  // ── Modales ───────────────────────────────────────────────────────────────

  function openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.hidden = false;
    const focusable = modal.querySelector('input, textarea, select, button:not([data-close-modal])');
    window.setTimeout(() => focusable?.focus(), 80);
  }

  function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.hidden = true;
    if (id === 'preview-modal') {
      document.getElementById('preview-body').innerHTML = '';
    }
  }

  function closeTopmostOverlay() {
    const openModals = [...document.querySelectorAll('.modal-layer:not([hidden])')];
    if (openModals.length) {
      closeModal(openModals[openModals.length - 1].id);
      return true;
    }
    if (!els.emojiPopover.hidden) {
      els.emojiPopover.hidden = true;
      return true;
    }
    if (!els.activityPanel.hidden) {
      els.activityPanel.hidden = true;
      return true;
    }
    if (view.threadId) {
      closeThread();
      return true;
    }
    if (view.mobileSidebarOpen) {
      closeMobileSidebar();
      return true;
    }
    return false;
  }

  function openChannelModal() {
    const form = document.getElementById('channel-form');
    form.reset();
    document.getElementById('channel-name').value = '';
    document.getElementById('channel-description').value = '';
    openModal('channel-modal');
  }

  async function submitChannel(event) {
    event.preventDefault();
    const name = document.getElementById('channel-name').value.trim();
    const description = document.getElementById('channel-description').value.trim();
    const isPrivate = document.getElementById('channel-private').checked;
    const submit = document.getElementById('channel-submit');
    if (name.length < 2) {
      toast('Choisissez un nom d’au moins 2 caractères.', 'error');
      return;
    }
    submit.disabled = true;
    try {
      const result = await api('/api/channels', {
        method: 'POST',
        body: JSON.stringify({ name, description, isPrivate }),
      });
      view.data = result.state;
      closeModal('channel-modal');
      selectConversation('channel', result.channel.id);
      toast(`Le canal #${result.channel.name} est prêt.`);
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      submit.disabled = false;
    }
  }

  function openDMModal() {
    const input = document.getElementById('dm-search');
    input.value = '';
    renderPeople('');
    openModal('dm-modal');
  }

  function renderPeople(query) {
    const needle = normalize(query);
    const people = view.data.users.filter((user) => {
      if (user.id === view.data.currentUserId) return false;
      return !needle || normalize(`${user.name} ${user.role} ${user.team}`).includes(needle);
    });
    const container = document.getElementById('dm-people');
    if (people.length === 0) {
      container.innerHTML = `<div class="search-empty">${icon('users')}<span>Aucun coéquipier trouvé.</span></div>`;
      return;
    }
    container.innerHTML = people.map((user) => `
      <button class="person-row" data-dm-user="${escapeAttr(user.id)}">
        ${avatar(user, 'sm')}
        <span class="person-copy"><strong>${escapeHTML(user.name)}</strong><small>${escapeHTML(user.role)} · ${escapeHTML(user.team)}</small></span>
        <span class="person-status"><span class="presence-dot ${user.status}"></span>${escapeHTML(user.statusLabel)}</span>
      </button>`).join('');
  }

  async function startDM(userId) {
    try {
      const result = await api('/api/dms', {
        method: 'POST',
        body: JSON.stringify({ userId }),
      });
      view.data = result.state;
      closeModal('dm-modal');
      selectConversation('dm', result.dm.id);
      toast(`Conversation ouverte avec ${userById(userId).name.split(' ')[0]}.`);
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  // ── Émojis ────────────────────────────────────────────────────────────────

  function renderEmojiGrid() {
    els.emojiGrid.innerHTML = EMOJIS.map((emoji) => `<button class="emoji-choice" type="button" data-emoji="${escapeAttr(emoji)}" aria-label="Emoji ${escapeAttr(emoji)}">${emoji}</button>`).join('');
  }

  function showEmojiPicker(anchor, onPick) {
    els.emojiPopover.hidden = true;
    const rect = anchor.getBoundingClientRect();
    const width = 244;
    const height = 220;
    let left = Math.min(Math.max(8, rect.left - width / 2 + rect.width / 2), window.innerWidth - width - 12);
    let top = rect.bottom + 7;
    if (top + height > window.innerHeight - 12) top = Math.max(10, rect.top - height - 7);
    els.emojiPopover.style.left = `${left}px`;
    els.emojiPopover.style.top = `${top}px`;
    els.emojiPopover.hidden = false;
    els.emojiPopover.onclick = (event) => {
      const button = event.target.closest('[data-emoji]');
      if (!button) return;
      event.stopPropagation();
      els.emojiPopover.hidden = true;
      onPick(button.dataset.emoji);
    };
  }

  // ── Lecture, API, socket ──────────────────────────────────────────────────

  async function markRead(conversationId) {
    const latest = latestActivity(conversationId);
    const readAt = view.data.reads?.[conversationId];
    if (!latest || (readAt && new Date(readAt).getTime() >= latest)) return;
    try {
      const response = await api('/api/read', {
        method: 'POST',
        body: JSON.stringify({ conversationId }),
      });
      if (response.reads) view.data.reads = response.reads;
      renderSidebar();
    } catch {
      // A failed read receipt is not critical for the local experience.
    }
  }

  async function api(path, options = {}) {
    const response = await fetch(path, {
      ...options,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    let payload = {};
    try {
      payload = await response.json();
    } catch {
      payload = {};
    }
    if (!response.ok) throw new Error(payload.error || `Erreur HTTP ${response.status}`);
    return payload;
  }

  function setupSocket() {
    if (typeof window.io !== 'function') return;
    socket = window.io({ transports: ['websocket', 'polling'] });
    let connectedOnce = false;
    socket.on('connect', () => {
      if (connectedOnce) toast('Connexion rétablie.');
      connectedOnce = true;
    });
    socket.on('disconnect', () => {
      if (connectedOnce) toast('Connexion perdue. Reconnexion en cours…', 'error');
    });
    socket.on('workspace:update', (incoming) => {
      if (!incoming || !incoming.messages) return;
      view.data = incoming;
      renderSidebar();
      renderHeader();
      if (view.mode === 'files') renderFiles();
      else {
        renderMessages({ stickToBottom: false });
        if (view.threadId) renderThread();
      }
    });
    socket.on('typing', (payload) => {
      if (!payload || payload.conversationId !== view.active.id || payload.userId === view.data.currentUserId) return;
      if (payload.isTyping) {
        view.typing.set(payload.conversationId, { name: payload.name, expires: Date.now() + 2600 });
      } else {
        view.typing.delete(payload.conversationId);
      }
      renderTypingIndicator();
      window.setTimeout(() => {
        const item = view.typing.get(payload.conversationId);
        if (item && item.expires < Date.now()) {
          view.typing.delete(payload.conversationId);
          renderTypingIndicator();
        }
      }, 2800);
    });
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      let success = false;
      try {
        success = document.execCommand('copy');
      } catch {
        success = false;
      }
      textarea.remove();
      return success;
    }
  }

  // ── Formatage ─────────────────────────────────────────────────────────────

  function formatMessageBody(text) {
    if (!text) return '';
    let html = escapeHTML(text);
    html = html.replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br>');
    html = html.replace(/(https?:\/\/[^\s<]+)/g, (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`);
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    const names = view.data.users.map((user) => user.name.split(' ')[0]).join('|');
    if (names) {
      html = html.replace(new RegExp(`@(${names})\\b`, 'g'), '<span class="mention">@$1</span>');
    }
    return `<p>${html}</p>`;
  }

  function dayKey(iso) {
    const date = new Date(iso);
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  }

  function formatDateLabel(iso) {
    const date = new Date(iso);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    if (dayKey(date) === dayKey(today)) return 'Aujourd’hui';
    if (dayKey(date) === dayKey(yesterday)) return 'Hier';
    return date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  function formatTime(iso) {
    return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  function formatDateShort(iso) {
    return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  }

  function formatRelative(iso) {
    const diff = Date.now() - new Date(iso).getTime();
    if (diff < 60_000) return 'à l’instant';
    if (diff < 3_600_000) return `il y a ${Math.floor(diff / 60_000)} min`;
    if (diff < 86_400_000) return `il y a ${Math.floor(diff / 3_600_000)} h`;
    if (diff < 172_800_000) return 'hier';
    return formatDateShort(iso);
  }

  function formatBytes(bytes) {
    const value = Number(bytes) || 0;
    if (value < 1024) return `${value} o`;
    if (value < 1024 * 1024) return `${(value / 1024).toFixed(value < 10240 ? 1 : 0).replace('.', ',')} Ko`;
    return `${(value / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`;
  }

  function fileKindFromMime(mime, name) {
    const ext = (name.split('.').pop() || '').toLowerCase();
    if (mime.startsWith('image/')) return 'image';
    if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
    if (mime.includes('spreadsheet') || mime.includes('excel') || ['csv', 'xlsx', 'xls'].includes(ext)) return 'sheet';
    if (mime.includes('word') || mime.includes('document') || ['doc', 'docx', 'md', 'txt'].includes(ext)) return 'document';
    if (mime.startsWith('audio/')) return 'audio';
    if (mime.startsWith('video/')) return 'video';
    if (['zip', 'rar', '7z'].includes(ext)) return 'archive';
    return 'file';
  }

  function normalize(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  function highlightText(value, query) {
    const text = String(value || '');
    const needle = query.trim();
    if (!needle) return escapeHTML(text);
    const escaped = escapeHTML(text);
    const lowerText = text.toLocaleLowerCase('fr-FR');
    const lowerNeedle = needle.toLocaleLowerCase('fr-FR');
    let rawIndex = lowerText.indexOf(lowerNeedle);
    if (rawIndex < 0) {
      // Accent-insensitive search: highlight the closest matching slice by
      // normalized index when the raw text does not contain the query verbatim.
      const normalizedText = normalize(text);
      const normalizedNeedle = normalize(needle);
      if (!normalizedText.includes(normalizedNeedle)) return escaped;
      rawIndex = Math.max(0, Math.min(normalizedText.indexOf(normalizedNeedle), text.length - needle.length));
    }
    return `${escapeHTML(text.slice(0, rawIndex))}<mark>${escapeHTML(text.slice(rawIndex, rawIndex + needle.length))}</mark>${escapeHTML(text.slice(rawIndex + needle.length))}`;
  }

  function avatar(user, size = '') {
    const accent = safeColor(user.accent);
    const accent2 = safeColor(user.accent2);
    return `<span class="avatar ${size}" style="--a:${accent};--b:${accent2}" aria-hidden="true">${escapeHTML(user.initials || 'BP')}</span>`;
  }

  function safeColor(value) {
    return /^#[0-9a-f]{6}$/i.test(String(value || '')) ? value : '#8B5CF6';
  }

  function icon(name, className = '') {
    return `<svg class="icon ${className}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  }

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[character]);
  }

  function escapeAttr(value) {
    return escapeHTML(value);
  }

  function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  // ── Événements ────────────────────────────────────────────────────────────

  function bindStaticEvents() {
    if (!document.getElementById('sidebar-backdrop')) {
      const backdrop = document.createElement('div');
      backdrop.id = 'sidebar-backdrop';
      backdrop.className = 'sidebar-backdrop';
      backdrop.hidden = true;
      document.body.appendChild(backdrop);
    }
    els.sidebarBackdrop = document.getElementById('sidebar-backdrop');

    els.channelList.addEventListener('click', (event) => {
      const item = event.target.closest('[data-conversation-id]');
      if (item) selectConversation(item.dataset.conversationType, item.dataset.conversationId);
    });
    els.dmList.addEventListener('click', (event) => {
      const item = event.target.closest('[data-conversation-id]');
      if (item) selectConversation(item.dataset.conversationType, item.dataset.conversationId);
    });
    els.sidebarUser.addEventListener('click', (event) => {
      if (event.target.closest('#profile-button')) {
        toast(`${currentUser().name} · ${currentUser().role} · En ligne`);
      }
    });
    els.sidebarBackdrop.addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebar-close').addEventListener('click', closeMobileSidebar);

    document.querySelectorAll('[data-rail]').forEach((button) => {
      button.addEventListener('click', () => {
        if (button.dataset.rail === 'chat') {
          view.mode = 'chat';
          els.filesView.hidden = true;
          els.chatView.hidden = false;
          updateRail();
          renderHeader();
          renderMessages({ stickToBottom: true });
          renderThread();
          updateComposerContext();
          document.title = `${conversationLabel(view.active.id)} · Bproo Team`;
        } else {
          openFiles('all');
        }
      });
    });

    document.getElementById('add-channel').addEventListener('click', openChannelModal);
    document.getElementById('add-dm').addEventListener('click', openDMModal);
    document.getElementById('new-message-button').addEventListener('click', openDMModal);
    document.getElementById('open-search').addEventListener('click', openSearch);
    document.getElementById('activity-button').addEventListener('click', toggleActivity);
    document.getElementById('close-activity').addEventListener('click', () => { els.activityPanel.hidden = true; });
    document.getElementById('help-button').addEventListener('click', () => {
      toast('Entrée pour envoyer · Maj + Entrée pour une ligne · / pour rechercher · Échap pour fermer un fil.', 'info');
    });
    document.getElementById('invite-button').addEventListener('click', async () => {
      const link = `${window.location.origin}/`;
      const copied = await copyText(link);
      toast(copied ? 'Lien d’invitation copié dans le presse-papiers.' : `Lien d’invitation : ${link}`, copied ? 'success' : 'info');
    });
    document.getElementById('workspace-menu').addEventListener('click', () => {
      toast('Bproo Studio · 7 membres · Plan Studio · Espace de travail créé pour l’équipe.');
    });
    document.getElementById('rail-user').addEventListener('click', () => {
      toast(`${currentUser().name} · ${currentUser().role} · En ligne`);
    });
    els.activityList.addEventListener('click', (event) => {
      const item = event.target.closest('[data-activity-conversation]');
      if (!item) return;
      els.activityPanel.hidden = true;
      selectConversation(conversationType(item.dataset.activityConversation), item.dataset.activityConversation);
    });

    els.channelHeader.addEventListener('click', (event) => {
      const action = event.target.closest('[data-action]')?.dataset.action;
      if (action === 'toggle-sidebar') toggleSidebar();
      else if (action === 'header-files') openFiles('active');
      else if (action === 'header-search') openSearch();
      else if (action === 'header-info') {
        const conversation = activeConversation();
        if (view.active.type === 'channel') {
          toast(`#${conversation.name} · ${conversation.memberIds.length} membres · ${filesForConversation(conversation.id).length} fichiers · ${conversation.isPrivate ? 'canal privé' : 'canal public'}.`);
        } else {
          toast(`${conversation.user.name} · ${conversation.user.role} · ${conversation.user.statusLabel}`);
        }
      }
    });

    document.querySelectorAll('.subnav-tab').forEach((button) => {
      if (button.id === 'thread-toggle') return;
      button.addEventListener('click', () => {
        if (button.dataset.tab === 'files') {
          openFiles('active');
        } else {
          view.mode = 'chat';
          els.filesView.hidden = true;
          els.chatView.hidden = false;
          updateRail();
          renderHeader();
          renderMessages({ stickToBottom: false });
          updateComposerContext();
        }
      });
    });

    els.messagesList.addEventListener('click', handleMessageClick);
    els.threadMessages.addEventListener('click', handleMessageClick);

    els.filesBack.addEventListener('click', () => {
      view.mode = 'chat';
      els.filesView.hidden = true;
      els.chatView.hidden = false;
      updateRail();
      renderHeader();
      renderMessages({ stickToBottom: true });
      renderThread();
      updateComposerContext();
    });

    els.filesSearchInput.addEventListener('input', () => {
      view.filesQuery = els.filesSearchInput.value;
      renderFiles();
    });
    document.querySelectorAll('[data-file-type]').forEach((button) => {
      button.addEventListener('click', () => {
        view.filesType = button.dataset.fileType;
        renderFiles();
      });
    });
    els.filesChannelFilter.addEventListener('change', () => {
      view.filesChannel = els.filesChannelFilter.value;
      if (view.filesScope === 'all') renderFiles();
    });
    els.filesUploadButton.addEventListener('click', () => {
      view.mode = 'chat';
      els.filesView.hidden = true;
      els.chatView.hidden = false;
      updateRail();
      renderHeader();
      renderMessages({ stickToBottom: true });
      updateComposerContext();
      window.setTimeout(() => els.fileMain.click(), 80);
    });
    els.filesContent.addEventListener('click', handleFileContentClick);
    els.filesContent.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && event.target.matches('[data-action="preview-file"]')) {
        event.preventDefault();
        openFilePreview(event.target.dataset.fileId);
      }
    });

    els.messageInput.addEventListener('input', () => {
      autoResizeTextarea(els.messageInput);
      updateSendState();
      emitTyping();
    });
    els.messageInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        sendMessage(null);
      }
    });
    els.threadInput.addEventListener('input', () => {
      autoResizeTextarea(els.threadInput);
      updateSendState();
      emitTyping();
    });
    els.threadInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        sendMessage(view.threadId);
      }
    });
    els.sendMain.addEventListener('click', () => sendMessage(null));
    els.sendThread.addEventListener('click', () => sendMessage(view.threadId));

    document.getElementById('attach-main').addEventListener('click', () => els.fileMain.click());
    document.getElementById('attach-thread').addEventListener('click', () => els.fileThread.click());
    els.fileMain.addEventListener('change', () => addFiles('main', els.fileMain.files));
    els.fileThread.addEventListener('change', () => addFiles('thread', els.fileThread.files));

    document.getElementById('emoji-main').addEventListener('click', (event) => {
      showEmojiPicker(event.currentTarget, (emoji) => insertAtCursor(els.messageInput, emoji));
    });
    document.getElementById('emoji-thread').addEventListener('click', (event) => {
      showEmojiPicker(event.currentTarget, (emoji) => insertAtCursor(els.threadInput, emoji));
    });
    document.getElementById('mention-main').addEventListener('click', () => insertAtCursor(els.messageInput, '@'));
    document.getElementById('attach-main').addEventListener('dragover', (event) => event.preventDefault());

    els.mainAttachments.addEventListener('click', (event) => {
      const button = event.target.closest('[data-remove-attachment]');
      if (button) removeAttachment(button.dataset.target, button.dataset.removeAttachment);
    });
    els.threadAttachments.addEventListener('click', (event) => {
      const button = event.target.closest('[data-remove-attachment]');
      if (button) removeAttachment(button.dataset.target, button.dataset.removeAttachment);
    });

    bindDropZone(els.composerWrap, 'main', els.fileMain);
    const threadComposer = els.threadPanel.querySelector('.thread-composer-wrap');
    bindDropZone(threadComposer, 'thread', els.fileThread);

    document.querySelectorAll('[data-close-modal]').forEach((element) => {
      element.addEventListener('click', () => closeModal(element.dataset.closeModal));
    });
    document.getElementById('channel-form').addEventListener('submit', submitChannel);
    document.getElementById('channel-name').addEventListener('input', (event) => {
      event.target.value = event.target.value
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9àâäéèêëîïôöùûüç-]/g, '')
        .replace(/-{2,}/g, '-');
    });
    document.getElementById('dm-search').addEventListener('input', (event) => renderPeople(event.target.value));
    document.getElementById('dm-people').addEventListener('click', (event) => {
      const row = event.target.closest('[data-dm-user]');
      if (row) startDM(row.dataset.dmUser);
    });

    const searchInput = document.getElementById('search-input');
    searchInput.addEventListener('input', () => renderSearchResults(searchInput.value));
    searchInput.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        view.searchIndex = Math.min(view.searchIndex + 1, Math.max(0, view.searchItems.length - 1));
        updateSearchSelection();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        view.searchIndex = Math.max(0, view.searchIndex - 1);
        updateSearchSelection();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        activateSearchItem(view.searchIndex);
      }
    });
    document.getElementById('search-results').addEventListener('click', (event) => {
      const item = event.target.closest('[data-search-index]');
      if (item) activateSearchItem(Number(item.dataset.searchIndex));
    });

    document.addEventListener('click', (event) => {
      if (!els.emojiPopover.hidden && !els.emojiPopover.contains(event.target) && !event.target.closest('[data-action="react-menu"], #emoji-main, #emoji-thread')) {
        els.emojiPopover.hidden = true;
      }
      if (!els.activityPanel.hidden && !els.activityPanel.contains(event.target) && !event.target.closest('#activity-button')) {
        els.activityPanel.hidden = true;
      }
    });
    document.addEventListener('keydown', (event) => {
      const target = event.target;
      const typing = target.matches('input, textarea, select, [contenteditable="true"]');
      if (event.key === 'Escape') {
        closeTopmostOverlay();
      } else if (!typing && event.key === '/') {
        event.preventDefault();
        openSearch();
      } else if (!typing && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        openSearch();
      }
    });
    window.addEventListener('resize', () => { els.emojiPopover.hidden = true; });
    els.threadToggle.addEventListener('click', () => closeThread());
  }

  function bindDropZone(element, target, input) {
    let dragDepth = 0;
    ['dragenter', 'dragover'].forEach((type) => {
      element.addEventListener(type, (event) => {
        event.preventDefault();
        dragDepth += 1;
        element.classList.add('drag-active');
      });
    });
    element.addEventListener('dragleave', (event) => {
      event.preventDefault();
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) element.classList.remove('drag-active');
    });
    element.addEventListener('drop', (event) => {
      event.preventDefault();
      dragDepth = 0;
      element.classList.remove('drag-active');
      if (event.dataTransfer?.files?.length) addFiles(target, event.dataTransfer.files);
    });
  }

  function handleMessageClick(event) {
    const actionEl = event.target.closest('[data-action]');
    if (!actionEl) return;
    if (event.target.closest('a[download]')) return;
    const action = actionEl.dataset.action;
    const messageId = actionEl.dataset.messageId;
    const parentId = actionEl.dataset.parentId || '';
    const fileId = actionEl.dataset.fileId;
    if (action === 'open-thread') openThread(messageId);
    else if (action === 'reply') openThread(messageId);
    else if (action === 'react') toggleReaction(messageId, actionEl.dataset.emoji, parentId);
    else if (action === 'react-menu') {
      showEmojiPicker(actionEl, (emoji) => toggleReaction(messageId, emoji, parentId));
    } else if (action === 'copy-message') {
      const message = findMessage(messageId);
      if (message) copyText(message.body).then((ok) => toast(ok ? 'Message copié.' : 'Impossible de copier le message.', ok ? 'success' : 'error'));
    } else if (action === 'preview-file') openFilePreview(fileId);
  }

  function handleFileContentClick(event) {
    if (event.target.closest('a[download]')) return;
    const el = event.target.closest('[data-action="preview-file"]');
    if (el) openFilePreview(el.dataset.fileId);
  }

  // ── Toasts, chargement ────────────────────────────────────────────────────

  function toast(message, type = 'success') {
    if (!els.toastStack) return;
    const element = document.createElement('div');
    element.className = `toast ${type === 'error' ? 'error' : ''}`;
    element.innerHTML = `<span class="toast-icon">${icon(type === 'error' ? 'x' : type === 'info' ? 'info' : 'check')}</span><span>${escapeHTML(message)}</span>`;
    els.toastStack.appendChild(element);
    window.setTimeout(() => {
      element.classList.add('is-leaving');
      window.setTimeout(() => element.remove(), 200);
    }, type === 'error' ? 4600 : 3200);
  }

  function showLoading() {
    els.messagesList.innerHTML = `<div class="files-empty" style="min-height:240px"><div class="empty-icon">${icon('sparkle')}</div><strong>Ouverture de Bproo Team…</strong><p>Un instant, on prépare votre espace de travail.</p></div>`;
  }
})();
