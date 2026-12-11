/* ============================================================
   servico.js — Comportamentos unificados das páginas de serviço
   ============================================================ */

document.addEventListener('DOMContentLoaded', function() {

    // ============================================================
    // NAVEGAÇÃO RÁPIDA — DESTAQUE AO ROLAR (dinâmico)
    // ============================================================
    const navLinks = document.querySelectorAll('.service-nav ul li a');

    const sectionIds = Array.from(navLinks)
        .map(link => link.getAttribute('href'))
        .filter(href => href && href.startsWith('#'))
        .map(href => href.slice(1));

    const sections = sectionIds
        .map(id => document.getElementById(id))
        .filter(Boolean);

    function updateActiveLink() {
        let current = '';
        const scrollPos = window.scrollY + 100;

        sections.forEach(section => {
            const sectionTop = section.offsetTop;
            const sectionHeight = section.offsetHeight;
            if (scrollPos >= sectionTop && scrollPos < sectionTop + sectionHeight) {
                current = section.id;
            }
        });

        navLinks.forEach(link => {
            link.classList.toggle('active', link.getAttribute('href') === '#' + current);
        });
    }

    if (sections.length > 0) {
        window.addEventListener('scroll', updateActiveLink, { passive: true });
        window.addEventListener('load', updateActiveLink);
        updateActiveLink();
    }

    // ============================================================
    // MENU MOBILE
    // ============================================================
    const mobileMenu = document.getElementById('mobile-menu');
    const navLinksMenu = document.querySelector('.nav-links');

    if (mobileMenu && navLinksMenu) {
        mobileMenu.addEventListener('click', function(e) {
            e.preventDefault();
            navLinksMenu.classList.toggle('active');
            const icon = this.querySelector('i');
            if (icon) {
                if (navLinksMenu.classList.contains('active')) {
                    icon.classList.replace('fa-bars', 'fa-xmark');
                } else {
                    icon.classList.replace('fa-xmark', 'fa-bars');
                }
            }
        });

        document.querySelectorAll('.nav-links a').forEach(item => {
            item.addEventListener('click', () => {
                navLinksMenu.classList.remove('active');
                const icon = mobileMenu.querySelector('i');
                if (icon) icon.classList.replace('fa-xmark', 'fa-bars');
            });
        });
    }

    // ============================================================
    // ANIMAÇÕES DE ENTRADA (genérico)
    // ============================================================
    function animateOnScroll(selector, options) {
        const items = document.querySelectorAll(selector);
        if (items.length === 0) return;

        const {
            initialTransform = 'translateY(30px)',
            finalTransform = 'translateY(0)',
            threshold = 0.15,
            stagger = 100,
            duration = 0.6
        } = options || {};

        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry, index) => {
                if (entry.isIntersecting) {
                    setTimeout(() => {
                        entry.target.style.opacity = '1';
                        entry.target.style.transform = finalTransform;
                    }, index * stagger);
                    observer.unobserve(entry.target);
                }
            });
        }, {
            threshold,
            rootMargin: '0px 0px -50px 0px'
        });

        items.forEach(item => {
            item.style.opacity = '0';
            item.style.transform = initialTransform;
            item.style.transition = `opacity ${duration}s ease, transform ${duration}s ease`;
            observer.observe(item);
        });
    }

    // Cards de capacidade/processo
    animateOnScroll('.capability-item, .processo-item', {
        initialTransform: 'translateY(30px)',
        finalTransform: 'translateY(0)',
        stagger: 100,
        duration: 0.6
    });

    // Diferenciais
    animateOnScroll('.differentials-list li', {
        initialTransform: 'translateX(-20px)',
        finalTransform: 'translateX(0)',
        threshold: 0.1,
        stagger: 80,
        duration: 0.5
    });

    // ============================================================
    // GALERIA DINÂMICA — anima apenas os itens visíveis sem esconder ocultos
    // ============================================================
    function animarGaleria() {
        const items = document.querySelectorAll('.gallery-item:not(.gallery-item--oculto)');
        if (items.length === 0) return;

        if (!('IntersectionObserver' in window)) {
            items.forEach(item => {
                item.style.opacity = '1';
                item.style.transform = 'scale(1)';
            });
            return;
        }

        const obs = new IntersectionObserver((entries) => {
            entries.forEach((entry, index) => {
                if (entry.isIntersecting) {
                    setTimeout(() => {
                        entry.target.style.opacity = '1';
                        entry.target.style.transform = 'scale(1)';
                    }, index * 70);
                    obs.unobserve(entry.target);
                }
            });
        }, { threshold: 0.05 });

        items.forEach(item => {
            const rect = item.getBoundingClientRect();
            const jaVisivel = rect.top < window.innerHeight && rect.bottom > 0;
            if (jaVisivel) {
                item.style.opacity = '1';
                item.style.transform = 'scale(1)';
            } else {
                item.style.opacity = '0';
                item.style.transform = 'scale(0.96)';
                item.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
                obs.observe(item);
            }
        });
    }

    // Escuta o evento disparado pelo galeria.js quando os itens estão prontos
    document.addEventListener('galeria:renderizada', animarGaleria);
    if (document.querySelector('.gallery-item')) {
        animarGaleria();
    }

});