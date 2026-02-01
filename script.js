(() => {
    'use strict';

    // ========================================
    // SUPABASE CONFIG
    // Replace these with your actual Supabase project credentials
    // ========================================
    const SUPABASE_URL = 'YOUR_SUPABASE_URL';
    const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';

    // ========================================
    // MODE TOGGLE
    // ========================================
    const modeToggle = document.getElementById('modeToggle');
    const body = document.body;

    function setMode(isModern) {
        if (isModern) {
            body.classList.remove('retro');
            body.classList.add('modern');
        } else {
            body.classList.remove('modern');
            body.classList.add('retro');
        }
        localStorage.setItem('galleryMode', isModern ? 'modern' : 'retro');
    }

    const savedMode = localStorage.getItem('galleryMode');
    if (savedMode === 'retro') {
        modeToggle.checked = false;
        setMode(false);
    } else {
        modeToggle.checked = true;
        setMode(true);
    }

    modeToggle.addEventListener('change', () => {
        setMode(modeToggle.checked);
        if (modeToggle.checked) {
            requestAnimationFrame(() => {
                rebuildLayout(currentLayout);
                observeGalleryItems();
            });
        }
    });

    // ========================================
    // LAYOUT SWITCHER (Snake / Grid)
    // ========================================
    const layoutBtns = document.querySelectorAll('.layout-btn');
    const gallerySection = document.querySelector('.gallery-section');
    let currentLayout = 'snake';

    function rebuildLayout(layout) {
        currentLayout = layout;
        gallerySection.classList.remove('snake-layout', 'grid-layout');
        gallerySection.classList.add(layout + '-layout');

        if (layout === 'grid') {
            const rows = gallerySection.querySelectorAll('.snake-row');
            rows.forEach(row => {
                while (row.firstChild) {
                    gallerySection.appendChild(row.firstChild);
                }
                row.remove();
            });
        } else {
            const items = Array.from(gallerySection.querySelectorAll('.gallery-item'));
            items.forEach(item => item.remove());
            gallerySection.querySelectorAll('.snake-row').forEach(r => r.remove());
            for (let i = 0; i < items.length; i += 3) {
                const row = document.createElement('div');
                row.className = 'snake-row';
                for (let j = i; j < Math.min(i + 3, items.length); j++) {
                    row.appendChild(items[j]);
                }
                gallerySection.appendChild(row);
            }
        }
    }

    function setLayout(layout) {
        rebuildLayout(layout);
        layoutBtns.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.layout === layout);
        });
        localStorage.setItem('galleryLayout', layout);
        observeGalleryItems();
    }

    const savedLayout = localStorage.getItem('galleryLayout');
    if (savedLayout === 'grid') {
        setLayout('grid');
    }

    layoutBtns.forEach(btn => {
        btn.addEventListener('click', () => setLayout(btn.dataset.layout));
    });

    // ========================================
    // SCROLL-TRIGGERED REVEAL
    // ========================================
    let observer;

    function observeGalleryItems() {
        const items = document.querySelectorAll('.gallery-item');
        items.forEach(item => item.classList.remove('visible'));

        if (observer) observer.disconnect();

        observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    observer.unobserve(entry.target);
                }
            });
        }, {
            threshold: 0.15,
            rootMargin: '0px 0px -40px 0px'
        });

        items.forEach(item => observer.observe(item));
    }

    observeGalleryItems();

    // ========================================
    // LIGHTBOX
    // ========================================
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightboxImg');
    const lightboxCaption = document.getElementById('lightboxCaption');
    const closeBtn = lightbox.querySelector('.lightbox-close');
    const prevBtn = lightbox.querySelector('.lightbox-prev');
    const nextBtn = lightbox.querySelector('.lightbox-next');
    let currentIndex = 0;

    function getGalleryItems() {
        return document.querySelectorAll('.modern-mode .gallery-item');
    }

    function openLightbox(index) {
        const items = getGalleryItems();
        currentIndex = index;
        const item = items[index];
        const img = item.querySelector('img');
        const caption = item.querySelector('figcaption');

        const src = img.src.replace(/\/\d+\/\d+$/, '/1200/800');
        lightboxImg.src = src;
        lightboxImg.alt = img.alt;
        lightboxCaption.textContent = caption ? caption.textContent : '';

        lightbox.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function closeLightbox() {
        lightbox.classList.remove('active');
        document.body.style.overflow = '';
    }

    function showPrev() {
        const items = getGalleryItems();
        currentIndex = (currentIndex - 1 + items.length) % items.length;
        openLightbox(currentIndex);
    }

    function showNext() {
        const items = getGalleryItems();
        currentIndex = (currentIndex + 1) % items.length;
        openLightbox(currentIndex);
    }

    gallerySection.addEventListener('click', (e) => {
        const item = e.target.closest('.gallery-item');
        if (!item) return;
        const items = Array.from(getGalleryItems());
        const idx = items.indexOf(item);
        if (idx >= 0) openLightbox(idx);
    });

    closeBtn.addEventListener('click', closeLightbox);
    prevBtn.addEventListener('click', showPrev);
    nextBtn.addEventListener('click', showNext);

    lightbox.addEventListener('click', (e) => {
        if (e.target === lightbox) closeLightbox();
    });

    document.addEventListener('keydown', (e) => {
        if (!lightbox.classList.contains('active')) return;
        if (e.key === 'Escape') closeLightbox();
        if (e.key === 'ArrowLeft') showPrev();
        if (e.key === 'ArrowRight') showNext();
    });

    // ========================================
    // VISITOR COUNTER (Supabase-backed, localStorage fallback)
    // ========================================
    const visitorEl = document.getElementById('visitorCount');

    async function updateVisitorCount() {
        if (!visitorEl) return;

        if (isSupabaseConfigured()) {
            try {
                // Increment and fetch from Supabase
                await supabaseFetch('page_views', {
                    method: 'POST',
                    body: JSON.stringify({ page: 'home' }),
                });
                const res = await supabaseFetch('page_views?select=id&page=eq.home', {
                    headers: { 'Prefer': 'count=exact' }
                });
                const countHeader = res.headers.get('content-range');
                if (countHeader) {
                    const total = parseInt(countHeader.split('/')[1], 10);
                    visitorEl.textContent = total.toString().padStart(6, '0');
                    return;
                }
            } catch (err) {
                // Fall through to localStorage
            }
        }

        // Fallback: localStorage-based fake counter
        let count = parseInt(localStorage.getItem('visitorCount') || '0', 10);
        if (count === 0) {
            count = Math.floor(Math.random() * 50000) + 10000;
        }
        count += Math.floor(Math.random() * 5) + 1;
        localStorage.setItem('visitorCount', count.toString());
        visitorEl.textContent = count.toString().padStart(6, '0');
    }

    updateVisitorCount();

    // ========================================
    // RETRO NAVIGATION (gallery / about / guestbook)
    // ========================================
    const galleryView = document.getElementById('retroGalleryView');
    const guestbookView = document.getElementById('retroGuestbookView');
    const aboutView = document.getElementById('retroAboutView');

    function showRetroSection(section) {
        galleryView.style.display = 'none';
        guestbookView.style.display = 'none';
        aboutView.style.display = 'none';

        if (section === 'guestbook') {
            guestbookView.style.display = 'block';
            loadGuestbookEntries();
        } else if (section === 'about') {
            aboutView.style.display = 'block';
        } else {
            galleryView.style.display = 'block';
        }
    }

    document.addEventListener('click', (e) => {
        const navLink = e.target.closest('.retro-nav-link');
        if (navLink) {
            e.preventDefault();
            showRetroSection(navLink.dataset.section);
        }
    });

    // ========================================
    // MODERN NAVIGATION (gallery / about)
    // ========================================
    const modernGallery = document.getElementById('modernGallery');
    const modernAbout = document.getElementById('modernAbout');
    const modernNavLinks = document.querySelectorAll('.modern-nav-link');
    const layoutSwitcher = document.querySelector('.layout-switcher');

    function showModernSection(section) {
        modernGallery.style.display = 'none';
        modernAbout.style.display = 'none';
        layoutSwitcher.style.display = 'none';

        modernNavLinks.forEach(link => {
            link.classList.toggle('modern-nav-active', link.dataset.section === section);
        });

        if (section === 'modernAbout') {
            modernAbout.style.display = 'block';
        } else {
            modernGallery.style.display = 'block';
            layoutSwitcher.style.display = 'flex';
        }
    }

    modernNavLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            showModernSection(link.dataset.section);
        });
    });

    // ========================================
    // GUESTBOOK (Supabase)
    // ========================================
    const guestbookForm = document.getElementById('guestbookForm');
    const gbName = document.getElementById('gbName');
    const gbMessage = document.getElementById('gbMessage');
    const gbSubmit = document.getElementById('gbSubmit');
    const gbStatus = document.getElementById('gbStatus');
    const guestbookEntries = document.getElementById('guestbookEntries');

    function isSupabaseConfigured() {
        return SUPABASE_URL !== 'YOUR_SUPABASE_URL' && SUPABASE_ANON_KEY !== 'YOUR_SUPABASE_ANON_KEY';
    }

    async function supabaseFetch(path, options = {}) {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
            ...options,
            headers: {
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json',
                'Prefer': options.method === 'POST' ? 'return=representation' : undefined,
                ...options.headers,
            },
        });
        return res;
    }

    async function loadGuestbookEntries() {
        if (!isSupabaseConfigured()) {
            guestbookEntries.innerHTML = `
                <div class="guestbook-empty">
                    <p style="color:#ffff00;">Guestbook not connected yet!</p>
                    <p style="color:#808080; font-size:0.75rem; margin-top:8px;">
                        Set up Supabase and update SUPABASE_URL and SUPABASE_ANON_KEY in script.js
                    </p>
                </div>
            `;
            return;
        }

        guestbookEntries.innerHTML = '<div class="guestbook-loading">Loading entries...</div>';

        try {
            const res = await supabaseFetch('guestbook?order=created_at.desc&limit=50');
            if (!res.ok) throw new Error('Failed to load');
            const entries = await res.json();

            if (entries.length === 0) {
                guestbookEntries.innerHTML = '<div class="guestbook-empty">No entries yet. Be the first to sign!</div>';
                return;
            }

            guestbookEntries.innerHTML = entries.map(entry => `
                <div class="guestbook-entry">
                    <div class="guestbook-entry-header">
                        <span class="guestbook-entry-name">${escapeHtml(entry.name)}</span>
                        <span class="guestbook-entry-date">${new Date(entry.created_at).toLocaleDateString()}</span>
                    </div>
                    <div class="guestbook-entry-message">${escapeHtml(entry.message)}</div>
                </div>
            `).join('');
        } catch (err) {
            guestbookEntries.innerHTML = '<div class="guestbook-empty" style="color:#ff0000;">Failed to load entries.</div>';
        }
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    if (guestbookForm) {
        guestbookForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            if (!isSupabaseConfigured()) {
                gbStatus.textContent = 'Guestbook not connected. See script.js for setup.';
                gbStatus.className = 'guestbook-status error';
                return;
            }

            const name = gbName.value.trim();
            const message = gbMessage.value.trim();
            if (!name || !message) return;

            gbSubmit.disabled = true;
            gbStatus.textContent = 'Sending...';
            gbStatus.className = 'guestbook-status';

            try {
                const res = await supabaseFetch('guestbook', {
                    method: 'POST',
                    body: JSON.stringify({ name, message }),
                });

                if (!res.ok) throw new Error('Failed to post');

                gbStatus.textContent = 'Thanks for signing my guestbook!!!';
                gbStatus.className = 'guestbook-status success';
                gbName.value = '';
                gbMessage.value = '';
                loadGuestbookEntries();
            } catch (err) {
                gbStatus.textContent = 'Error posting entry. Try again!';
                gbStatus.className = 'guestbook-status error';
            } finally {
                gbSubmit.disabled = false;
            }
        });
    }

    // ========================================
    // ROTATING QUOTES (retro sidebar)
    // ========================================
    const quotes = [
        { text: "I told my wife she was drawing her eyebrows too high. She looked surprised.", attr: "Anonymous" },
        { text: "I'm reading a book about anti-gravity. It's impossible to put down.", attr: "Anonymous" },
        { text: "Why don't scientists trust atoms? Because they make up everything.", attr: "Anonymous" },
        { text: "I used to hate facial hair, but then it grew on me.", attr: "Anonymous" },
        { text: "What do you call a fake noodle? An impasta.", attr: "Anonymous" },
        { text: "I'm on a seafood diet. I see food and I eat it.", attr: "Anonymous" },
        { text: "Why did the scarecrow win an award? He was outstanding in his field.", attr: "Anonymous" },
        { text: "I told my computer I needed a break, and now it won't stop sending me Kit-Kat ads.", attr: "Anonymous" },
        { text: "Parallel lines have so much in common. It's a shame they'll never meet.", attr: "Anonymous" },
        { text: "I'd tell you a chemistry joke, but I know I wouldn't get a reaction.", attr: "Anonymous" },
        { text: "The rotation of Earth really makes my day.", attr: "Anonymous" },
        { text: "I'm writing a book about hurricanes. It's only a draft.", attr: "Anonymous" },
    ];

    const retroQuoteEl = document.getElementById('retroQuote');
    if (retroQuoteEl) {
        const pick = quotes[Math.floor(Math.random() * quotes.length)];
        retroQuoteEl.textContent = `"${pick.text}"`;
        const attrEl = document.getElementById('retroQuoteAttr');
        if (attrEl) attrEl.textContent = `-- ${pick.attr}`;
    }

    // ========================================
    // CURSOR TRAIL (90s mode - neon stars)
    // ========================================
    let trailEnabled = false;

    function createTrailStar(x, y) {
        const star = document.createElement('div');
        star.textContent = ['*', '+', '.', '~'][Math.floor(Math.random() * 4)];
        star.style.cssText = `
            position: fixed;
            left: ${x}px;
            top: ${y}px;
            color: ${['#ff00ff', '#00ffff', '#ffff00', '#00ff00', '#ff6600'][Math.floor(Math.random() * 5)]};
            font-size: ${Math.random() * 14 + 10}px;
            pointer-events: none;
            z-index: 99998;
            font-family: 'Comic Sans MS', cursive;
            transition: opacity 0.8s ease, transform 0.8s ease;
        `;
        document.body.appendChild(star);
        requestAnimationFrame(() => {
            star.style.opacity = '0';
            star.style.transform = `translateY(-30px) scale(0.3)`;
        });
        setTimeout(() => star.remove(), 800);
    }

    document.addEventListener('mousemove', (e) => {
        if (!body.classList.contains('retro')) return;
        if (!trailEnabled) {
            trailEnabled = true;
            createTrailStar(e.clientX, e.clientY);
            setTimeout(() => { trailEnabled = false; }, 50);
        }
    });
})();
