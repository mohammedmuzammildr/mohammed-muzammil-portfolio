document.addEventListener('DOMContentLoaded', () => {
    const root = document.documentElement;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    document.getElementById('year').textContent = new Date().getFullYear();

    // ── Smooth scrolling (Lenis) ─────────────────────────────
    // Optional: the page must still work if the CDN script fails to load
    let lenis = null;
    if (typeof Lenis !== 'undefined' && !reduceMotion) {
        lenis = new Lenis({ lerp: 0.06, smoothWheel: true });
        const raf = (time) => {
            lenis.raf(time);
            requestAnimationFrame(raf);
        };
        requestAnimationFrame(raf);
    }

    // ── Theme ────────────────────────────────────────────────
    const themeToggle = document.getElementById('themeToggle');
    const paintThemeIcon = () => {
        const dark = root.classList.contains('dark-mode');
        themeToggle.innerHTML = `<i class="fas fa-${dark ? 'sun' : 'moon'}" aria-hidden="true"></i>`;
    };
    paintThemeIcon();

    themeToggle.addEventListener('click', () => {
        const apply = () => {
            const dark = root.classList.toggle('dark-mode');
            try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (e) { /* storage blocked */ }
            paintThemeIcon();
            window.dispatchEvent(new Event('themechange'));
        };
        if (document.startViewTransition && !reduceMotion) document.startViewTransition(apply);
        else apply();
    });

    // ── Navigation ───────────────────────────────────────────
    const navbar = document.getElementById('navbar');
    const hamburger = document.querySelector('.hamburger');
    const navLinks = document.getElementById('navLinks');
    const projects = document.getElementById('projects');

    const setMenu = (open) => {
        navLinks.classList.toggle('active', open);
        hamburger.classList.toggle('toggle', open);
        hamburger.setAttribute('aria-expanded', String(open));
        root.classList.toggle('modal-open', open);
        if (lenis) open ? lenis.stop() : lenis.start();
    };
    const menuOpen = () => navLinks.classList.contains('active');

    hamburger.addEventListener('click', () => setMenu(!menuOpen()));
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && menuOpen()) { setMenu(false); hamburger.focus(); }
    });
    window.matchMedia('(min-width: 701px)').addEventListener('change', () => { if (menuOpen()) setMenu(false); });

    document.querySelectorAll('a[href^="#"]').forEach(link => {
        link.addEventListener('click', (e) => {
            if (menuOpen()) setMenu(false);
            const target = document.querySelector(link.getAttribute('href'));
            if (lenis && target) {
                e.preventDefault();
                history.pushState(null, '', link.getAttribute('href'));
                lenis.scrollTo(target, { duration: 2.2, easing: (t) => (1 - Math.cos(Math.PI * t)) / 2 });
            }
        });
    });

    // Bar hides on the way down, returns on the way up, and the page changes tone around the work section
    let lastY = window.scrollY;
    let toneTimer;
    const setTone = (on) => {
        if (root.classList.contains('tone') === on) return;
        root.classList.toggle('tone', on);
        root.classList.add('toning'); // buttons follow the page instead of trailing behind it
        clearTimeout(toneTimer);
        toneTimer = setTimeout(() => root.classList.remove('toning'), 1700);
    };
    const updateNavbar = () => {
        const y = window.scrollY;
        if (Math.abs(y - lastY) > 4) {
            navbar.classList.toggle('hidden', y > lastY && y > 200 && !menuOpen());
            lastY = y;
        }
        navbar.classList.toggle('scrolled', y > 40);
        const box = projects.getBoundingClientRect();
        setTone(box.top < innerHeight * 0.6 && box.bottom > innerHeight * 0.5);
    };
    window.addEventListener('scroll', updateNavbar, { passive: true });
    updateNavbar();

    const sectionObserver = new IntersectionObserver((entries) => {
        entries.forEach(({ target, isIntersecting }) => {
            const link = navLinks.querySelector(`a[href="#${target.id}"]`);
            if (!link) return;
            if (isIntersecting) link.setAttribute('aria-current', 'true');
            else link.removeAttribute('aria-current');
        });
    }, { rootMargin: '-50% 0px -50% 0px' });
    document.querySelectorAll('main > section').forEach(s => sectionObserver.observe(s));

    // ── Reveal on scroll ─────────────────────────────────────
    const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('show');
            revealObserver.unobserve(entry.target);
        });
    }, { threshold: 0, rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('[data-reveal]').forEach(el => revealObserver.observe(el));

    // ── Hero silk ────────────────────────────────────────────
    // One hairline, drawn many times by the GPU in a single instanced call
    function startSilk(canvas) {
        const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
        if (!gl) return;

        const POINTS = 200;
        const LINES = window.innerWidth < 700 ? 56 : 96;
        const compile = (type, src) => {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, src);
            gl.compileShader(shader);
            gl.attachShader(program, shader);
        };
        const program = gl.createProgram();
        compile(gl.VERTEX_SHADER, `#version 300 es
            uniform float uTime, uAspect;
            uniform vec3 uPointer; // x, y, strength
            out float vAlpha;
            void main() {
                float u = float(gl_VertexID) / ${POINTS - 1}.0;
                float v = float(gl_InstanceID) / ${LINES - 1}.0 - 0.5;
                float x = mix(-1.15, 1.15, u);
                float twist = sin(u * 4.2 + uTime * 0.11 + v * 0.9);
                float spine = 0.3 + 0.24 * sin(u * 3.0 - uTime * 0.08);
                float y = spine + v * twist * 1.15 + 0.05 * sin(u * 9.0 + v * 6.0 + uTime * 0.2);
                vec2 d = vec2((x - uPointer.x) * uAspect, y - uPointer.y);
                y += d.y * exp(-dot(d, d) * 5.0) * 0.9 * uPointer.z;
                vAlpha = smoothstep(0.0, 0.3, u) * (1.0 - smoothstep(0.85, 1.0, u)) * (0.55 - abs(v) * 0.6);
                gl_Position = vec4(x, y, 0.0, 1.0);
            }`);
        compile(gl.FRAGMENT_SHADER, `#version 300 es
            precision mediump float;
            uniform vec3 uInk;
            in float vAlpha;
            out vec4 color;
            void main() { color = vec4(uInk * vAlpha, vAlpha); }`);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;

        gl.useProgram(program);
        gl.bindVertexArray(gl.createVertexArray());
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        const u = Object.fromEntries(['uTime', 'uAspect', 'uPointer', 'uInk'].map(n => [n, gl.getUniformLocation(program, n)]));

        const pointer = { x: 0.4, y: 0.3, z: 0, tx: 0.4, ty: 0.3, tz: 0 };
        let visible = true, frame = 0, clock = 8, last = 0;

        const draw = (now) => {
            clock += Math.min((now - last) / 1000, 0.05);
            last = now;
            for (const k of ['x', 'y', 'z']) pointer[k] += (pointer['t' + k] - pointer[k]) * 0.035;
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.uniform1f(u.uTime, clock);
            gl.uniform3f(u.uPointer, pointer.x, pointer.y, pointer.z);
            gl.drawArraysInstanced(gl.LINE_STRIP, 0, POINTS, LINES);
        };
        const loop = (now) => { draw(now); frame = requestAnimationFrame(loop); };
        const sync = () => {
            cancelAnimationFrame(frame);
            if (reduceMotion) draw(last);
            else if (visible) frame = requestAnimationFrame(loop);
        };
        const resize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(canvas.clientWidth * dpr);
            canvas.height = Math.round(canvas.clientHeight * dpr);
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.uniform1f(u.uAspect, canvas.width / canvas.height);
            draw(last);
        };
        const setInk = () => {
            const tone = root.classList.contains('dark-mode') ? 0.99 : 0.09;
            gl.uniform3f(u.uInk, tone, tone, tone);
            draw(last);
        };

        const hero = canvas.parentElement;
        hero.addEventListener('pointermove', (e) => {
            const box = canvas.getBoundingClientRect();
            pointer.tx = ((e.clientX - box.left) / box.width) * 2 - 1;
            pointer.ty = 1 - ((e.clientY - box.top) / box.height) * 2;
            pointer.tz = 1;
        });
        hero.addEventListener('pointerleave', () => { pointer.tz = 0; });
        canvas.addEventListener('webglcontextlost', () => { visible = false; cancelAnimationFrame(frame); canvas.classList.remove('ready'); });
        window.addEventListener('themechange', setInk);
        new ResizeObserver(resize).observe(canvas);
        new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas);

        setInk();
        canvas.classList.add('ready');
    }
    startSilk(document.getElementById('silk'));

    // ── Contact form (Web3Forms) ─────────────────────────────
    const contactForm = document.getElementById('contactForm');
    contactForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = contactForm.querySelector('button');
        const originalText = btn.textContent;
        btn.disabled = true; // prevent duplicate messages
        btn.textContent = 'Sending…';

        let sent = false;
        try {
            const response = await fetch('https://api.web3forms.com/submit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify(Object.fromEntries(new FormData(contactForm)))
            });
            const result = await response.json();
            sent = response.ok && result.success;
        } catch (err) { /* reported on the button below */ }

        if (sent) contactForm.reset();
        btn.textContent = sent ? 'Message sent' : 'Not sent. Try again';
        btn.classList.add(sent ? 'is-sent' : 'is-error');
        btn.disabled = sent;
        setTimeout(() => {
            btn.textContent = originalText;
            btn.classList.remove('is-sent', 'is-error');
            btn.disabled = false;
        }, 4000);
    });

    // ── Work: the room takes the colour of the project ───────
    const cards = document.querySelectorAll('.project-card');
    const setTint = (card) => {
        if (card) root.style.setProperty('--tint', card.style.getPropertyValue('--tint'));
        else root.style.removeProperty('--tint');
    };
    if (window.matchMedia('(hover: hover)').matches) {
        cards.forEach(card => card.addEventListener('pointerenter', () => setTint(card)));
        document.querySelector('.project-grid').addEventListener('pointerleave', () => setTint(null));
    } else {
        const tintObserver = new IntersectionObserver((entries) => {
            entries.forEach(({ target, isIntersecting }) => { if (isIntersecting) setTint(target); });
        }, { rootMargin: '-50% 0px -50% 0px' });
        cards.forEach(card => tintObserver.observe(card));
    }

    // ── Project details ──────────────────────────────────────
    const dialogHooks = {
        airModal: {
            open: () => updateGaugeDemo(parseInt(gasSlider.value)),
            close: () => stopBeep()
        }
    };

    document.querySelectorAll('[data-dialog]').forEach(trigger => {
        const modal = document.getElementById(trigger.dataset.dialog);
        const hooks = dialogHooks[modal.id] || {};

        // The details share the card's colour and picture
        const card = trigger.closest('.project-card');
        const cardImage = card.querySelector('.project-image');
        const picture = document.createElement('div');
        picture.className = 'modal-picture';
        picture.append(cardImage.querySelector('img').cloneNode());
        picture.firstChild.alt = '';
        modal.querySelector('.modal-close').after(picture);
        modal.style.setProperty('--tint', card.style.getPropertyValue('--tint'));

        const open = () => {
            modal.showModal();
            modal.scrollTop = 0;
            root.classList.add('modal-open');
            if (lenis) lenis.stop();
            if (hooks.open) hooks.open();
        };

        trigger.addEventListener('click', async () => {
            if (modal.open || root.classList.contains('opening')) return;
            if (!document.startViewTransition || reduceMotion) { open(); return; }
            root.classList.add('opening');
            picture.firstChild.loading = 'eager';
            await picture.firstChild.decode().catch(() => {});
            cardImage.style.viewTransitionName = 'work';
            const morph = document.startViewTransition(() => {
                cardImage.style.viewTransitionName = '';
                picture.style.viewTransitionName = 'work';
                open();
            });
            morph.ready.catch(() => {}); // the browser may skip the effect; the details still open
            morph.finished.catch(() => {}).finally(() => {
                picture.style.viewTransitionName = '';
                root.classList.remove('opening');
            });
        });

        const requestClose = () => {
            if (modal.classList.contains('closing')) return;
            modal.classList.add('closing');
            setTimeout(() => modal.close(), reduceMotion ? 0 : 600);
        };
        modal.querySelector('.modal-close').addEventListener('click', requestClose);
        modal.addEventListener('click', (e) => { if (e.target === modal) requestClose(); });
        modal.addEventListener('cancel', (e) => { e.preventDefault(); requestClose(); });
        modal.addEventListener('close', () => {
            modal.classList.remove('closing');
            root.classList.remove('modal-open');
            if (lenis) lenis.start();
            if (hooks.close) hooks.close();
        });
    });

    // The picture does the same as the card's first button
    document.querySelectorAll('.project-card').forEach(card => {
        const action = card.querySelector('.project-actions .btn');
        if (!action) return;
        const image = card.querySelector('.project-image');
        image.classList.add('clickable');
        image.addEventListener('click', () => action.click());
    });

    // ── Gas Sensor Live Demo ─────────────────────────────────
    const gasSlider     = document.getElementById('gasSlider');
    const gaugeFill     = document.getElementById('gaugeFill');
    const gaugeThreshold= document.getElementById('gaugeThreshold');
    const gaugePPM      = document.getElementById('gaugePPM');
    const gaugeMax      = document.getElementById('gaugeMax');
    const gaugeStatus   = document.getElementById('gaugeStatus');
    const gaugeGasName  = document.getElementById('gaugeGasName');
    const alertMessage  = document.getElementById('alertMessage');
    const gasBtns       = document.querySelectorAll('.gas-btn');

    const gasNames = {
        'CO':    'CO (Carbon Monoxide)',
        'CO₂':   'CO₂ (Carbon Dioxide)',
        'LPG':   'LPG (Liquefied Petroleum Gas)',
        'Smoke': 'Smoke Particles',
        'NH₃':   'NH₃ (Ammonia)'
    };

    let currentMax       = 500;
    let currentThreshold = 200;
    let currentGas       = 'CO';
    let beepInterval     = null;
    let audioCtx         = null;

    function stopBeep() {
        clearInterval(beepInterval);
        beepInterval = null;
    }

    function playBeep() {
        // Reuse one context: browsers limit how many a page may create
        audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);

        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); 
        gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.1, audioCtx.currentTime + 0.05);
        gainNode.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.3);

        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.3);
    }

    function updateGaugeDemo(val) {
        const pct       = (val / currentMax) * 100;
        const threshPct = (currentThreshold / currentMax) * 100;
        const isDanger  = val >= currentThreshold;

        gaugeFill.style.width            = Math.min(pct, 100) + '%';
        gaugeThreshold.style.left        = threshPct + '%';
        gaugePPM.textContent             = val + ' PPM';

        gaugeFill.classList.toggle('danger', isDanger);
        gaugeStatus.classList.toggle('danger', isDanger);

        if (isDanger) {
            gaugeStatus.textContent = 'Status: Danger';
            alertMessage.textContent = `${currentGas} is over the limit. SMS sent to the authorities.`;
            
            if (!beepInterval) {
                playBeep();
                beepInterval = setInterval(playBeep, 1500);
            }
        } else {
            gaugeStatus.textContent = 'Status: Safe';
            alertMessage.textContent = '';
            
            stopBeep();
        }
    }

    if (gasSlider) {
        gasSlider.addEventListener('input', () => {
            updateGaugeDemo(parseInt(gasSlider.value));
        });
    }

    gasBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            gasBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            currentGas       = btn.dataset.gas;
            currentThreshold = parseInt(btn.dataset.threshold);
            currentMax       = parseInt(btn.dataset.max);

            gasSlider.max   = currentMax;
            gasSlider.value = Math.min(parseInt(gasSlider.value), currentMax);
            gaugeMax.textContent    = currentMax;
            gaugeGasName.textContent = gasNames[currentGas] || currentGas;

            updateGaugeDemo(parseInt(gasSlider.value));
        });
    });

    if (gaugeMax) {
        gasSlider.value = 50; // some browsers restore the old position on reload
        updateGaugeDemo(50);
    }
});
