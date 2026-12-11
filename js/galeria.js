/* ============================================================
   galeria.js — Renderiza as galerias a partir de galerias.json
   com fallback automatico para dados/galerias-data.js (file://)
   - Renderiza apenas as 6 fotos iniciais no DOM (evita carregar
     54 fotos escondidas na abertura da pagina)
   - Botao "Ver mais X fotos" cria e revela o restante sob demanda
   - Suporta ajustes de angulo, zoom, espelhamento e enquadramento
   - Expoe window.VetecGaleria para atualizacao em tempo real no painel
   ============================================================ */

(function () {
  const TOTAL_INICIAL = 6;
  let dadosCarregados = null;
  let ultimaAssinatura = '';

  function montarEstiloImagem(img) {
    const rot = Number(img.rotation || 0);
    const scale = Number(img.scale || 1);
    const flipX = img.flipX ? -1 : 1;
    const flipY = img.flipY ? -1 : 1;
    const posX = img.posX !== undefined && img.posX !== null ? Number(img.posX) : 50;
    const posY = img.posY !== undefined && img.posY !== null ? Number(img.posY) : 50;

    const ajustada = rot !== 0 || scale !== 1 || flipX !== 1 || flipY !== 1 || posX !== 50 || posY !== 50;
    if (!ajustada) return null;

    return { rot, scale, flipX, flipY, posX, posY };
  }

  function criarCardFoto(img, index) {
    const item = document.createElement('div');
    item.className = 'gallery-item';
    item.dataset.galleryIndex = String(index);

    const imgEl = document.createElement('img');
    imgEl.src = img._previewSrc || img.src;
    imgEl.alt = img.alt || '';
    imgEl.loading = 'lazy';
    imgEl.decoding = 'async';

    const ajuste = montarEstiloImagem(img);
    if (ajuste) {
      imgEl.setAttribute('data-cms-adjusted', 'true');
      imgEl.style.setProperty('--cms-rotate', ajuste.rot + 'deg');
      imgEl.style.setProperty('--cms-scale', String(ajuste.scale));
      imgEl.style.setProperty('--cms-flip-x', String(ajuste.flipX));
      imgEl.style.setProperty('--cms-flip-y', String(ajuste.flipY));
      imgEl.style.setProperty('--cms-pos-x', ajuste.posX + '%');
      imgEl.style.setProperty('--cms-pos-y', ajuste.posY + '%');
    }

    item.appendChild(imgEl);
    return item;
  }

  function renderizarGaleria(imagens, galeriaId, forcar) {
    const galleryGrid = document.querySelector('.service-gallery .gallery-grid');
    if (!galleryGrid) return;

    const lista = Array.isArray(imagens) ? imagens : [];

    // Evita re-renderizar identico (ex: cache + resposta identica do Firebase)
    const assinatura = galeriaId + '|' + lista.length + '|' +
      lista.slice(0, 8).map(i => (i._previewSrc || i.src || '') + ':' + (i.rotation || 0) + ':' + (i.scale || 1)).join(',');
    if (!forcar && assinatura === ultimaAssinatura && galleryGrid.children.length > 0) {
      return;
    }
    ultimaAssinatura = assinatura;

    const oldWrapper = galleryGrid.parentNode
      ? galleryGrid.parentNode.querySelector('.gallery-ver-mais-wrapper')
      : null;
    if (oldWrapper) oldWrapper.remove();

    if (lista.length === 0) {
      galleryGrid.innerHTML =
        '<p class="gallery-empty-msg" style="grid-column:1/-1;text-align:center;color:#64748b;padding:30px 0;">Nenhuma foto cadastrada nesta galeria ainda.</p>';
      document.dispatchEvent(new CustomEvent('galeria:renderizada', { detail: { galeriaId, total: 0 } }));
      return;
    }

    // Renderiza apenas as 6 fotos iniciais (as demais so entram no DOM ao clicar "Ver mais")
    const iniciais = lista.slice(0, TOTAL_INICIAL);
    const fragment = document.createDocumentFragment();
    iniciais.forEach((img, index) => {
      fragment.appendChild(criarCardFoto(img, index));
    });

    galleryGrid.innerHTML = '';
    galleryGrid.appendChild(fragment);

    const total = lista.length;

    if (total > TOTAL_INICIAL) {
      const restantes = total - TOTAL_INICIAL;
      const label = restantes > 1 ? 'fotos' : 'foto';

      const wrapper = document.createElement('div');
      wrapper.className = 'gallery-ver-mais-wrapper';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gallery-ver-mais';
      btn.setAttribute('aria-label', `Ver mais ${restantes} ${label}`);
      btn.innerHTML = `
        <i class="fa-solid fa-images"></i>
        <span>Ver mais ${restantes} ${label}</span>
        <i class="fa-solid fa-chevron-down"></i>
      `;

      wrapper.appendChild(btn);
      galleryGrid.parentNode.appendChild(wrapper);

      btn.addEventListener('click', function () {
        const extras = lista.slice(TOTAL_INICIAL);
        const extraFrag = document.createDocumentFragment();
        const novosEls = [];

        extras.forEach((img, i) => {
          const card = criarCardFoto(img, TOTAL_INICIAL + i);
          card.style.opacity = '0';
          card.style.transform = 'scale(0.92)';
          extraFrag.appendChild(card);
          novosEls.push(card);
        });

        galleryGrid.appendChild(extraFrag);

        novosEls.forEach((item, i) => {
          requestAnimationFrame(() => {
            setTimeout(() => {
              item.style.transition =
                'opacity 0.45s ease, transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1)';
              item.style.opacity = '1';
              item.style.transform = 'scale(1)';
            }, Math.min(i * 40, 450));
          });
        });

        wrapper.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
        wrapper.style.opacity = '0';
        wrapper.style.transform = 'translateY(-10px)';
        setTimeout(() => wrapper.remove(), 320);
      });
    }

    document.dispatchEvent(new CustomEvent('galeria:renderizada', { detail: { galeriaId, total } }));
  }

  function carregarDadosGaleria() {
    const usarFallback = () => {
      if (window.VETEC_GALERIAS && typeof window.VETEC_GALERIAS === 'object') {
        return Promise.resolve(window.VETEC_GALERIAS);
      }
      return Promise.reject(new Error('Dados de galeria indisponiveis'));
    };

    if (window.location.protocol === 'file:') {
      return usarFallback();
    }

    return fetch('dados/galerias.json', { cache: 'default' })
      .then(res => {
        if (!res.ok) throw new Error('Falha HTTP ao carregar galerias.json');
        return res.json();
      })
      .catch(() => usarFallback());
  }

  function iniciar() {
    const galleryGrid = document.querySelector('.service-gallery .gallery-grid');
    if (!galleryGrid) return;

    const galeriaId = document.body.dataset.galeria;
    if (!galeriaId) {
      console.warn('[galeria.js] Atributo data-galeria nao encontrado no <body>.');
      return;
    }

    carregarDadosGaleria()
      .then(dados => {
        dadosCarregados = Object.assign({}, dados);
        if (window.VETEC_FIREBASE_GALLERY && Array.isArray(window.VETEC_FIREBASE_GALLERY[galeriaId])) {
          dadosCarregados[galeriaId] = window.VETEC_FIREBASE_GALLERY[galeriaId];
        }
        const imagens = dadosCarregados[galeriaId] || [];
        renderizarGaleria(imagens, galeriaId, false);
      })
      .catch(err => {
        console.error('[galeria.js]', err);
        galleryGrid.innerHTML =
          '<p style="grid-column:1/-1;text-align:center;color:#64748b;padding:30px 0;">Nao foi possivel carregar a galeria.</p>';
      });
  }

  window.VetecGaleria = {
    getAll: function () {
      return dadosCarregados || window.VETEC_GALERIAS || {};
    },
    getCurrent: function () {
      const id = document.body.dataset.galeria;
      const all = this.getAll();
      return id ? (all[id] || []) : [];
    },
    setData: function (novosDados) {
      dadosCarregados = novosDados;
      window.VETEC_GALERIAS = novosDados;
      const id = document.body.dataset.galeria;
      if (id) renderizarGaleria(novosDados[id] || [], id, true);
    },
    render: function (galeriaId, imagens) {
      const id = galeriaId || document.body.dataset.galeria;
      if (!dadosCarregados) dadosCarregados = Object.assign({}, window.VETEC_GALERIAS || {});
      dadosCarregados[id] = imagens;
      window.VETEC_GALERIAS = dadosCarregados;
      renderizarGaleria(imagens, id, true);
    },
    reload: function () {
      ultimaAssinatura = '';
      iniciar();
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
