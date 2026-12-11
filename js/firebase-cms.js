/* ============================================================
   firebase-cms.js — Integracao oficial Vetec + Firebase
   - Firebase Auth (login e-mail/senha, troca de senha, reset, refresh token)
   - Firebase Realtime Database (textos, ajustes de imagem, galerias, midia)
   - Firebase Storage com fallback automatico para RTDB (funciona no plano Spark)
   - ZERO FLASH: aplica cache local instantaneamente e segura o #preloader
     ate os dados mais recentes do Firebase serem aplicados no DOM
   ============================================================ */

(function () {
  'use strict';

  const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyDjlfYVPkWlbLum9XCNwQpxz6X4JJeG80M',
    authDomain: 'vetec-7bad8.firebaseapp.com',
    databaseURL: 'https://vetec-7bad8-default-rtdb.firebaseio.com',
    projectId: 'vetec-7bad8',
    storageBucket: 'vetec-7bad8.firebasestorage.app',
    messagingSenderId: '324419383268',
    appId: '1:324419383268:web:9d65cd13f6d37a26ec61f1',
    measurementId: 'G-RDVEBVHTKC'
  };

  const CACHE_PREFIX = 'vcms_fb_cache_v1_';
  const AUTH_BASE = 'https://identitytoolkit.googleapis.com/v1';
  const DB_BASE = FIREBASE_CONFIG.databaseURL.replace(/\/+$/, '');
  const ALLOWED_ADMIN_EMAILS = ['admin@vetecind.com'];

  const ALLOWED_TAGS = new Set([
    'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'del',
    'mark', 'span', 'br', 'sub', 'sup', 'small', 'a'
  ]);
  const ALLOWED_LIST_TAGS = new Set([
    'div', 'ul', 'li', 'h3', 'h4', 'p', 'span', 'i',
    'strong', 'b', 'em', 'u', 's', 'strike', 'del',
    'mark', 'br', 'sub', 'sup', 'small', 'a'
  ]);
  const ALLOWED_STYLES = new Set([
    'color', 'background-color', 'font-size', 'font-weight',
    'font-style', 'text-decoration', 'letter-spacing', 'text-align'
  ]);

  function getPageKey() {
    const last = (window.location.pathname || '').split('/').pop() || 'index.html';
    const file = last.endsWith('.html') ? last : 'index.html';
    return file.replace(/\.html$/i, '').replace(/[^a-zA-Z0-9_-]/g, '_');
  }

  function escapeAttr(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function sanitizeStyle(styleStr) {
    if (!styleStr) return '';
    const out = [];
    String(styleStr).split(';').forEach(part => {
      const idx = part.indexOf(':');
      if (idx === -1) return;
      const prop = part.slice(0, idx).trim().toLowerCase();
      const val = part.slice(idx + 1).trim();
      if (!val || /url\s*\(|expression\s*\(|javascript:/i.test(val)) return;
      if (ALLOWED_STYLES.has(prop)) out.push(prop + ': ' + val);
    });
    return out.join('; ');
  }

  function sanitizeRichHtml(html) {
    if (html == null) return '';
    let s = String(html);
    s = s.replace(/<\s*(script|style|iframe|object|embed|form)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
    s = s.replace(/<\s*(script|style|iframe|object|embed|form)[^>]*\/?>/gi, '');

    s = s.replace(/<\/?([a-zA-Z][a-zA-Z0-9-]*)(\s[^>]*?)?(\/?)>/g, function (match, rawTag, rawAttrs) {
      const tag = rawTag.toLowerCase();
      const isClosing = match.startsWith('</');

      if (!ALLOWED_TAGS.has(tag)) {
        if (tag === 'div' || tag === 'p') return isClosing ? '' : '<br>';
        return '';
      }
      if (isClosing) return tag === 'br' ? '' : '</' + tag + '>';
      if (tag === 'br') return '<br>';

      let attrsOut = '';
      if (rawAttrs) {
        if (tag === 'i') {
          const cm = rawAttrs.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
          if (cm) {
            const cls = (cm[1] || cm[2] || '').replace(/[^a-zA-Z0-9 _-]/g, '');
            if (cls) attrsOut += ' class="' + escapeAttr(cls) + '"';
          }
        }
        const sm = rawAttrs.match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        if (sm) {
          const cs = sanitizeStyle(sm[1] || sm[2] || '');
          if (cs) attrsOut += ' style="' + escapeAttr(cs) + '"';
        }
        if (tag === 'a') {
          const hm = rawAttrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
          if (hm) {
            const href = (hm[1] || hm[2] || '').trim();
            if (/^(https?:|mailto:|tel:|#|\/|[a-zA-Z0-9._-]+\.html)/i.test(href)) {
              attrsOut += ' href="' + escapeAttr(href) + '"';
            }
          }
          const tm = rawAttrs.match(/\btarget\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
          if (tm && (tm[1] || tm[2]) === '_blank') {
            attrsOut += ' target="_blank" rel="noopener noreferrer"';
          }
        }
      }
      return '<' + tag + attrsOut + '>';
    });

    return s.replace(/^(<br>\s*)+/, '').replace(/(\s*<br>)+$/, '');
  }

  function sanitizeListHtml(html) {
    if (html == null) return '';
    let s = String(html);
    s = s.replace(/<\s*(script|style|iframe|object|embed|form|button|input|textarea|select)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
    s = s.replace(/<\s*(script|style|iframe|object|embed|form|button|input|textarea|select)[^>]*\/?>/gi, '');

    s = s.replace(/<\/?([a-zA-Z][a-zA-Z0-9-]*)(\s[^>]*?)?(\/?)>/g, function (match, rawTag, rawAttrs) {
      const tag = rawTag.toLowerCase();
      const isClosing = match.startsWith('</');
      if (!ALLOWED_LIST_TAGS.has(tag)) return '';
      if (isClosing) return tag === 'br' ? '' : '</' + tag + '>';
      if (tag === 'br') return '<br>';

      let attrsOut = '';
      if (rawAttrs) {
        const cm = rawAttrs.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        if (cm) {
          const cls = (cm[1] || cm[2] || '')
            .split(/\s+/)
            .filter(c => c && !c.startsWith('vcms-') && /^[a-zA-Z0-9_-]+$/.test(c))
            .join(' ');
          if (cls) attrsOut += ' class="' + escapeAttr(cls) + '"';
        }
        const dm = rawAttrs.match(/\bdata-cms\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        if (dm) {
          const id = (dm[1] || dm[2] || '').replace(/[^a-zA-Z0-9_-]/g, '');
          if (id) attrsOut += ' data-cms="' + escapeAttr(id) + '"';
        }
        const tm = rawAttrs.match(/\bdata-target\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        if (tm) {
          const val = (tm[1] || tm[2] || '').replace(/[^\d]/g, '');
          if (val) attrsOut += ' data-target="' + escapeAttr(val) + '"';
        }
        const sm = rawAttrs.match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        if (sm) {
          const cs = sanitizeStyle(sm[1] || sm[2] || '');
          if (cs) attrsOut += ' style="' + escapeAttr(cs) + '"';
        }
        if (tag === 'a') {
          const hm = rawAttrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
          if (hm) {
            const href = (hm[1] || hm[2] || '').trim();
            if (/^(https?:|mailto:|tel:|#|\/|[a-zA-Z0-9._-]+\.html)/i.test(href)) {
              attrsOut += ' href="' + escapeAttr(href) + '"';
            }
          }
          const tgm = rawAttrs.match(/\btarget\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
          if (tgm && (tgm[1] || tgm[2]) === '_blank') {
            attrsOut += ' target="_blank" rel="noopener noreferrer"';
          }
        }
      }
      return '<' + tag + attrsOut + '>';
    });

    return s;
  }

  /* ============================================================
     APLICACAO DE DADOS NO DOM (TEXTOS, IMAGENS, CONTADORES)
     ============================================================ */
  function applyImageEditToEl(imgEl, edit) {
    if (!imgEl || !edit) return;
    if (edit.src) {
      imgEl.src = edit.src;
    }
    if (edit.alt !== undefined) {
      imgEl.alt = edit.alt;
    }

    const rot = Number(edit.rotation || 0);
    const scale = Number(edit.scale || 1);
    const flipX = edit.flipX ? -1 : 1;
    const flipY = edit.flipY ? -1 : 1;
    const posX = edit.posX !== undefined && edit.posX !== null ? Number(edit.posX) : 50;
    const posY = edit.posY !== undefined && edit.posY !== null ? Number(edit.posY) : 50;

    const adjusted = rot !== 0 || scale !== 1 || flipX !== 1 || flipY !== 1 || posX !== 50 || posY !== 50;
    if (adjusted) {
      imgEl.setAttribute('data-cms-adjusted', 'true');
      imgEl.style.setProperty('--cms-rotate', rot + 'deg');
      imgEl.style.setProperty('--cms-scale', String(scale));
      imgEl.style.setProperty('--cms-flip-x', String(flipX));
      imgEl.style.setProperty('--cms-flip-y', String(flipY));
      imgEl.style.setProperty('--cms-pos-x', posX + '%');
      imgEl.style.setProperty('--cms-pos-y', posY + '%');
    } else {
      imgEl.removeAttribute('data-cms-adjusted');
      ['--cms-rotate', '--cms-scale', '--cms-flip-x', '--cms-flip-y', '--cms-pos-x', '--cms-pos-y']
        .forEach(p => imgEl.style.removeProperty(p));
    }
  }

  function applyPageData(pageData) {
    if (!pageData || typeof pageData !== 'object') return [];

    const changedImages = [];

    // 1. Aplica listas/blocos estruturais primeiro (cards, certificados, cursos, diferenciais)
    if (pageData.lists && typeof pageData.lists === 'object') {
      Object.keys(pageData.lists).forEach(listId => {
        const container = document.querySelector(`[data-cms-list="${listId}"]`);
        if (!container) return;
        container.innerHTML = sanitizeListHtml(pageData.lists[listId]);
        // Garante que itens substituidos nao fiquem invisiveis por animacoes de scroll
        container.querySelectorAll('.capability-item, .processo-item, .equipamento-item, li').forEach(item => {
          item.style.opacity = '1';
          item.style.transform = 'none';
        });
      });
    }

    if (pageData.texts && typeof pageData.texts === 'object') {
      Object.keys(pageData.texts).forEach(cmsId => {
        const el = document.querySelector(`[data-cms="${cmsId}"]`);
        if (!el || el.tagName === 'IMG') return;
        const entry = pageData.texts[cmsId];
        const html = typeof entry === 'string' ? entry : (entry && entry.html);
        if (html !== undefined) {
          el.innerHTML = sanitizeRichHtml(html);
        }
        if (entry && typeof entry === 'object' && entry.align !== undefined) {
          el.style.textAlign = ['left', 'center', 'right', 'justify'].includes(entry.align)
            ? entry.align
            : '';
        }
      });
    }

    if (pageData.images && typeof pageData.images === 'object') {
      Object.keys(pageData.images).forEach(cmsId => {
        const imgEl = document.querySelector(`img[data-cms="${cmsId}"]`);
        if (!imgEl) return;
        const edit = pageData.images[cmsId];
        const prevSrc = imgEl.getAttribute('src');
        applyImageEditToEl(imgEl, edit);
        if (edit && edit.src && edit.src !== prevSrc) {
          changedImages.push(imgEl);
        }
      });
    }

    if (pageData.counters && typeof pageData.counters === 'object') {
      Object.keys(pageData.counters).forEach(cmsId => {
        const el = document.querySelector(`[data-cms="${cmsId}"]`);
        if (!el) return;
        const val = String(pageData.counters[cmsId]).replace(/[^\d]/g, '');
        if (val) {
          el.setAttribute('data-target', val);
          if (Number(el.textContent) > 0) {
            el.textContent = val;
          }
        }
      });
    }

    return changedImages;
  }

  function waitForImages(imgs, timeoutMs) {
    if (!imgs || imgs.length === 0) return Promise.resolve();
    const promises = imgs.map(img => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise(resolve => {
        const done = () => resolve();
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
      });
    });
    return Promise.race([
      Promise.all(promises),
      new Promise(resolve => setTimeout(resolve, timeoutMs || 1600))
    ]);
  }

  /* ============================================================
     CACHE LOCAL INSTANTANEO + SINCRONIZACAO FIREBASE RTDB
     ============================================================ */
  function readCache(key) {
    try {
      const raw = localStorage.getItem(CACHE_PREFIX + key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function writeCache(key, data) {
    try {
      localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(data));
    } catch (e) {
      // Se exceder quota por causa de dataURLs muito grandes, limpa cache antigo
      try { localStorage.removeItem(CACHE_PREFIX + key); } catch (_) { /* ignore */ }
    }
  }

  async function dbGet(dbPath) {
    const clean = String(dbPath || '').replace(/^\/+/, '');
    const res = await fetch(`${DB_BASE}/${clean}.json`, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`Firebase RTDB GET HTTP ${res.status}`);
    }
    return res.json();
  }

  async function dbWrite(dbPath, data, idToken, method = 'PUT') {
    const clean = String(dbPath || '').replace(/^\/+/, '');
    const url = `${DB_BASE}/${clean}.json?auth=${encodeURIComponent(idToken)}`;
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = (json && json.error) ? json.error : `Erro Firebase RTDB HTTP ${res.status}`;
      throw new Error(msg);
    }
    return json;
  }

  /* ============================================================
     OTIMIZACAO + UPLOAD DE IMAGEM (STORAGE -> FALLBACK RTDB)
     ============================================================ */
  function optimizeImageFile(file, maxDimension = 1800, quality = 0.84) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Nao foi possivel ler a imagem.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve({ dataUrl: String(reader.result), blob: file, mime: file.type || 'image/jpeg' });
        img.onload = () => {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxDimension || h > maxDimension) {
            const ratio = Math.min(maxDimension / w, maxDimension / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);

          // Mantem PNG se tiver transparencia ou for pequeno, senao JPEG/WebP otimizado
          const preferPng = file.type === 'image/png' && file.size < 450 * 1024;
          const outMime = preferPng ? 'image/png' : 'image/jpeg';
          const dataUrl = canvas.toDataURL(outMime, preferPng ? undefined : quality);

          canvas.toBlob(blob => {
            resolve({
              dataUrl,
              blob: blob || file,
              mime: outMime
            });
          }, outMime, preferPng ? undefined : quality);
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  async function uploadImageToFirebase(fileOrOptimized, folder, idToken) {
    const optimized = fileOrOptimized && fileOrOptimized.dataUrl
      ? fileOrOptimized
      : await optimizeImageFile(fileOrOptimized);

    const safeFolder = String(folder || 'uploads').replace(/[^a-zA-Z0-9/_-]/g, '');
    const ext = optimized.mime === 'image/png' ? '.png' : '.jpg';
    const fileId = 'img_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
    const storagePath = `cms/${safeFolder}/${fileId}${ext}`;

    // 1. Tenta Firebase Storage primeiro
    if (optimized.blob && FIREBASE_CONFIG.storageBucket) {
      try {
        const uploadUrl =
          `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(FIREBASE_CONFIG.storageBucket)}/o` +
          `?uploadType=media&name=${encodeURIComponent(storagePath)}`;
        const res = await fetch(uploadUrl, {
          method: 'POST',
          headers: {
            'Content-Type': optimized.mime || 'image/jpeg',
            'Authorization': 'Firebase ' + idToken
          },
          body: optimized.blob
        });
        if (res.ok) {
          const meta = await res.json();
          const dlToken = meta.downloadTokens ? meta.downloadTokens.split(',')[0] : '';
          const publicUrl =
            `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(FIREBASE_CONFIG.storageBucket)}/o/` +
            `${encodeURIComponent(storagePath)}?alt=media` +
            (dlToken ? `&token=${encodeURIComponent(dlToken)}` : '');
          return { url: publicUrl, storage: 'firebase-storage' };
        }
      } catch (e) {
        // Fallback automatico para RTDB (ex: projeto Spark sem Storage habilitado)
      }
    }

    // 2. Fallback: salva imagem otimizada em dataUrl (direto no RTDB)
    return { url: optimized.dataUrl, storage: 'realtime-db' };
  }

  /* ============================================================
     FIREBASE AUTH REST API (LOGIN, REFRESH, TROCAR SENHA, RESET)
     ============================================================ */
  function translateFirebaseError(code) {
    const map = {
      INVALID_LOGIN_CREDENTIALS: 'E-mail ou senha incorretos.',
      EMAIL_NOT_FOUND: 'E-mail nao encontrado no Firebase Auth.',
      INVALID_PASSWORD: 'Senha incorreta.',
      USER_DISABLED: 'Esta conta foi desativada.',
      TOO_MANY_ATTEMPTS_TRY_LATER: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.',
      WEAK_PASSWORD: 'A nova senha precisa ter pelo menos 6 caracteres.',
      CREDENTIAL_TOO_OLD_LOGIN_AGAIN: 'Faca login novamente para alterar a senha.',
      INVALID_EMAIL: 'Formato de e-mail invalido.',
      OPERATION_NOT_ALLOWED: 'Ative o provedor E-mail/Senha no Firebase Console -> Authentication.'
    };
    const key = String(code || '').split(':')[0].trim();
    return map[key] || code || 'Erro na autenticacao Firebase.';
  }

  async function signInWithEmailPassword(email, password) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (ALLOWED_ADMIN_EMAILS.length > 0 && !ALLOWED_ADMIN_EMAILS.includes(cleanEmail)) {
      throw new Error('Este e-mail nao tem permissao administrativa.');
    }

    const res = await fetch(
      `${AUTH_BASE}/accounts:signInWithPassword?key=${encodeURIComponent(FIREBASE_CONFIG.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          password: String(password || ''),
          returnSecureToken: true
        })
      }
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(translateFirebaseError(json && json.error && json.error.message));
    }

    const expiresInSec = Number(json.expiresIn || 3600);
    return {
      email: json.email || cleanEmail,
      localId: json.localId,
      idToken: json.idToken,
      refreshToken: json.refreshToken,
      expiresAt: Date.now() + (expiresInSec - 120) * 1000
    };
  }

  async function refreshIdToken(refreshToken) {
    const res = await fetch(
      `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(FIREBASE_CONFIG.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(refreshToken)}`
      }
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error('Sessao expirada. Faca login novamente.');
    }
    const expiresInSec = Number(json.expires_in || 3600);
    return {
      idToken: json.id_token,
      refreshToken: json.refresh_token || refreshToken,
      expiresAt: Date.now() + (expiresInSec - 120) * 1000
    };
  }

  async function changePassword(email, currentPassword, newPassword) {
    if (!newPassword || newPassword.length < 6) {
      throw new Error('A nova senha precisa ter no minimo 6 caracteres.');
    }
    // Re-autentica primeiro para garantir token recente e validar senha atual
    const freshAuth = await signInWithEmailPassword(email, currentPassword);

    const res = await fetch(
      `${AUTH_BASE}/accounts:update?key=${encodeURIComponent(FIREBASE_CONFIG.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idToken: freshAuth.idToken,
          password: newPassword,
          returnSecureToken: true
        })
      }
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(translateFirebaseError(json && json.error && json.error.message));
    }

    const expiresInSec = Number(json.expiresIn || 3600);
    return {
      email: json.email || freshAuth.email,
      localId: json.localId || freshAuth.localId,
      idToken: json.idToken || freshAuth.idToken,
      refreshToken: json.refreshToken || freshAuth.refreshToken,
      expiresAt: Date.now() + (expiresInSec - 120) * 1000
    };
  }

  async function sendPasswordReset(email) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const res = await fetch(
      `${AUTH_BASE}/accounts:sendOobCode?key=${encodeURIComponent(FIREBASE_CONFIG.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestType: 'PASSWORD_RESET',
          email: cleanEmail
        })
      }
    );
    const json = await res.json();
    if (!res.ok) {
      throw new Error(translateFirebaseError(json && json.error && json.error.message));
    }
    return true;
  }

  /* ============================================================
     SINCRONIZACAO INICIAL DA PAGINA (BLOQUEIA PRELOADER — ZERO FLASH)
     ============================================================ */
  let resolveReady;
  window.VetecCmsReady = new Promise(resolve => {
    resolveReady = resolve;
  });

  // Safety timeout absoluto para nunca travar o preloader caso sem internet
  const safetyTimer = setTimeout(() => resolveReady(), 3200);

  async function hydrateFromFirebase() {
    const pageKey = getPageKey();
    const galeriaId = document.body ? document.body.dataset.galeria : null;

    // 1. Aplica cache local imediatamente (0ms) antes mesmo da rede responder
    const cachedPage = readCache('page_' + pageKey);
    if (cachedPage) {
      applyPageData(cachedPage);
    }

    if (galeriaId) {
      const cachedGal = readCache('gallery_' + galeriaId);
      if (Array.isArray(cachedGal)) {
        window.VETEC_FIREBASE_GALLERY = window.VETEC_FIREBASE_GALLERY || {};
        window.VETEC_FIREBASE_GALLERY[galeriaId] = cachedGal;
        if (window.VetecGaleria) {
          window.VetecGaleria.render(galeriaId, cachedGal);
        }
      }
    }

    // 2. Busca dados atualizados no Firebase Realtime Database
    try {
      const tasks = [
        dbGet(`cms/pages/${pageKey}`).catch(() => null)
      ];
      if (galeriaId) {
        tasks.push(dbGet(`cms/galleries/${galeriaId}`).catch(() => null));
      }

      const [remotePage, remoteGal] = await Promise.all(tasks);

      if (remotePage && typeof remotePage === 'object') {
        writeCache('page_' + pageKey, remotePage);
        const changedImgs = applyPageData(remotePage);
        await waitForImages(changedImgs, 1500);
      }

      if (galeriaId && Array.isArray(remoteGal)) {
        writeCache('gallery_' + galeriaId, remoteGal);
        window.VETEC_FIREBASE_GALLERY = window.VETEC_FIREBASE_GALLERY || {};
        window.VETEC_FIREBASE_GALLERY[galeriaId] = remoteGal;
        if (window.VetecGaleria) {
          window.VetecGaleria.render(galeriaId, remoteGal);
        }
      }
    } catch (err) {
      console.warn('[VetecFirebaseCMS] Usando conteudo padrao/cache:', err.message);
    } finally {
      clearTimeout(safetyTimer);
      resolveReady();
      document.dispatchEvent(new CustomEvent('vetec:cms-hydrated'));
    }
  }

  // Inicia hidratacao assim que o DOM estiver pronto
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', hydrateFromFirebase);
  } else {
    hydrateFromFirebase();
  }

  /* ============================================================
     API GLOBAL EXPORTADA
     ============================================================ */
  window.VetecFirebase = {
    config: FIREBASE_CONFIG,
    getPageKey,
    sanitizeRichHtml,
    sanitizeListHtml,
    applyImageEditToEl,
    applyPageData,
    readCache,
    writeCache,
    dbGet,
    dbWrite,
    optimizeImageFile,
    uploadImageToFirebase,
    signInWithEmailPassword,
    refreshIdToken,
    changePassword,
    sendPasswordReset
  };
})();
