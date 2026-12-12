"use strict";

const finePointer = "(hover: hover) and (pointer: fine)";
const reducedMotion = "(prefers-reduced-motion: reduce)";
const wideScreen = "(min-width: 75rem)";
const motionPreference = window.matchMedia(reducedMotion);
const desktopPointer = window.matchMedia(finePointer);

function setupNavigation() {
    const header = document.querySelector(".site-header");
    const menu = header?.querySelector(".site-menu");
    const summary = menu?.querySelector("summary");
    const navigation = menu?.querySelector("nav");
    if (!summary || !navigation) return;

    const root = document.documentElement;
    const phone = window.matchMedia("(width < 40rem)");
    const background = document.querySelectorAll("main, footer, .skip-link");
    const show = () => header.classList.remove("is-away");
    let menuMotion;
    let pendingDestination;
    let referenceY = Math.max(0, window.scrollY);
    let frame = 0;

    const syncMenu = () => {
        const open = menu.open;
        root.classList.toggle("menu-scroll-lock", open);
        summary.setAttribute("aria-label", open ? "Close menu" : "Open menu");
        for (const item of background) item.inert = open && phone.matches;
        show();
        referenceY = Math.max(0, window.scrollY);
    };

    const setMenu = (open, animate = true) => {
        const currentMask = menuMotion ? window.getComputedStyle?.(navigation).clipPath : null;
        menuMotion?.cancel();
        menuMotion = undefined;
        if (open) pendingDestination = undefined;
        if (!animate || motionPreference.matches || !navigation.animate) {
            menu.open = open;
            navigation.inert = false;
            syncMenu();
            if (!open && pendingDestination) {
                const navigate = pendingDestination;
                pendingDestination = undefined;
                navigate();
            }
            return;
        }

        if (!open && navigation.contains(document.activeElement)) summary.focus({ preventScroll: true });
        if (open) menu.open = true;
        navigation.inert = !open;
        syncMenu();
        const hidden = { clipPath: "inset(0 0 100% 0)" };
        const visible = { clipPath: "inset(0 0 0% 0)" };
        const from = currentMask ? { clipPath: currentMask } : open ? hidden : visible;
        const animation = navigation.animate([from, open ? visible : hidden], {
            duration: open ? 320 : 165,
            easing: open ? "cubic-bezier(.18,.75,.24,1)" : "cubic-bezier(.55,0,.76,.45)",
            fill: "both",
        });
        menuMotion = animation;
        animation.onfinish = () => {
            if (menuMotion !== animation) return;
            setMenu(open, false);
        };
    };

    summary.addEventListener("click", (event) => {
        event.preventDefault();
        setMenu(!menu.open || navigation.inert);
    });
    menu.addEventListener("toggle", syncMenu);
    const finishMenu = () => {
        if (menuMotion) setMenu(!navigation.inert, false);
        else syncMenu();
    };
    phone.addEventListener("change", finishMenu);
    motionPreference.addEventListener("change", finishMenu);

    const measureHeader = () => {
        const height = header.offsetHeight;
        root.style.setProperty("--header-height", `${height}px`);
        root.style.setProperty("--header-offset", `${height + 12}px`);
    };
    measureHeader();
    if ("ResizeObserver" in window) new ResizeObserver(measureHeader).observe(header);
    else window.addEventListener("resize", measureHeader, { passive: true });

    window.addEventListener("scroll", () => {
        if (frame) return;
        frame = requestAnimationFrame(() => {
            frame = 0;
            const bottom = Math.max(0, root.scrollHeight - root.clientHeight);
            const y = Math.min(bottom, Math.max(0, window.scrollY));
            const distance = y - referenceY;
            if (y < header.offsetHeight * 2 || bottom - y < 12 || menu.open ||
                header.matches(":has(:focus-visible)") || motionPreference.matches) {
                show();
                referenceY = y;
                return;
            }
            if (Math.abs(distance) < 14) return;
            header.classList.toggle("is-away", distance > 0);
            referenceY = y;
        });
    }, { passive: true });

    header.addEventListener("focusin", show);
    document.addEventListener("focusin", event => {
        if (menu.open && !phone.matches && !header.contains(event.target)) setMenu(false, false);
    });
    document.addEventListener("click", event => {
        const link = event.target.closest("a[href^='#']");
        if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
            event.shiftKey || event.altKey) return;

        const hash = link.getAttribute("href");
        const target = document.getElementById(hash.slice(1));
        if (!target) return;
        event.preventDefault();
        const navigate = () => {
            if (window.location.hash !== hash) window.history.pushState(null, "", hash);
            if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
            target.focus({ preventScroll: true });
            target.scrollIntoView({ behavior: motionPreference.matches || link.matches(".skip-link") ? "instant" : "smooth" });
        };
        if (menu.open) {
            pendingDestination = navigate;
            setMenu(false);
        } else navigate();
    });
    document.addEventListener("pointerdown", event => {
        if (menu.open && !menu.contains(event.target)) setMenu(false);
    });
    document.addEventListener("keydown", event => {
        if (!menu.open) return;
        if (event.key === "Escape") {
            event.preventDefault();
            summary.focus({ preventScroll: true });
            setMenu(false);
        } else if (event.key === "Tab" && phone.matches) {
            const items = [...header.querySelectorAll(".wordmark, .contact-link, summary, nav a")];
            const first = items[0];
            const last = navigation.inert ? summary : items.at(-1);
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last?.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first?.focus();
            }
        }
    });
    syncMenu();
}

function setupArtwork() {
    for (const image of document.querySelectorAll(".wordmark img, .newsletter-badge img")) {
        const reveal = () => {
            if (image.naturalWidth) image.parentElement.classList.add("has-artwork");
        };
        image.addEventListener("load", reveal, { once: true });
        reveal();
    }
}

function setupReel() {
    const reel = document.querySelector(".reel");
    const video = reel?.querySelector("video");
    const button = reel?.querySelector(".reel-toggle");
    const status = reel?.querySelector(".media-status");
    const cursor = reel?.querySelector(".play-cursor");
    if (!video || !button || !status || !cursor) return;

    // A user choice takes precedence over automatic playback as the reel enters or leaves view.
    let preference = null;
    let inView = false;
    let unavailable = false;
    let playAttempt = 0;
    const updateControl = () => {
        const playing = !video.paused;
        button.textContent = playing ? "Pause reel" : "Play reel";
        button.dataset.playing = String(playing);
        cursor.textContent = playing ? "Pause" : "Play";
    };
    const showUnavailable = () => {
        unavailable = true;
        video.hidden = true;
        button.hidden = true;
        cursor.hidden = true;
        status.textContent = "The design reel is currently unavailable.";
        status.hidden = false;
    };
    const play = async () => {
        const attempt = ++playAttempt;
        try {
            await video.play();
            if (attempt === playAttempt && !unavailable) status.hidden = true;
        } catch (error) {
            if (attempt !== playAttempt || error.name === "AbortError") return;
            if (video.error) {
                showUnavailable();
            } else if (preference === "play") {
                status.textContent = "Playback could not start. Try Play reel again.";
                status.hidden = false;
            }
        }
    };
    const syncPlayback = () => {
        if (unavailable) return;
        const autoPlay = desktopPointer.matches && !motionPreference.matches && !navigator.connection?.saveData;
        if (!document.hidden && inView && (preference === "play" || (preference === null && autoPlay))) {
            void play();
        } else {
            playAttempt++;
            video.pause();
        }
    };

    video.controls = false;
    button.hidden = false;
    updateControl();
    video.addEventListener("play", updateControl);
    video.addEventListener("pause", updateControl);
    video.addEventListener("error", showUnavailable, { once: true });
    if (video.error) showUnavailable();

    const togglePlayback = () => {
        preference = video.paused ? "play" : "pause";
        if (video.paused) {
            void play();
        } else {
            playAttempt++;
            video.pause();
        }
    };
    button.addEventListener("click", togglePlayback);
    video.addEventListener("click", togglePlayback);

    const syncPointer = () => {
        cursor.hidden = !desktopPointer.matches || motionPreference.matches || unavailable;
        reel.classList.remove("has-play-cursor");
        syncPlayback();
    };
    desktopPointer.addEventListener("change", syncPointer);
    motionPreference.addEventListener("change", syncPointer);
    document.addEventListener("visibilitychange", syncPlayback);
    syncPointer();

    let cursorFrame = 0;
    let pointerX = 0;
    let pointerY = 0;
    const hideCursor = () => {
        cancelAnimationFrame(cursorFrame);
        cursorFrame = 0;
        reel.classList.remove("has-play-cursor");
    };
    reel.addEventListener("pointermove", (event) => {
        if (cursor.hidden || event.pointerType !== "mouse" || event.target !== video) {
            hideCursor();
            return;
        }
        pointerX = event.clientX;
        pointerY = event.clientY;
        if (cursorFrame) return;
        cursorFrame = requestAnimationFrame(() => {
            cursorFrame = 0;
            if (cursor.hidden) return;
            const bounds = reel.getBoundingClientRect();
            const radius = cursor.offsetWidth / 2;
            const x = Math.max(radius, Math.min(bounds.width - radius, pointerX - bounds.left));
            const y = Math.max(radius, Math.min(bounds.height - radius, pointerY - bounds.top));
            cursor.style.transform = `translate(${x}px, ${y}px)`;
            reel.classList.add("has-play-cursor");
        });
    });
    reel.addEventListener("pointerleave", hideCursor);

    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(([entry]) => {
            inView = entry.intersectionRatio >= .18;
            syncPlayback();
        }, { threshold: .18 });
        observer.observe(reel);
    }
}

function setupServices() {
    const section = document.querySelector(".services");
    const desktopSlot = section?.querySelector(".desktop-slot");
    const film = section?.querySelector(".service-film");
    const video = film?.querySelector("video");
    const status = section?.querySelector(".service-status");
    if (!video || !desktopSlot || !status) return;

    const services = [...section.querySelectorAll(".service")].map(card => ({
        card,
        link: card.querySelector(".service-link"),
        arrow: card.querySelector(".service-arrow"),
        slot: card.querySelector(".service-slot"),
    })).filter(({ link, arrow, slot }) => link && arrow && slot);
    if (!services.length) return;

    const desktop = window.matchMedia(`(min-width: 40rem) and ${finePointer}`);
    let active;
    let manual = false;
    let manualY = 0;
    let attempt = 0;
    let listeners;
    let observer;
    let frame = 0;

    const update = (service, state) => {
        const playing = state === "playing";
        service.card.classList.toggle("is-active", state !== "idle");
        service.card.classList.toggle("is-playing", playing);
        service.card.classList.toggle("is-unavailable", state === "unavailable");
        if (active === service) section.classList.toggle("is-unavailable", state === "unavailable");
        service.link.setAttribute("aria-label", `${playing ? "Pause" : "Play"} ${service.link.dataset.service} preview`);
        service.arrow.textContent = { playing: "Ⅱ", ready: "▶", unavailable: "!", idle: "↗" }[state];
        service.link.title = state === "unavailable" ? "Preview unavailable. Select to retry." : "";
    };

    const clear = () => {
        attempt++;
        video.pause();
        film.classList.remove("is-visible");
        if (active) update(active, "idle");
        active = undefined;
        manual = false;
        status.textContent = "";
    };

    const showFailure = (service, explicit) => {
        film.classList.remove("is-visible");
        update(service, video.error ? "unavailable" : "ready");
        if (explicit) status.textContent = video.error
            ? `${service.link.dataset.service} preview is currently unavailable.`
            : "Playback could not start. Select the service to try again.";
    };

    video.addEventListener("error", () => {
        if (!active || !video.error || video.src !== active.link.href) return;
        attempt++;
        showFailure(active, manual);
    });

    const play = async (service, explicit = false) => {
        const request = ++attempt;
        if (active !== service) {
            if (active) update(active, "idle");
            film.classList.remove("is-visible");
            active = service;

            const host = desktop.matches ? desktopSlot : service.slot;
            if (film.parentElement !== host) host.append(film);
        }

        update(service, "ready");
        if (video.src !== service.link.href || (explicit && video.error)) video.src = service.link.href;
        video.muted = true;
        try {
            await video.play();
            if (request !== attempt || video.paused) return;
            update(service, "playing");
            film.classList.add("is-visible");
            status.textContent = "";
        } catch (error) {
            if (request !== attempt || error.name === "AbortError") return;
            showFailure(service, explicit);
        }
    };

    const isVisible = ({ top, bottom }) => bottom > 0 && top < window.innerHeight;

    const updateFromScroll = () => {
        frame = 0;
        if (document.hidden) {
            clear();
            return;
        }

        if (active && !isVisible(active.card.getBoundingClientRect())) clear();
        if (desktop.matches || motionPreference.matches || navigator.connection?.saveData) return;

        const center = window.innerHeight / 2;
        const radius = window.innerHeight * .19;
        let closest;
        let distance = Infinity;
        for (const service of services) {
            const { top, bottom } = service.card.getBoundingClientRect();
            if (bottom <= center - radius || top >= center + radius) continue;
            const delta = Math.abs((top + bottom) / 2 - center);
            if (delta < distance) {
                closest = service;
                distance = delta;
            }
        }
        if (manual && Math.abs(window.scrollY - manualY) < 72) return;
        if (closest && closest !== active) {
            manual = false;
            void play(closest);
        }
    };

    const schedule = () => {
        if (!frame) frame = requestAnimationFrame(updateFromScroll);
    };

    const configure = () => {
        listeners?.abort();
        observer?.disconnect();
        cancelAnimationFrame(frame);
        frame = 0;
        clear();

        listeners = new AbortController();
        const options = { signal: listeners.signal };
        const watchesScroll = () => window.addEventListener("scroll", schedule, { ...options, passive: true });

        // Scroll tracking is only needed near the service section.
        if ("IntersectionObserver" in window) {
            observer = new IntersectionObserver(([entry]) => {
                if (options.signal.aborted) return;
                if (entry.isIntersecting) {
                    watchesScroll();
                    schedule();
                } else {
                    window.removeEventListener("scroll", schedule);
                    clear();
                }
            });
            observer.observe(section);
        } else {
            watchesScroll();
            schedule();
        }
        window.addEventListener("resize", schedule, { ...options, passive: true });
        document.addEventListener("visibilitychange", schedule, options);

        for (const service of services) {
            if (!desktop.matches || motionPreference.matches) continue;
            service.card.addEventListener("pointerenter", event => {
                if (event.pointerType !== "mouse" || navigator.connection?.saveData || active === service) return;
                manual = false;
                void play(service);
            }, options);
            service.card.addEventListener("pointerleave", event => {
                if (event.pointerType === "mouse" && !manual && active === service &&
                    !event.relatedTarget?.closest?.(".service")) clear();
            }, options);
        }
    };

    for (const service of services) {
        service.link.setAttribute("role", "button");
        update(service, "idle");
        service.link.addEventListener("click", event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            manual = true;
            manualY = window.scrollY;
            if (active === service && service.card.classList.contains("is-playing")) {
                attempt++;
                video.pause();
                film.classList.remove("is-visible");
                update(service, "ready");
                return;
            }
            void play(service, true);
        });
        service.link.addEventListener("keydown", event => {
            if (event.key === " ") {
                event.preventDefault();
                if (!event.repeat) service.link.click();
            }
            if (event.key === "Escape" && manual) clear();
        });
    }

    film.hidden = false;
    desktop.addEventListener("change", configure);
    motionPreference.addEventListener("change", configure);
    configure();
}

function setupPartnerDrag() {
    const list = document.querySelector(".partner-list");
    if (!list) return;

    let gesture;
    let listeners;
    const endDrag = () => {
        if (!gesture) return;
        const { id } = gesture;
        gesture = undefined;
        list.classList.remove("is-dragging");
        if (list.hasPointerCapture(id)) list.releasePointerCapture(id);
    };

    const configureDrag = () => {
        listeners?.abort();
        endDrag();
        delete list.dataset.draggable;
        if (!desktopPointer.matches) return;

        listeners = new AbortController();
        const options = { signal: listeners.signal };
        list.dataset.draggable = "";
        list.addEventListener("dragstart", (event) => event.preventDefault(), options);
        list.addEventListener("pointerdown", (event) => {
            if (event.pointerType !== "mouse" || event.button !== 0 || list.scrollWidth <= list.clientWidth) return;
            gesture = { id: event.pointerId, x: event.clientX, left: list.scrollLeft };
        }, options);
        list.addEventListener("pointermove", (event) => {
            if (gesture?.id !== event.pointerId) return;
            const distance = event.clientX - gesture.x;
            if (Math.abs(distance) < 6 && !list.hasPointerCapture(event.pointerId)) return;
            if (!list.hasPointerCapture(event.pointerId)) {
                list.setPointerCapture(event.pointerId);
                list.classList.add("is-dragging");
            }
            list.scrollLeft = gesture.left - distance;
        }, options);
        list.addEventListener("pointerleave", () => {
            if (gesture && !list.hasPointerCapture(gesture.id)) endDrag();
        }, options);
        list.addEventListener("lostpointercapture", endDrag, options);
        window.addEventListener("pointerup", endDrag, options);
        window.addEventListener("pointercancel", endDrag, options);
    };
    desktopPointer.addEventListener("change", configureDrag);
    configureDrag();
}

function setupMarquee() {
    const work = document.querySelector(".work-section");
    const button = work?.querySelector(".marquee-toggle");
    const label = button?.querySelector(".marquee-toggle-label");
    if (!label) return;

    const rows = [...work.querySelectorAll(".marquee")].map(row => {
        const track = row.querySelector(".marquee-track");
        return { row, track, original: track?.firstElementChild, animation: null, hovered: false, visible: true };
    }).filter(({ track, original }) => track?.animate && original);
    if (!rows.length) return;

    let paused = false;
    const updatePlayback = () => {
        button.dataset.paused = String(paused);
        label.textContent = paused ? "Resume marquee" : "Pause marquee";
        for (const { animation, hovered, visible } of rows) {
            if (!animation) continue;
            if (paused || hovered || !visible || document.hidden) animation.pause();
            else if (animation.playState !== "running") animation.play();
        }
    };

    const layout = () => {
        const motion = !motionPreference.matches;
        button.hidden = !motion;
        for (const state of rows) {
            const { row, track, original } = state;
            row.classList.toggle("is-animated", motion);
            if (!motion) {
                state.animation?.cancel();
                state.animation = null;
                if (track.childElementCount > 1) track.replaceChildren(original);
                continue;
            }

            const width = original.getBoundingClientRect().width;
            if (!width) continue;
            // Cover the viewport even after one complete repetition has moved out of view.
            const copies = Math.ceil(row.clientWidth / width) + 1;
            while (track.childElementCount < copies) {
                const copy = original.cloneNode(true);
                copy.setAttribute("aria-hidden", "true");
                track.append(copy);
            }
            while (track.childElementCount > copies) track.lastElementChild.remove();

            const frames = [{ transform: "translateX(0px)" }, { transform: `translateX(${-width}px)` }];
            if (row.dataset.direction === "right") frames.reverse();
            if (state.animation) state.animation.effect.setKeyframes(frames);
            else state.animation = track.animate(frames, { duration: 20000, iterations: Infinity });
        }
        updatePlayback();
    };

    for (const state of rows) {
        state.row.addEventListener("pointerenter", (event) => {
            if (event.pointerType !== "mouse" || !desktopPointer.matches) return;
            state.hovered = true;
            updatePlayback();
        });
        state.row.addEventListener("pointerleave", () => {
            state.hovered = false;
            updatePlayback();
        });
    }
    button.addEventListener("click", () => {
        paused = !paused;
        updatePlayback();
    });
    desktopPointer.addEventListener("change", () => {
        for (const state of rows) state.hovered = false;
        updatePlayback();
    });
    motionPreference.addEventListener("change", layout);
    document.addEventListener("visibilitychange", updatePlayback);

    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(entries => {
            for (const entry of entries) {
                const state = rows.find(({ row }) => row === entry.target);
                if (state) state.visible = entry.isIntersecting;
            }
            updatePlayback();
        });
        for (const { row } of rows) observer.observe(row);
    }

    if ("ResizeObserver" in window) {
        const observer = new ResizeObserver(layout);
        for (const { row, original } of rows) {
            observer.observe(row);
            observer.observe(original);
        }
    } else {
        window.addEventListener("resize", layout, { passive: true });
        document.fonts?.ready.then(layout);
    }
    layout();
}

function setupAnimation() {
    const { gsap, ScrollTrigger, Rellax } = window;
    if (!gsap?.matchMedia || !ScrollTrigger) return;

    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add({
        wide: wideScreen,
        tablet: "(40rem <= width < 75rem)",
        phone: "(width < 40rem)",
        fine: finePointer,
        reduced: reducedMotion,
    }, ({ conditions }) => {
        const { wide, fine, reduced } = conditions;
        if (reduced) return;

        const heroTitle = document.querySelector(".hero-title");
        const work = document.querySelector(".work-section");
        const touch = !fine || conditions.phone;
        const distance = touch ? 22 : wide ? 32 : 24;
        const duration = touch ? .5 : .6;
        const canPin = wide && fine;
        const interaction = new AbortController();
        const options = { signal: interaction.signal };
        const parallaxFrames = [];
        let parallax;

        if (heroTitle && canPin) {
            ScrollTrigger.create({
                trigger: heroTitle,
                start: "top top+=20",
                end: () => `+=${Math.min(120, heroTitle.offsetHeight / 3)}`,
                pin: true,
                anticipatePin: 1,
            });
        }

        const revealTitle = (target, onScroll) => {
            if (!target) return;
            const timeline = gsap.timeline({
                defaults: { duration, ease: "power2.out" },
                scrollTrigger: onScroll ? { trigger: target, start: "top 92%", once: true } : undefined,
            });
            timeline.from(target.querySelectorAll(".display-row"), { y: distance, opacity: 0, stagger: .08 })
                .from(target.querySelector(".rule"), { scaleX: 0 }, 0);
        };
        if (touch && heroTitle) {
            gsap.timeline({ defaults: { ease: "power3.out" } })
                .fromTo(heroTitle.querySelectorAll(".hero-lead, .split-row > :not(.rule), .end-row"), {
                    clipPath: "inset(95% -.15em -.2em -.15em)", y: 12,
                }, {
                    clipPath: "inset(-.2em -.15em -.2em -.15em)", y: 0,
                    duration: .55, stagger: .065, clearProps: "clipPath",
                })
                .from(heroTitle.querySelector(".rule"), { scaleX: 0, duration: .5 }, .12)
                .from(".reel-link > span", { y: -4, duration: .32 }, .3);
        } else {
            revealTitle(heroTitle, false);
        }
        revealTitle(work?.querySelector(".work-title"), true);

        if (touch && heroTitle) {
            gsap.to(heroTitle, {
                y: -9, ease: "none",
                scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true },
            });
            const reelVideo = document.querySelector(".reel video");
            if (reelVideo) gsap.from(reelVideo, {
                scale: 1.065, duration: .65, ease: "power2.out",
                scrollTrigger: { trigger: ".reel", start: "top 95%", once: true },
            });
        }

        const letterWords = [...document.querySelectorAll(".orbital-word")].map((word) => {
            const value = word.textContent;
            word.replaceChildren(...[...value].map((character) => {
                const letter = document.createElement("span");
                letter.className = "orbital-letter";
                letter.setAttribute("aria-hidden", "true");
                letter.textContent = character;
                return letter;
            }));
            gsap.from(word.children, {
                y: distance, opacity: 0, duration, ease: "power2.out", stagger: .045,
                scrollTrigger: { trigger: word, start: "top 93%", once: true },
            });
            return { word, value };
        });

        for (const item of touch ? [] : document.querySelectorAll(".intro h2, .partners h2, .projects h2")) {
            gsap.from(item, {
                y: distance / 2, opacity: 0, duration, ease: "power2.out",
                scrollTrigger: { trigger: item, start: "top 95%", once: true },
            });
        }

        const orbital = document.querySelector(".orbital");
        if (orbital) {
            const orbitalMotion = gsap.timeline({
                scrollTrigger: { trigger: orbital, start: "top 89%", once: true },
            });
            orbitalMotion.from(orbital.querySelector(".orbital-kicker .rule"), { scaleX: 0, duration: .7 })
                .from(orbital.querySelector(".orbital-orbit"), { rotation: -140, scale: .85, duration: .8 }, 0);
        }

        for (const service of touch ? [] : document.querySelectorAll(".service")) {
            const reveal = gsap.timeline({
                defaults: { duration, ease: "power2.out", immediateRender: false },
                scrollTrigger: { trigger: service, start: "top 94%", once: true },
            });
            reveal.from(service.querySelectorAll(".service-index, p"), {
                y: 14, opacity: 0, stagger: .065,
            }).from(service.querySelector("h3"), { opacity: 0 }, .06);
        }

        for (const project of document.querySelectorAll(".project")) {
            const frame = project.querySelector(".project-image");
            const image = frame?.querySelector("img");
            const reveal = gsap.timeline({
                scrollTrigger: { trigger: project, start: "top 90%", once: true },
                defaults: { ease: "power2.out", immediateRender: false },
            });
            if (image && touch) {
                frame.classList.add("has-project-parallax");
                parallaxFrames.push(frame);
                reveal.fromTo(frame, { clipPath: "inset(8% 0 18% 0)" }, {
                    clipPath: "inset(0)", duration: .65, clearProps: "clipPath",
                });
                // Keep the original alternating direction and move within the frame's 10% bleed.
                const speed = Number(project.dataset.rellaxSpeed) || .35;
                const travel = gsap.utils.clamp(-7, 7, speed * 15);
                gsap.fromTo(image, { yPercent: -travel }, {
                    yPercent: travel, ease: "none",
                    scrollTrigger: { trigger: frame, start: "top bottom", end: "bottom top", scrub: true },
                });
            } else if (image) {
                reveal.fromTo(image, { clipPath: "inset(9% 0 11% 0)", scale: 1.105 }, {
                    clipPath: "inset(0)", scale: 1, duration: .75,
                });
            }
            reveal.from(project.querySelectorAll("h3, p"), {
                y: touch ? 9 : 16, opacity: touch ? .8 : 0, stagger: .1, duration,
            }, .18);
        }

        for (const group of touch ? [] : document.querySelectorAll(".newsletter, .footer-directory")) {
            gsap.from(group.querySelectorAll("h2, p, .newsletter-badge, .newsletter-form, nav a, .footer-links"), {
                y: 12, stagger: .07, duration, immediateRender: false, ease: "power2.out",
                scrollTrigger: { trigger: group, start: "top 94%", once: true },
            });
        }

        if (!touch) {
            const ring = document.querySelector(".preview-idle");
            const dot = ring?.querySelector("span");
            const tracking = [...document.querySelectorAll(".orbital-actions .pill, .work-link")]
                .map(button => [button, button, 13]);
            if (ring && dot) tracking.push([ring, dot, 42]);
            for (const [area, target, range] of tracking) {
                const x = gsap.quickTo(target, "x", { duration: .35, ease: "power2.out" });
                const y = gsap.quickTo(target, "y", { duration: .35, ease: "power2.out" });
                area.addEventListener("pointermove", event => {
                    if (event.pointerType !== "mouse") return;
                    const bounds = area.getBoundingClientRect();
                    x(gsap.utils.clamp(-range, range, (event.clientX - bounds.left - bounds.width / 2) * .3));
                    y(gsap.utils.clamp(-range, range, (event.clientY - bounds.top - bounds.height / 2) * .3));
                }, options);
                area.addEventListener("pointerleave", () => { x(0); y(0); }, options);
                area.addEventListener("blur", () => { x(0); y(0); }, options);
            }
        }

        // Rellax owns project-card transforms. Image hover transforms run on their children.
        if (canPin && typeof Rellax === "function" && document.querySelector(".project")) {
            parallax = new Rellax(".project", { speed: .45, center: true });
        }

        if (work && canPin) {
            ScrollTrigger.create({
                trigger: work, start: "top 25%", end: "bottom top",
                onEnter: () => work.classList.add("is-dark"),
                onLeaveBack: () => work.classList.remove("is-dark"),
            });
        }

        return () => {
            interaction.abort();
            parallax?.destroy();
            for (const frame of parallaxFrames) frame.classList.remove("has-project-parallax");
            work?.classList.remove("is-dark");
            for (const { word, value } of letterWords) {
                word.textContent = value;
            }
        };
    });

    const refresh = () => ScrollTrigger.refresh(true);
    if (document.readyState === "complete") refresh();
    else window.addEventListener("load", refresh, { once: true });
    document.fonts?.ready.then(refresh);
}

setupNavigation();
setupArtwork();
setupReel();
setupServices();
setupPartnerDrag();
setupMarquee();
setupAnimation();
