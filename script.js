document.addEventListener('DOMContentLoaded', function() {

    // ================================================================
    // PRELOADER (aguarda DOM + Firebase com limite maximo para ZERO flash e sem travar)
    // ================================================================
    const preloader = document.getElementById('preloader');
    if (preloader) {
        let hidden = false;
        function hidePreloader() {
            if (hidden) return;
            hidden = true;
            preloader.classList.add('hide');
            setTimeout(function() {
                preloader.style.display = 'none';
            }, 650);
        }

        const cmsDone = window.VetecCmsReady
            ? window.VetecCmsReady.catch(function() {})
            : Promise.resolve();

        // Nao espera imagens lazy/galeria pesada bloquearem a tela; limite maximo de 1.8s
        Promise.race([
            cmsDone,
            new Promise(function(resolve) { setTimeout(resolve, 1800); })
        ]).then(function() {
            setTimeout(hidePreloader, 120);
        });
    }

    // ================================================================
    // HEADER — TRANSPARENTE NO TOPO + GLASS AO SCROLLAR
    // ================================================================
    const header = document.querySelector('header');
    const heroSection = document.querySelector('.hero-section');

    if (header) {
        // Se a página tem hero escuro, ativa modo transparente no topo
        if (heroSection) {
            header.classList.add('header-transparent');
        }

        const toggleHeaderGlass = () => {
            header.classList.toggle('scrolled', window.scrollY > 50);
        };

        window.addEventListener('scroll', toggleHeaderGlass, { passive: true });
        toggleHeaderGlass();
    }

    // ================================================================
    // MENU MOBILE
    // ================================================================
    const mobileMenu = document.getElementById('mobile-menu');
    const navLinks = document.querySelector('.nav-links');
    const navItems = document.querySelectorAll('.nav-links li a');

    if (mobileMenu && navLinks) {
        mobileMenu.addEventListener('click', function(e) {
            e.preventDefault();
            navLinks.classList.toggle('active');
            const icon = this.querySelector('i');
            if (icon) {
                if (navLinks.classList.contains('active')) {
                    icon.classList.replace('fa-bars', 'fa-xmark');
                } else {
                    icon.classList.replace('fa-xmark', 'fa-bars');
                }
            }
        });

        navItems.forEach(function(item) {
            item.addEventListener('click', function() {
                navLinks.classList.remove('active');
                const icon = mobileMenu.querySelector('i');
                if (icon) {
                    icon.classList.replace('fa-xmark', 'fa-bars');
                }
            });
        });
    }

    // ================================================================
    // FORMULÁRIO
    // ================================================================
    const formContato = document.getElementById('formContato');

    if (formContato) {
        formContato.addEventListener('submit', function() {
            // NÃO chamamos preventDefault — o FormSubmit cuida do envio
            const btnSubmit = formContato.querySelector('button[type="submit"]');

            btnSubmit.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Processando...';
            btnSubmit.style.opacity = '0.7';
            btnSubmit.style.cursor = 'wait';
            btnSubmit.disabled = true;

            // Feedback visual enquanto o FormSubmit redireciona
            setTimeout(function() {
                btnSubmit.style.opacity = '1';
                btnSubmit.style.cursor = 'default';
                btnSubmit.classList.add('btn-success');
                btnSubmit.innerHTML = '<i class="fa-solid fa-check" style="margin-right: 8px;"></i> Orçamento Enviado!';
                formContato.reset();
            }, 800);
        });
    }

    // ================================================================
    // ESTATÍSTICAS ANIMADAS
    // ================================================================
    const counters = document.querySelectorAll('.counter');

    function runCounters() {
        counters.forEach(function(counter) {
            const target = +counter.getAttribute('data-target');
            const current = +counter.innerText;
            const increment = target / 150;

            if (current < target) {
                counter.innerText = Math.ceil(current + increment);
                setTimeout(runCounters, 15);
            } else {
                counter.innerText = target;
            }
        });
    }

    const sectionMetricas = document.getElementById('metricas');
    let animated = false;

    if (sectionMetricas) {
        window.addEventListener('scroll', function() {
            const sectionPos = sectionMetricas.getBoundingClientRect().top;
            const screenPos = window.innerHeight / 1.2;

            if (sectionPos < screenPos && !animated) {
                runCounters();
                animated = true;
            }
        });
    }

    // ================================================================
    // ANIMAÇÕES DE REVELAÇÃO (SCROLL REVEAL)
    // ================================================================
    const revealElements = document.querySelectorAll('.servico-card, .about-text, .contact-info');

    const revealObserver = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
            if (entry.isIntersecting) {
                entry.target.classList.add('revealed');
            }
        });
    }, { threshold: 0.15 });

    revealElements.forEach(function(el) {
        revealObserver.observe(el);
    });

    // ================================================================
    // DELAY PARA ANIMAÇÃO DOS CARDS (EFEITO CASCATA)
    // ================================================================
    const cards = document.querySelectorAll('.servico-card');
    cards.forEach(function(card, index) {
        card.style.transitionDelay = (index * 0.08) + 's';
    });

    // ================================================================
    // FECHAR MENU MOBILE AO CLICAR EM LINK EXTERNO (páginas de serviço)
    // ================================================================
    const serviceLinks = document.querySelectorAll('.card-servico');
    if (serviceLinks.length > 0 && window.location.pathname.includes('servico-')) {
        const mobileMenuIcon = document.querySelector('.menu-toggle i');
        if (mobileMenuIcon) {
            mobileMenuIcon.classList.replace('fa-xmark', 'fa-bars');
            if (navLinks) navLinks.classList.remove('active');
        }
    }

    // ================================================================
    // CARROSSEL - SOBRE NÓS
    // ================================================================
    const container = document.querySelector('.about-image.carousel-container');
    if (container) {
        const slides = container.querySelectorAll('.carousel-slide');
        const dots = container.querySelectorAll('.dot');
        const prevBtn = container.querySelector('.carousel-arrow.prev');
        const nextBtn = container.querySelector('.carousel-arrow.next');
        let currentIndex = 0;
        let interval = null;
        const intervalTime = 5000;

        function goToSlide(index) {
            slides.forEach(function(slide) {
                slide.classList.remove('active');
            });
            dots.forEach(function(dot) {
                dot.classList.remove('active');
            });

            if (index < 0) {
                currentIndex = slides.length - 1;
            } else if (index >= slides.length) {
                currentIndex = 0;
            } else {
                currentIndex = index;
            }

            slides[currentIndex].classList.add('active');
            dots[currentIndex].classList.add('active');
        }

        function nextSlide() {
            goToSlide(currentIndex + 1);
        }

        function prevSlide() {
            goToSlide(currentIndex - 1);
        }

        if (prevBtn) {
            prevBtn.addEventListener('click', function(e) {
                e.stopPropagation();
                prevSlide();
                resetInterval();
            });
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', function(e) {
                e.stopPropagation();
                nextSlide();
                resetInterval();
            });
        }

        dots.forEach(function(dot, index) {
            dot.addEventListener('click', function(e) {
                e.stopPropagation();
                goToSlide(index);
                resetInterval();
            });
        });

        function resetInterval() {
            if (interval) {
                clearInterval(interval);
                interval = null;
            }
            startInterval();
        }

        function startInterval() {
            if (interval) clearInterval(interval);
            interval = setInterval(nextSlide, intervalTime);
        }

        container.addEventListener('mouseenter', function() {
            if (interval) {
                clearInterval(interval);
                interval = null;
            }
        });

        container.addEventListener('mouseleave', function() {
            startInterval();
        });

        // Touch / Swipe
        let touchStartX = 0;
        let touchEndX = 0;

        container.addEventListener('touchstart', function(e) {
            touchStartX = e.changedTouches[0].screenX;
        }, { passive: true });

        container.addEventListener('touchend', function(e) {
            touchEndX = e.changedTouches[0].screenX;
            const diff = touchStartX - touchEndX;
            if (Math.abs(diff) > 50) {
                if (diff > 0) {
                    nextSlide();
                } else {
                    prevSlide();
                }
                resetInterval();
            }
        }, { passive: true });

        goToSlide(0);
        startInterval();
    }

// ================================================================
// LIGHTBOX - estilo carrossel (com fade via classes)
// ================================================================

(function() {
    const lightbox = document.getElementById('lightbox');
    if (!lightbox) return;

    const wrapper = lightbox.querySelector('.lightbox-image-wrapper');
    const lightboxImg = document.getElementById('lightbox-img');
    const closeBtn = document.querySelector('.lightbox-close');
    const prevBtn = document.getElementById('lbPrev');
    const nextBtn = document.getElementById('lbNext');

    let currentImages = [];
    let currentIndex = 0;
    let isTransitioning = false;

    // Abrir lightbox
    function openLightbox(imagesArray, index) {
        if (!imagesArray || imagesArray.length === 0) return;
        currentImages = imagesArray;
        currentIndex = index;

        // Prepara a imagem
        updateImage();

        // Exibe o lightbox (com opacidade 0) e força reflow
        lightbox.style.display = 'flex';
        void lightbox.offsetWidth;

        // Ativa o lightbox (fade in do fundo)
        lightbox.classList.add('active');

        // Após um pequeno delay, mostra a imagem com escala
        setTimeout(function() {
            wrapper.classList.add('visible');
        }, 300);

        document.body.style.overflow = 'hidden';
        isTransitioning = false;
    }

    // Atualiza o src da imagem (sem alterar classes)
    function updateImage() {
        const imgData = currentImages[currentIndex];
        if (imgData) {
            lightboxImg.src = imgData.src;
            lightboxImg.alt = imgData.alt || '';
        }
    }

    // Navegação
    function goToPrev() {
        if (isTransitioning || currentImages.length === 0) return;
        isTransitioning = true;

        // Remove a classe visible (fade out)
        wrapper.classList.remove('visible');

        // Após a transição, troca a imagem e faz fade in
        setTimeout(function() {
            currentIndex = (currentIndex - 1 + currentImages.length) % currentImages.length;
            updateImage();
            // Força reflow para a transição ser aplicada
            void wrapper.offsetWidth;
            wrapper.classList.add('visible');
            isTransitioning = false;
        }, 300); // mesmo tempo da transição de opacidade
    }

    function goToNext() {
        if (isTransitioning || currentImages.length === 0) return;
        isTransitioning = true;

        wrapper.classList.remove('visible');

        setTimeout(function() {
            currentIndex = (currentIndex + 1) % currentImages.length;
            updateImage();
            void wrapper.offsetWidth;
            wrapper.classList.add('visible');
            isTransitioning = false;
        }, 300);
    }

    // Fechar
    function closeLightbox() {
        // Remove a classe visible para esconder a imagem
        wrapper.classList.remove('visible');
        lightbox.classList.remove('active');

        document.body.style.overflow = '';

        setTimeout(function() {
            lightbox.style.display = 'none';
            isTransitioning = false;
        }, 400);
    }

    // Event listeners (iguais aos anteriores)
    if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
    if (prevBtn) {
        prevBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            goToPrev();
        });
    }
    if (nextBtn) {
        nextBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            goToNext();
        });
    }

    lightbox.addEventListener('click', function(e) {
        if (e.target === lightbox) closeLightbox();
    });

    document.addEventListener('keydown', function(e) {
        if (!lightbox.classList.contains('active')) return;
        if (e.key === 'Escape') {
            closeLightbox();
        } else if (e.key === 'ArrowLeft') {
            goToPrev();
            e.preventDefault();
        } else if (e.key === 'ArrowRight') {
            goToNext();
            e.preventDefault();
        }
    });

    // Delegação de cliques em imagens
    document.addEventListener('click', function(e) {
        const img = e.target.closest('.gallery-item img, .treinamento-img img, .carousel-slide img');
        if (!img) return;
        e.stopPropagation();

        let container = img.closest('.gallery-grid, .treinamento-galeria, .carousel-slides');
        let allImgs = [];

        if (container && container.classList.contains('gallery-grid') && window.VetecGaleria) {
            allImgs = window.VetecGaleria.getCurrent().map(function(item) {
                return { src: item._previewSrc || item.src, alt: item.alt || '' };
            });
        } else if (container) {
            allImgs = Array.from(container.querySelectorAll('img')).map(function(img) {
                return { src: img.src, alt: img.alt || '' };
            });
        } else {
            allImgs = [{ src: img.src, alt: img.alt || '' }];
        }

        const clickedAttr = img.getAttribute('src');
        const index = allImgs.findIndex(function(item) {
            return item.src === img.src || item.src === clickedAttr;
        });

        openLightbox(allImgs, index >= 0 ? index : 0);
    });

})();

});

// ================================================================
// MODAL - FAÇA PARTE DA NOSSA EQUIPE
// ================================================================

const fileInput = document.getElementById('teamCurriculo');
const fileNameSpan = document.querySelector('.file-upload-filename');

if (fileInput && fileNameSpan) {
    fileInput.addEventListener('change', function() {
        if (this.files && this.files.length > 0) {
            fileNameSpan.textContent = this.files[0].name;
            fileNameSpan.classList.add('has-file');
        } else {
            fileNameSpan.textContent = 'Nenhum arquivo selecionado';
            fileNameSpan.classList.remove('has-file');
        }
    });
}

(function() {
    const modal = document.getElementById('teamModal');
    if (!modal) return;
    const openBtn = document.getElementById('openTeamModal');
    const closeBtn = document.querySelector('.team-modal-close');
    const form = document.getElementById('teamForm');

    // Abrir modal
    if (openBtn) {
        openBtn.addEventListener('click', function(e) {
            e.preventDefault();
            modal.style.display = 'flex';
            void modal.offsetWidth; // reflow
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
        });
    }

    // Fechar modal
    function closeModal() {
        modal.classList.remove('active');
        document.body.style.overflow = '';
        setTimeout(function() {
            if (!modal.classList.contains('active')) {
                modal.style.display = 'none';
            }
        }, 300);
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', closeModal);
    }

    modal.addEventListener('click', function(e) {
        if (e.target === modal) closeModal();
    });

    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && modal.classList.contains('active')) {
            closeModal();
        }
    });

    // Submissão do formulário (feedback visual)
    if (form) {
        form.addEventListener('submit', function(e) {
            // O FormSubmit já faz o envio, mas podemos dar um feedback
            const btn = form.querySelector('.team-submit-btn');
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Enviando...';
            btn.disabled = true;
            btn.style.opacity = '0.7';
            btn.style.cursor = 'wait';

            // O envio é feito pelo action do form, então não precisamos de e.preventDefault()
            // O feedback será restaurado após o redirecionamento ou se houver erro,
            // mas como o form redireciona, não precisamos nos preocupar.
            // Por segurança, restauramos após 5s (caso o redirecionamento falhe)
            setTimeout(function() {
                btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Enviar currículo';
                btn.disabled = false;
                btn.style.opacity = '1';
                btn.style.cursor = 'pointer';
            }, 5000);
        });
    }

})();
