/* ============================================================
   servico-extras.js
   - Barra de progresso de scroll no topo
   - Botão "Voltar ao topo"
   - Serviços relacionados (auto-injetado nas páginas de serviço)
   - FAQ com acordeão (auto-injetado nas páginas de serviço)
   ============================================================ */

document.addEventListener('DOMContentLoaded', function() {

    /* ============================================================
       1. BARRA DE PROGRESSO NO TOPO
       ============================================================ */
    const progressBar = document.createElement('div');
    progressBar.className = 'scroll-progress';
    document.body.appendChild(progressBar);

    function updateProgress() {
        const scrollTop = window.scrollY;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const percent = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
        progressBar.style.width = percent + '%';
    }

    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);
    updateProgress();


    /* ============================================================
       2. SCROLL TO TOP
       ============================================================ */
    const scrollTopBtn = document.createElement('button');
    scrollTopBtn.className = 'scroll-to-top';
    scrollTopBtn.setAttribute('aria-label', 'Voltar ao topo');
    scrollTopBtn.innerHTML = '<i class="fa-solid fa-arrow-up"></i>';
    document.body.appendChild(scrollTopBtn);

    function toggleScrollTop() {
        scrollTopBtn.classList.toggle('visible', window.scrollY > 500);
    }

    window.addEventListener('scroll', toggleScrollTop, { passive: true });
    toggleScrollTop();

    scrollTopBtn.addEventListener('click', function() {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });


    /* ============================================================
       3. SERVIÇOS RELACIONADOS + FAQ
       (só roda nas páginas com <body data-galeria="...">)
       ============================================================ */
    const galeriaId = document.body.dataset.galeria;
    const ctaSection = document.querySelector('.service-cta');

    if (!galeriaId || !ctaSection) return;

    // ---------- Dados dos serviços ----------
    const SERVICOS = {
        caldeiraria: {
            nome: 'Caldeiraria Industrial',
            descricao: 'Fabricação e montagem de estruturas, tubulações e equipamentos metálicos.',
            link: 'servico-caldeiraria.html',
            icone: 'fa-industry'
        },
        solda: {
            nome: 'Solda Especializada',
            descricao: 'Processos TIG, MIG/MAG e eletrodo revestido com qualificação AWS.',
            link: 'servico-solda.html',
            icone: 'fa-fire'
        },
        usinagem: {
            nome: 'Usinagem de Precisão',
            descricao: 'Torneamento, fresamento e fabricação de peças com tolerâncias micrométricas.',
            link: 'servico-usinagem.html',
            icone: 'fa-gears'
        },
        mecanica: {
            nome: 'Mecânica Industrial',
            descricao: 'Diagnóstico, manutenção e recuperação de equipamentos rotativos.',
            link: 'servico-mecanica.html',
            icone: 'fa-wrench'
        },
        montagem: {
            nome: 'Montagem & Manutenção',
            descricao: 'Montagem em campo, paradas programadas e atendimento 24/7.',
            link: 'servico-montagem.html',
            icone: 'fa-screwdriver-wrench'
        },
        engenharia: {
            nome: 'Engenharia & Projetos',
            descricao: 'Projetos executivos, análises estruturais e dimensionamento de sistemas.',
            link: 'servico-engenharia.html',
            icone: 'fa-compass-drafting'
        }
    };

    // ---------- Mapeamento de serviços relacionados ----------
    const RELACIONADOS = {
        caldeiraria: ['solda', 'usinagem', 'montagem'],
        solda:       ['caldeiraria', 'usinagem', 'montagem'],
        usinagem:    ['caldeiraria', 'mecanica', 'engenharia'],
        mecanica:    ['montagem', 'usinagem', 'solda'],
        montagem:    ['mecanica', 'caldeiraria', 'solda'],
        engenharia:  ['caldeiraria', 'usinagem', 'mecanica']
    };

    // ---------- FAQ por serviço ----------
    const FAQ_DATA = {
        caldeiraria: [
            { q: 'Vocês fazem projeto e execução ou só a execução?', a: 'Ambos. Desenvolvemos o projeto executivo completo e executamos a fabricação e montagem em campo, garantindo a integridade técnica do início ao fim.' },
            { q: 'Qual o prazo médio para um projeto de caldeiraria?', a: 'Depende da complexidade. Projetos padrão levam entre 15 e 45 dias. Grandes estruturas ou tubulações complexas podem demandar mais tempo — sempre alinhamos o cronograma antes de iniciar.' },
            { q: 'Atendem fora de Catalão e região?', a: 'Sim. Atendemos toda a região e demais estados, com equipe móvel treinada para montagem em campo, respeitando os requisitos de segurança de cada planta.' },
            { q: 'Emitem certificados de qualidade e relatórios técnicos?', a: 'Sim. Todos os projetos são entregues com relatório técnico detalhado e as certificações aplicáveis (NR-12, NR-13, AWS, ASME, conforme o escopo).' },
            { q: 'Trabalham com aço inox e materiais especiais?', a: 'Sim. Trabalhamos com aço carbono, aço inoxidável, ligas especiais e materiais dissimilares, conforme especificação técnica do projeto.' }
        ],
        engenharia: [
            { q: 'Vocês desenvolvem projeto executivo completo?', a: 'Sim. Entregamos projeto executivo com memoriais de cálculo, especificações técnicas, listas de materiais e desenhos detalhados para fabricação e montagem.' },
            { q: 'Quais softwares e ferramentas utilizam?', a: 'Utilizamos ferramentas CAD e CAE para modelagem 3D, simulações estruturais e análise de elementos finitos, garantindo precisão e confiabilidade.' },
            { q: 'Fazem levantamento em campo?', a: 'Sim. Realizamos levantamentos topográficos e georreferenciamento com equipamentos de precisão, base para projetos de ampliação, reforma ou retrofit.' },
            { q: 'Emitem ART e documentação técnica?', a: 'Sim. Todos os projetos são entregues com a documentação técnica exigida pelas normas aplicáveis, incluindo ART quando necessário.' },
            { q: 'Trabalham com retrofit de plantas existentes?', a: 'Sim, retrofit é uma das nossas especialidades. Avaliamos a estrutura e sistemas existentes e propomos soluções integradas de atualização.' }
        ],
        mecanica: [
            { q: 'Vocês fazem análise de vibração e termografia?', a: 'Sim. Realizamos análise de vibração, termografia, ultrassom e alinhamento a laser com equipamentos de ponta, para diagnóstico preciso e preventivo.' },
            { q: 'Trabalham com redutores e motores de grande porte?', a: 'Sim. Contamos com prensas hidráulicas de 100t (vertical) e 150t (horizontal) para extração, montagem e recuperação de componentes pesados.' },
            { q: 'Fazem manutenção preventiva programada?', a: 'Sim. Elaboramos plano de manutenção personalizado por equipamento, com cronograma, checklists e relatórios periódicos.' },
            { q: 'Recuperam equipamentos ou só trocam peças?', a: 'Recuperamos sempre que tecnicamente viável, prolongando a vida útil dos ativos e reduzindo custos de substituição para o cliente.' },
            { q: 'Emitem relatório técnico das intervenções?', a: 'Sim. Cada intervenção é documentada com relatório técnico detalhado, contendo diagnóstico, ações executadas e recomendações.' }
        ],
        montagem: [
            { q: 'Atendem emergências 24 horas por dia?', a: 'Sim. Temos equipe de plantão para atendimento emergencial, com prontidão para mobilização rápida e redução do tempo de máquina parada.' },
            { q: 'Fazem paradas programadas de manutenção?', a: 'Sim. Planejamos e executamos paradas programadas com cronograma detalhado, equipe dedicada e supervisão técnica em campo.' },
            { q: 'Realizam alinhamento a laser?', a: 'Sim. Utilizamos alinhamento a laser e relógios comparadores para eixos, acoplamentos e sistemas rotativos de alta precisão.' },
            { q: 'Desmontam e remontam equipamentos em campo?', a: 'Sim, essa é uma das nossas especialidades. Executamos desmontagem, transporte, montagem e comissionamento no local do cliente.' },
            { q: 'Qual o raio de atendimento?', a: 'Atuamos em Catalão e toda a região, com possibilidade de atendimento em outros estados para projetos de maior porte.' }
        ],
        solda: [
            { q: 'Quais processos de soldagem vocês dominam?', a: 'Trabalhamos com TIG (GTAW), MIG/MAG (GMAW/FCAW) e Eletrodo Revestido (SMAW), além de soldagem de materiais especiais e dissimilares.' },
            { q: 'Os soldadores são certificados?', a: 'Sim. Nossos soldadores possuem qualificação conforme AWS, com procedimentos de soldagem documentados e aprovados.' },
            { q: 'Fazem ensaios não destrutivos (END)?', a: 'Sim. Realizamos inspeção visual, líquido penetrante e ultrassom diretamente; radiografia e outros ensaios via parceiros certificados.' },
            { q: 'Atendem em campo ou só em oficina?', a: 'Ambos. Executamos soldagem tanto em nossa oficina quanto em campo, respeitando os requisitos de segurança e qualidade de cada ambiente.' },
            { q: 'Emitem laudo técnico das soldas?', a: 'Sim. Todo serviço de solda sai com rastreabilidade total de cada cordão e relatório técnico assinado por profissional qualificado.' }
        ],
        usinagem: [
            { q: 'Fazem peças sob medida?', a: 'Sim. Produzimos desde peças unitárias até lotes, sempre conforme desenho ou amostra fornecida pelo cliente, com controle dimensional rigoroso.' },
            { q: 'Qual a tolerância dimensional que trabalham?', a: 'Trabalhamos com tolerâncias micrométricas, conforme a especificação técnica de cada projeto, utilizando centro de usinagem CNC 3 eixos.' },
            { q: 'Recuperam peças desgastadas?', a: 'Sim. Realizamos recuperação e retificação de componentes desgastados, prolongando a vida útil dos equipamentos e reduzindo custos.' },
            { q: 'Atendem pedidos com urgência?', a: 'Sim, avaliamos caso a caso. Temos capacidade de priorizar demandas emergenciais quando a planta do cliente está parada.' },
            { q: 'Trabalham com quais materiais?', a: 'Aço carbono, aço inox, alumínio, bronze, ferro fundido e ligas especiais, sempre conforme a aplicação e especificação do projeto.' }
        ]
    };


/* ---------- Injeta "Serviços Relacionados" (esteira) ---------- */
    if (RELACIONADOS[galeriaId]) {

        // Mapeia os serviços relacionados e adiciona a imagem
        const IMAGENS = {
            caldeiraria: 'img/caldeiraria.jpg',
            solda:       'img/solda.jpg',
            usinagem:    'img/usinagem.jpg',
            mecanica:    'img/mecanica.jpg',
            montagem:    'img/montagem.jpg',
            engenharia:  'img/engenharia.jpg'
        };

        // Monta o HTML de um card
        function montarCard(slug) {
            const s = SERVICOS[slug];
            if (!s) return '';
            return `
                <a href="${s.link}" class="related-card">
                    <div class="related-card-media">
                        <img src="${IMAGENS[slug]}" alt="${s.nome}" loading="lazy" decoding="async">
                        <div class="related-card-overlay"></div>
                        <div class="related-card-icon">
                            <i class="fa-solid ${s.icone}"></i>
                        </div>
                    </div>
                    <div class="related-card-body">
                        <h4>${s.nome}</h4>
                        <p>${s.descricao}</p>
                        <span class="related-card-link">
                            Ver serviço <i class="fa-solid fa-arrow-right"></i>
                        </span>
                    </div>
                </a>
            `;
        }

        // Monta um "slide" completo (todos os cards relacionados)
        const outros = Object.keys(SERVICOS).filter(k => k !== galeriaId);
        const cardsHtml = outros.map(montarCard).join('');
        const slideHtml = `<div class="related-slide">${cardsHtml}</div>`;

        // Duplica o slide para o loop infinito
        const trackHtml = slideHtml + slideHtml.replace('related-slide', 'related-slide" aria-hidden="true');

        ctaSection.insertAdjacentHTML('beforebegin', `
            <section class="service-related" id="servicos-relacionados">
                <div class="container">
                    <div class="section-title">
                        <span class="tag">Outros Serviços</span>
                        <h2>Serviços Relacionados</h2>
                    </div>
                </div>

                <div class="related-marquee">
                    <div class="related-track">
                        ${trackHtml}
                    </div>
                </div>
            </section>
        `);
    }

    /* ---------- Injeta "FAQ" ---------- */
    if (FAQ_DATA[galeriaId]) {
        const faqItems = FAQ_DATA[galeriaId].map((item, i) => `
            <div class="faq-item ${i === 0 ? 'open' : ''}">
                <button class="faq-question" type="button" aria-expanded="${i === 0 ? 'true' : 'false'}">
                    <span>${item.q}</span>
                    <i class="fa-solid fa-chevron-down"></i>
                </button>
                <div class="faq-answer">
                    <p>${item.a}</p>
                </div>
            </div>
        `).join('');

        ctaSection.insertAdjacentHTML('beforebegin', `
            <section class="service-faq" id="faq-servico">
                <div class="container">
                    <div class="section-title">
                        <span class="tag">Dúvidas Frequentes</span>
                        <h2>Perguntas Frequentes</h2>
                    </div>
                    <div class="faq-list">
                        ${faqItems}
                    </div>
                </div>
            </section>
        `);

        // Ativa o acordeão
        const faqItemsEl = document.querySelectorAll('.faq-item');
        faqItemsEl.forEach(item => {
            const btn = item.querySelector('.faq-question');
            btn.addEventListener('click', () => {
                const isOpen = item.classList.contains('open');

                // Fecha todos
                faqItemsEl.forEach(el => {
                    el.classList.remove('open');
                    el.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
                });

                // Abre o clicado (se não estava aberto)
                if (!isOpen) {
                    item.classList.add('open');
                    btn.setAttribute('aria-expanded', 'true');
                }
            });
        });
    }

});