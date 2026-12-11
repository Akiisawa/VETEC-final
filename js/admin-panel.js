/* ============================================================
   admin-panel.js — Painel Administrativo Oculto (Ctrl + Shift + L)
   - 100% invisivel para visitantes comuns
   - Autenticacao EXCLUSIVA via Firebase Auth (e-mail e senha)
   - Troca de senha diretamente pelo painel
   - Edicao direta de textos com formatacao rica (negrito, italico,
     sublinhado, cores, destaque, tamanho, alinhamento)
   - Troca de imagens + ajuste de angulo (-180 a +180), zoom,
     espelhamento e enquadramento (X/Y) com arrastar na previa
   - Gerenciador completo das galerias de servico
   - Salva no Firebase Realtime Database / Storage com ZERO flash
   ============================================================ */

(function () {
  'use strict';

  const SESSION_KEY = 'vcms_fb_session_v1';
  const PAGES_LIST = [
    { file: 'index.html', label: 'Inicio (Home)' },
    { file: 'servico-usinagem.html', label: 'Usinagem de Precisao' },
    { file: 'servico-caldeiraria.html', label: 'Caldeiraria Industrial' },
    { file: 'servico-montagem.html', label: 'Montagem & Manutencao' },
    { file: 'servico-mecanica.html', label: 'Mecanica Industrial' },
    { file: 'servico-solda.html', label: 'Solda Especializada' },
    { file: 'servico-engenharia.html', label: 'Engenharia & Projetos' },
    { file: 'obrigado.html', label: 'Pagina Obrigado' }
  ];

  const state = {
    session: null,       // { email, localId, idToken, refreshToken, expiresAt }
    editMode: true,
    activeEditable: null,
    textEdits: {},       // cmsId -> { html, align }
    imageEdits: {},      // cmsId -> { src, alt, rotation, scale, flipX, flipY, posX, posY, pendingFile? }
    counterEdits: {},    // cmsId -> targetNumber
    listEdits: {},       // listId -> sanitized clean HTML
    galleryDirty: false,
    galleryPendingFiles: {}, // key -> optimized image obj
    originals: { text: {}, img: {}, counter: {}, list: {} },
    modalEl: null,
    barEl: null,
    hoverBadgeEl: null,
    saving: false
  };

  const ICON_CATALOG = [
    { cls: 'fa-solid fa-certificate', label: 'Certificado' },
    { cls: 'fa-solid fa-medal', label: 'Medalha' },
    { cls: 'fa-solid fa-award', label: 'Premio' },
    { cls: 'fa-solid fa-check', label: 'Check' },
    { cls: 'fa-solid fa-check-circle', label: 'Confirmado' },
    { cls: 'fa-solid fa-shield-halved', label: 'Seguranca' },
    { cls: 'fa-solid fa-helmet-safety', label: 'Capacete' },
    { cls: 'fa-solid fa-hard-hat', label: 'EPI' },
    { cls: 'fa-solid fa-fire', label: 'Solda / Fogo' },
    { cls: 'fa-solid fa-bolt', label: 'Eletrica / Energia' },
    { cls: 'fa-solid fa-gear', label: 'Engrenagem' },
    { cls: 'fa-solid fa-gears', label: 'Mecanica' },
    { cls: 'fa-solid fa-wrench', label: 'Chave' },
    { cls: 'fa-solid fa-screwdriver-wrench', label: 'Ferramentas' },
    { cls: 'fa-solid fa-hammer', label: 'Martelo' },
    { cls: 'fa-solid fa-industry', label: 'Industria' },
    { cls: 'fa-solid fa-building', label: 'Estrutura' },
    { cls: 'fa-solid fa-ruler-combined', label: 'Medicao' },
    { cls: 'fa-solid fa-ruler', label: 'Regua' },
    { cls: 'fa-solid fa-compass-drafting', label: 'Projeto' },
    { cls: 'fa-solid fa-microchip', label: 'CNC / Tech' },
    { cls: 'fa-solid fa-microscope', label: 'Inspecao' },
    { cls: 'fa-solid fa-crosshairs', label: 'Precisao' },
    { cls: 'fa-solid fa-cubes', label: 'Pecas' },
    { cls: 'fa-solid fa-circle-notch', label: 'Torneamento' },
    { cls: 'fa-solid fa-border-all', label: 'Fresamento' },
    { cls: 'fa-solid fa-arrows-left-right', label: 'Tubulacao' },
    { cls: 'fa-solid fa-arrows-spin', label: 'Rotativo' },
    { cls: 'fa-solid fa-droplet', label: 'Tanques' },
    { cls: 'fa-solid fa-flask', label: 'Especiais' },
    { cls: 'fa-solid fa-cut', label: 'Corte' },
    { cls: 'fa-solid fa-calendar-check', label: 'Prazo / Anos' },
    { cls: 'fa-solid fa-diagram-project', label: 'Projetos' },
    { cls: 'fa-solid fa-star', label: 'Destaque' },
    { cls: 'fa-solid fa-clock', label: '24/7 / Tempo' },
    { cls: 'fa-solid fa-truck-fast', label: 'Agilidade' },
    { cls: 'fa-solid fa-users-gear', label: 'Equipe' },
    { cls: 'fa-solid fa-people-group', label: 'Time' },
    { cls: 'fa-solid fa-handshake', label: 'Parceria' },
    { cls: 'fa-solid fa-clipboard-check', label: 'Qualidade' },
    { cls: 'fa-solid fa-file-signature', label: 'Normas' },
    { cls: 'fa-solid fa-file-pen', label: 'Executivo' },
    { cls: 'fa-solid fa-chart-line', label: 'Desempenho' },
    { cls: 'fa-solid fa-chart-simple', label: 'Analise' },
    { cls: 'fa-solid fa-laptop-code', label: 'CAD / CAE' },
    { cls: 'fa-solid fa-map-location-dot', label: 'Campo' },
    { cls: 'fa-solid fa-rotate-left', label: 'Recuperacao' },
    { cls: 'fa-solid fa-temperature-high', label: 'Termografia' }
  ];

  /* ============================================================
     UTILITARIOS
     ============================================================ */
  function getCurrentPageFile() {
    const last = (window.location.pathname || '').split('/').pop();
    if (!last) return 'index.html';
    return last.endsWith('.html') ? last : 'index.html';
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(htmlMsg, type = 'info', duration = 4500) {
    let wrap = document.getElementById('vcms-toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'vcms-toast-wrap';
      document.body.appendChild(wrap);
    }
    const toast = document.createElement('div');
    toast.className = 'vcms-toast vcms-toast--' + type;
    toast.innerHTML = htmlMsg;
    wrap.appendChild(toast);

    setTimeout(() => {
      toast.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      setTimeout(() => toast.remove(), 320);
    }, duration);
  }

  function saveSession() {
    if (state.session) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(state.session));
    } else {
      sessionStorage.removeItem(SESSION_KEY);
    }
  }

  function loadSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  async function getValidIdToken() {
    if (!state.session || !state.session.idToken) {
      throw new Error('Sessao expirada. Faca login novamente.');
    }
    if (Date.now() >= Number(state.session.expiresAt || 0) && state.session.refreshToken) {
      const refreshed = await window.VetecFirebase.refreshIdToken(state.session.refreshToken);
      state.session.idToken = refreshed.idToken;
      state.session.refreshToken = refreshed.refreshToken;
      state.session.expiresAt = refreshed.expiresAt;
      saveSession();
    }
    return state.session.idToken;
  }

  function countPendingChanges() {
    return (
      Object.keys(state.textEdits).length +
      Object.keys(state.imageEdits).length +
      Object.keys(state.counterEdits).length +
      Object.keys(state.listEdits).length +
      (state.galleryDirty ? 1 : 0)
    );
  }

  function updateDirtyUI() {
    if (!state.barEl) return;
    const count = countPendingChanges();
    const pill = state.barEl.querySelector('#vcms-dirty-pill');
    const saveBtn = state.barEl.querySelector('#vcms-save-btn');
    const discardBtn = state.barEl.querySelector('#vcms-discard');

    if (pill) {
      pill.textContent = count === 1 ? '1 alteracao pendente' : `${count} alteracoes pendentes`;
      pill.classList.toggle('visible', count > 0);
    }
    if (saveBtn) {
      saveBtn.disabled = state.saving || count === 0;
      saveBtn.innerHTML = state.saving
        ? '<i class="fa-solid fa-spinner fa-spin"></i> Salvando...'
        : '<i class="fa-solid fa-floppy-disk"></i> Salvar Alteracoes';
    }
    if (discardBtn) discardBtn.disabled = state.saving || count === 0;
  }

  function cleanGalleryEntry(item) {
    const out = {
      src: String(item.src || ''),
      alt: String(item.alt || '')
    };
    if (Number(item.rotation || 0) !== 0) out.rotation = Number(item.rotation);
    if (Number(item.scale || 1) !== 1) out.scale = Number(item.scale);
    if (item.flipX) out.flipX = true;
    if (item.flipY) out.flipY = true;
    if (item.posX !== undefined && Number(item.posX) !== 50) out.posX = Number(item.posX);
    if (item.posY !== undefined && Number(item.posY) !== 50) out.posY = Number(item.posY);
    return out;
  }

  /* ============================================================
     SALVAR ALTERACOES NO FIREBASE (REALTIME DB + STORAGE)
     ============================================================ */
  async function saveAllToFirebase() {
    const FB = window.VetecFirebase;
    if (!FB) return;
    if (countPendingChanges() === 0) {
      showToast('Nenhuma alteracao pendente para salvar.', 'info', 2200);
      return;
    }

    state.saving = true;
    updateDirtyUI();
    showToast('Salvando alteracoes no Firebase...', 'info', 3000);

    try {
      const idToken = await getValidIdToken();
      const pageKey = FB.getPageKey();

      // 1. Pagina (textos, imagens, contadores, listas/cards)
      const hasPageEdits =
        Object.keys(state.textEdits).length > 0 ||
        Object.keys(state.imageEdits).length > 0 ||
        Object.keys(state.counterEdits).length > 0 ||
        Object.keys(state.listEdits).length > 0;

      if (hasPageEdits) {
        const existing = (await FB.dbGet(`cms/pages/${pageKey}`).catch(() => null)) || {};
        const merged = {
          texts: Object.assign({}, existing.texts || {}),
          images: Object.assign({}, existing.images || {}),
          counters: Object.assign({}, existing.counters || {}),
          lists: Object.assign({}, existing.lists || {}),
          updatedAt: Date.now(),
          updatedBy: state.session.email
        };

        // Listas / blocos estruturais (cards, cursos, certificacoes, diferenciais)
        Object.keys(state.listEdits).forEach(listId => {
          merged.lists[listId] = FB.sanitizeListHtml(state.listEdits[listId]);
        });

        // Textos sanitizados
        Object.keys(state.textEdits).forEach(cmsId => {
          const t = state.textEdits[cmsId];
          merged.texts[cmsId] = {
            html: FB.sanitizeRichHtml(t.html),
            align: t.align || ''
          };
        });

        // Imagens (sobe novas fotos se houver)
        for (const cmsId of Object.keys(state.imageEdits)) {
          const edit = Object.assign({}, state.imageEdits[cmsId]);
          let finalSrc = edit.src;

          if (edit.pendingFile) {
            const uploaded = await FB.uploadImageToFirebase(edit.pendingFile, `pages/${pageKey}`, idToken);
            finalSrc = uploaded.url;
            const domImg = document.querySelector(`img[data-cms="${cmsId}"]`);
            if (domImg) domImg.src = finalSrc;
          }

          merged.images[cmsId] = {
            src: finalSrc,
            alt: edit.alt || '',
            rotation: Number(edit.rotation || 0),
            scale: Number(edit.scale || 1),
            flipX: Boolean(edit.flipX),
            flipY: Boolean(edit.flipY),
            posX: edit.posX !== undefined ? Number(edit.posX) : 50,
            posY: edit.posY !== undefined ? Number(edit.posY) : 50
          };
        }

        // Contadores
        Object.keys(state.counterEdits).forEach(cmsId => {
          merged.counters[cmsId] = String(state.counterEdits[cmsId]).replace(/[^\d]/g, '');
        });

        await FB.dbWrite(`cms/pages/${pageKey}`, merged, idToken, 'PUT');
        FB.writeCache('page_' + pageKey, merged);
      }

      // 2. Galeria (se modificada)
      if (state.galleryDirty && window.VetecGaleria) {
        const galeriaId = document.body.dataset.galeria;
        if (galeriaId) {
          const current = JSON.parse(JSON.stringify(window.VetecGaleria.getCurrent()));

          for (const item of current) {
            if (item._pendingKey && state.galleryPendingFiles[item._pendingKey]) {
              const pf = state.galleryPendingFiles[item._pendingKey];
              const uploaded = await FB.uploadImageToFirebase(pf, `galerias/${galeriaId}`, idToken);
              item.src = uploaded.url;
              delete item._pendingKey;
              delete item._previewSrc;
            }
          }

          const cleanList = current.map(cleanGalleryEntry);
          await FB.dbWrite(`cms/galleries/${galeriaId}`, cleanList, idToken, 'PUT');
          FB.writeCache('gallery_' + galeriaId, cleanList);
          window.VETEC_FIREBASE_GALLERY = window.VETEC_FIREBASE_GALLERY || {};
          window.VETEC_FIREBASE_GALLERY[galeriaId] = cleanList;
          window.VetecGaleria.render(galeriaId, cleanList);
        }
      }

      // Limpa pendencias
      state.textEdits = {};
      state.imageEdits = {};
      state.counterEdits = {};
      state.listEdits = {};
      state.galleryDirty = false;
      state.galleryPendingFiles = {};
      document.querySelectorAll('.vcms-dirty').forEach(el => el.classList.remove('vcms-dirty'));
      snapshotOriginals();

      showToast(
        '<strong>Alteracoes salvas com sucesso!</strong><br>O site ja esta atualizado em tempo real para todos os visitantes.',
        'success',
        5500
      );
    } catch (err) {
      console.error('[VetecCMS Save]', err);
      let msg = err.message || 'Erro desconhecido ao salvar.';
      if (/permission denied/i.test(msg)) {
        msg = 'Permissao negada no Firebase Realtime Database. Configure as Regras de Seguranca no Firebase Console para liberar escrita ao usuario admin@vetecind.com.';
      }
      showToast('<strong>Erro ao salvar:</strong> ' + escapeHtml(msg), 'error', 8000);
    } finally {
      state.saving = false;
      updateDirtyUI();
    }
  }

  /* ============================================================
     SNAPSHOT & LEITURA DE AJUSTES DE IMAGEM
     ============================================================ */
  function readImageStateFromElement(imgEl) {
    const s = imgEl.style;
    const rot = parseFloat(s.getPropertyValue('--cms-rotate')) || 0;
    const scale = parseFloat(s.getPropertyValue('--cms-scale')) || 1;
    const flipXVal = parseFloat(s.getPropertyValue('--cms-flip-x'));
    const flipYVal = parseFloat(s.getPropertyValue('--cms-flip-y'));
    const posX = parseFloat(s.getPropertyValue('--cms-pos-x'));
    const posY = parseFloat(s.getPropertyValue('--cms-pos-y'));

    return {
      src: imgEl.getAttribute('src') || '',
      alt: imgEl.getAttribute('alt') || '',
      rotation: rot,
      scale: scale,
      flipX: flipXVal === -1,
      flipY: flipYVal === -1,
      posX: isNaN(posX) ? 50 : posX,
      posY: isNaN(posY) ? 50 : posY
    };
  }

  function serializeListContainer(container) {
    const clone = container.cloneNode(true);
    clone.querySelectorAll('.vcms-ui-only, .vcms-item-controls, .vcms-subitem-controls, .vcms-add-btn, .vcms-add-subitem-btn')
      .forEach(el => el.remove());

    clone.querySelectorAll('*').forEach(el => {
      el.removeAttribute('contenteditable');
      el.removeAttribute('spellcheck');
      el.removeAttribute('title');
      if (el.classList) {
        Array.from(el.classList).forEach(cls => {
          if (cls.startsWith('vcms-')) el.classList.remove(cls);
        });
        if (el.classList.length === 0) el.removeAttribute('class');
      }
    });

    return window.VetecFirebase.sanitizeListHtml(clone.innerHTML);
  }

  function recordListEdit(listEl) {
    if (!listEl) return;
    const listId = listEl.getAttribute('data-cms-list');
    if (!listId) return;
    state.listEdits[listId] = serializeListContainer(listEl);
    listEl.classList.add('vcms-dirty');
    updateDirtyUI();
  }

  function snapshotOriginals() {
    state.originals = { text: {}, img: {}, counter: {}, list: {} };

    document.querySelectorAll('[data-cms-list]').forEach(listEl => {
      const listId = listEl.getAttribute('data-cms-list');
      if (listId) {
        state.originals.list[listId] = serializeListContainer(listEl);
      }
    });

    document.querySelectorAll('[data-cms]').forEach(el => {
      const id = el.getAttribute('data-cms');
      if (el.tagName === 'IMG') {
        state.originals.img[id] = readImageStateFromElement(el);
      } else if (el.classList.contains('counter')) {
        state.originals.counter[id] = el.getAttribute('data-target') || el.textContent.trim();
      } else if (!el.closest('[data-cms-list]')) {
        state.originals.text[id] = {
          html: el.innerHTML,
          align: el.style.textAlign || ''
        };
      }
    });
  }

  function discardAllChanges() {
    if (countPendingChanges() === 0) return;
    if (!confirm('Descartar todas as alteracoes nao salvas desta pagina?')) return;

    Object.keys(state.listEdits).forEach(listId => {
      const listEl = document.querySelector(`[data-cms-list="${listId}"]`);
      const orig = state.originals.list[listId];
      if (listEl && orig !== undefined) {
        listEl.innerHTML = orig;
        listEl.classList.remove('vcms-dirty');
      }
    });

    Object.keys(state.textEdits).forEach(id => {
      const el = document.querySelector(`[data-cms="${id}"]`);
      const orig = state.originals.text[id];
      if (el && orig) {
        el.innerHTML = orig.html;
        el.style.textAlign = orig.align || '';
        el.classList.remove('vcms-dirty');
      }
    });

    Object.keys(state.imageEdits).forEach(id => {
      const el = document.querySelector(`img[data-cms="${id}"]`);
      const orig = state.originals.img[id];
      if (el && orig && window.VetecFirebase) {
        window.VetecFirebase.applyImageEditToEl(el, orig);
        el.classList.remove('vcms-dirty');
      }
    });

    Object.keys(state.counterEdits).forEach(id => {
      const el = document.querySelector(`[data-cms="${id}"]`);
      const orig = state.originals.counter[id];
      if (el && orig !== undefined) {
        el.setAttribute('data-target', orig);
        el.textContent = orig;
        el.classList.remove('vcms-dirty');
      }
    });

    if (state.galleryDirty && window.VetecGaleria) {
      window.VetecGaleria.reload();
    }

    state.textEdits = {};
    state.imageEdits = {};
    state.counterEdits = {};
    state.listEdits = {};
    state.galleryDirty = false;
    state.galleryPendingFiles = {};
    if (state.editMode) setEditMode(true);
    updateDirtyUI();
    showToast('Alteracoes descartadas.', 'info', 2500);
  }

  /* ============================================================
     MODO EDICAO (TEXTOS + IMAGENS + LISTAS/CARDS/ICONES)
     ============================================================ */
  function clearEditableListDecorations() {
    document.querySelectorAll('.vcms-ui-only, .vcms-item-controls, .vcms-subitem-controls, .vcms-add-btn, .vcms-add-subitem-btn')
      .forEach(el => el.remove());
    document.querySelectorAll('.vcms-list-item, .vcms-sub-item, .vcms-editable-icon')
      .forEach(el => {
        el.classList.remove('vcms-list-item', 'vcms-sub-item', 'vcms-editable-icon');
      });
  }

  function findItemIconInfo(itemEl) {
    // 1. Wrapper de icone (cards: .curso-icon, .icon, .metrica-icon)
    const wrapper = itemEl.querySelector(':scope > .curso-icon, :scope > .icon, :scope > .metrica-icon');
    if (wrapper) {
      const iEl = wrapper.querySelector('i');
      return {
        type: 'wrapper',
        wrapperClass: wrapper.className.split(/\s+/).find(c => ['curso-icon', 'icon', 'metrica-icon'].includes(c)) || 'icon',
        wrapperEl: wrapper,
        iconEl: iEl,
        currentClass: iEl ? iEl.className.replace(/\bvcms-[^\s]+/g, '').trim() : ''
      };
    }

    // 2. Icone direto filho (ex: .certificado-item > i, .cert-placeholder > i, .check-list > li > i, .differentials-list > li > i)
    const directIcon = itemEl.querySelector(':scope > i');
    if (directIcon) {
      return {
        type: 'direct',
        wrapperEl: null,
        iconEl: directIcon,
        currentClass: directIcon.className.replace(/\bvcms-[^\s]+/g, '').trim()
      };
    }

    // 3. Item sem icone atualmente — determina o tipo padrao caso usuario queira adicionar um de volta
    if (itemEl.classList.contains('treinamento-curso')) {
      return { type: 'wrapper', wrapperClass: 'curso-icon', wrapperEl: null, iconEl: null, currentClass: '' };
    }
    if (itemEl.classList.contains('capability-item') || itemEl.classList.contains('processo-item') || itemEl.classList.contains('equipamento-item')) {
      return { type: 'wrapper', wrapperClass: 'icon', wrapperEl: null, iconEl: null, currentClass: '' };
    }
    if (itemEl.classList.contains('metrica-item')) {
      return { type: 'wrapper', wrapperClass: 'metrica-icon', wrapperEl: null, iconEl: null, currentClass: '' };
    }
    return { type: 'direct', wrapperEl: null, iconEl: null, currentClass: '' };
  }

  function openIconEditorModal(itemEl, listEl) {
    const info = findItemIconInfo(itemEl);

    function renderIconOptions(filter) {
      const q = String(filter || '').trim().toLowerCase();
      const filtered = ICON_CATALOG.filter(ic =>
        !q || ic.label.toLowerCase().includes(q) || ic.cls.toLowerCase().includes(q)
      );
      if (filtered.length === 0) {
        return '<p style="grid-column:1/-1;text-align:center;color:#94a3b8;font-size:12px;">Nenhum icone encontrado.</p>';
      }
      return filtered.map(ic => `
        <button type="button" class="vcms-icon-opt ${info.currentClass === ic.cls ? 'active' : ''}" data-icon-cls="${escapeHtml(ic.cls)}">
          <i class="${escapeHtml(ic.cls)}"></i>
          <span>${escapeHtml(ic.label)}</span>
        </button>
      `).join('');
    }

    const body = `
      <div class="vcms-field">
        <label for="vcms-icon-search">Buscar icone (ou clique em "Apagar icone" abaixo)</label>
        <input type="text" class="vcms-input" id="vcms-icon-search" placeholder="Ex: solda, certificado, capacete, engrenagem...">
      </div>
      <div class="vcms-icon-grid" id="vcms-icon-grid">${renderIconOptions('')}</div>
    `;

    const footer = `
      <button type="button" class="vcms-btn vcms-btn--danger" id="vcms-icon-remove" style="margin-right:auto;">
        <i class="fa-solid fa-trash"></i> Apagar icone
      </button>
      <button type="button" class="vcms-btn" id="vcms-icon-close">Fechar</button>
    `;

    const modal = openModal('<i class="fa-solid fa-icons"></i> Trocar ou Apagar Icone', body, footer);
    const grid = modal.querySelector('#vcms-icon-grid');
    const search = modal.querySelector('#vcms-icon-search');

    function applyIcon(newClass) {
      const current = findItemIconInfo(itemEl);
      if (!newClass) {
        // Remover icone completamente
        if (current.wrapperEl) current.wrapperEl.remove();
        else if (current.iconEl) current.iconEl.remove();
      } else {
        if (current.type === 'wrapper') {
          let wrap = current.wrapperEl;
          if (!wrap) {
            wrap = document.createElement('div');
            wrap.className = current.wrapperClass;
            itemEl.insertBefore(wrap, itemEl.firstChild);
          }
          wrap.innerHTML = `<i class="${newClass}"></i>`;
        } else {
          let iEl = current.iconEl;
          if (!iEl) {
            iEl = document.createElement('i');
            itemEl.insertBefore(iEl, itemEl.firstChild);
            // Garante espaco apos o icone se texto vier direto
            if (iEl.nextSibling && iEl.nextSibling.nodeType === 3 && !iEl.nextSibling.textContent.startsWith(' ')) {
              iEl.nextSibling.textContent = ' ' + iEl.nextSibling.textContent;
            }
          }
          iEl.className = newClass;
        }
      }
      recordListEdit(listEl);
      decorateEditableLists();
      closeModal();
      showToast(newClass ? 'Icone atualizado!' : 'Icone apagado! Clique em Salvar Alteracoes.', 'success', 2600);
    }

    function bindOptions() {
      grid.querySelectorAll('[data-icon-cls]').forEach(btn => {
        btn.addEventListener('click', () => applyIcon(btn.dataset.iconCls));
      });
    }

    bindOptions();
    search.addEventListener('input', () => {
      grid.innerHTML = renderIconOptions(search.value);
      bindOptions();
    });

    modal.querySelector('#vcms-icon-remove').addEventListener('click', () => applyIcon(''));
    modal.querySelector('#vcms-icon-close').addEventListener('click', closeModal);
  }

  function createNewListItem(listEl) {
    const uid = 'cms_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5);
    const cls = listEl.className || '';
    const wrapper = document.createElement('div');

    if (cls.includes('treinamento-cursos')) {
      wrapper.innerHTML = `
        <div class="treinamento-curso">
          <div class="curso-icon"><i class="fa-solid fa-certificate"></i></div>
          <h4 data-cms="${uid}-t">Novo Treinamento</h4>
          <ul>
            <li data-cms="${uid}-i1">Novo item do treinamento</li>
          </ul>
        </div>`;
    } else if (cls.includes('certificados-grid')) {
      wrapper.innerHTML = `
        <div class="certificado-item">
          <i class="fa-solid fa-certificate"></i>
          <span data-cms="${uid}">Nova Certificacao</span>
        </div>`;
    } else if (cls.includes('certificados')) {
      wrapper.innerHTML = `
        <span class="cert-placeholder" data-cms="${uid}"><i class="fa-solid fa-certificate"></i> Nova Norma</span>`;
    } else if (cls.includes('check-list')) {
      wrapper.innerHTML = `
        <li data-cms="${uid}"><i class="fa-solid fa-check"></i> Novo destaque da empresa</li>`;
    } else if (cls.includes('metricas-grid')) {
      wrapper.innerHTML = `
        <div class="metrica-item">
          <div class="metrica-icon"><i class="fa-solid fa-star"></i></div>
          <div class="metrica-valor"><span class="counter" data-target="100" data-cms="${uid}-c">100</span><span class="metrica-sufixo">+</span></div>
          <p data-cms="${uid}-l">Nova Metrica</p>
        </div>`;
    } else if (cls.includes('capabilities-grid')) {
      wrapper.innerHTML = `
        <div class="capability-item" style="opacity:1;transform:none;">
          <div class="icon"><i class="fa-solid fa-gears"></i></div>
          <h4 data-cms="${uid}-t">Nova Capacidade</h4>
          <p data-cms="${uid}-p">Descreva esta capacidade tecnica aqui.</p>
        </div>`;
    } else if (cls.includes('processos-grid')) {
      wrapper.innerHTML = `
        <div class="processo-item" style="opacity:1;transform:none;">
          <div class="icon"><i class="fa-solid fa-fire"></i></div>
          <h4 data-cms="${uid}-t">Novo Processo</h4>
          <p data-cms="${uid}-p">Descreva este processo industrial aqui.</p>
          <span class="processo-tag" data-cms="${uid}-tag">Especialidade</span>
        </div>`;
    } else if (cls.includes('equipamentos-grid')) {
      wrapper.innerHTML = `
        <div class="equipamento-item" style="opacity:1;transform:none;">
          <div class="icon"><i class="fa-solid fa-industry"></i></div>
          <h4 data-cms="${uid}-t">Novo Equipamento</h4>
          <p data-cms="${uid}-p">Descreva o equipamento e sua capacidade.</p>
        </div>`;
    } else if (cls.includes('differentials-list')) {
      wrapper.innerHTML = `
        <li style="opacity:1;transform:none;">
          <i class="fa-solid fa-check-circle"></i>
          <span data-cms="${uid}">Novo diferencial da Vetec</span>
        </li>`;
    } else {
      return null;
    }

    return wrapper.firstElementChild;
  }

  function assignFreshCmsIds(rootEl) {
    const prefix = 'cms_' + Date.now().toString(36) + '_';
    let idx = 0;
    if (rootEl.hasAttribute && rootEl.hasAttribute('data-cms')) {
      rootEl.setAttribute('data-cms', prefix + (++idx));
    }
    rootEl.querySelectorAll('[data-cms]').forEach(el => {
      el.setAttribute('data-cms', prefix + (++idx));
    });
  }

  function makeSubItemControls(li, ul, listEl) {
    li.classList.add('vcms-sub-item');
    const bar = document.createElement('span');
    bar.className = 'vcms-subitem-controls vcms-ui-only';
    bar.setAttribute('contenteditable', 'false');
    bar.innerHTML = `
      <button type="button" class="vcms-mini-btn" data-act="up" title="Mover para cima"><i class="fa-solid fa-arrow-up"></i></button>
      <button type="button" class="vcms-mini-btn" data-act="down" title="Mover para baixo"><i class="fa-solid fa-arrow-down"></i></button>
      <button type="button" class="vcms-mini-btn vcms-mini-btn--danger" data-act="del" title="Apagar este item"><i class="fa-solid fa-xmark"></i></button>
    `;

    bar.addEventListener('mousedown', e => e.preventDefault());
    bar.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      const btn = e.target.closest('button');
      if (!btn) return;
      const act = btn.dataset.act;
      const siblings = Array.from(ul.children).filter(c => c.tagName === 'LI');
      const idx = siblings.indexOf(li);

      if (act === 'up' && idx > 0) {
        ul.insertBefore(li, siblings[idx - 1]);
      } else if (act === 'down' && idx < siblings.length - 1) {
        ul.insertBefore(siblings[idx + 1], li);
      } else if (act === 'del') {
        li.remove();
      } else {
        return;
      }
      recordListEdit(listEl);
    });

    li.appendChild(bar);
  }

  function decorateEditableLists() {
    clearEditableListDecorations();
    if (!state.session || !state.editMode) return;

    document.querySelectorAll('[data-cms-list]').forEach(listEl => {
      const items = Array.from(listEl.children).filter(c => !c.classList.contains('vcms-ui-only'));

      items.forEach(itemEl => {
        itemEl.classList.add('vcms-list-item');

        // Habilita contenteditable nos textos internos (inclusive recem-criados)
        if (itemEl.hasAttribute('data-cms') && itemEl.tagName !== 'IMG' && !itemEl.classList.contains('counter')) {
          itemEl.setAttribute('contenteditable', 'true');
          itemEl.setAttribute('spellcheck', 'true');
        }
        itemEl.querySelectorAll('[data-cms]').forEach(el => {
          if (el.tagName !== 'IMG' && !el.classList.contains('counter')) {
            el.setAttribute('contenteditable', 'true');
            el.setAttribute('spellcheck', 'true');
          }
        });

        // Marca o icone clicavel diretamente
        const iconInfo = findItemIconInfo(itemEl);
        const clickTarget = iconInfo.wrapperEl || iconInfo.iconEl;
        if (clickTarget) {
          clickTarget.classList.add('vcms-editable-icon');
          clickTarget.setAttribute('title', 'Clique para trocar ou apagar este icone');
          clickTarget.setAttribute('contenteditable', 'false');
        }

        // Sub-itens dentro de cards de curso (.treinamento-curso > ul)
        const subUl = itemEl.classList.contains('treinamento-curso') ? itemEl.querySelector(':scope > ul') : null;
        if (subUl) {
          Array.from(subUl.children).filter(c => c.tagName === 'LI').forEach(li => {
            if (!li.hasAttribute('data-cms')) {
              li.setAttribute('data-cms', 'cms_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5));
            }
            li.setAttribute('contenteditable', 'true');
            li.setAttribute('spellcheck', 'true');
            makeSubItemControls(li, subUl, listEl);
          });

          const addSubBtn = document.createElement('button');
          addSubBtn.type = 'button';
          addSubBtn.className = 'vcms-add-btn vcms-add-subitem-btn vcms-ui-only';
          addSubBtn.setAttribute('contenteditable', 'false');
          addSubBtn.innerHTML = '<i class="fa-solid fa-plus"></i> Adicionar item';
          addSubBtn.addEventListener('click', e => {
            e.preventDefault();
            e.stopPropagation();
            const newLi = document.createElement('li');
            newLi.setAttribute('data-cms', 'cms_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5));
            newLi.textContent = 'Novo item';
            subUl.appendChild(newLi);
            recordListEdit(listEl);
            decorateEditableLists();
            newLi.focus();
          });
          itemEl.appendChild(addSubBtn);
        }

        // Barra de acoes do card/item (mover, icone, duplicar, apagar)
        const ctrl = document.createElement('span');
        ctrl.className = 'vcms-item-controls vcms-ui-only';
        ctrl.setAttribute('contenteditable', 'false');
        ctrl.innerHTML = `
          <button type="button" class="vcms-mini-btn" data-act="prev" title="Mover para tras"><i class="fa-solid fa-chevron-left"></i></button>
          <button type="button" class="vcms-mini-btn" data-act="next" title="Mover para frente"><i class="fa-solid fa-chevron-right"></i></button>
          <button type="button" class="vcms-mini-btn" data-act="icon" title="Trocar ou apagar icone"><i class="fa-solid fa-icons"></i></button>
          <button type="button" class="vcms-mini-btn" data-act="dup" title="Duplicar bloco"><i class="fa-regular fa-clone"></i></button>
          <button type="button" class="vcms-mini-btn vcms-mini-btn--danger" data-act="del" title="Apagar bloco inteiro"><i class="fa-solid fa-trash"></i></button>
        `;

        ctrl.addEventListener('mousedown', e => e.preventDefault());
        ctrl.addEventListener('click', e => {
          e.preventDefault();
          e.stopPropagation();
          const btn = e.target.closest('button');
          if (!btn) return;
          const act = btn.dataset.act;
          const curItems = Array.from(listEl.children).filter(c => !c.classList.contains('vcms-ui-only'));
          const idx = curItems.indexOf(itemEl);

          if (act === 'prev' && idx > 0) {
            listEl.insertBefore(itemEl, curItems[idx - 1]);
            recordListEdit(listEl);
          } else if (act === 'next' && idx < curItems.length - 1) {
            listEl.insertBefore(curItems[idx + 1], itemEl);
            recordListEdit(listEl);
          } else if (act === 'icon') {
            openIconEditorModal(itemEl, listEl);
          } else if (act === 'dup') {
            // Clona limpo sem controles internos
            const cleanClone = itemEl.cloneNode(true);
            cleanClone.querySelectorAll('.vcms-ui-only, .vcms-item-controls, .vcms-subitem-controls, .vcms-add-btn, .vcms-add-subitem-btn')
              .forEach(x => x.remove());
            assignFreshCmsIds(cleanClone);
            listEl.insertBefore(cleanClone, itemEl.nextSibling);
            recordListEdit(listEl);
            decorateEditableLists();
            showToast('Bloco duplicado!', 'success', 2000);
          } else if (act === 'del') {
            itemEl.remove();
            recordListEdit(listEl);
            decorateEditableLists();
            showToast('Bloco apagado! Clique em <strong>Salvar Alteracoes</strong> para confirmar.', 'info', 2800);
          }
        });

        itemEl.appendChild(ctrl);
      });

      // Botao "+ Adicionar novo" ao final do container
      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'vcms-add-btn vcms-ui-only';
      addBtn.setAttribute('contenteditable', 'false');
      addBtn.innerHTML = '<i class="fa-solid fa-plus"></i> Adicionar novo';
      addBtn.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        const created = createNewListItem(listEl);
        if (!created) return;
        listEl.insertBefore(created, addBtn);
        recordListEdit(listEl);
        decorateEditableLists();
        const firstTxt = created.hasAttribute('data-cms') ? created : created.querySelector('[data-cms]');
        if (firstTxt) firstTxt.focus();
        showToast('Novo bloco adicionado! Edite o texto e clique em <strong>Salvar Alteracoes</strong>.', 'success', 2800);
      });
      listEl.appendChild(addBtn);
    });
  }

  function setEditMode(enabled) {
    state.editMode = enabled;
    document.body.classList.toggle('vcms-edit-mode', enabled);

    document.querySelectorAll('[data-cms]').forEach(el => {
      if (el.tagName === 'IMG' || el.classList.contains('counter')) return;
      if (enabled) {
        el.setAttribute('contenteditable', 'true');
        el.setAttribute('spellcheck', 'true');
      } else {
        el.removeAttribute('contenteditable');
        el.removeAttribute('spellcheck');
      }
    });

    if (enabled) {
      decorateEditableLists();
    } else {
      clearEditableListDecorations();
    }

    if (state.barEl) {
      const btn = state.barEl.querySelector('#vcms-toggle-mode');
      const fmtRow = state.barEl.querySelector('.vcms-bar-row--format');
      if (btn) {
        btn.classList.toggle('vcms-btn--active', enabled);
        btn.innerHTML = enabled
          ? '<i class="fa-solid fa-pen-to-square"></i> Modo Edicao'
          : '<i class="fa-solid fa-arrow-pointer"></i> Modo Navegacao';
      }
      if (fmtRow) fmtRow.style.display = enabled ? 'flex' : 'none';
    }
  }

  function recordTextEdit(el) {
    const parentList = el.closest('[data-cms-list]');
    if (parentList) {
      el.classList.add('vcms-dirty');
      recordListEdit(parentList);
      return;
    }

    const id = el.getAttribute('data-cms');
    if (!id) return;
    state.textEdits[id] = {
      html: el.innerHTML,
      align: el.style.textAlign || ''
    };
    el.classList.add('vcms-dirty');
    updateDirtyUI();
  }

  function applyRichCommand(cmd, value) {
    if (!state.activeEditable) {
      showToast('Clique primeiro em um texto da pagina para formatar.', 'info', 2200);
      return;
    }
    state.activeEditable.focus();

    if (cmd === 'align') {
      state.activeEditable.style.textAlign = value === 'default' ? '' : value;
      recordTextEdit(state.activeEditable);
      return;
    }

    if (cmd === 'fontSizeDelta') {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
        showToast('Selecione um trecho do texto para alterar o tamanho.', 'info', 2400);
        return;
      }
      const range = sel.getRangeAt(0);
      const span = document.createElement('span');
      if (value === 'up') span.style.fontSize = '1.2em';
      else if (value === 'down') span.style.fontSize = '0.85em';
      else span.style.fontSize = '1em';
      try {
        range.surroundContents(span);
      } catch (e) {
        document.execCommand('insertHTML', false, `<span style="font-size:${span.style.fontSize}">${sel.toString()}</span>`);
      }
      recordTextEdit(state.activeEditable);
      return;
    }

    if (cmd === 'hiliteColor' && value === 'transparent') {
      document.execCommand('hiliteColor', false, 'transparent');
      recordTextEdit(state.activeEditable);
      return;
    }

    try {
      document.execCommand('styleWithCSS', false, cmd === 'foreColor' || cmd === 'hiliteColor');
    } catch (e) { /* ignore */ }

    document.execCommand(cmd, false, value || null);
    recordTextEdit(state.activeEditable);
  }

  function bindPageEditingEvents() {
    if (document.body.dataset.vcmsEventsBound) return;
    document.body.dataset.vcmsEventsBound = 'true';

    const badge = document.createElement('div');
    badge.className = 'vcms-img-hover-badge';
    badge.innerHTML = '<i class="fa-solid fa-image"></i> Clique para trocar ou girar';
    document.body.appendChild(badge);
    state.hoverBadgeEl = badge;

    document.addEventListener('mousemove', e => {
      if (!state.session || !state.editMode || state.modalEl) {
        badge.style.display = 'none';
        return;
      }
      const img = e.target && e.target.closest ? e.target.closest('img[data-cms]') : null;
      if (img) {
        badge.style.display = 'inline-flex';
        badge.style.left = Math.min(e.clientX + 14, window.innerWidth - 230) + 'px';
        badge.style.top = Math.min(e.clientY + 14, window.innerHeight - 44) + 'px';
      } else {
        badge.style.display = 'none';
      }
    });

    document.addEventListener('click', e => {
      if (!state.session || !state.editMode) return;
      if (e.target.closest('#vcms-bar') || e.target.closest('.vcms-backdrop') || e.target.closest('.vcms-ui-only')) return;

      // Clique direto em um icone editavel (trocar ou apagar icone)
      const editableIcon = e.target.closest('.vcms-editable-icon');
      if (editableIcon) {
        const itemEl = editableIcon.closest('.vcms-list-item');
        const listEl = editableIcon.closest('[data-cms-list]');
        if (itemEl && listEl) {
          e.preventDefault();
          e.stopPropagation();
          openIconEditorModal(itemEl, listEl);
          return;
        }
      }

      const img = e.target.closest('img[data-cms]');
      if (img) {
        e.preventDefault();
        e.stopPropagation();
        openImageEditorForCms(img.getAttribute('data-cms'));
        return;
      }

      const counter = e.target.closest('.counter[data-cms]');
      if (counter) {
        e.preventDefault();
        e.stopPropagation();
        const cur = counter.getAttribute('data-target') || counter.textContent.trim();
        const next = prompt('Digite o novo numero desta metrica:', cur);
        if (next !== null) {
          const digits = next.replace(/[^\d]/g, '');
          if (digits) {
            counter.setAttribute('data-target', digits);
            counter.textContent = digits;
            counter.classList.add('vcms-dirty');
            const parentList = counter.closest('[data-cms-list]');
            if (parentList) {
              recordListEdit(parentList);
            } else {
              state.counterEdits[counter.getAttribute('data-cms')] = digits;
              updateDirtyUI();
            }
          }
        }
        return;
      }

      const editable = e.target.closest('[data-cms]:not(img)');
      if (editable) {
        const parentLink = editable.closest('a');
        if (parentLink) e.preventDefault();
        state.activeEditable = editable;
        return;
      }

      const cardMedia = e.target.closest('.servico-card-media, .servico-featured-bg, .treinamento-img');
      if (cardMedia) {
        const innerImg = cardMedia.querySelector('img[data-cms]');
        if (innerImg) {
          e.preventDefault();
          e.stopPropagation();
          openImageEditorForCms(innerImg.getAttribute('data-cms'));
        }
      }
    }, true);

    document.addEventListener('focusin', e => {
      if (!state.session || !state.editMode) return;
      const el = e.target.closest && e.target.closest('[data-cms]:not(img)');
      if (el && !el.classList.contains('counter')) {
        state.activeEditable = el;
      }
    });

    document.addEventListener('input', e => {
      if (!state.session || !state.editMode) return;
      const el = e.target.closest && e.target.closest('[data-cms]:not(img)');
      if (el && !el.classList.contains('counter')) {
        recordTextEdit(el);
      }
    });
  }

  /* ============================================================
     BARRA ADMINISTRATIVA SUPERIOR
     ============================================================ */
  function renderAdminBar() {
    if (state.barEl) state.barEl.remove();
    const sess = state.session;
    if (!sess) return;

    const currentFile = getCurrentPageFile();
    const hasGallery = Boolean(document.body.dataset.galeria);

    const pageOptions = PAGES_LIST.map(p =>
      `<option value="${p.file}" ${p.file === currentFile ? 'selected' : ''}>${p.label}</option>`
    ).join('');

    const bar = document.createElement('div');
    bar.id = 'vcms-bar';
    bar.innerHTML = `
      <div class="vcms-bar-row">
        <div class="vcms-group">
          <div class="vcms-brand">
            <span class="vcms-brand-dot"></span>
            VETEC ADMIN
          </div>
          <div class="vcms-user-pill" title="Conectado via Firebase Auth">
            <i class="fa-solid fa-user-shield" style="margin-left:6px;color:#60a5fa;"></i>
            <span>${escapeHtml(sess.email)}</span>
          </div>
          <select class="vcms-select" id="vcms-page-select" title="Trocar de pagina">
            ${pageOptions}
          </select>
          <button type="button" class="vcms-btn vcms-btn--active" id="vcms-toggle-mode">
            <i class="fa-solid fa-pen-to-square"></i> Modo Edicao
          </button>
          <button type="button" class="vcms-btn" id="vcms-all-images-btn" title="Ver e editar todas as imagens desta pagina (incluindo Hero e carrossel)">
            <i class="fa-solid fa-images"></i> Imagens
          </button>
          ${hasGallery ? `
            <button type="button" class="vcms-btn" id="vcms-gallery-btn">
              <i class="fa-solid fa-photo-film"></i> Gerenciar Galeria
            </button>
          ` : ''}
        </div>

        <div class="vcms-group">
          <span class="vcms-dirty-pill" id="vcms-dirty-pill">0 alteracoes</span>
          <button type="button" class="vcms-btn vcms-btn--success" id="vcms-save-btn" disabled title="Salvar alteracoes no Firebase (Ctrl+S)">
            <i class="fa-solid fa-floppy-disk"></i> Salvar Alteracoes
          </button>
          <button type="button" class="vcms-btn" id="vcms-discard" disabled title="Descartar alteracoes desta pagina">
            <i class="fa-solid fa-rotate-left"></i>
          </button>
          <button type="button" class="vcms-btn" id="vcms-password-btn" title="Alterar senha de administrador">
            <i class="fa-solid fa-key"></i> Trocar Senha
          </button>
          <button type="button" class="vcms-btn vcms-btn--danger" id="vcms-logout-btn" title="Sair do painel">
            <i class="fa-solid fa-right-from-bracket"></i> Sair
          </button>
        </div>
      </div>

      <div class="vcms-bar-row vcms-bar-row--format">
        <button type="button" class="vcms-fmt-btn" data-cmd="bold" title="Negrito (Ctrl+B)"><b>B</b></button>
        <button type="button" class="vcms-fmt-btn" data-cmd="italic" title="Italico (Ctrl+I)"><i>I</i></button>
        <button type="button" class="vcms-fmt-btn" data-cmd="underline" title="Sublinhado (Ctrl+U)"><u>U</u></button>
        <button type="button" class="vcms-fmt-btn" data-cmd="strikeThrough" title="Tachado"><s>S</s></button>
        <span class="vcms-fmt-sep"></span>

        <button type="button" class="vcms-swatch" style="background:#2563eb;" data-color="#2563eb" title="Azul Vetec"></button>
        <button type="button" class="vcms-swatch" style="background:#93c5fd;" data-color="#93c5fd" title="Azul Claro"></button>
        <button type="button" class="vcms-swatch" style="background:#0d1b2a;" data-color="#0d1b2a" title="Marinho Escuro"></button>
        <button type="button" class="vcms-swatch" style="background:#ffffff;" data-color="#ffffff" title="Branco"></button>
        <button type="button" class="vcms-swatch" style="background:#64748b;" data-color="#64748b" title="Cinza"></button>
        <button type="button" class="vcms-swatch" style="background:#f59e0b;" data-color="#f59e0b" title="Amarelo Destaque"></button>
        <input type="color" class="vcms-color-picker" id="vcms-custom-color" value="#2563eb" title="Escolher cor livre do texto">
        <span class="vcms-fmt-sep"></span>

        <button type="button" class="vcms-fmt-btn" data-hilite="rgba(37,99,235,0.22)" title="Marca-texto azul"><i class="fa-solid fa-highlighter" style="color:#60a5fa;"></i></button>
        <button type="button" class="vcms-fmt-btn" data-hilite="rgba(250,204,21,0.35)" title="Marca-texto amarelo"><i class="fa-solid fa-highlighter" style="color:#facc15;"></i></button>
        <button type="button" class="vcms-fmt-btn" data-hilite="transparent" title="Remover marca-texto"><i class="fa-solid fa-eraser"></i></button>
        <span class="vcms-fmt-sep"></span>

        <button type="button" class="vcms-fmt-btn" data-size="down" title="Diminuir fonte">A-</button>
        <button type="button" class="vcms-fmt-btn" data-size="normal" title="Fonte padrao">A</button>
        <button type="button" class="vcms-fmt-btn" data-size="up" title="Aumentar fonte">A+</button>
        <span class="vcms-fmt-sep"></span>

        <button type="button" class="vcms-fmt-btn" data-align="left" title="Alinhar a esquerda"><i class="fa-solid fa-align-left"></i></button>
        <button type="button" class="vcms-fmt-btn" data-align="center" title="Centralizar"><i class="fa-solid fa-align-center"></i></button>
        <button type="button" class="vcms-fmt-btn" data-align="right" title="Alinhar a direita"><i class="fa-solid fa-align-right"></i></button>
        <button type="button" class="vcms-fmt-btn" data-align="justify" title="Justificar"><i class="fa-solid fa-align-justify"></i></button>
        <span class="vcms-fmt-sep"></span>

        <button type="button" class="vcms-fmt-btn" data-cmd="removeFormat" title="Limpar formatacao"><i class="fa-solid fa-text-slash"></i></button>
        <button type="button" class="vcms-fmt-btn" data-cmd="undo" title="Desfazer (Ctrl+Z)"><i class="fa-solid fa-undo"></i></button>
        <button type="button" class="vcms-fmt-btn" data-cmd="redo" title="Refazer (Ctrl+Y)"><i class="fa-solid fa-redo"></i></button>

        <span class="vcms-fmt-hint">Clique em qualquer texto ou imagem para editar · Ctrl+S salva</span>
      </div>
    `;

    document.body.appendChild(bar);
    document.body.classList.add('vcms-active');
    state.barEl = bar;

    bar.querySelectorAll('.vcms-fmt-btn, .vcms-swatch').forEach(btn => {
      btn.addEventListener('mousedown', e => e.preventDefault());
    });

    bar.querySelectorAll('[data-cmd]').forEach(btn => {
      btn.addEventListener('click', () => applyRichCommand(btn.dataset.cmd));
    });
    bar.querySelectorAll('[data-color]').forEach(btn => {
      btn.addEventListener('click', () => applyRichCommand('foreColor', btn.dataset.color));
    });
    const colorPicker = bar.querySelector('#vcms-custom-color');
    if (colorPicker) {
      colorPicker.addEventListener('input', e => applyRichCommand('foreColor', e.target.value));
    }
    bar.querySelectorAll('[data-hilite]').forEach(btn => {
      btn.addEventListener('click', () => applyRichCommand('hiliteColor', btn.dataset.hilite));
    });
    bar.querySelectorAll('[data-size]').forEach(btn => {
      btn.addEventListener('click', () => applyRichCommand('fontSizeDelta', btn.dataset.size));
    });
    bar.querySelectorAll('[data-align]').forEach(btn => {
      btn.addEventListener('click', () => applyRichCommand('align', btn.dataset.align));
    });

    bar.querySelector('#vcms-page-select').addEventListener('change', e => {
      if (countPendingChanges() > 0 && !confirm('Voce tem alteracoes nao salvas. Sair desta pagina mesmo assim?')) {
        e.target.value = currentFile;
        return;
      }
      window.location.href = e.target.value;
    });

    bar.querySelector('#vcms-toggle-mode').addEventListener('click', () => setEditMode(!state.editMode));
    bar.querySelector('#vcms-all-images-btn').addEventListener('click', openPageImagesPickerModal);

    const galBtn = bar.querySelector('#vcms-gallery-btn');
    if (galBtn) galBtn.addEventListener('click', openGalleryManagerModal);

    bar.querySelector('#vcms-save-btn').addEventListener('click', saveAllToFirebase);
    bar.querySelector('#vcms-discard').addEventListener('click', discardAllChanges);
    bar.querySelector('#vcms-password-btn').addEventListener('click', openChangePasswordModal);
    bar.querySelector('#vcms-logout-btn').addEventListener('click', logoutAdmin);

    setEditMode(state.editMode);
    updateDirtyUI();
  }

  function logoutAdmin() {
    if (countPendingChanges() > 0 && !confirm('Existem alteracoes nao salvas. Deseja sair mesmo assim?')) {
      return;
    }
    state.session = null;
    saveSession();
    setEditMode(false);
    document.body.classList.remove('vcms-active');
    if (state.barEl) {
      state.barEl.remove();
      state.barEl = null;
    }
    closeModal();
    showToast('Desconectado do painel administrativo.', 'info', 2500);
  }

  /* ============================================================
     SISTEMA DE MODAIS
     ============================================================ */
  function openModal(titleHtml, bodyHtml, footerHtml, sizeClass = '') {
    closeModal();
    const backdrop = document.createElement('div');
    backdrop.className = 'vcms-backdrop';
    backdrop.innerHTML = `
      <div class="vcms-modal ${sizeClass}">
        <div class="vcms-modal-header">
          <h3>${titleHtml}</h3>
          <button type="button" class="vcms-close-btn" aria-label="Fechar">&times;</button>
        </div>
        <div class="vcms-modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="vcms-modal-footer">${footerHtml}</div>` : ''}
      </div>
    `;
    document.body.appendChild(backdrop);
    state.modalEl = backdrop;

    backdrop.querySelector('.vcms-close-btn').addEventListener('click', closeModal);
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) closeModal();
    });
    return backdrop;
  }

  function closeModal() {
    if (state.modalEl) {
      state.modalEl.remove();
      state.modalEl = null;
    }
  }

  /* ============================================================
     MODAL DE LOGIN — SOMENTE FIREBASE AUTH (SEGURO E LIMPO)
     ============================================================ */
  function openLoginModal() {
    const body = `
      <form id="vcms-login-form" autocomplete="on">
        <div id="vcms-login-feedback"></div>

        <div class="vcms-field">
          <label for="vcms-fb-email">Usuario</label>
          <input type="text" class="vcms-input" id="vcms-fb-email" placeholder="Digite o usuario" autocomplete="username" required>
        </div>

        <div class="vcms-field">
          <label for="vcms-fb-pass">Senha</label>
          <input type="password" class="vcms-input" id="vcms-fb-pass" placeholder="Digite sua senha" autocomplete="current-password" required>
        </div>

        <div style="display:flex;align-items:center;justify-content:flex-end;margin-top:18px;gap:10px;">
          <button type="submit" class="vcms-btn vcms-btn--primary" id="vcms-fb-login-btn" style="padding:9px 18px;">
            <i class="fa-solid fa-right-to-bracket"></i> Entrar
          </button>
        </div>
      </form>
    `;

    const modal = openModal(
      '<i class="fa-solid fa-lock"></i> Acesso Administrativo — Vetec',
      body,
      ''
    );

    const feedback = modal.querySelector('#vcms-login-feedback');
    const emailInput = modal.querySelector('#vcms-fb-email');
    const passInput = modal.querySelector('#vcms-fb-pass');
    const submitBtn = modal.querySelector('#vcms-fb-login-btn');

    setTimeout(() => emailInput.focus(), 50);

    function setFeedback(msg, kind = 'error') {
      feedback.innerHTML = msg ? `<div class="vcms-alert vcms-alert--${kind}">${msg}</div>` : '';
    }

    modal.querySelector('#vcms-login-form').addEventListener('submit', async e => {
      e.preventDefault();
      const email = emailInput.value.trim();
      const password = passInput.value;

      if (!email || !password) {
        setFeedback('Informe seu usuario e senha.');
        return;
      }

      submitBtn.disabled = true;
      setFeedback('Autenticando...', 'info');

      try {
        const authData = await window.VetecFirebase.signInWithEmailPassword(email, password);
        state.session = authData;
        saveSession();
        closeModal();
        activateAdminSession();
        showToast(`Conectado como <strong>${escapeHtml(authData.email)}</strong>. Modo edicao ativo!`, 'success');
      } catch (err) {
        setFeedback(escapeHtml(err.message));
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  /* ============================================================
     MODAL DE TROCAR SENHA (FIREBASE AUTH)
     ============================================================ */
  function openChangePasswordModal() {
    if (!state.session) return;

    const body = `
      <form id="vcms-pass-form">
        <div id="vcms-pass-feedback"></div>
        <div class="vcms-field">
          <label for="vcms-pw-current">Senha atual</label>
          <input type="password" class="vcms-input" id="vcms-pw-current" required placeholder="Digite sua senha atual">
        </div>
        <div class="vcms-field">
          <label for="vcms-pw-new">Nova senha (minimo 6 caracteres)</label>
          <input type="password" class="vcms-input" id="vcms-pw-new" required minlength="6" placeholder="Nova senha">
        </div>
        <div class="vcms-field">
          <label for="vcms-pw-confirm">Confirmar nova senha</label>
          <input type="password" class="vcms-input" id="vcms-pw-confirm" required minlength="6" placeholder="Repita a nova senha">
        </div>
        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
          <button type="button" class="vcms-btn" id="vcms-pw-cancel">Cancelar</button>
          <button type="submit" class="vcms-btn vcms-btn--primary" id="vcms-pw-submit">
            <i class="fa-solid fa-key"></i> Atualizar senha
          </button>
        </div>
      </form>
    `;

    const modal = openModal('<i class="fa-solid fa-key"></i> Alterar Senha do Administrador', body, '');
    const fb = modal.querySelector('#vcms-pass-feedback');
    modal.querySelector('#vcms-pw-cancel').addEventListener('click', closeModal);

    modal.querySelector('#vcms-pass-form').addEventListener('submit', async e => {
      e.preventDefault();
      const cur = modal.querySelector('#vcms-pw-current').value;
      const next = modal.querySelector('#vcms-pw-new').value;
      const conf = modal.querySelector('#vcms-pw-confirm').value;

      if (next.length < 6) {
        fb.innerHTML = '<div class="vcms-alert vcms-alert--error">A nova senha deve ter pelo menos 6 caracteres.</div>';
        return;
      }
      if (next !== conf) {
        fb.innerHTML = '<div class="vcms-alert vcms-alert--error">A confirmacao da nova senha nao confere.</div>';
        return;
      }

      const btn = modal.querySelector('#vcms-pw-submit');
      btn.disabled = true;
      fb.innerHTML = '<div class="vcms-alert vcms-alert--info">Atualizando senha no Firebase...</div>';

      try {
        const updated = await window.VetecFirebase.changePassword(state.session.email, cur, next);
        state.session = updated;
        saveSession();
        closeModal();
        showToast('<strong>Senha alterada com sucesso!</strong> Use a nova senha no proximo login.', 'success', 5000);
      } catch (err) {
        fb.innerHTML = `<div class="vcms-alert vcms-alert--error">${escapeHtml(err.message)}</div>`;
      } finally {
        btn.disabled = false;
      }
    });
  }

  /* ============================================================
     MODAL DE IMAGENS DA PAGINA (HERO + CARROSSEL + CARDS)
     ============================================================ */
  function openPageImagesPickerModal() {
    const imgs = Array.from(document.querySelectorAll('img[data-cms]'));
    const cardsHtml = imgs.map((img, idx) => {
      const cmsId = img.getAttribute('data-cms');
      const alt = img.getAttribute('alt') || `Imagem #${idx + 1}`;
      const src = img.src;
      const isDirty = Boolean(state.imageEdits[cmsId]);
      return `
        <div class="vcms-gm-card">
          <div class="vcms-gm-thumb">
            <img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" style="${escapeHtml(img.getAttribute('style') || '')}">
            <span class="vcms-gm-badge">#${idx + 1}${isDirty ? ' · editada' : ''}</span>
          </div>
          <div class="vcms-gm-caption" title="${escapeHtml(alt)}">${escapeHtml(alt)}</div>
          <div class="vcms-gm-actions">
            <button type="button" data-pick-img="${escapeHtml(cmsId)}">
              <i class="fa-solid fa-sliders"></i> Editar / Trocar
            </button>
          </div>
        </div>
      `;
    }).join('');

    const modal = openModal(
      `<i class="fa-solid fa-images"></i> Imagens desta pagina (${imgs.length})`,
      `<p class="vcms-help" style="margin-top:0;">Selecione qualquer imagem abaixo — incluindo o fundo do Hero e todos os slides do carrossel — para trocar ou ajustar o angulo.</p>
       <div class="vcms-gallery-mgr-grid">${cardsHtml || '<p>Nenhuma imagem editavel nesta pagina.</p>'}</div>`,
      '<button type="button" class="vcms-btn" id="vcms-close-picker">Fechar</button>',
      'vcms-modal--xl'
    );

    modal.querySelector('#vcms-close-picker').addEventListener('click', closeModal);
    modal.querySelectorAll('[data-pick-img]').forEach(btn => {
      btn.addEventListener('click', () => openImageEditorForCms(btn.dataset.pickImg));
    });
  }

  /* ============================================================
     EDITOR DE IMAGEM (TROCAR + ANGULO + ZOOM + ENQUADRAMENTO)
     ============================================================ */
  function openImageEditorForCms(cmsId) {
    const imgEl = document.querySelector(`img[data-cms="${cmsId}"]`);
    if (!imgEl) return;

    const current = state.imageEdits[cmsId]
      ? Object.assign({}, state.imageEdits[cmsId])
      : readImageStateFromElement(imgEl);

    openVisualImageEditor({
      title: `Editar Imagem (${current.alt || cmsId})`,
      initial: current,
      onApply: updated => {
        window.VetecFirebase.applyImageEditToEl(imgEl, {
          src: updated.previewSrc || updated.src,
          alt: updated.alt,
          rotation: updated.rotation,
          scale: updated.scale,
          flipX: updated.flipX,
          flipY: updated.flipY,
          posX: updated.posX,
          posY: updated.posY
        });
        state.imageEdits[cmsId] = updated;
        imgEl.classList.add('vcms-dirty');
        updateDirtyUI();
        showToast('Imagem aplicada na previa! Clique em <strong>Salvar Alteracoes</strong> para publicar.', 'success', 3800);
      }
    });
  }

  function openVisualImageEditor({ title, initial, onApply }) {
    const draft = {
      src: initial.src || '',
      previewSrc: initial.previewSrc || initial.src || '',
      alt: initial.alt || '',
      rotation: Number(initial.rotation || 0),
      scale: Number(initial.scale || 1),
      flipX: Boolean(initial.flipX),
      flipY: Boolean(initial.flipY),
      posX: initial.posX !== undefined ? Number(initial.posX) : 50,
      posY: initial.posY !== undefined ? Number(initial.posY) : 50,
      pendingFile: initial.pendingFile || null
    };

    const body = `
      <div class="vcms-img-editor-grid">
        <div>
          <div class="vcms-img-stage-wrap">
            <div class="vcms-img-stage" id="vcms-img-stage" title="Arraste com o mouse para ajustar o enquadramento">
              <img id="vcms-preview-img" src="${escapeHtml(draft.previewSrc)}" alt="">
              <div class="vcms-stage-crosshair"></div>
            </div>
            <div class="vcms-help" style="text-align:center;margin-top:8px;">
              <i class="fa-solid fa-up-down-left-right"></i> Arraste sobre a imagem para mover o foco/enquadramento
            </div>
            <div class="vcms-dropzone" id="vcms-dropzone">
              <i class="fa-solid fa-cloud-arrow-up" style="font-size:20px;display:block;margin-bottom:5px;"></i>
              <strong>Clique ou arraste uma nova imagem aqui</strong><br>
              <span style="font-size:11px;color:#94a3b8;">JPG, PNG, WEBP ou AVIF (otimizacao automatica)</span>
              <input type="file" id="vcms-file-input" accept="image/*" style="display:none;">
            </div>
          </div>
        </div>

        <div>
          <div class="vcms-slider-row">
            <div class="vcms-slider-head">
              <span><i class="fa-solid fa-rotate"></i> Angulo / Rotacao</span>
              <span class="vcms-slider-val" id="vcms-val-rot">${draft.rotation}°</span>
            </div>
            <input type="range" class="vcms-range" id="vcms-in-rot" min="-180" max="180" step="1" value="${draft.rotation}">
            <div class="vcms-quick-angles">
              <button type="button" data-rot="-90">↺ -90°</button>
              <button type="button" data-rot="-15">-15°</button>
              <button type="button" data-rot="0">0°</button>
              <button type="button" data-rot="15">+15°</button>
              <button type="button" data-rot="90">↻ +90°</button>
              <button type="button" id="vcms-flip-x"><i class="fa-solid fa-left-right"></i> Espelhar H</button>
              <button type="button" id="vcms-flip-y"><i class="fa-solid fa-up-down"></i> Espelhar V</button>
            </div>
          </div>

          <div class="vcms-slider-row">
            <div class="vcms-slider-head">
              <span><i class="fa-solid fa-magnifying-glass-plus"></i> Zoom / Escala</span>
              <span class="vcms-slider-val" id="vcms-val-scale">${draft.scale.toFixed(2)}x</span>
            </div>
            <input type="range" class="vcms-range" id="vcms-in-scale" min="0.5" max="2.5" step="0.02" value="${draft.scale}">
          </div>

          <div class="vcms-row-2">
            <div class="vcms-slider-row">
              <div class="vcms-slider-head">
                <span>Posicao X</span>
                <span class="vcms-slider-val" id="vcms-val-x">${Math.round(draft.posX)}%</span>
              </div>
              <input type="range" class="vcms-range" id="vcms-in-x" min="0" max="100" step="1" value="${Math.round(draft.posX)}">
            </div>
            <div class="vcms-slider-row">
              <div class="vcms-slider-head">
                <span>Posicao Y</span>
                <span class="vcms-slider-val" id="vcms-val-y">${Math.round(draft.posY)}%</span>
              </div>
              <input type="range" class="vcms-range" id="vcms-in-y" min="0" max="100" step="1" value="${Math.round(draft.posY)}">
            </div>
          </div>

          <div class="vcms-field">
            <label for="vcms-in-alt">Descricao / Texto Alternativo (SEO)</label>
            <input type="text" class="vcms-input" id="vcms-in-alt" value="${escapeHtml(draft.alt)}" placeholder="Descreva a imagem...">
          </div>
        </div>
      </div>
    `;

    const footer = `
      <button type="button" class="vcms-btn" id="vcms-img-reset" style="margin-right:auto;">
        <i class="fa-solid fa-rotate-left"></i> Resetar ajustes
      </button>
      <button type="button" class="vcms-btn" id="vcms-img-cancel">Cancelar</button>
      <button type="button" class="vcms-btn vcms-btn--primary" id="vcms-img-apply">
        <i class="fa-solid fa-check"></i> Aplicar na pagina
      </button>
    `;

    const modal = openModal(`<i class="fa-solid fa-sliders"></i> ${escapeHtml(title)}`, body, footer, 'vcms-modal--wide');

    const previewImg = modal.querySelector('#vcms-preview-img');
    const stage = modal.querySelector('#vcms-img-stage');
    const inRot = modal.querySelector('#vcms-in-rot');
    const inScale = modal.querySelector('#vcms-in-scale');
    const inX = modal.querySelector('#vcms-in-x');
    const inY = modal.querySelector('#vcms-in-y');
    const inAlt = modal.querySelector('#vcms-in-alt');

    function syncPreview() {
      modal.querySelector('#vcms-val-rot').textContent = draft.rotation + '°';
      modal.querySelector('#vcms-val-scale').textContent = Number(draft.scale).toFixed(2) + 'x';
      modal.querySelector('#vcms-val-x').textContent = Math.round(draft.posX) + '%';
      modal.querySelector('#vcms-val-y').textContent = Math.round(draft.posY) + '%';
      inRot.value = draft.rotation;
      inScale.value = draft.scale;
      inX.value = Math.round(draft.posX);
      inY.value = Math.round(draft.posY);

      previewImg.src = draft.previewSrc || draft.src;
      previewImg.style.objectPosition = `${draft.posX}% ${draft.posY}%`;
      previewImg.style.transform = `rotate(${draft.rotation}deg) scale(${draft.scale * (draft.flipX ? -1 : 1)}, ${draft.scale * (draft.flipY ? -1 : 1)})`;
    }

    syncPreview();

    inRot.addEventListener('input', () => { draft.rotation = Number(inRot.value); syncPreview(); });
    inScale.addEventListener('input', () => { draft.scale = Number(inScale.value); syncPreview(); });
    inX.addEventListener('input', () => { draft.posX = Number(inX.value); syncPreview(); });
    inY.addEventListener('input', () => { draft.posY = Number(inY.value); syncPreview(); });
    inAlt.addEventListener('input', () => { draft.alt = inAlt.value; });

    modal.querySelectorAll('[data-rot]').forEach(btn => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.dataset.rot);
        if (delta === 0) {
          draft.rotation = 0;
        } else {
          let next = draft.rotation + delta;
          if (next > 180) next -= 360;
          if (next < -180) next += 360;
          draft.rotation = next;
        }
        syncPreview();
      });
    });

    modal.querySelector('#vcms-flip-x').addEventListener('click', () => { draft.flipX = !draft.flipX; syncPreview(); });
    modal.querySelector('#vcms-flip-y').addEventListener('click', () => { draft.flipY = !draft.flipY; syncPreview(); });

    let dragging = false;
    let startX = 0, startY = 0, origPosX = 50, origPosY = 50;
    stage.addEventListener('mousedown', e => {
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      origPosX = draft.posX;
      origPosY = draft.posY;
    });
    const onMove = e => {
      if (!dragging) return;
      const rect = stage.getBoundingClientRect();
      const dx = ((e.clientX - startX) / rect.width) * 100;
      const dy = ((e.clientY - startY) / rect.height) * 100;
      draft.posX = Math.max(0, Math.min(100, origPosX - dx));
      draft.posY = Math.max(0, Math.min(100, origPosY - dy));
      syncPreview();
    };
    const onUp = () => { dragging = false; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);

    const dropzone = modal.querySelector('#vcms-dropzone');
    const fileInput = modal.querySelector('#vcms-file-input');

    async function handleFile(file) {
      if (!file || !file.type.startsWith('image/')) {
        showToast('Selecione um arquivo de imagem valido.', 'warning');
        return;
      }
      const optimized = await window.VetecFirebase.optimizeImageFile(file);
      draft.previewSrc = optimized.dataUrl;
      draft.pendingFile = optimized;
      syncPreview();
      showToast('Nova imagem carregada na previa!', 'info', 2500);
    }

    dropzone.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      if (fileInput.files && fileInput.files[0]) handleFile(fileInput.files[0]);
    });
    dropzone.addEventListener('dragover', e => { e.preventDefault(); dropzone.classList.add('dragover'); });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
    dropzone.addEventListener('drop', e => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
    });

    modal.querySelector('#vcms-img-reset').addEventListener('click', () => {
      draft.rotation = 0;
      draft.scale = 1;
      draft.flipX = false;
      draft.flipY = false;
      draft.posX = 50;
      draft.posY = 50;
      syncPreview();
    });

    const cleanup = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      closeModal();
    };

    modal.querySelector('#vcms-img-cancel').addEventListener('click', cleanup);
    modal.querySelector('#vcms-img-apply').addEventListener('click', () => {
      cleanup();
      onApply(draft);
    });
  }

  /* ============================================================
     GERENCIADOR DE GALERIA (PAGINAS DE SERVICO)
     ============================================================ */
  function openGalleryManagerModal() {
    const galeriaId = document.body.dataset.galeria;
    if (!galeriaId || !window.VetecGaleria) return;

    let items = JSON.parse(JSON.stringify(window.VetecGaleria.getCurrent()));

    function renderGridHtml() {
      if (items.length === 0) {
        return '<p style="text-align:center;color:#94a3b8;padding:30px 0;">Nenhuma foto na galeria ainda. Envie fotos acima!</p>';
      }
      return items.map((img, i) => {
        const rot = Number(img.rotation || 0);
        const scale = Number(img.scale || 1);
        const fx = img.flipX ? -1 : 1;
        const fy = img.flipY ? -1 : 1;
        const px = img.posX !== undefined ? img.posX : 50;
        const py = img.posY !== undefined ? img.posY : 50;
        const style = `object-position:${px}% ${py}%;transform:rotate(${rot}deg) scale(${scale * fx},${scale * fy});`;
        return `
          <div class="vcms-gm-card">
            <div class="vcms-gm-thumb">
              <img src="${escapeHtml(img._previewSrc || img.src)}" alt="${escapeHtml(img.alt || '')}" style="${style}" loading="lazy">
              <span class="vcms-gm-badge">${i === 0 ? '★ Destaque #1' : '#' + (i + 1)}</span>
            </div>
            <div class="vcms-gm-caption" title="${escapeHtml(img.alt || img.src)}">${escapeHtml(img.alt || img.src)}</div>
            <div class="vcms-gm-actions">
              <button type="button" data-gm-edit="${i}" title="Ajustar angulo / trocar foto"><i class="fa-solid fa-sliders"></i></button>
              <button type="button" data-gm-top="${i}" title="Definir como Destaque (#1)" ${i === 0 ? 'disabled' : ''}><i class="fa-solid fa-star"></i></button>
              <button type="button" data-gm-up="${i}" title="Mover para esquerda" ${i === 0 ? 'disabled' : ''}><i class="fa-solid fa-arrow-left"></i></button>
              <button type="button" data-gm-down="${i}" title="Mover para direita" ${i === items.length - 1 ? 'disabled' : ''}><i class="fa-solid fa-arrow-right"></i></button>
              <button type="button" class="danger" data-gm-del="${i}" title="Remover foto"><i class="fa-solid fa-trash"></i></button>
            </div>
          </div>
        `;
      }).join('');
    }

    function openShell() {
      const body = `
        <div class="vcms-dropzone" id="vcms-gm-dropzone" style="margin-top:0;">
          <i class="fa-solid fa-images" style="font-size:22px;display:block;margin-bottom:5px;"></i>
          <strong>Adicionar novas fotos na galeria (${escapeHtml(galeriaId)})</strong><br>
          <span style="font-size:11.5px;color:#94a3b8;">Clique ou arraste uma ou varias fotos de uma vez</span>
          <input type="file" id="vcms-gm-files" accept="image/*" multiple style="display:none;">
        </div>
        <div class="vcms-gallery-mgr-grid" id="vcms-gm-grid">${renderGridHtml()}</div>
      `;

      const footer = `
        <span style="margin-right:auto;font-size:12px;color:#94a3b8;">Total: <strong id="vcms-gm-count">${items.length}</strong> fotos</span>
        <button type="button" class="vcms-btn" id="vcms-gm-close">Fechar</button>
        <button type="button" class="vcms-btn vcms-btn--primary" id="vcms-gm-apply">
          <i class="fa-solid fa-check"></i> Aplicar alteracoes da galeria
        </button>
      `;

      const modal = openModal(
        `<i class="fa-solid fa-photo-film"></i> Gerenciador de Galeria — ${escapeHtml(galeriaId.toUpperCase())}`,
        body,
        footer,
        'vcms-modal--xl'
      );

      const gridEl = modal.querySelector('#vcms-gm-grid');
      const countEl = modal.querySelector('#vcms-gm-count');

      function refreshGrid() {
        gridEl.innerHTML = renderGridHtml();
        countEl.textContent = String(items.length);
        bindCardButtons();
      }

      async function addFiles(fileList) {
        const files = Array.from(fileList || []).filter(f => f.type.startsWith('image/'));
        for (const f of files) {
          const optimized = await window.VetecFirebase.optimizeImageFile(f, 1600, 0.82);
          const key = 'gal_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
          state.galleryPendingFiles[key] = optimized;
          items.unshift({
            src: optimized.dataUrl,
            _previewSrc: optimized.dataUrl,
            _pendingKey: key,
            alt: f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')
          });
        }
        refreshGrid();
        showToast(`${files.length} foto(s) adicionada(s) no inicio da galeria!`, 'success', 3000);
      }

      const dz = modal.querySelector('#vcms-gm-dropzone');
      const fi = modal.querySelector('#vcms-gm-files');
      dz.addEventListener('click', () => fi.click());
      fi.addEventListener('change', () => addFiles(fi.files));
      dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('dragover'); });
      dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
      dz.addEventListener('drop', e => {
        e.preventDefault();
        dz.classList.remove('dragover');
        addFiles(e.dataTransfer.files);
      });

      function bindCardButtons() {
        gridEl.querySelectorAll('[data-gm-top]').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.gmTop);
            const [moved] = items.splice(idx, 1);
            items.unshift(moved);
            refreshGrid();
          });
        });

        gridEl.querySelectorAll('[data-gm-up]').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.gmUp);
            if (idx <= 0) return;
            [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
            refreshGrid();
          });
        });

        gridEl.querySelectorAll('[data-gm-down]').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.gmDown);
            if (idx >= items.length - 1) return;
            [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]];
            refreshGrid();
          });
        });

        gridEl.querySelectorAll('[data-gm-del]').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.gmDel);
            items.splice(idx, 1);
            refreshGrid();
          });
        });

        gridEl.querySelectorAll('[data-gm-edit]').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.gmEdit);
            const target = items[idx];
            openVisualImageEditor({
              title: `Foto #${idx + 1} da Galeria`,
              initial: {
                src: target.src,
                previewSrc: target._previewSrc || target.src,
                alt: target.alt || '',
                rotation: target.rotation || 0,
                scale: target.scale || 1,
                flipX: Boolean(target.flipX),
                flipY: Boolean(target.flipY),
                posX: target.posX !== undefined ? target.posX : 50,
                posY: target.posY !== undefined ? target.posY : 50
              },
              onApply: updated => {
                if (updated.pendingFile) {
                  const key = 'gal_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
                  state.galleryPendingFiles[key] = updated.pendingFile;
                  target._pendingKey = key;
                  target._previewSrc = updated.pendingFile.dataUrl;
                  target.src = updated.pendingFile.dataUrl;
                }
                target.alt = updated.alt;
                target.rotation = updated.rotation;
                target.scale = updated.scale;
                target.flipX = updated.flipX;
                target.flipY = updated.flipY;
                target.posX = updated.posX;
                target.posY = updated.posY;
                openShell();
              }
            });
          });
        });
      }

      bindCardButtons();

      modal.querySelector('#vcms-gm-close').addEventListener('click', closeModal);
      modal.querySelector('#vcms-gm-apply').addEventListener('click', () => {
        window.VetecGaleria.render(galeriaId, items);
        state.galleryDirty = true;
        updateDirtyUI();
        closeModal();
        showToast('Galeria atualizada na previa! Clique em <strong>Salvar Alteracoes</strong> para publicar.', 'success', 4200);
      });
    }

    openShell();
  }

  /* ============================================================
     ATIVACAO DA SESSAO + ATALHOS (CTRL + SHIFT + L / CTRL + S)
     ============================================================ */
  function activateAdminSession() {
    snapshotOriginals();
    bindPageEditingEvents();
    renderAdminBar();
  }

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      if (!state.session) {
        openLoginModal();
      } else {
        setEditMode(!state.editMode);
        showToast(state.editMode ? 'Modo Edicao ativado.' : 'Modo Navegacao ativado.', 'info', 2000);
      }
      return;
    }

    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 's' && state.session) {
      e.preventDefault();
      saveAllToFirebase();
      return;
    }

    if (e.key === 'Escape' && state.modalEl) {
      closeModal();
    }
  });

  function init() {
    const existing = loadSession();
    if (existing && existing.email && existing.idToken) {
      state.session = existing;
      if (window.VetecCmsReady) {
        window.VetecCmsReady.then(activateAdminSession);
      } else {
        activateAdminSession();
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
