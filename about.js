(() => {
      if (window.top !== window.self) {
        try { window.top.location = window.self.location.href; } catch {
          document.documentElement.style.display = 'none';
          return;
        }
      }

      const ALLOWED_THEMES = ['light', 'dark'];
      const COOKIE_NAME_RE = /^[A-Za-z0-9_.-]{1,64}$/;
      const FORBIDDEN_COOKIE_KEY_RE = /(pass|pwd|secret|token|auth|jwt|session|sid|ssn|credit|card|cvv|email|phone|address)/i;
      const MAX_COOKIE_AGE_SECONDS = 7 * 24 * 60 * 60;
      const DEFAULT_COOKIE_AGE_SECONDS = 60 * 60;

      const sanitizeValue = (value, allowedValues = null) => {
        if (value === null || value === undefined) return null;
        const cleaned = String(value)
          .replace(/[\u0000-\u001F\u007F]/g, '')
          .replace(/[<>"'`&\\]/g, '')
          .trim()
          .slice(0, 512);
        if (!cleaned) return null;
        if (Array.isArray(allowedValues)) {
          return allowedValues.includes(cleaned) ? cleaned : null;
        }
        return cleaned;
      };

      const SiteStorage = Object.freeze({
        get(key, allowedValues = null) {
          try {
            return sanitizeValue(localStorage.getItem(key), allowedValues);
          } catch {
            return null;
          }
        },
        set(key, value, allowedValues = null) {
          const safe = sanitizeValue(value, allowedValues);
          if (!safe) return false;
          try {
            localStorage.setItem(key, safe);
            return true;
          } catch {
            return false;
          }
        },
        remove(key) {
          try {
            localStorage.removeItem(key);
            return true;
          } catch {
            return false;
          }
        }
      });

      const secureCookieAttr = () => {
        const isInsecureHttp = window.location.protocol === 'http:' && window.location.hostname !== 'localhost';
        return isInsecureHttp ? '' : '; Secure';
      };

      const SiteCookies = Object.freeze({
        get(name, allowedValues = null) {
          if (!COOKIE_NAME_RE.test(name)) return null;
          try {
            const pairs = document.cookie ? document.cookie.split('; ') : [];
            for (const pair of pairs) {
              const eqIdx = pair.indexOf('=');
              if (eqIdx === -1) continue;
              const rawName = pair.slice(0, eqIdx);
              if (rawName === name) {
                const decoded = decodeURIComponent(pair.slice(eqIdx + 1));
                return sanitizeValue(decoded, allowedValues);
              }
            }
          } catch {
            return null;
          }
          return null;
        },
        set(name, value, { maxAge = DEFAULT_COOKIE_AGE_SECONDS, category = 'essential' } = {}) {
          if (!COOKIE_NAME_RE.test(name) || FORBIDDEN_COOKIE_KEY_RE.test(name)) return false;
          if (category !== 'essential' && !SitePrivacy.hasConsent()) return false;
          const safe = sanitizeValue(value);
          if (!safe) return false;
          const clampedAge = Math.max(60, Math.min(Number(maxAge) || DEFAULT_COOKIE_AGE_SECONDS, MAX_COOKIE_AGE_SECONDS));
          const expires = new Date(Date.now() + clampedAge * 1000).toUTCString();
          document.cookie = `${name}=${encodeURIComponent(safe)}; Path=/; Max-Age=${clampedAge}; Expires=${expires}; SameSite=Strict${secureCookieAttr()}`;
          return true;
        },
        remove(name) {
          if (!COOKIE_NAME_RE.test(name)) return false;
          document.cookie = `${name}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict${secureCookieAttr()}`;
          return true;
        }
      });

      const SitePrivacy = Object.freeze({
        hasConsent() {
          return SiteStorage.get('privacy_consent', ['granted', 'denied']) === 'granted';
        },
        setConsent(granted) {
          const state = granted ? 'granted' : 'denied';
          SiteStorage.set('privacy_consent', state, ['granted', 'denied']);
          if (!granted) this.clearAllCookies();
          return granted;
        },
        clearAllCookies() {
          try {
            const pairs = document.cookie ? document.cookie.split('; ') : [];
            const paths = ['/', window.location.pathname || '/'];
            for (const pair of pairs) {
              const eqIdx = pair.indexOf('=');
              const name = eqIdx === -1 ? pair : pair.slice(0, eqIdx);
              if (!name) continue;
              for (const p of paths) {
                document.cookie = `${name}=; Path=${p}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict${secureCookieAttr()}`;
              }
            }
          } catch { }
        },
        optOut() {
          SiteStorage.set('privacy_consent', 'denied', ['granted', 'denied']);
          this.clearAllCookies();
        }
      });

      window.SiteStorage = SiteStorage;
      window.SiteCookies = SiteCookies;
      window.SitePrivacy = SitePrivacy;

      const root = document.documentElement;
      const themeToggle = document.getElementById('themeToggle');
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches || false;

      const getThemeLabel = (lang, isLight) => {
        const labels = {
          'en-GB': isLight ? 'Switch to dark mode' : 'Switch to light mode',
          bn: isLight ? 'ডার্ক মোডে পরিবর্তন করুন' : 'লাইট মোডে পরিবর্তন করুন',
          ja: isLight ? 'ダークモードに切り替え' : 'ライトモードに切り替え',
          ru: isLight ? 'Переключить на тёмную тему' : 'Переключить на светлую тему',
          hi: isLight ? 'डार्क मोड में बदलें' : 'लाइट मोड में बदलें',
          ur: isLight ? 'ڈارک موڈ پر سوئچ کریں' : 'لائٹ موڈ پر سوئچ کریں',
          es: isLight ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro',
          ar: isLight ? 'التبديل إلى الوضع الداكن' : 'التبديل إلى الوضع الفاتح',
          syl: isLight ? 'ꠒꠣꠞ꠆ꠇ ꠝꠥꠒꠧ ꠘꠦꠁꠘ' : 'ꠟꠣꠁꠐ ꠝꠥꠒꠧ ꠘꠦꠁꠘ'
        };
        return labels[lang] || labels['en-GB'];
      };

      const applyTheme = (theme) => {
        const normalized = sanitizeValue(theme, ALLOWED_THEMES) || 'light';
        const isLight = normalized === 'light';
        root.setAttribute('data-theme', normalized);
        if (themeMeta) themeMeta.setAttribute('content', isLight ? '#fbfbfd' : '#08090a');
        if (themeToggle) {
          const activeLang = root.dataset.i18nLang || 'en-GB';
          const nextLabel = getThemeLabel(activeLang, isLight);
          themeToggle.setAttribute('aria-label', nextLabel);
          themeToggle.setAttribute('title', nextLabel);
          const icon = themeToggle.querySelector('i') || document.createElement('i');
          icon.className = isLight ? 'ph ph-moon' : 'ph ph-sun';
          icon.setAttribute('aria-hidden', 'true');
          if (!icon.parentNode) themeToggle.replaceChildren(icon);
        }
      };

      const savedTheme = SiteStorage.get('theme', ALLOWED_THEMES);
      applyTheme(savedTheme || 'light');

      if (themeToggle) {
        themeToggle.addEventListener('click', () => {
          const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
          applyTheme(next);
          SiteStorage.set('theme', next, ALLOWED_THEMES);
        });
      }

      const themePromptBackdrop = document.getElementById('themePromptBackdrop');
      const themePromptClose = document.getElementById('themePromptClose');
      const themePromptOptions = document.getElementById('themePromptOptions');
      const themePromptBtns = themePromptBackdrop?.querySelectorAll('[data-theme-choice]') || [];
      let themePromptHandled = false;
      let themePromptClosing = false;
      let lastFocusedBeforePrompt = null;

      const syncPromptActiveState = () => {
        const current = root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        if (themePromptOptions) themePromptOptions.dataset.active = current;
        themePromptBtns.forEach(btn => {
          btn.classList.toggle('is-active', btn.dataset.themeChoice === current);
        });
      };

      const closeThemePrompt = () => {
        if (!themePromptBackdrop) return;
        themePromptBackdrop.classList.remove('is-open');
        themePromptBackdrop.setAttribute('aria-hidden', 'true');
        if (lastFocusedBeforePrompt && typeof lastFocusedBeforePrompt.focus === 'function') {
          lastFocusedBeforePrompt.focus();
          lastFocusedBeforePrompt = null;
        }
      };

      const openThemePrompt = () => {
        if (!themePromptBackdrop || themePromptHandled || SiteStorage.get('theme', ALLOWED_THEMES)) return;
        themePromptHandled = true;
        themePromptClosing = false;
        lastFocusedBeforePrompt = document.activeElement;
        syncPromptActiveState();
        themePromptBackdrop.classList.add('is-open');
        themePromptBackdrop.setAttribute('aria-hidden', 'false');
        const activeBtn = themePromptBackdrop.querySelector('.theme-prompt-btn.is-active') || themePromptClose;
        activeBtn?.focus();
      };

      if (themePromptBackdrop) {
        themePromptBtns.forEach(btn => {
          btn.addEventListener('click', () => {
            if (themePromptClosing) return;
            const prevChoice = root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
            const choice = btn.dataset.themeChoice === 'dark' ? 'dark' : 'light';
            themePromptClosing = true;
            applyTheme(choice);
            SiteStorage.set('theme', choice, ALLOWED_THEMES);
            syncPromptActiveState();
            const delay = reduced ? 0 : (choice !== prevChoice ? 560 : 240);
            setTimeout(closeThemePrompt, delay);
          });
        });

        themePromptClose?.addEventListener('click', closeThemePrompt);

        themePromptBackdrop.addEventListener('click', (event) => {
          if (event.target === themePromptBackdrop) closeThemePrompt();
        });

        document.addEventListener('keydown', (event) => {
          if (event.key === 'Escape' && themePromptBackdrop.classList.contains('is-open')) {
            closeThemePrompt();
          }
        });

        window.addEventListener('scroll', () => {
          if (window.scrollY > 240) openThemePrompt();
        }, { passive: true });
      }

      /* SCROLL POSITION RESTORATION */
      const SCROLL_COOKIE_NAME = 'about_scroll_y';
      const navEntry = performance.getEntriesByType?.('navigation')?.[0];
      const isPageReload = navEntry
        ? navEntry.type === 'reload'
        : (performance.navigation?.type === 1);

      if ('scrollRestoration' in history) {
        history.scrollRestoration = 'manual';
      }

      let pendingRestoreY = 0;
      if (isPageReload) {
        SiteCookies.remove(SCROLL_COOKIE_NAME);
      } else {
        const rawScroll = SiteCookies.get(SCROLL_COOKIE_NAME);
        if (rawScroll && /^\d{1,6}$/.test(rawScroll)) {
          pendingRestoreY = Number(rawScroll);
        }
      }

      const saveScrollPosition = () => {
        const y = Math.max(0, Math.round(window.scrollY));
        SiteCookies.set(SCROLL_COOKIE_NAME, String(y), {
          maxAge: 3600,
          category: 'essential'
        });
      };

      let scrollSaveTimer = null;
      window.addEventListener('scroll', () => {
        clearTimeout(scrollSaveTimer);
        scrollSaveTimer = setTimeout(saveScrollPosition, 180);
      }, { passive: true });

      window.addEventListener('pagehide', saveScrollPosition);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') saveScrollPosition();
      });

      if (pendingRestoreY > 0 && !window.location.hash) {
        requestAnimationFrame(() => {
          const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
          window.scrollTo({ top: Math.min(pendingRestoreY, maxScroll), behavior: 'auto' });
          if (window.ScrollTrigger) window.ScrollTrigger.refresh();
        });
      }

      /* REVEALS */
      const revealEls = document.querySelectorAll('.reveal');
      if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add('visible');
              observer.unobserve(entry.target);
            }
          });
        }, { threshold: 0.14, rootMargin: '0px 0px -4% 0px' });
        revealEls.forEach(el => observer.observe(el));
      } else {
        revealEls.forEach(el => el.classList.add('visible'));
      }

      /* SMOOTH HASH NAVIGATION */
      document.querySelectorAll('a[href^="#"]').forEach(link => {
        link.addEventListener('click', event => {
          const href = link.getAttribute('href');
          if (!href || !/^#[A-Za-z_][A-Za-z0-9_-]*$/.test(href)) return;
          if (href === '#top') {
            event.preventDefault();
            window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
            return;
          }
          const target = (href === '#social' && window.innerWidth > 760)
            ? document.querySelector('footer')
            : document.querySelector(href);
          if (!target) return;
          event.preventDefault();
          target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        });
      });

      /* NAV INDICATOR */
      let refreshNavIndicator = () => { };
      (() => {
        const nav = document.querySelector('.nav-links-fixed');
        if (!nav) return;
        const active = nav.querySelector('a[aria-current="page"], a.is-active');
        const indicator = document.createElement('span');
        indicator.className = 'nav-indicator';
        indicator.setAttribute('aria-hidden', 'true');
        nav.prepend(indicator);
        nav.classList.add('has-indicator');

        const placeIndicator = (left, width, animate = true) => {
          if (!animate) indicator.style.transition = 'none';
          indicator.style.width = `${width}px`;
          indicator.style.transform = `translateX(${left}px)`;
          indicator.style.opacity = '1';
          if (!animate) {
            void indicator.offsetWidth;
            indicator.style.transition = '';
          }
        };

        refreshNavIndicator = () => {
          if (active) placeIndicator(active.offsetLeft, active.offsetWidth, false);
        };

        if (active) {
          let prev = null;
          try {
            const raw = sessionStorage.getItem('nav_prev_pill');
            if (raw) {
              prev = JSON.parse(raw);
              sessionStorage.removeItem('nav_prev_pill');
            }
          } catch { }

          const targetLeft = active.offsetLeft;
          const targetWidth = active.offsetWidth;
          if (!reduced && prev && typeof prev.left === 'number' && typeof prev.width === 'number') {
            placeIndicator(prev.left, prev.width, false);
            requestAnimationFrame(() => placeIndicator(targetLeft, targetWidth, true));
          } else {
            placeIndicator(targetLeft, targetWidth, false);
          }

          window.addEventListener('resize', refreshNavIndicator, { passive: true });
          document.fonts?.ready?.then(refreshNavIndicator).catch(() => { });
        }

        nav.querySelectorAll('a').forEach(link => {
          link.addEventListener('click', () => {
            const source = active || link;
            try {
              sessionStorage.setItem('nav_prev_pill', JSON.stringify({
                left: source.offsetLeft,
                width: source.offsetWidth
              }));
            } catch { }
          });
        });
      })();

      /* LANGUAGE SWITCHER & TRANSLATIONS */
      const langSwitcher = document.getElementById('langSwitcher');
      const langTrigger = document.getElementById('langTrigger');
      const langList = document.getElementById('langList');
      const langHighlight = document.getElementById('langHighlight');
      const langOptions = langList ? Array.from(langList.querySelectorAll('.lang-option')) : [];

      const moveLangHighlight = (targetBtn, animate = true) => {
        if (!langHighlight || !targetBtn) return;
        if (!animate) {
          langHighlight.style.transition = 'none';
        }
        langHighlight.style.height = `${targetBtn.offsetHeight}px`;
        langHighlight.style.transform = `translateY(${targetBtn.offsetTop}px)`;
        if (!animate) {
          void langHighlight.offsetHeight;
          langHighlight.style.transition = '';
        }
      };

      const setLangMenuOpen = (open) => {
        if (!langSwitcher || !langTrigger) return;
        langSwitcher.classList.toggle('is-open', open);
        langTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) {
          const activeOption = langList?.querySelector('.lang-option.is-active') || langOptions[0];
          requestAnimationFrame(() => moveLangHighlight(activeOption, false));
        }
      };

      const navFixed = document.querySelector('.nav-links-fixed');
      const setFooterHidden = (hidden) => {
        if (navFixed) navFixed.classList.toggle('is-hidden', hidden);
        const mobHam = document.getElementById('mobileHamburgerBtn');
        if (mobHam) mobHam.classList.toggle('is-hidden', hidden);
        if (langSwitcher) {
          langSwitcher.classList.toggle('is-hidden', hidden);
          if (hidden) setLangMenuOpen(false);
        }
      };

      const footer = document.querySelector('footer');
      if (navFixed && footer && 'IntersectionObserver' in window) {
        let footerInView = false;
        let lastScrollY = Math.max(0, window.scrollY);

        const footerObserver = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            footerInView = entry.isIntersecting;
            setFooterHidden(footerInView);
          });
        }, { threshold: 0 });
        footerObserver.observe(footer);

        window.addEventListener('scroll', () => {
          const currentScrollY = Math.max(0, window.scrollY);
          if (footerInView) {
            if (currentScrollY < lastScrollY) {
              setFooterHidden(false);
            } else if (currentScrollY > lastScrollY) {
              setFooterHidden(true);
            }
          } else {
            setFooterHidden(false);
          }
          lastScrollY = currentScrollY;
        }, { passive: true });
      }

      /* TOP BAR PULL */
      const topBar = document.querySelector('.top-bar');
      const brandEl = topBar?.querySelector('.brand');
      const ctaEl = topBar?.querySelector('.nav-contact');
      const firstSection = document.querySelector('main > section');
      let refreshTopBarPull = () => { };
      if (topBar && brandEl && ctaEl) {
        let isPulled = false;
        let lastTopScrollY = Math.max(0, window.scrollY);

        const setPullOffsets = () => {
          const centerX = window.innerWidth / 2;
          const brandRect = brandEl.getBoundingClientRect();
          const ctaRect = ctaEl.getBoundingClientRect();
          if (brandRect.width === 0 && ctaRect.width === 0) return;
          brandEl.style.setProperty('--pull-x', `${centerX - (brandRect.left + brandRect.width / 2)}px`);
          ctaEl.style.setProperty('--pull-x', `${centerX - (ctaRect.left + ctaRect.width / 2)}px`);
        };

        const updateTopBarPull = () => {
          const currentScrollY = Math.max(0, window.scrollY);
          const heroHeight = firstSection ? firstSection.offsetHeight : window.innerHeight;
          const heroRect = firstSection ? firstSection.getBoundingClientRect() : null;
          const scrollingUp = currentScrollY < lastTopScrollY;
          const pastThreshold = currentScrollY >= heroHeight * 0.4;
          const topOnScreen = heroRect ? (heroRect.bottom > 70 && heroRect.top < window.innerHeight) : (currentScrollY < window.innerHeight);

          if (!isPulled && pastThreshold && !scrollingUp) {
            setPullOffsets();
            topBar.classList.add('is-pulled');
            if (langSwitcher) langSwitcher.classList.add('is-visible');
            isPulled = true;
          } else if (isPulled && (!pastThreshold || (scrollingUp && topOnScreen))) {
            topBar.classList.remove('is-pulled');
            if (langSwitcher) {
              langSwitcher.classList.remove('is-visible');
              setLangMenuOpen(false);
            }
            isPulled = false;
          }

          lastTopScrollY = currentScrollY;
        };

        refreshTopBarPull = () => {
          if (!isPulled) setPullOffsets();
        };

        updateTopBarPull();
        window.addEventListener('scroll', updateTopBarPull, { passive: true });
        window.addEventListener('resize', refreshTopBarPull, { passive: true });
      }

      const TRANSLATABLE_LANGS = ['en-GB', 'bn', 'ja', 'ru', 'hi', 'ur', 'es', 'ar', 'syl'];
      const translations = {
        'en-GB': {
          nav_contact: 'Talk to me',
          nav_home: 'Home',
          nav_about: 'About',
          nav_live_works: 'Live Works',
          nav_contact_link: 'Contact',
          lang_tooltip: 'Change Language',
          theme_title: 'Would you like a dark or light theme?',
          theme_sub: 'You can switch anytime from the navigation bar.',
          theme_dark: 'Dark',
          theme_light: 'Light',
          bncc_kicker: 'Bangladesh National Cadet Corps',
          bncc_title_1: 'Cadet',
          bncc_title_2: 'Lance Corporal.',
          bncc_p1: 'I began my journey in the Bangladesh National Cadet Corps (BNCC) in 2023 as a Cadet, serving with the Govt. Modon Mohan College Sylhet Platoon under 7 BNCC Battalion, Maynamoti Regiment (Cadet No. 23070111). Through consistent dedication and training, I was later promoted to Cadet Lance Corporal, completing my cadetship on 30 July 2025.',
          bncc_p2: 'During my service, I attended Battalion camp and completed firearm training at Jalalabad Cantonment, Sylhet, where I was trained on the Chinese SKS Type 56. Beyond drill and camp life, I volunteered at major events including the BPL 11th Edition in 2025, and had the honour of serving on guard duty for the Honourable Deputy Commissioner (DC) of Sylhet on 14 April 2024 for Pohela Boishakh.',
          bncc_dt_rank: 'Rank & Cadet No.',
          bncc_dd_rank: 'Cadet Lance Corporal · 23070111',
          bncc_dt_unit: 'Unit',
          bncc_dd_unit: '7 BNCC Battalion, Maynamoti Regt.',
          bncc_dt_platoon: 'Platoon',
          bncc_dd_platoon: 'Govt. Modon Mohan College, Sylhet',
          bncc_dt_period: 'Service Period',
          bncc_dd_period: '2023 — 30/07/2025',
          bncc_quote: '“Discipline is the bridge between intention and execution.”',
          ath_title_1: 'The',
          ath_title_2: 'Athlete.',
          ath_stats: '20 years | 5 ft 11 in | 119.05 lbs',
          ath_p1: "Since 2016, I've been involved in competitive cycling, with experience across road racing, mountain biking, and individual time trials (ITT). I've competed in events across Bangladesh, from local races in Sylhet to national-level competitions. My competitive record includes Champion at the Summer Race 2024, 2nd Runner-up at the Sylhet Divisional Cycling Challenge 2023, Top 30 at Cumilla MTB 2025, and Top 20 at Purbachal ITT 2025.",
          ath_p2: "I'm an athlete and Brand Ambassador for OYB International, having joined the organisation in 2023. I progressed from member to sponsored athlete and eventually Brand Ambassador, representing the organisation in competitive cycling. My cycling background includes a maximum continuous ride of 200 km. I'm currently taking a break from competitive racing.",
          ath_strava: 'Follow on Strava',
          ath_oyb: 'OYB Athlete Profile',
          racing_title: 'Racing',
          lap_title: 'Lap Records',
          lap_p: 'These records reflect my performance during my most active years in cycling. The data was primarily recorded and collected using my bike computer, while some earlier records may have been logged through Strava.',
          lap_th_dist: 'Distance',
          lap_th_time: 'Time',
          vol_title_1: 'Volunteering',
          vol_title_2: 'in the City.',
          vol_p: 'Alongside my cycling career, I’ve volunteered at several sporting events, including Sylhet Marathon 2023, Sylhet Marathon 2024, Extreme Summer Run 2025, AIBA Half Marathon 2025, Duranta RT BD Awarange Cycle Rally 2025 as well as a few charity events.',
          edu_title_1: 'Academic',
          edu_title_2: 'Path.',
          edu1_title: 'Diploma in Laboratory Medicine',
          edu1_period: 'Studying Currently',
          edu1_p: 'I am currently pursuing a Diploma in Laboratory Medicine at a Government Health Technology Institute in Bangladesh (with the specific institute name kept private here). My training centres on clinical laboratory analysis, diagnostics, biomedical sample preparation, scientific documentation, and strict adherence to medical safety protocols—where accuracy is non-negotiable.',
          edu2_period: '2017 - 2022 · Science',
          edu2_title: 'Sylhet Govt. High School',
          edu2_p: 'Before entering Laboratory Medicine, I completed my SSC in 2022 and JSC in 2019 from Sylhet Govt. High School under the Science faculty. I was in the first batch of the school starting in 2017.',
          edu3_period: '2016 · Primary',
          edu3_title: 'Radharani Govt. Primary School',
          edu3_p: 'Completed my PSC examination from Radharani Govt. Primary School in 2016.',
          edu4_period: 'Earlier Chapters',
          edu4_title: 'London Grace International School',
          edu4_p: 'Before joining Radharani, I studied at London Grace International School in 2015.',
          life_title_1: 'Off the',
          life_title_2: 'Clock.',
          life_p1: "Away from work, studies, and training, I have a soft spot for retro styles and classic fashion. I also enjoy a game of billiards whenever I get the time. I've taken part in a few cultural and literary competitions over the years, placing 3rd in the July Revolution Poem Recitation Competition in 2026 and 3rd in Quran Recitation at my high school's Milad Mahfil in 2018.",
          life_p2: "Music is a constant companion across my days. My listening spans Rock, Pop Rock, Classic Jazz, Classic Bangla and Hindi, Nu Metal, Classic Bangla Rock, and Modern Bangla Rock, with Metal and Rap sitting right at the top and above all, I'm a strong admirer of ",
          life_l1_k: 'Music Genre',
          life_l1_v: 'Metal, Rap, Jazz, Rock & Bangla Rock',
          life_l2_k: 'Style',
          life_l2_v: 'Retro style & classic fashion',
          life_l3_k: 'Leisure',
          life_l3_v: 'Billiards, Walk & Travel',
          life_l4_k: 'Competitions',
          life_l4_v: '3rd in July Revolution Poem Recitation (2026) · 3rd in Quran Recitation (2018)',
          social_kicker: '06 — Stay Connected',
          social_title: 'Find me online.',
          social_p: 'Open to development projects, digital operations enquiries, and endurance-sport conversations. Reach out directly by email or connect through any of the platforms below.',
          footer_title: 'Find me online.',
          footer_sub: 'Check out my social media accounts and connect with me',
          footer_email: 'Email',
          github_personal: 'Personal',
          github_work: 'Work',
          footer_copy: '© 2027 Shamvil Rahman. All rights reserved.',
          footer_top: 'Back to top ↑'
        },
        bn: {
          nav_contact: 'কথা বলুন',
          nav_home: 'হোম',
          nav_about: 'আমার সম্পর্কে',
          nav_live_works: 'লাইভ কাজ',
          nav_contact_link: 'যোগাযোগ',
          lang_tooltip: 'ভাষা পরিবর্তন করুন',
          theme_title: 'আপনি কি ডার্ক নাকি লাইট থিম পছন্দ করেন?',
          theme_sub: 'আপনি যেকোনো সময় নেভিগেশন বার থেকে এটি পরিবর্তন করতে পারেন।',
          theme_dark: 'ডার্ক',
          theme_light: 'লাইট',
          bncc_kicker: 'বাংলাদেশ ন্যাশনাল ক্যাডেট কোর',
          bncc_title_1: 'ক্যাডেট',
          bncc_title_2: 'ল্যান্স কর্পোরাল।',
          bncc_p1: '২০২৩ সালে সরকারি মদন মোহন কলেজ সিলেট প্লাটুন, ৭ বিএনসিসি ব্যাটালিয়ন, ময়নামতি রেজিমেন্টে ক্যাডেট হিসেবে আমার বাংলাদেশ ন্যাশনাল ক্যাডেট কোর (বিএনসিসি) যাত্রা শুরু হয় (ক্যাডেট নং ২৩০৭০১১১)। ধারাবাহিক নিষ্ঠা ও প্রশিক্ষণের মাধ্যমে পরবর্তীতে আমি ক্যাডেট ল্যান্স কর্পোরাল পদে উন্নীত হই এবং ৩০ জুলাই ২০২৫ তারিখে আমার ক্যাডেটশিপ সম্পন্ন করি।',
          bncc_p2: 'সেবাকালীন সময়ে আমি ব্যাটালিয়ন ক্যাম্পে অংশগ্রহণ করি এবং সিলেটের জালালাবাদ সেনানিবাসে চাইনিজ এসকেএস টাইপ ৫৬-এ অস্ত্র প্রশিক্ষণ সম্পন্ন করি। ড্রিল ও ক্যাম্পের বাইরেও ২০২৫ সালের বিপিএল ১১তম আসরসহ বিভিন্ন বড় আয়োজনে স্বেচ্ছাসেবক হিসেবে কাজ করেছি এবং ১৪ এপ্রিল ২০২৪ পহেলা বৈশাখে সিলেটের মাননীয় জেলা প্রশাসকের (ডিসি) গার্ড ডিউটিতে থাকার সম্মান অর্জন করি।',
          bncc_dt_rank: 'পদবি ও ক্যাডেট নং',
          bncc_dd_rank: 'ক্যাডেট ল্যান্স কর্পোরাল · ২৩০৭০১১১',
          bncc_dt_unit: 'ইউনিট',
          bncc_dd_unit: '৭ বিএনসিসি ব্যাটালিয়ন, ময়নামতি রেজিমেন্ট',
          bncc_dt_platoon: 'প্লাটুন',
          bncc_dd_platoon: 'সরকারি মদন মোহন কলেজ, সিলেট',
          bncc_dt_period: 'সেবাকাল',
          bncc_dd_period: '২০২৩ — ৩০/০৭/২০২৫',
          bncc_quote: '“শৃঙ্খলা হলো উদ্দেশ্য ও বাস্তবায়নের মাঝের সেতু।”',
          ath_title_1: 'দ্য',
          ath_title_2: 'অ্যাথলেট।',
          ath_stats: '২০ বছর | ৫ ফুট ১১ ইঞ্চি | ১১৯.০৫ পাউন্ড',
          ath_p1: '২০১৬ সাল থেকে আমি প্রতিযোগিতামূলক সাইক্লিংয়ের সাথে যুক্ত—রোড রেসিং, মাউন্টেন বাইকিং এবং ইনডিভিজুয়াল টাইম ট্রায়াল (আইটিটি) বিভাগে। সিলেটের স্থানীয় রেস থেকে শুরু করে জাতীয় পর্যায়ের প্রতিযোগিতায় অংশগ্রহণ করেছি। আমার রেকর্ডে রয়েছে সামার রেস ২০২৪-এ চ্যাম্পিয়ন, সিলেট ডিভিশনাল সাইক্লিং চ্যালেঞ্জ ২০২৩-এ ২য় রানার-আপ, কুমিল্লা এমটিবি ২০২৫-এ শীর্ষ ৩০ এবং পূর্বাচল আইটিটি ২০২৫-এ শীর্ষ ২০ অবস্থান।',
          ath_p2: '২০২৩ সালে ওওয়াইবি ইন্টারন্যাশনালে যোগদানের পর থেকে আমি সংস্থাটির একজন অ্যাথলেট ও ব্র্যান্ড অ্যাম্বাসেডর হিসেবে কাজ করছি। সদস্য থেকে স্পনসর্ড অ্যাথলেট এবং পরবর্তীতে ব্র্যান্ড অ্যাম্বাসেডর হিসেবে প্রতিযোগিতামূলক সাইক্লিংয়ে প্রতিনিধিত্ব করেছি। আমার সর্বোচ্চ একটানা রাইড ২০০ কিমি। বর্তমানে আমি প্রতিযোগিতামূলক রেসিং থেকে বিরতিতে আছি।',
          ath_strava: 'স্ট্রাভাতে অনুসরণ করুন',
          ath_oyb: 'ওওয়াইবি অ্যাথলেট প্রোফাইল',
          racing_title: 'রেসিং',
          lap_title: 'ল্যাপ রেকর্ডস',
          lap_p: 'এই রেকর্ডগুলো সাইক্লিংয়ে আমার সবচেয়ে সক্রিয় সময়ের পারফরম্যান্সের প্রতিফলন। তথ্যগুলো মূলত আমার বাইক কম্পিউটার ব্যবহার করে সংরক্ষিত হয়েছে, আর শুরুর দিকের কিছু রেকর্ড স্ট্রাভাতে সংরক্ষিত হতে পারে।',
          lap_th_dist: 'দূরত্ব',
          lap_th_time: 'সময়',
          vol_title_1: 'স্বেচ্ছাসেবা',
          vol_title_2: 'শহরে।',
          vol_p: 'সাইক্লিংয়ের পাশাপাশি আমি সিলেট ম্যারাথন ২০২৩, সিলেট ম্যারাথন ২০২৪, এক্সট্রিম সামার রান ২০২৫, এআইবিএ হাফ ম্যারাথন ২০২৫, দুরন্ত আরটি বিডি আওয়ারেঞ্জ সাইকেল র‍্যালি ২০২৫ এবং কয়েকটি দাতব্য আয়োজনে স্বেচ্ছাসেবক হিসেবে কাজ করেছি।',
          edu_title_1: 'শিক্ষা',
          edu_title_2: 'জীবন।',
          edu1_title: 'ডিপ্লোমা ইন ল্যাবরেটরি মেডিসিন',
          edu1_period: 'বর্তমানে অধ্যয়নরত',
          edu1_p: 'আমি বর্তমানে বাংলাদেশের একটি সরকারি হেলথ টেকনোলজি ইনস্টিটিউটে (প্রতিষ্ঠানের নাম এখানে গোপন রাখা হয়েছে) ল্যাবরেটরি মেডিসিনে ডিপ্লোমা করছি। আমার প্রশিক্ষণ ক্লিনিক্যাল ল্যাবরেটরি বিশ্লেষণ, ডায়াগনস্টিকস, বায়োমেডিকেল নমুনা প্রস্তুতি, বৈজ্ঞানিক নথিপত্র এবং চিকিৎসা নিরাপত্তা প্রোটোকল কঠোরভাবে অনুসরণের ওপর কেন্দ্রিত—যেখানে নির্ভুলতা আপসহীন।',
          edu2_period: '২০১৭ - ২০২২ · বিজ্ঞান',
          edu2_title: 'সিলেট সরকারি উচ্চ বিদ্যালয়',
          edu2_p: 'ল্যাবরেটরি মেডিসিনে প্রবেশের আগে আমি সিলেট সরকারি উচ্চ বিদ্যালয় থেকে বিজ্ঞান বিভাগে ২০২২ সালে এসএসসি এবং ২০১৯ সালে জেএসসি সম্পন্ন করি। ২০১৭ সালে স্কুলটির প্রথম ব্যাচে আমি ছিলাম।',
          edu3_period: '২০১৬ · প্রাথমিক',
          edu3_title: 'রাধারানী সরকারি প্রাথমিক বিদ্যালয়',
          edu3_p: '২০১৬ সালে রাধারানী সরকারি প্রাথমিক বিদ্যালয় থেকে পিএসসি পরীক্ষা সম্পন্ন করি।',
          edu4_period: 'প্রারম্ভিক অধ্যায়',
          edu4_title: 'লন্ডন গ্রেস ইন্টারন্যাশনাল স্কুল',
          edu4_p: 'রাধারানীতে যোগদানের আগে ২০১৫ সালে আমি লন্ডন গ্রেস ইন্টারন্যাশনাল স্কুলে পড়াশোনা করেছি।',
          life_title_1: 'কাজের',
          life_title_2: 'বাইরে।',
          life_p1: 'কাজ, পড়াশোনা ও প্রশিক্ষণের বাইরে রেট্রো স্টাইল ও ক্লাসিক ফ্যাশনের প্রতি আমার আলাদা আগ্রহ আছে। সময় পেলেই বিলিয়ার্ড খেলতে ভালোবাসি। বিভিন্ন সাংস্কৃতিক ও সাহিত্য প্রতিযোগিতায় অংশ নিয়ে ২০২৬ সালে জুলাই বিপ্লব কবিতা আবৃত্তি প্রতিযোগিতায় ৩য় এবং ২০১৮ সালে স্কুলের মিলাদ মাহফিলে কুরআন তিলাওয়াতে ৩য় স্থান অর্জন করেছি।',
          life_p2: 'সংগীত আমার প্রতিদিনের নিত্যসঙ্গী। রক, পপ রক, ক্লাসিক জ্যাজ, ক্লাসিক বাংলা ও হিন্দি, নু মেটাল, ক্লাসিক বাংলা রক এবং আধুনিক বাংলা রক শুনি—তবে মেটাল ও র‍্যাপ সবার ওপরে, আর সবচেয়ে বেশি আমি গুণমুগ্ধ ',
          life_l1_k: 'সংগীতের ধারা',
          life_l1_v: 'মেটাল, র‍্যাপ, জ্যাজ, রক ও বাংলা রক',
          life_l2_k: 'স্টাইল',
          life_l2_v: 'রেট্রো স্টাইল ও ক্লাসিক ফ্যাশন',
          life_l3_k: 'অবসর',
          life_l3_v: 'বিলিয়ার্ডস, হাঁটা ও ভ্রমণ',
          life_l4_k: 'প্রতিযোগিতা',
          life_l4_v: 'জুলাই বিপ্লব কবিতা আবৃত্তিতে ৩য় (২০২৬) · কুরআন তিলাওয়াতে ৩য় (২০১৮)',
          social_kicker: '০৬ — সংযুক্ত থাকুন',
          social_title: 'অনলাইনে আমাকে খুঁজুন।',
          social_p: 'ডেভেলপমেন্ট প্রজেক্ট, ডিজিটাল অপারেশনস সংক্রান্ত জিজ্ঞাসা বা এন্ডুরেন্স স্পোর্টস নিয়ে আলোচনার জন্য উন্মুক্ত। সরাসরি ইমেইল করুন অথবা নিচের যেকোনো প্ল্যাটফর্মে যুক্ত হোন।',
          footer_title: 'অনলাইনে আমাকে খুঁজুন।',
          footer_sub: 'আমার সোশ্যাল মিডিয়া অ্যাকাউন্টগুলো দেখুন এবং যোগাযোগ করুন',
          footer_email: 'ইমেইল',
          github_personal: 'ব্যক্তিগত',
          github_work: 'কাজ',
          footer_copy: '© ২০২৭ শামভীল রহমান। সর্বস্বত্ব সংরক্ষিত।',
          footer_top: 'উপরে ফিরুন ↑'
        },
        es: {
          nav_contact: 'Hablemos',
          nav_home: 'Inicio',
          nav_about: 'Sobre mí',
          nav_live_works: 'Proyectos',
          nav_contact_link: 'Contacto',
          lang_tooltip: 'Cambiar idioma',
          theme_title: '¿Prefieres un tema oscuro o claro?',
          theme_sub: 'Puedes cambiarlo en cualquier momento desde la barra de navegación.',
          theme_dark: 'Oscuro',
          theme_light: 'Claro',
          bncc_kicker: 'Cuerpo Nacional de Cadetes de Bangladesh',
          bncc_title_1: 'Cadete',
          bncc_title_2: 'Cabo Primero.',
          bncc_p1: 'Comencé mi camino en el Cuerpo Nacional de Cadetes de Bangladesh (BNCC) en 2023 como Cadete, sirviendo en el pelotón del Govt. Modon Mohan College Sylhet bajo el 7.º Batallón BNCC, Regimiento Maynamoti (Cadete n.º 23070111). Gracias a la constancia y el entrenamiento, fui ascendido a Cadete Cabo Primero y completé mi etapa el 30 de julio de 2025.',
          bncc_p2: 'Durante mi servicio, asistí al campamento del batallón y completé la instrucción de tiro en el Acantonamiento de Jalalabad, Sylhet, con el fusil chino SKS Tipo 56. Más allá de la instrucción militar, fui voluntario en grandes eventos como la 11.ª edición de la BPL en 2025 y tuve el honor de hacer guardia para el Honorable Comisionado Adjunto (DC) de Sylhet el 14 de abril de 2024 por Pohela Boishakh.',
          bncc_dt_rank: 'Rango y n.º de cadete',
          bncc_dd_rank: 'Cadete Cabo Primero · 23070111',
          bncc_dt_unit: 'Unidad',
          bncc_dd_unit: '7.º Batallón BNCC, Regto. Maynamoti',
          bncc_dt_platoon: 'Pelotón',
          bncc_dd_platoon: 'Govt. Modon Mohan College, Sylhet',
          bncc_dt_period: 'Período de servicio',
          bncc_dd_period: '2023 — 30/07/2025',
          bncc_quote: '“La disciplina es el puente entre la intención y la ejecución.”',
          ath_title_1: 'El',
          ath_title_2: 'Atleta.',
          ath_stats: '20 años | 5 ft 11 in | 119.05 lbs',
          ath_p1: 'Desde 2016 participo en ciclismo competitivo, con experiencia en ruta, ciclismo de montaña (MTB) y contrarreloj individual (ITT). He competido en todo Bangladesh, desde carreras locales en Sylhet hasta pruebas nacionales. Mi palmarés incluye Campeón en la Summer Race 2024, 3.º puesto en el Sylhet Divisional Cycling Challenge 2023, Top 30 en Cumilla MTB 2025 y Top 20 en Purbachal ITT 2025.',
          ath_p2: 'Soy atleta y embajador de marca de OYB International, organización a la que me uní en 2023. Pasé de miembro a atleta patrocinado y finalmente embajador de marca, representando al equipo en competición. Mi recorrido máximo continuo es de 200 km. Actualmente estoy tomando un descanso de la competición.',
          ath_strava: 'Seguir en Strava',
          ath_oyb: 'Perfil de atleta OYB',
          racing_title: 'Competición',
          lap_title: 'Registros de vuelta',
          lap_p: 'Estos registros reflejan mi rendimiento durante mis años más activos en el ciclismo. Los datos se registraron principalmente con mi ciclocomputador, mientras que algunos anteriores pueden haber sido guardados en Strava.',
          lap_th_dist: 'Distancia',
          lap_th_time: 'Tiempo',
          vol_title_1: 'Voluntariado',
          vol_title_2: 'en la ciudad.',
          vol_p: 'Junto a mi carrera ciclista, he sido voluntario en varios eventos deportivos, entre ellos Sylhet Marathon 2023, Sylhet Marathon 2024, Extreme Summer Run 2025, AIBA Half Marathon 2025, Duranta RT BD Awarange Cycle Rally 2025 y diversas causas benéficas.',
          edu_title_1: 'Trayectoria',
          edu_title_2: 'Académica.',
          edu1_title: 'Diploma en Medicina de Laboratorio',
          edu1_period: 'Cursando actualmente',
          edu1_p: 'Actualmente curso un Diploma en Medicina de Laboratorio en un Instituto Gubernamental de Tecnología Sanitaria en Bangladesh (el nombre específico del centro se mantiene privado). Mi formación se centra en análisis clínicos, diagnóstico, preparación de muestras biomédicas, documentación científica y cumplimiento estricto de los protocolos de seguridad médica, donde la precisión es innegociable.',
          edu2_period: '2017 - 2022 · Ciencias',
          edu2_title: 'Sylhet Govt. High School',
          edu2_p: 'Antes de entrar en Medicina de Laboratorio, completé el SSC en 2022 y el JSC en 2019 en Sylhet Govt. High School en la rama de Ciencias. Formé parte de la primera promoción de la escuela desde 2017.',
          edu3_period: '2016 · Primaria',
          edu3_title: 'Radharani Govt. Primary School',
          edu3_p: 'Completé mi examen PSC en Radharani Govt. Primary School en 2016.',
          edu4_period: 'Primeros años',
          edu4_title: 'London Grace International School',
          edu4_p: 'Antes de incorporarme a Radharani, estudié en London Grace International School en 2015.',
          life_title_1: 'Fuera de',
          life_title_2: 'servicio.',
          life_p1: 'Lejos del trabajo, los estudios y el entrenamiento, siento debilidad por el estilo retro y la moda clásica. También disfruto de una partida de billar siempre que tengo tiempo. He participado en certámenes culturales y literarios, logrando el 3.º puesto en el Concurso de Recitación Poética de la Revolución de Julio en 2026 y el 3.º puesto en Recitación del Corán en el Milad Mahfil de mi instituto en 2018.',
          life_p2: 'La música me acompaña cada día. Escucho Rock, Pop Rock, Jazz clásico, música clásica bengalí e hindi, Nu Metal, Rock bengalí clásico y moderno, con el Metal y el Rap en lo más alto, y por encima de todo soy gran admirador de ',
          life_l1_k: 'Géneros',
          life_l1_v: 'Metal, Rap, Jazz, Rock y Rock bengalí',
          life_l2_k: 'Estilo',
          life_l2_v: 'Estilo retro y moda clásica',
          life_l3_k: 'Ocio',
          life_l3_v: 'Billar, caminatas y viajes',
          life_l4_k: 'Certámenes',
          life_l4_v: '3.º en Recitación Poética Revolución de Julio (2026) · 3.º en Recitación del Corán (2018)',
          social_kicker: '06 — Conectar',
          social_title: 'Encuéntrame en línea.',
          social_p: 'Abierto a proyectos de desarrollo, consultas sobre operaciones digitales y charlas sobre deportes de resistencia. Escríbeme por correo o conecta en cualquiera de las plataformas siguientes.',
          footer_title: 'Encuéntrame en línea.',
          footer_sub: 'Visita mis redes sociales y conecta conmigo',
          footer_email: 'Correo',
          github_personal: 'Personal',
          github_work: 'Trabajo',
          footer_copy: '© 2027 Shamvil Rahman. Todos los derechos reservados.',
          footer_top: 'Volver arriba ↑'
        },
        ja: {
          nav_contact: 'お問い合わせ',
          nav_home: 'ホーム',
          nav_about: '自己紹介',
          nav_live_works: '制作実績',
          nav_contact_link: '連絡先',
          lang_tooltip: '言語を変更',
          theme_title: 'ダークテーマとライトテーマのどちらがお好みですか？',
          theme_sub: 'ナビゲーションバーからいつでも切り替えられます。',
          theme_dark: 'ダーク',
          theme_light: 'ライト',
          bncc_kicker: 'バングラデシュ国家士官候補生団（BNCC）',
          bncc_title_1: '士官候補生',
          bncc_title_2: '上等兵。',
          bncc_p1: '2023年にバングラデシュ国家士官候補生団（BNCC）へ入隊し、マイナモティ連隊第7BNCC大隊のGovt. Modon Mohan Collegeシレット小隊に所属しました（候補生番号 23070111）。継続的な訓練と献身により士官候補生上等兵へ昇進し、2025年7月30日に任期を修了しました。',
          bncc_p2: '在籍中は大隊キャンプに参加し、シレットのジャララバード駐屯地で中国製56式自動歩槍（SKS）の射撃訓練を修了しました。また、2025年のBPL第11回大会などの大型イベントでボランティアを務め、2024年4月14日のポヘラ・ボイシャクではシレット県知事（DC）の儀仗警護を務める栄誉にあずかりました。',
          bncc_dt_rank: '階級・候補生番号',
          bncc_dd_rank: '士官候補生上等兵 · 23070111',
          bncc_dt_unit: '部隊',
          bncc_dd_unit: '第7BNCC大隊・マイナモティ連隊',
          bncc_dt_platoon: '小隊',
          bncc_dd_platoon: 'Govt. Modon Mohan College（シレット）',
          bncc_dt_period: '在籍期間',
          bncc_dd_period: '2023 — 2025/07/30',
          bncc_quote: '「規律とは、意図と実行を結ぶ架け橋である。」',
          ath_title_1: 'ザ・',
          ath_title_2: 'アスリート。',
          ath_stats: '20歳 | 5 ft 11 in | 119.05 lbs',
          ath_p1: '2016年より競技サイクリングに取り組み、ロードレース、マウンテンバイク（MTB）、個人タイムトライアル（ITT）の経験を積んできました。シレットの地元大会から全国大会まで出場し、Summer Race 2024優勝、Sylhet Divisional Cycling Challenge 2023 3位、Cumilla MTB 2025 トップ30、Purbachal ITT 2025 トップ20などの成績を収めています。',
          ath_p2: '2023年に加入したOYB Internationalでは、メンバーから契約選手、そしてブランドアンバサダーへと昇格し、競技サイクリングの分野で組織を代表しています。最長連続走行距離は200kmです。現在は競技レースから一時休養中です。',
          ath_strava: 'Stravaでフォロー',
          ath_oyb: 'OYBアスリートプロフィール',
          racing_title: 'レーシング',
          lap_title: 'ラップ記録',
          lap_p: 'これらの記録は、サイクリングで最も精力的に活動していた時期のパフォーマンスを示すものです。データは主にサイクルコンピューターで計測され、初期の一部記録はStravaに記録されています。',
          lap_th_dist: '距離',
          lap_th_time: 'タイム',
          vol_title_1: '街での',
          vol_title_2: 'ボランティア。',
          vol_p: '競技活動の傍ら、Sylhet Marathon 2023、Sylhet Marathon 2024、Extreme Summer Run 2025、AIBA Half Marathon 2025、Duranta RT BD Awarange Cycle Rally 2025などのスポーツ大会やチャリティイベントでボランティアを務めてきました。',
          edu_title_1: '学業の',
          edu_title_2: '歩み。',
          edu1_title: '臨床検査医学ディプロマ',
          edu1_period: '現在在学中',
          edu1_p: '現在、バングラデシュの国立保健技術学院（具体的な校名は非公開）にて臨床検査医学のディプロマ課程を履修しています。臨床検査分析、診断、生体試料の調製、科学的記録、そして医療安全プロトコルの厳守を中心に学んでおり、正確さが絶対条件となる分野です。',
          edu2_period: '2017 - 2022 · 理系',
          edu2_title: 'シレット公立高等学校',
          edu2_p: '臨床検査医学に進む前、シレット公立高等学校の理系課程で2019年にJSC、2022年にSSCを修了しました。2017年の開校第1期生です。',
          edu3_period: '2016 · 初等教育',
          edu3_title: 'ラダラニ公立小学校',
          edu3_p: '2016年にラダラニ公立小学校でPSC試験を修了しました。',
          edu4_period: '初期の学び',
          edu4_title: 'ロンドン・グレース・インターナショナルスクール',
          edu4_p: 'ラダラニに入学する前の2015年は、ロンドン・グレース・インターナショナルスクールで学びました。',
          life_title_1: 'オフの',
          life_title_2: '時間。',
          life_p1: '仕事・学業・トレーニングを離れると、レトロなスタイルやクラシックなファッションに惹かれます。時間があるときはビリヤードも楽しみます。文化・文学の大会にも参加し、2026年の7月革命詩朗読大会で3位、2018年には高校のミラド・マフフィルでのクルアーン朗誦で3位を受賞しました。',
          life_p2: '音楽は日々の欠かせない相棒です。ロック、ポップロック、クラシックジャズ、バングラ・ヒンディーの古典、ニューメタル、クラシック＆モダン・バングラロックを幅広く聴き、特にメタルとラップを好んでいます。中でも敬愛しているのが ',
          life_l1_k: '音楽ジャンル',
          life_l1_v: 'メタル、ラップ、ジャズ、ロック、バングラロック',
          life_l2_k: 'スタイル',
          life_l2_v: 'レトロスタイル・クラシックファッション',
          life_l3_k: '余暇',
          life_l3_v: 'ビリヤード、散歩、旅行',
          life_l4_k: '受賞歴',
          life_l4_v: '7月革命詩朗読大会 3位（2026）· クルアーン朗誦 3位（2018）',
          social_kicker: '06 — つながる',
          social_title: 'オンラインでつながる。',
          social_p: 'Web開発プロジェクト、デジタル運用のご相談、エンデュランススポーツのお話など歓迎します。メールまたは以下のプラットフォームからお気軽にご連絡ください。',
          footer_title: 'オンラインでつながる。',
          footer_sub: '各ソーシャルメディアでぜひフォロー・ご連絡ください',
          footer_email: 'メール',
          github_personal: '個人用',
          github_work: '仕事用',
          footer_copy: '© 2027 Shamvil Rahman. All rights reserved.',
          footer_top: 'トップへ戻る ↑'
        },
        ru: {
          nav_contact: 'Связаться',
          nav_home: 'Главная',
          nav_about: 'Обо мне',
          nav_live_works: 'Проекты',
          nav_contact_link: 'Контакты',
          lang_tooltip: 'Сменить язык',
          theme_title: 'Какую тему вы предпочитаете — тёмную или светлую?',
          theme_sub: 'Вы можете переключить её в любой момент в панели навигации.',
          theme_dark: 'Тёмная',
          theme_light: 'Светлая',
          bncc_kicker: 'Национальный кадетский корпус Бангладеш',
          bncc_title_1: 'Кадет',
          bncc_title_2: 'Младший капрал.',
          bncc_p1: 'Мой путь в Национальном кадетском корпусе Бангладеш (BNCC) начался в 2023 году в звании кадета во взводе Govt. Modon Mohan College в Силхете при 7-м батальоне BNCC полка Майнамоти (личный номер 23070111). Благодаря упорству и подготовке я получил звание кадета младшего капрала и завершил службу 30 июля 2025 года.',
          bncc_p2: 'Во время службы я участвовал в батальонных сборах и прошёл огневую подготовку с китайским карабином SKS Type 56 в гарнизоне Джалалабад (Силхет). Помимо строевой подготовки, я работал волонтёром на крупных мероприятиях, включая 11-й сезон BPL в 2025 году, и удостоился чести нести почётный караул для заместителя комиссара (DC) Силхета 14 апреля 2024 года на Похела Бойшах.',
          bncc_dt_rank: 'Звание и номер',
          bncc_dd_rank: 'Кадет младший капрал · 23070111',
          bncc_dt_unit: 'Подразделение',
          bncc_dd_unit: '7-й батальон BNCC, полк Майнамоти',
          bncc_dt_platoon: 'Взвод',
          bncc_dd_platoon: 'Govt. Modon Mohan College, Силхет',
          bncc_dt_period: 'Период службы',
          bncc_dd_period: '2023 — 30/07/2025',
          bncc_quote: '«Дисциплина — это мост между намерением и исполнением.»',
          ath_title_1: 'Путь',
          ath_title_2: 'Спортсмена.',
          ath_stats: '20 лет | 5 ft 11 in | 119.05 lbs',
          ath_p1: 'С 2016 года я занимаюсь велоспортом, выступая в шоссейных гонках, маунтинбайке (MTB) и индивидуальных гонках с раздельным стартом (ITT). Я участвовал в соревнованиях по всему Бангладеш — от местных стартов в Силхете до национальных чемпионатов. Среди моих результатов: чемпион Summer Race 2024, 3-е место на Sylhet Divisional Cycling Challenge 2023, Топ-30 на Cumilla MTB 2025 и Топ-20 на Purbachal ITT 2025.',
          ath_p2: 'Я являюсь спортсменом и бренд-амбассадором OYB International, присоединившись к организации в 2023 году. Прошёл путь от участника до спонсируемого гонщика и амбассадора. Мой максимальный непрерывный заезд составил 200 км. Сейчас я взял паузу в соревновательной карьере.',
          ath_strava: 'Подписаться в Strava',
          ath_oyb: 'Профиль атлета OYB',
          racing_title: 'Гонки',
          lap_title: 'Рекорды круга',
          lap_p: 'Эти показатели отражают мою форму в самые активные годы в велоспорте. Данные преимущественно записывались велокомпьютером, а часть ранних заездов была зафиксирована в Strava.',
          lap_th_dist: 'Дистанция',
          lap_th_time: 'Время',
          vol_title_1: 'Волонтёрство',
          vol_title_2: 'в городе.',
          vol_p: 'Помимо выступлений на трассе, я помогал в организации спортивных событий: Sylhet Marathon 2023 и 2024, Extreme Summer Run 2025, AIBA Half Marathon 2025, Duranta RT BD Awarange Cycle Rally 2025, а также ряда благотворительных акций.',
          edu_title_1: 'Учебный',
          edu_title_2: 'Путь.',
          edu1_title: 'Диплом по лабораторной медицине',
          edu1_period: 'Обучаюсь сейчас',
          edu1_p: 'Сейчас я получаю диплом по лабораторной медицине в государственном Институте медицинских технологий в Бангладеш (название учебного заведения не раскрывается). Моя подготовка охватывает клинический лабораторный анализ, диагностику, подготовку биомедицинских образцов, научную документацию и строгое соблюдение протоколов медицинской безопасности, где точность не подлежит компромиссу.',
          edu2_period: '2017 - 2022 · Естественные науки',
          edu2_title: 'Государственная средняя школа Силхета',
          edu2_p: 'До поступления в медицинский колледж я окончил государственную среднюю школу Силхета по научному профилю (JSC в 2019 году и SSC в 2022 году), войдя в первый набор школы с 2017 года.',
          edu3_period: '2016 · Начальная школа',
          edu3_title: 'Начальная школа Радхарани',
          edu3_p: 'Сдал экзамен PSC в государственной начальной школе Радхарани в 2016 году.',
          edu4_period: 'Ранние годы',
          edu4_title: 'Международная школа London Grace',
          edu4_p: 'До перехода в Радхарани я учился в международной школе London Grace в 2015 году.',
          life_title_1: 'Вне',
          life_title_2: 'работы.',
          life_p1: 'Вне работы, учёбы и тренировок мне близки ретро-стиль и классическая мода. В свободное время люблю сыграть в бильярд. Я также участвовал в культурных и литературных конкурсах: занял 3-е место в конкурсе декламации стихов о Июльской революции в 2026 году и 3-е место в чтении Корана на школьном Милад Махфиле в 2018 году.',
          life_p2: 'Музыка сопровождает меня каждый день. Я слушаю рок, поп-рок, классический джаз, классику Бенгалии и Хинди, ню-метал, классический и современный бенгальский рок, а на вершине моего списка — метал и рэп; и прежде всего я большой поклонник ',
          life_l1_k: 'Жанры',
          life_l1_v: 'Метал, рэп, джаз, рок и бенгальский рок',
          life_l2_k: 'Стиль',
          life_l2_v: 'Ретро-стиль и классическая мода',
          life_l3_k: 'Досуг',
          life_l3_v: 'Бильярд, прогулки и путешествия',
          life_l4_k: 'Конкурсы',
          life_l4_v: '3-е место — декламация стихов (2026) · 3-е место — чтение Корана (2018)',
          social_kicker: '06 — На связи',
          social_title: 'Найти меня онлайн.',
          social_p: 'Открыт для проектов веб-разработки, задач по цифровому управлению и общения о спорте на выносливость. Напишите мне на почту или свяжитесь через любую из платформ ниже.',
          footer_title: 'Найти меня онлайн.',
          footer_sub: 'Загляните в мои социальные сети и свяжитесь со мной',
          footer_email: 'Почта',
          github_personal: 'Личный',
          github_work: 'Рабочий',
          footer_copy: '© 2027 Шамвил Рахман. Все права защищены.',
          footer_top: 'Наверх ↑'
        },
        hi: {
          nav_contact: 'बात करें',
          nav_home: 'होम',
          nav_about: 'मेरे बारे में',
          nav_live_works: 'लाइव कार्य',
          nav_contact_link: 'संपर्क',
          lang_tooltip: 'भाषा बदलें',
          theme_title: 'क्या आप डार्क या लाइट थीम पसंद करेंगे?',
          theme_sub: 'आप नेविगेशन बार से कभी भी इसे बदल सकते हैं।',
          theme_dark: 'डार्क',
          theme_light: 'लाइट',
          bncc_kicker: 'बांग्लादेश नेशनल कैडेट कोर',
          bncc_title_1: 'कैडेट',
          bncc_title_2: 'लांस कॉर्पोरल।',
          bncc_p1: 'मैंने 2023 में बांग्लादेश नेशनल कैडेट कोर (BNCC) में कैडेट के रूप में अपनी यात्रा शुरू की, जहाँ मैंने 7 BNCC बटालियन, मयनामोती रेजिमेंट के अंतर्गत गवर्नमेंट मदन मोहन कॉलेज सिलहट प्लाटून में सेवा दी (कैडेट संख्या 23070111)। निरंतर समर्पण और प्रशिक्षण के बाद मुझे कैडेट लांस कॉर्पोरल के रूप में पदोन्नत किया गया और 30 जुलाई 2025 को मैंने अपनी कैडेटशिप पूरी की।',
          bncc_p2: 'अपनी सेवा के दौरान मैंने बटालियन कैंप में भाग लिया और जलालाबाद छावनी, सिलहट में चीनी SKS टाइप 56 पर हथियार प्रशिक्षण पूरा किया। परेड और कैंप के अलावा मैंने 2025 में BPL 11वें संस्करण सहित प्रमुख आयोजनों में स्वयंसेवा की और 14 अप्रैल 2024 को पोहेला बोइशाख पर सिलहट के माननीय उपायुक्त (DC) के लिए गार्ड ड्यूटी करने का सम्मान प्राप्त किया।',
          bncc_dt_rank: 'रैंक और कैडेट संख्या',
          bncc_dd_rank: 'कैडेट लांस कॉर्पोरल · 23070111',
          bncc_dt_unit: 'यूनिट',
          bncc_dd_unit: '7 BNCC बटालियन, मयनामोती रेजिमेंट',
          bncc_dt_platoon: 'प्लाटून',
          bncc_dd_platoon: 'गवर्नमेंट मदन मोहन कॉलेज, सिलहट',
          bncc_dt_period: 'सेवा अवधि',
          bncc_dd_period: '2023 — 30/07/2025',
          bncc_quote: '“अनुशासन ही इरादे और अमल के बीच का सेतु है।”',
          ath_title_1: 'एक',
          ath_title_2: 'एथलीट।',
          ath_stats: '20 वर्ष | 5 फीट 11 इंच | 119.05 पाउंड',
          ath_p1: '2016 से मैं प्रतिस्पर्धी साइक्लिंग से जुड़ा हूँ, जिसमें रोड रेसिंग, माउंटेन बाइकिंग (MTB) और इंडिविजुअल टाइम ट्रायल (ITT) का अनुभव शामिल है। मैंने सिलहट की स्थानीय दौड़ों से लेकर राष्ट्रीय स्तर की प्रतियोगिताओं में भाग लिया है। मेरे रिकॉर्ड में समर रेस 2024 में चैंपियन, सिलहट डिवीजनल साइक्लिंग चैलेंज 2023 में द्वितीय रनर-अप, कुमिल्ला MTB 2025 में शीर्ष 30 और पुर्बाचल ITT 2025 में शीर्ष 20 शामिल हैं।',
          ath_p2: 'मैं 2023 में जुड़ने के बाद से OYB इंटरनेशनल का एक एथलीट और ब्रांड एंबेसडर हूँ। मैं सदस्य से प्रायोजित एथलीट और फिर ब्रांड एंबेसडर बना। मेरी अधिकतम निरंतर सवारी 200 किमी रही है। वर्तमान में मैं प्रतिस्पर्धी रेसिंग से ब्रेक ले रहा हूँ।',
          ath_strava: 'Strava पर फ़ॉलो करें',
          ath_oyb: 'OYB एथलीट प्रोफ़ाइल',
          racing_title: 'रेसिंग',
          lap_title: 'लैप रिकॉर्ड्स',
          lap_p: 'ये रिकॉर्ड साइक्लिंग में मेरे सबसे सक्रिय वर्षों के प्रदर्शन को दर्शाते हैं। डेटा मुख्य रूप से मेरे बाइक कंप्यूटर द्वारा रिकॉर्ड किया गया था, जबकि कुछ शुरुआती रिकॉर्ड Strava के माध्यम से दर्ज किए गए थे।',
          lap_th_dist: 'दूरी',
          lap_th_time: 'समय',
          vol_title_1: 'शहर में',
          vol_title_2: 'स्वयंसेवा।',
          vol_p: 'अपने साइक्लिंग करियर के साथ-साथ मैंने सिलहट मैराथन 2023, सिलहट मैराथन 2024, एक्सट्रीम समर रन 2025, AIBA हाफ मैराथन 2025, दुरंता RT BD अवारेंज साइकिल रैली 2025 और कुछ चैरिटी आयोजनों में स्वयंसेवा की है।',
          edu_title_1: 'शैक्षणिक',
          edu_title_2: 'यात्रा।',
          edu1_title: 'लेबोरेटरी मेडिसिन में डिप्लोमा',
          edu1_period: 'वर्तमान में अध्ययनरत',
          edu1_p: 'मैं वर्तमान में बांग्लादेश के एक सरकारी स्वास्थ्य प्रौद्योगिकी संस्थान (संस्थान का नाम यहाँ गोपनीय रखा गया है) से लेबोरेटरी मेडिसिन में डिप्लोमा कर रहा हूँ। मेरा प्रशिक्षण क्लिनिकल प्रयोगशाला विश्लेषण, निदान, बायोमेडिकल नमूना तैयारी, वैज्ञानिक दस्तावेज़ीकरण और चिकित्सा सुरक्षा प्रोटोकॉल के कड़े पालन पर केंद्रित है—जहाँ सटीकता अनिवार्य है।',
          edu2_period: '2017 - 2022 · विज्ञान',
          edu2_title: 'सिलहट गवर्नमेंट हाई स्कूल',
          edu2_p: 'लेबोरेटरी मेडिसिन में आने से पहले मैंने विज्ञान संकाय के अंतर्गत सिलहट गवर्नमेंट हाई स्कूल से 2022 में SSC और 2019 में JSC पूरा किया। मैं 2017 में स्कूल के पहले बैच में था।',
          edu3_period: '2016 · प्राथमिक',
          edu3_title: 'राधारानी गवर्नमेंट प्राइमरी स्कूल',
          edu3_p: '2016 में राधारानी गवर्नमेंट प्राइमरी स्कूल से PSC परीक्षा उत्तीर्ण की।',
          edu4_period: 'प्रारंभिक अध्याय',
          edu4_title: 'लंदन ग्रेस इंटरनेशनल स्कूल',
          edu4_p: 'राधारानी में शामिल होने से पहले मैंने 2015 में लंदन ग्रेस इंटरनेशनल स्कूल में पढ़ाई की।',
          life_title_1: 'काम से',
          life_title_2: 'अलग।',
          life_p1: 'काम, पढ़ाई और प्रशिक्षण से दूर मुझे रेट्रो स्टाइल और क्लासिक फ़ैशन का शौक है। समय मिलने पर मुझे बिलियर्ड्स खेलना भी पसंद है। मैंने कई सांस्कृतिक और साहित्यिक प्रतियोगिताओं में भाग लिया है, जिनमें 2026 की जुलाई क्रांति कविता पाठ प्रतियोगिता में तीसरा स्थान और 2018 में अपने हाई स्कूल के मिलाद महफ़िल में कुरान तिलावत में तीसरा स्थान शामिल है।',
          life_p2: 'संगीत मेरे हर दिन का साथी है। मैं रॉक, पॉप रॉक, क्लासिक जैज़, क्लासिक बांग्ला और हिंदी, न्यू मेटल, क्लासिक बांग्ला रॉक और आधुनिक बांग्ला रॉक सुनता हूँ, जिनमें मेटल और रैप सबसे ऊपर हैं और सबसे बढ़कर मैं बड़ा प्रशंसक हूँ ',
          life_l1_k: 'संगीत शैली',
          life_l1_v: 'मेटल, रैप, जैज़, रॉक और बांग्ला रॉक',
          life_l2_k: 'शैली',
          life_l2_v: 'रेट्रो स्टाइल और क्लासिक फ़ैशन',
          life_l3_k: 'फुरसत',
          life_l3_v: 'बिलियर्ड्स, टहलना और यात्रा',
          life_l4_k: 'प्रतियोगिताएँ',
          life_l4_v: 'जुलाई क्रांति कविता पाठ में तीसरा (2026) · कुरान तिलावत में तीसरा (2018)',
          social_kicker: '06 — जुड़े रहें',
          social_title: 'मुझसे ऑनलाइन जुड़ें।',
          social_p: 'वेब डेवलपमेंट प्रोजेक्ट्स, डिजिटल ऑपरेशंस पूछताछ और एंड्योरेंस स्पोर्ट्स चर्चाओं के लिए खुला हूँ। सीधे ईमेल करें या नीचे दिए गए किसी भी प्लेटफॉर्म से जुड़ें।',
          footer_title: 'मुझसे ऑनलाइन जुड़ें।',
          footer_sub: 'मेरे सोशल मीडिया अकाउंट देखें और मुझसे जुड़ें',
          footer_email: 'ईमेल',
          github_personal: 'व्यक्तिगत',
          github_work: 'कार्य',
          footer_copy: '© 2027 शामवील रहमान। सर्वाधिकार सुरक्षित।',
          footer_top: 'ऊपर जाएँ ↑'
        },
        ur: {
          nav_contact: 'بات کریں',
          nav_home: 'ہوم',
          nav_about: 'میرے بارے میں',
          nav_live_works: 'لائیو کام',
          nav_contact_link: 'رابطہ',
          lang_tooltip: 'زبان تبدیل کریں',
          theme_title: 'کیا آپ ڈارک یا لائٹ تھیم پسند کریں گے؟',
          theme_sub: 'آپ نیویگیشن بار سے کسی بھی وقت اسے تبدیل کر سکتے ہیں۔',
          theme_dark: 'ڈارک',
          theme_light: 'لائٹ',
          bncc_kicker: 'بنگلہ دیش نیشنل کیڈٹ کور',
          bncc_title_1: 'کیڈٹ',
          bncc_title_2: 'لانس کارپورل۔',
          bncc_p1: 'میں نے 2023 میں بنگلہ دیش نیشنل کیڈٹ کور (BNCC) میں بطور کیڈٹ اپنے سفر کا آغاز کیا اور 7 BNCC بٹالین، میناموتی رجمنٹ کے تحت گورنمنٹ مدن موہن کالج سلہٹ پلاٹون میں خدمات انجام دیں (کیڈٹ نمبر 23070111)۔ مسلسل محنت اور تربیت کے بعد مجھے کیڈٹ لانس کارپورل کے عہدے پر ترقی ملی اور 30 جولائی 2025 کو میری کیڈٹ شپ مکمل ہوئی۔',
          bncc_p2: 'اپنی سروس کے دوران میں نے بٹالین کیمپ میں شرکت کی اور جلال آباد چھاؤنی، سلہٹ میں چینی SKS ٹائپ 56 پر اسلحہ کی تربیت مکمل کی۔ ڈرل اور کیمپ کے علاوہ میں نے 2025 میں BPL کے 11ویں ایڈیشن سمیت بڑے ایونٹس میں رضاکارانہ خدمات انجام دیں اور 14 اپریل 2024 کو پوہیلا بیشاخ کے موقع پر سلہٹ کے معزز ڈپٹی کمشنر (DC) کے لیے گارڈ ڈیوٹی کا اعزاز حاصل کیا۔',
          bncc_dt_rank: 'عہدہ اور کیڈٹ نمبر',
          bncc_dd_rank: 'کیڈٹ لانس کارپورل · 23070111',
          bncc_dt_unit: 'یونٹ',
          bncc_dd_unit: '7 BNCC بٹالین، میناموتی رجمنٹ',
          bncc_dt_platoon: 'پلاٹون',
          bncc_dd_platoon: 'گورنمنٹ مدن موہن کالج، سلہٹ',
          bncc_dt_period: 'مدتِ خدمت',
          bncc_dd_period: '2023 — 30/07/2025',
          bncc_quote: '”نظم و ضبط ارادے اور تکمیل کے درمیان کا پل ہے۔“',
          ath_title_1: 'دی',
          ath_title_2: 'ایتھلیٹ۔',
          ath_stats: '20 سال | 5 فٹ 11 انچ | 119.05 پاؤنڈ',
          ath_p1: '2016 سے میں مسابقتی سائیکلنگ سے وابستہ ہوں، جس میں روڈ ریسنگ، ماؤنٹین بائیکنگ اور انفرادی ٹائم ٹرائلز (ITT) کا تجربہ شامل ہے۔ میں نے سلہٹ کی مقامی ریسوں سے لے کر قومی سطح کے مقابلوں میں حصہ لیا ہے۔ میرے ریکارڈ میں سمر ریس 2024 میں چیمپئن، سلہٹ ڈویژنل سائیکلنگ چیلنج 2023 میں دوم رنر اپ، کومیلا MTB 2025 میں ٹاپ 30 اور پورباچل ITT 2025 میں ٹاپ 20 شامل ہیں۔',
          ath_p2: 'میں 2023 میں شمولیت کے بعد سے OYB انٹرنیشنل کا ایتھلیٹ اور برانڈ ایمبیسیڈر ہوں۔ میں رکن سے سپانسرڈ ایتھلیٹ اور بالآخر برانڈ ایمبیسیڈر بنا۔ میری زیادہ سے زیادہ مسلسل رائیڈ 200 کلومیٹر رہی ہے۔ فی الحال میں مسابقتی ریسنگ سے وقفہ لے رہا ہوں۔',
          ath_strava: 'Strava پر فالو کریں',
          ath_oyb: 'OYB ایتھلیٹ پروفائل',
          racing_title: 'ریسنگ',
          lap_title: 'لیپ ریکارڈز',
          lap_p: 'یہ ریکارڈز سائیکلنگ میں میرے سب سے فعال سالوں کی کارکردگی کو ظاہر کرتے ہیں۔ ڈیٹا بنیادی طور پر میرے بائیک کمپیوٹر سے ریکارڈ کیا گیا جبکہ کچھ ابتدائی ریکارڈز Strava پر محفوظ کیے گئے تھے۔',
          lap_th_dist: 'فاصلہ',
          lap_th_time: 'وقت',
          vol_title_1: 'شہر میں',
          vol_title_2: 'رضاکارانہ خدمت۔',
          vol_p: 'اپنے سائیکلنگ کیریئر کے ساتھ ساتھ میں نے سلہٹ میراتھن 2023، سلہٹ میراتھن 2024، ایکسٹریم سمر رن 2025، AIBA ہاف میراتھن 2025، دورانتا RT BD آوارینج سائیکل ریلی 2025 اور چند فلاحی تقاریب میں رضاکارانہ خدمات انجام دی ہیں۔',
          edu_title_1: 'تعلیمی',
          edu_title_2: 'سفر۔',
          edu1_title: 'لیبارٹری میڈیسن میں ڈپلومہ',
          edu1_period: 'فی الحال زیرِ تعلیم',
          edu1_p: 'میں اس وقت بنگلہ دیش کے ایک سرکاری ہیلتھ ٹیکنالوجی انسٹی ٹیوٹ (ادارے کا نام یہاں پوشیدہ رکھا گیا ہے) سے لیبارٹری میڈیسن میں ڈپلومہ کر رہا ہوں۔ میری تربیت کلینیکل لیبارٹری تجزیہ، تشخیص، بائیومیڈیکل نمونوں کی تیاری، سائنسی دستاویزات اور طبی حفاظتی اصولوں کی سخت پابندی پر مرکوز ہے—جہاں درستگی پر کوئی سمجھوتہ نہیں ہوتا۔',
          edu2_period: '2017 - 2022 · سائنس',
          edu2_title: 'سلہٹ گورنمنٹ ہائی اسکول',
          edu2_p: 'لیبارٹری میڈیسن میں داخلے سے پہلے میں نے سائنس فیکلٹی کے تحت سلہٹ گورنمنٹ ہائی اسکول سے 2022 میں SSC اور 2019 میں JSC مکمل کیا۔ میں 2017 میں اسکول کے پہلے بیچ میں شامل تھا۔',
          edu3_period: '2016 · پرائمری',
          edu3_title: 'رادھارانی گورنمنٹ پرائمری اسکول',
          edu3_p: '2016 میں رادھارانی گورنمنٹ پرائمری اسکول سے PSC امتحان مکمل کیا۔',
          edu4_period: 'ابتدائی مراحل',
          edu4_title: 'لندن گریس انٹرنیشنل اسکول',
          edu4_p: 'رادھارانی میں شمولیت سے قبل میں نے 2015 میں لندن گریس انٹرنیشنل اسکول میں تعلیم حاصل کی۔',
          life_title_1: 'کام سے',
          life_title_2: 'ہٹ کر۔',
          life_p1: 'کام، پڑھائی اور تربیت سے ہٹ کر مجھے ریٹرو اسٹائل اور کلاسک فیشن سے خاص لگاؤ ہے۔ وقت ملنے پر بلیئرڈز کھیلنا بھی پسند ہے۔ میں نے ثقافتی اور ادبی مقابلوں میں بھی حصہ لیا ہے، جن میں 2026 کے جولائی انقلاب مشاعرہ/نظم خوانی مقابلے میں تیسری پوزیشن اور 2018 میں ہائی اسکول کے میلاد محفل میں تلاوتِ قرآن میں تیسری پوزیشن شامل ہے۔',
          life_p2: 'موسیقی میرے دنوں کی مستقل ساتھی ہے۔ میں راک، پاپ راک، کلاسک جاز، کلاسک بنگلہ و ہندی، نیو میٹل، کلاسک بنگلہ راک اور جدید بنگلہ راک سنتا ہوں، جن میں میٹل اور ریپ سرفہرست ہیں اور سب سے بڑھ کر میں مداح ہوں ',
          life_l1_k: 'موسیقی کی اقسام',
          life_l1_v: 'میٹل، ریپ، جاز، راک اور بنگلہ راک',
          life_l2_k: 'اسٹائل',
          life_l2_v: 'ریٹرو اسٹائل اور کلاسک فیشن',
          life_l3_k: 'تفریح',
          life_l3_v: 'بلیئرڈز، چہل قدمی اور سفر',
          life_l4_k: 'مقابلے',
          life_l4_v: 'جولائی انقلاب نظم خوانی میں تیسرا (2026) · تلاوتِ قرآن میں تیسرا (2018)',
          social_kicker: '06 — جڑے رہیں',
          social_title: 'مجھے آن لائن تلاش کریں۔',
          social_p: 'ڈویلپمنٹ پروجیکٹس، ڈیجیٹل آپریشنز سے متعلق استفسارات اور اینڈیورنس اسپورٹس پر گفتگو کے لیے دستیاب ہوں۔ براہِ راست ای میل کریں یا نیچے دیے گئے کسی بھی پلیٹ فارم پر جڑیں۔',
          footer_title: 'مجھے آن لائن تلاش کریں۔',
          footer_sub: 'میرے سوشل میڈیا اکاؤنٹس دیکھیں اور مجھ سے رابطہ کریں',
          footer_email: 'ای میل',
          github_personal: 'ذاتی',
          github_work: 'کام',
          footer_copy: '© 2027 شامویل رحمن۔ جملہ حقوق محفوظ ہیں۔',
          footer_top: 'اوپر جائیں ↑'
        },
        ar: {
          nav_contact: 'تحدث معي',
          nav_home: 'الرئيسية',
          nav_about: 'نبذة عني',
          nav_live_works: 'الأعمال',
          nav_contact_link: 'تواصل',
          lang_tooltip: 'تغيير اللغة',
          theme_title: 'هل تفضل المظهر الداكن أم الفاتح؟',
          theme_sub: 'يمكنك التبديل في أي وقت من شريط التنقل.',
          theme_dark: 'داكن',
          theme_light: 'فاتح',
          bncc_kicker: 'فيلق الكاديت الوطني البنغلاديشي',
          bncc_title_1: 'كاديت',
          bncc_title_2: 'نائب عريف.',
          bncc_p1: 'بدأت مسيرتي في فيلق الكاديت الوطني البنغلاديشي (BNCC) عام 2023 برتبة كاديت، حيث خدمت في فصيلة كلية مودون موهان الحكومية في سيلهت التابعة للكتيبة السابعة BNCC، فوج مايناموتي (رقم الكاديت 23070111). وبفضل الالتزام والتدريب المستمر، رُقّيت إلى رتبة كاديت نائب عريف، وأتممت خدمتي في 30 يوليو 2025.',
          bncc_p2: 'خلال خدمتي، حضرت معسكر الكتيبة وأتممت التدريب على الرماية في ثكنة جلال آباد بسيلهت على البندقية الصينية SKS Type 56. وإلى جانب التدريبات العسكرية، تطوعت في فعاليات كبرى مثل النسخة الحادية عشرة من دوري BPL عام 2025، وتشرفت بأداء واجب الحرس لنائب المفوض (DC) في سيلهت يوم 14 أبريل 2024 بمناسبة بوهيلا بويشاخ.',
          bncc_dt_rank: 'الرتبة ورقم الكاديت',
          bncc_dd_rank: 'كاديت نائب عريف · 23070111',
          bncc_dt_unit: 'الوحدة',
          bncc_dd_unit: 'الكتيبة 7 BNCC، فوج مايناموتي',
          bncc_dt_platoon: 'الفصيلة',
          bncc_dd_platoon: 'كلية مودون موهان الحكومية، سيلهت',
          bncc_dt_period: 'فترة الخدمة',
          bncc_dd_period: '2023 — 30/07/2025',
          bncc_quote: '«الانضباط هو الجسر بين النية والتنفيذ.»',
          ath_title_1: 'الرياضي',
          ath_title_2: 'المنافس.',
          ath_stats: '20 عاماً | 5 أقدام و11 بوصة | 119.05 رطل',
          ath_p1: 'أمارس سباقات الدراجات التنافسية منذ عام 2016، مع خبرة في سباقات الطريق والدراجات الجبلية (MTB) وسباقات ضد الساعة الفردية (ITT). شاركت في سباقات محلية في سيلهت ومنافسات وطنية، ومن أبرز نتائجي: بطل سباق الصيف 2024، والمركز الثالث في تحدي سيلهت الإقليمي للدراجات 2023، وضمن أفضل 30 في كوميلا MTB 2025، وضمن أفضل 20 في بورباشال ITT 2025.',
          ath_p2: 'أنا رياضي وسفير علامة تجارية لدى OYB International منذ انضمامي عام 2023، حيث تدرجت من عضو إلى رياضي مدعوم ثم سفير للعلامة التجارية. تبلغ أطول مسافة قيادة متواصلة لي 200 كم، وآخذ حالياً استراحة من السباقات التنافسية.',
          ath_strava: 'تابعني على Strava',
          ath_oyb: 'ملف الرياضي في OYB',
          racing_title: 'السباقات',
          lap_title: 'أرقام اللفات',
          lap_p: 'تعكس هذه الأرقام أدائي خلال سنوات نشاطي المكثف في ركوب الدراجات. سُجلت البيانات أساساً عبر كمبيوتر الدراجة، بينما سُجلت بعض الأرقام المبكرة عبر Strava.',
          lap_th_dist: 'المسافة',
          lap_th_time: 'الزمن',
          vol_title_1: 'التطوع',
          vol_title_2: 'في المدينة.',
          vol_p: 'إلى جانب مسيرتي في الدراجات، تطوعت في عدة فعاليات رياضية، منها ماراثون سيلهت 2023 و2024، وسباق الصيف القاسي 2025، ونصف ماراثون AIBA 2025، ورالي دراجات Duranta RT BD Awarange 2025، إضافة إلى فعاليات خيرية.',
          edu_title_1: 'المسار',
          edu_title_2: 'الأكاديمي.',
          edu1_title: 'دبلوم في طب المختبرات',
          edu1_period: 'أدرس حالياً',
          edu1_p: 'أتابع حالياً دراسة دبلوم في طب المختبرات في معهد حكومي للتكنولوجيا الصحية في بنغلاديش (مع إبقاء اسم المعهد خاصاً). يركز تدريبي على التحاليل المخبرية السريرية، والتشخيص، وتحضير العينات الطبية الحيوية، والتوثيق العلمي، والالتزام الصارم ببروتوكولات السلامة الطبية حيث لا مجال للتهاون في الدقة.',
          edu2_period: '2017 - 2022 · العلوم',
          edu2_title: 'مدرسة سيلهت الثانوية الحكومية',
          edu2_p: 'قبل دراسة طب المختبرات، أتممت شهادتي SSC عام 2022 وJSC عام 2019 في مدرسة سيلهت الثانوية الحكومية ضمن المسار العلمي، وكنت من الدفعة الأولى في المدرسة عام 2017.',
          edu3_period: '2016 · المرحلة الابتدائية',
          edu3_title: 'مدرسة راداراني الابتدائية الحكومية',
          edu3_p: 'أتممت امتحان PSC من مدرسة راداراني الابتدائية الحكومية عام 2016.',
          edu4_period: 'فصول مبكرة',
          edu4_title: 'مدرسة لندن غريس الدولية',
          edu4_p: 'قبل التحاقي بمدرسة راداراني، درست في مدرسة لندن غريس الدولية عام 2015.',
          life_title_1: 'خارج أوقات',
          life_title_2: 'العمل.',
          life_p1: 'بعيداً عن العمل والدراسة والتدريب، أميل إلى الطراز الكلاسيكي والأزياء العتيقة، وأستمتع بلعبة البلياردو كلما أتيح لي الوقت. شاركت في مسابقات ثقافية وأدبية، وحصلت على المركز الثالث في مسابقة إلقاء شعر ثورة يوليو عام 2026، والمركز الثالث في تلاوة القرآن الكريم في حفل المولد بمدرستي الثانوية عام 2018.',
          life_p2: 'الموسيقى رفيقة يومي الدائمة؛ أستمع إلى الروك والبوب روك والجاز الكلاسيكي والموسيقى البنغالية والهندية الكلاسيكية والنيو ميتال والروك البنغالي الكلاسيكي والحديث، وتتصدر موسيقى الميتال والراب قائمتي، وفوق ذلك كله أنا من أشد المعجبين بفرقة ',
          life_l1_k: 'الأنواع الموسيقية',
          life_l1_v: 'ميتال، راب، جاز، روك وروك بنغالي',
          life_l2_k: 'الأسلوب',
          life_l2_v: 'طراز عتيق وأزياء كلاسيكية',
          life_l3_k: 'أوقات الفراغ',
          life_l3_v: 'البلياردو، المشي والسفر',
          life_l4_k: 'المسابقات',
          life_l4_v: 'المركز 3 في إلقاء شعر ثورة يوليو (2026) · المركز 3 في تلاوة القرآن (2018)',
          social_kicker: '06 — ابقَ على تواصل',
          social_title: 'تجدني على الإنترنت.',
          social_p: 'متاح لمشاريع التطوير واستفسارات العمليات الرقمية والحوارات حول رياضات التحمل. راسلني مباشرة عبر البريد الإلكتروني أو تواصل عبر أي من المنصات أدناه.',
          footer_title: 'تجدني على الإنترنت.',
          footer_sub: 'اطلع على حساباتي في وسائل التواصل الاجتماعي وتواصل معي',
          footer_email: 'البريد الإلكتروني',
          github_personal: 'شخصي',
          github_work: 'عمل',
          footer_copy: '© 2027 شامويل رحمن. جميع الحقوق محفوظة.',
          footer_top: 'العودة إلى الأعلى ↑'
        },
        syl: {
          nav_contact: 'ꠝꠣꠔꠂꠘ',
          nav_home: 'ꠢꠥꠝ',
          nav_about: 'ꠀꠝꠣꠞ ꠛꠤꠡꠄ',
          nav_live_works: 'ꠟꠣꠁꠜ ꠇꠣꠝ',
          nav_contact_link: 'ꠎꠥꠉꠣꠎꠥꠉ',
          lang_tooltip: 'ꠝꠣꠔ ꠛꠖꠟꠣꠁꠘ',
          theme_title: 'ꠀꠚꠘꠦ ꠒꠣꠞ꠆ꠇ ꠘꠣ ꠟꠣꠁꠐ ꠕꠤꠝ ꠙꠍꠘ꠆ꠖ ꠇꠞꠂꠘ?',
          theme_sub: 'ꠀꠚꠘꠦ ꠎꠦꠇꠥꠘꠥ ꠡꠝꠄ ꠘꠦꠜꠤꠉꠦꠡꠘ ꠛꠣꠞ ꠕꠣꠇꠤ ꠁꠐꠣ ꠛꠖꠟꠣꠁꠔꠦ ꠙꠣꠞꠛꠣ।',
          theme_dark: 'ꠒꠣꠞ꠆ꠇ',
          theme_light: 'ꠟꠣꠁꠐ',
          bncc_kicker: 'ꠛꠣꠋꠟꠣꠖꠦꠡ ꠘꠦꠡꠘꠣꠟ ꠇꠦꠒꠦꠐ ꠇꠞ꠆ꠙꠍ',
          bncc_title_1: 'ꠇꠦꠒꠦꠐ',
          bncc_title_2: 'ꠟꠦꠘ꠆ꠍ ꠇꠞ꠆ꠙꠞꠣꠟ।',
          bncc_p1: '২০২৩ ꠡꠣꠟꠧ ꠝꠖꠘ ꠝꠥꠢꠘ ꠇꠟꠦꠎ ꠍꠤꠟꠦꠐ ꠙ꠆ꠟꠣꠐꠥꠘ, ৭ ꠛꠤꠄꠘꠍꠤꠍꠤ ꠛꠦꠐꠣꠟꠤꠄꠘ, ꠝꠄꠘꠣꠝꠔꠤ ꠞꠦꠎꠤꠝꠦꠘ꠆ꠐꠧ ꠇꠦꠒꠦꠐ ꠢꠤꠡꠣꠛꠦ ꠀꠝꠣꠞ ꠛꠤꠄꠘꠍꠤꠍꠤ ꠎꠣꠔ꠆ꠞꠣ ꠡꠥꠞꠥ ꠅꠄ (ꠇꠦꠒꠦꠐ ꠘꠋ ২৩০৭০১১১)। ꠟꠣꠉꠣꠔꠣꠞ ꠝꠦꠢꠘꠔ ꠀꠞ ꠐ꠆ꠞꠦꠁꠘꠤꠋꠞ ꠛꠣꠖꠦ ꠀꠝꠤ ꠇꠦꠒꠦꠐ ꠟꠦꠘ꠆ꠍ ꠇꠞ꠆ꠙꠞꠣꠟ ꠅꠁ ꠀꠞ ৩০ ꠎꠥꠟꠣꠁ ২০২৫ ꠀꠝꠣꠞ ꠇꠦꠒꠦꠐꠡꠤꠙ ꠡꠦꠡ ꠇꠞꠤ।',
          bncc_p2: 'ꠁ ꠡꠝꠄ ꠀꠝꠤ ꠛꠦꠐꠣꠟꠤꠄꠘ ꠇꠦꠝ꠆ꠙꠧ ꠉꠦꠍꠤ ꠀꠞ ꠎꠣꠟꠣꠟꠣꠛꠣꠖ ꠇꠦꠘ꠆ꠐꠘꠝꠦꠘ꠆ꠐꠧ ꠌꠣꠁꠘꠤꠎ SKS ꠐꠣꠁꠙ ৫৬ ꠅꠡ꠆ꠔ꠆ꠞ ꠐ꠆ꠞꠦꠁꠘꠤꠋ ꠡꠦꠡ ꠇꠞꠤ। २०२৫ ꠅꠞ ꠛꠤꠙꠤꠄꠟ ১১ꠔꠝ ꠀꠡꠞꠧ ꠜꠟꠣꠘ꠆ꠐꠤꠄꠞ ꠀꠞ ১৪ ꠄꠙ꠆ꠞꠤꠟ ২০২৪ ꠍꠤꠟꠦꠐꠞ ꠒꠤꠍꠤ ꠍꠣꠢꠦꠛꠞ ꠉꠣꠞ꠆ꠒ ꠒꠤꠃꠐꠤ ꠇꠞꠣꠞ ꠡꠝ꠆ꠝꠣꠘ ꠙꠣꠁꠍꠤ।',
          bncc_dt_rank: 'ꠙꠖꠛꠤ ꠀꠞ ꠇꠦꠒꠦꠐ ꠘꠋ',
          bncc_dd_rank: 'ꠇꠦꠒꠦꠐ ꠟꠦꠘ꠆ꠍ ꠇꠞ꠆ꠙꠞꠣꠟ · ২৩০৭০১১১',
          bncc_dt_unit: 'ꠁꠃꠘꠤꠐ',
          bncc_dd_unit: '৭ ꠛꠤꠄꠘꠍꠤꠍꠤ ꠛꠦꠐꠣꠟꠤꠄꠘ, ꠝꠄꠘꠣꠝꠔꠤ ꠞꠦꠎꠤꠝꠦꠘ꠆ꠐ',
          bncc_dt_platoon: 'ꠙ꠆ꠟꠣꠐꠥꠘ',
          bncc_dd_platoon: 'ꠝꠖꠘ ꠝꠥꠢꠘ ꠇꠟꠦꠎ, ꠍꠤꠟꠦꠐ',
          bncc_dt_period: 'ꠡꠝꠄꠇꠣꠟ',
          bncc_dd_period: '২০২৩ — ৩০/০৭/২০২৫',
          bncc_quote: '“ꠡ꠆ꠞꠤꠋꠈꠟꠣ ꠅꠁꠟ ꠁꠌ꠆ꠍꠣ ꠀꠞ ꠇꠣꠝꠞ ꠝꠣꠎꠞ ꠡꠦꠔꠥ।”',
          ath_title_1: 'ꠖꠤ',
          ath_title_2: 'ꠄꠕꠟꠦꠐ।',
          ath_stats: '২০ ꠛꠍꠞ | ৫ ꠚꠥꠐ ১১ ꠁꠘ꠆ꠌꠤ | ১১৯.০৫ ꠙꠣꠃꠘ꠆ꠒ',
          ath_p1: '২০১৬ ꠕꠣꠇꠤ ꠀꠝꠤ ꠍꠣꠁꠇꠦꠟ ꠞꠦꠍꠧ ꠀꠍꠤ—ꠞꠥꠒ ꠞꠦꠍ, ꠝꠣꠃꠘ꠆ꠐꠦꠁꠘ ꠛꠣꠁꠇ ꠀꠞ ꠐꠣꠁꠝ ꠐ꠆ꠞꠣꠄꠣꠟ (ITT)। ꠍꠤꠟꠦꠐ ꠕꠣꠇꠤ ꠎꠣꠔꠤꠄ ꠞꠦꠍꠧ ꠈꠦꠟꠍꠤ: ꠡꠣꠝꠣꠞ ꠞꠦꠍ ২০২৪ ꠌꠦꠝ꠆ꠙꠤꠄꠘ, ꠍꠤꠟꠦꠐ ꠒꠤꠜꠤꠡꠘꠣꠟ ২০২৩ ꠔꠤꠘ ꠘꠝ꠆ꠛꠞ, ꠇꠥꠝꠤꠟ꠆ꠟꠣ MTB ২০২৫ ꠐꠙ ৩০ ꠀꠞ ꠙꠥꠞ꠆ꠛꠣꠌꠟ ITT ২০২৫ ꠐꠙ ২০।',
          ath_p2: '২০২৩ ꠡꠣꠟꠧ OYB ꠁꠘ꠆ꠐꠣꠞꠘꠦꠡꠘꠣꠟꠧ ꠎꠥꠉ ꠖꠤꠀ ꠀꠝꠤ ꠄꠕꠟꠦꠐ ꠀꠞ ꠛ꠆ꠞꠣꠘ꠆ꠒ ꠄꠝ꠆ꠛꠦꠍꠦꠒꠞ ꠅꠁꠍꠤ। ꠀꠝꠣꠞ ꠡꠛꠌꠦ ꠟꠝ꠆ꠛꠣ ꠞꠣꠁꠒ ২০০ ꠇꠤꠝꠤ। ꠄꠈꠘ ꠞꠦꠍ ꠣꠇꠤ ꠕꠥꠞꠣ ꠛꠤꠞꠔꠤꠔ ꠀꠍꠤ।',
          ath_strava: 'Strava ꠔꠦ ꠚꠟꠧ ꠇꠞꠂꠘ',
          ath_oyb: 'OYB ꠄꠕꠟꠦꠐ ꠙ꠆ꠞꠥꠚꠣꠁꠟ',
          racing_title: 'ꠞꠦꠍꠤꠋ',
          lap_title: 'ꠟꠦꠙ ꠞꠦꠇꠞ꠆ꠒ',
          lap_p: 'ꠁ ꠞꠦꠇꠞ꠆ꠒꠅꠇꠟ ꠀꠝꠣꠞ ꠡꠛꠌꠦ ꠄꠇ꠆ꠐꠤꠜ ꠡꠝꠄꠞ ꠞꠣꠁꠒꠞ ꠢꠤꠡꠣꠛ। ꠛꠦꠡꠤꠞꠜꠣꠉ ꠒꠦꠐꠣ ꠛꠣꠁꠇ ꠇꠝ꠆ꠙꠤꠃꠐꠣꠞ ꠕꠣꠇꠤ ꠀꠞ ꠀꠉꠞ ꠇꠤꠍꠥ Strava ꠔꠦ ꠞꠣꠈꠣ ꠅꠁꠍꠦ।',
          lap_th_dist: 'ꠖꠥꠞꠔ꠆ꠔ',
          lap_th_time: 'ꠡꠝꠄ',
          vol_title_1: 'ꠡꠢꠞꠧ',
          vol_title_2: 'ꠡꠦꠛꠣ।',
          vol_p: 'ꠍꠣꠁꠇꠦꠟ ꠞꠦꠍꠞ ꠟꠉꠦ ꠀꠝꠤ ꠍꠤꠟꠦꠐ ꠝꠦꠞꠣꠕꠘ ২০২৩, ২০২৪, ꠄꠇ꠆ꠍꠐ꠆ꠞꠤꠝ ꠡꠣꠝꠣꠞ ꠞꠣꠘ ২০২৫, AIBA ꠢꠣꠚ ꠝꠦꠞꠣꠕꠘ ২০২৫, ꠖꠥꠞꠘ꠆ꠔ ꠍꠣꠁꠇꠦꠟ ꠞꠦꠟꠤ ২০২৫ ꠀꠞ ꠇꠤꠍꠥ ꠖꠣꠘꠡꠤꠟ ꠇꠣꠝꠧ ꠜꠟꠣꠘ꠆ꠐꠤꠄꠞ ꠀꠍꠟꠣꠝ।',
          edu_title_1: 'ꠙꠠꠣꠟꠦꠈꠣꠞ',
          edu_title_2: 'ꠎꠣꠔ꠆ꠞꠣ।',
          edu1_title: 'ꠟꠦꠛꠞꠦꠐꠞꠤ ꠝꠦꠒꠤꠍꠤꠘꠧ ꠒꠤꠙ꠆ꠟꠥꠝꠣ',
          edu1_period: 'ꠄꠈꠘ ꠙꠠꠤꠀꠞ',
          edu1_p: 'ꠀꠝꠤ ꠄꠈꠘ ꠛꠣꠋꠟꠣꠖꠦꠡꠞ ꠄꠇꠐꠣ ꠡꠞꠇꠣꠞꠤ ꠢꠦꠟ꠆ꠕ ꠐꠦꠇꠘꠥꠟꠎꠤ ꠁꠘ꠆ꠍꠐꠤꠐꠤꠃꠐꠧ (ꠘꠣꠝ ꠉꠥꠙꠘ ꠞꠣꠈꠣ ꠅꠁꠍꠦ) ꠟꠦꠛꠞꠦꠐꠞꠤ ꠝꠦꠒꠤꠍꠤꠘꠧ ꠒꠤꠙ꠆ꠟꠥꠝꠣ ꠇꠞꠤꠀꠞ। ꠁꠈꠣꠘꠧ ꠇ꠆ꠟꠤꠘꠤꠇꠦꠟ ꠙꠞꠤꠇ꠆ꠡꠣ, ꠒꠣꠄꠣꠉꠘꠡ꠆ꠐꠤꠇ꠆ꠍ ꠀꠞ ꠘꠤꠞꠣꠙꠖ ꠘꠤꠄꠝ ꠝꠣꠘꠣꠞ ꠃꠙꠞꠦ ꠎꠥꠞ ꠖꠦꠅꠀ ꠅꠄ।',
          edu2_period: '২০১৭ - ২০২২ · ꠛꠤꠎ꠆ꠘꠣꠘ',
          edu2_title: 'ꠍꠤꠟꠦꠐ ꠡꠞꠇꠣꠞꠤ ꠃꠌ꠆ꠌ ꠛꠤꠖ꠆ꠄꠣꠟꠄ',
          edu2_p: 'ꠀꠉꠦ ꠍꠤꠟꠦꠐ ꠡꠞꠇꠣꠞꠤ ꠃꠌ꠆ꠌ ꠛꠤꠖ꠆ꠄꠣꠟꠄ ꠕꠣꠇꠤ ২০২২ ꠡꠣꠟꠧ SSC ꠀꠞ ২০১৯ ꠡꠣꠟꠧ JSC ꠙꠣꠡ ꠇꠞꠤ। ২০১৭ ꠡꠣꠟꠧ ꠁꠍ꠆ꠇꠥꠟꠞ ꠙꠁꠟꠣ ꠛꠦꠌꠧ ꠀꠍꠟꠣꠝ।',
          edu3_period: '২০১৬ · ꠙ꠆ꠞꠣꠕꠝꠤꠇ',
          edu3_title: 'ꠞꠣꠗꠣꠞꠣꠘꠤ ꠡꠞꠇꠣꠞꠤ ꠙ꠆ꠞꠣꠕꠝꠤꠇ ꠛꠤꠖ꠆ꠄꠣꠟꠄ',
          edu3_p: '২০১৬ ꠡꠣꠟꠧ ꠞꠣꠗꠣꠞꠣꠘꠤ ꠡꠞꠇꠣꠞꠤ ꠙ꠆ꠞꠣꠕꠝꠤꠇ ꠛꠤꠖ꠆ꠄꠣꠟꠄ ꠕꠣꠇꠤ PSC ꠙꠞꠤꠇ꠆ꠡꠣ ꠡꠦꠡ ꠇꠞꠤ।',
          edu4_period: 'ꠡꠥꠞꠥꠞ ꠡꠝꠄ',
          edu4_title: 'ꠟꠘ꠆ꠒꠘ ꠉ꠆ꠞꠦꠍ ꠁꠘ꠆ꠐꠣꠞꠘꠦꠡꠘꠣꠟ ꠁꠍ꠆ꠇꠥꠟ',
          edu4_p: 'ꠞꠣꠗꠣꠞꠣꠘꠤꠔ ꠀꠅꠀꠞ ꠀꠉꠦ ২০১৫ ꠡꠣꠟꠧ ꠟꠘ꠆ꠒꠘ ꠉ꠆ꠞꠦꠍ ꠁꠘ꠆ꠐꠣꠞꠘꠦꠡꠘꠣꠟ ꠁꠍ꠆ꠇꠥꠟꠧ ꠙꠠꠍꠤ।',
          life_title_1: 'ꠇꠣꠝꠞ',
          life_title_2: 'ꠛꠣꠁꠞꠦ।',
          life_p1: 'ꠇꠣꠝ, ꠙꠠꠣ ꠀꠞ ꠐ꠆ꠞꠦꠁꠘꠤꠋꠞ ꠛꠣꠁꠞꠦ ꠞꠦꠐ꠆ꠞꠧ ꠁꠍ꠆ꠐꠣꠁꠟ ꠀꠞ ꠇ꠆ꠟꠣꠍꠤꠇ ꠚꠦꠡꠘ ꠀꠝꠣꠞ ꠜꠣꠟꠣ ꠟꠣꠉꠦ। ꠡꠝꠄ ꠙꠣꠁꠟꠦ ꠛꠤꠟꠤꠄꠣꠞ꠆ꠒ ꠈꠦꠟꠤ। ২০২৬ ꠡꠣꠟꠧ ꠎꠥꠟꠣꠁ ꠛꠤꠙ꠆ꠟꠛ ꠇꠛꠤꠔꠣ ꠀꠛ꠆ꠞꠤꠔ꠆ꠔꠤꠔ ꠔꠤꠘ ꠘꠝ꠆ꠛꠞ ꠀꠞ ২০১৮ ꠡꠣꠟꠧ ꠁꠍ꠆ꠇꠥꠟꠧ ꠇꠥꠞꠀꠘ ꠔꠤꠟꠣꠅꠀꠔꠧ ꠔꠤꠘ ꠘꠝ꠆ꠛꠞ ꠅꠁꠍꠤꠟꠣꠝ।',
          life_p2: 'ꠉꠣꠘ ꠀꠝꠣꠞ ꠞꠥꠎꠇꠣꠞ ꠡꠣꠕꠤ। ꠞꠇ, ꠙꠙ ꠞꠇ, ꠎꠦꠎ, ꠛꠣꠋꠟꠣ ꠅ ꠢꠤꠘ꠆ꠖꠤ ꠇ꠆ꠟꠣꠍꠤꠇ, ꠝꠦꠐꠣꠟ ꠀꠞ ꠞꠦꠙ ꠡꠥꠘꠤ—ꠀꠞ ꠡꠛꠌꠦ ꠛꠦꠡꠤ ꠙꠍꠘ꠆ꠖ ꠇꠞꠤ ',
          life_l1_k: 'ꠉꠣꠘꠞ ꠗꠞꠘ',
          life_l1_v: 'ꠝꠦꠐꠣꠟ, ꠞꠦꠙ, ꠎꠦꠎ, ꠞꠇ ꠀꠞ ꠛꠣꠋꠟꠣ ꠞꠇ',
          life_l2_k: 'ꠁꠍ꠆ꠐꠣꠁꠟ',
          life_l2_v: 'ꠞꠦꠐ꠆ꠞꠧ ꠁꠍ꠆ꠐꠣꠁꠟ ꠀꠞ ꠇ꠆ꠟꠣꠍꠤꠇ ꠚꠦꠡꠘ',
          life_l3_k: 'ꠅꠛꠡꠞ',
          life_l3_v: 'ꠛꠤꠟꠤꠄꠣꠞ꠆ꠒ, ꠢꠣꠐꠣ ꠀꠞ ꠊꠥꠞꠣ',
          life_l4_k: 'ꠙ꠆ꠞꠔꠤꠎꠥꠉꠤꠔꠣ',
          life_l4_v: 'ꠇꠛꠤꠔꠣ ꠀꠛ꠆ꠞꠤꠔ꠆ꠔꠤ ৩ꠄ (২০২৬) · ꠇꠥꠞꠀꠘ ꠔꠤꠟꠣꠅꠀꠔ ৩ꠄ (২০১৮)',
          social_kicker: '০৬ — ꠎꠥꠉꠣꠎꠥꠉ',
          social_title: 'ꠅꠘꠟꠣꠁꠘꠧ ꠀꠝꠣꠞꠦ ꠙꠣꠁꠛꠣ।',
          social_p: 'ꠅꠄꠛ ꠒꠦꠜꠦꠟꠙꠝꠦꠘ꠆ꠐ, ꠒꠤꠎꠤꠐꠣꠟ ꠇꠣꠝ ꠀꠞ ꠍꠣꠁꠇꠦꠟ ꠟꠁꠀ ꠝꠣꠔꠔꠦ ꠌꠣꠁꠟꠦ ꠁꠝꠦꠁꠟ ꠇꠞꠂꠘ ꠛꠣ ꠘꠤꠌꠞ ꠡꠥꠡꠦꠟ ꠝꠤꠒꠤꠄꠣꠔ ꠎꠥꠉ ꠖꠦꠁꠘ।',
          footer_title: 'ꠅꠘꠟꠣꠁꠘꠧ ꠀꠝꠣꠞꠦ ꠙꠣꠁꠛꠣ।',
          footer_sub: 'ꠀꠝꠣꠞ ꠡꠥꠡꠦꠟ ꠝꠤꠒꠤꠄꠣ ꠄꠇꠣꠃꠘ꠆ꠐꠅꠇꠟ ꠖꠦꠈꠂꠘ ꠀꠞ ꠎꠥꠉ ꠖꠦꠁꠘ',
          footer_email: 'ꠁꠝꠦꠁꠟ',
          github_personal: 'ꠘꠤꠎꠞ',
          github_work: 'ꠇꠣꠝꠞ',
          footer_copy: '© ২০২৭ ꠡꠣꠝꠜꠤꠟ ꠞꠢꠝꠣꠘ। ꠡꠛ ꠅꠗꠤꠇꠣꠞ ꠡꠋꠞꠇ꠆ꠡꠤꠔ।',
          footer_top: 'ꠃꠙꠞꠦ ꠎꠣꠁꠘ ↑'
        }
      };

      const setLanguage = (lang) => {
        if (!translations[lang]) return;
        const dict = translations[lang];
        document.querySelectorAll('[data-i18n]').forEach(el => {
          const key = el.getAttribute('data-i18n');
          if (dict[key]) {
            el.textContent = dict[key];
          }
        });
        const htmlLangMap = { 'en-GB': 'en', bn: 'bn', ja: 'ja', ru: 'ru', hi: 'hi', ur: 'ur', es: 'es', ar: 'ar', syl: 'syl' };
        root.lang = htmlLangMap[lang] || 'en';
        root.dataset.i18nLang = lang;
        root.dir = (lang === 'ur' || lang === 'ar') ? 'rtl' : 'ltr';
        if (themeToggle) {
          const isLight = root.getAttribute('data-theme') === 'light';
          const nextLabel = getThemeLabel(lang, isLight);
          themeToggle.setAttribute('aria-label', nextLabel);
          themeToggle.setAttribute('title', nextLabel);
        }
        SiteStorage.set('preferredLang', lang, TRANSLATABLE_LANGS);
        requestAnimationFrame(() => {
          refreshNavIndicator();
          refreshTopBarPull();
        });
      };

      if (langSwitcher && langTrigger && langList) {
        const savedLang = SiteStorage.get('preferredLang', TRANSLATABLE_LANGS) || 'en-GB';
        langOptions.forEach(btn => {
          const isSelected = btn.dataset.lang === savedLang;
          btn.classList.toggle('is-active', isSelected);
          btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        });
        const initialActive = langList.querySelector('.lang-option.is-active') || langOptions[0];
        moveLangHighlight(initialActive, false);
        setLanguage(savedLang);

        langTrigger.addEventListener('click', (e) => {
          e.stopPropagation();
          setLangMenuOpen(!langSwitcher.classList.contains('is-open'));
        });

        langOptions.forEach(option => {
          option.addEventListener('click', () => {
            langOptions.forEach(btn => {
              const isSelected = btn === option;
              btn.classList.toggle('is-active', isSelected);
              btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
            });
            moveLangHighlight(option, true);
            const selectedLang = option.dataset.lang;
            if (translations[selectedLang]) {
              setLanguage(selectedLang);
            }
          });
        });

        document.addEventListener('click', (e) => {
          if (langSwitcher.classList.contains('is-open') && !langSwitcher.contains(e.target)) {
            setLangMenuOpen(false);
          }
        });

        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape' && langSwitcher.classList.contains('is-open')) {
            setLangMenuOpen(false);
            langTrigger.focus();
          }
        });
      }

      /* FOOTER GITHUB DROPDOWN */
      const footerGithubWrap = document.getElementById('footerGithubWrap');
      const footerGithubTrigger = document.getElementById('footerGithubTrigger');
      const footerGithubMenu = document.getElementById('footerGithubMenu');
      if (footerGithubWrap && footerGithubTrigger && footerGithubMenu) {
        const setGithubMenuOpen = (open) => {
          footerGithubWrap.classList.toggle('is-open', open);
          footerGithubTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
          footerGithubMenu.setAttribute('aria-hidden', open ? 'false' : 'true');
        };
        footerGithubTrigger.addEventListener('click', (e) => {
          e.stopPropagation();
          setGithubMenuOpen(!footerGithubWrap.classList.contains('is-open'));
        });
        document.addEventListener('click', (e) => {
          if (footerGithubWrap.classList.contains('is-open') && !footerGithubWrap.contains(e.target)) {
            setGithubMenuOpen(false);
          }
        });
        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape' && footerGithubWrap.classList.contains('is-open')) {
            setGithubMenuOpen(false);
            footerGithubTrigger.focus();
          }
        });
      }

      /* PARALLAX */
      if (!reduced && window.gsap && window.ScrollTrigger) {
        gsap.registerPlugin(ScrollTrigger);
        const mm = gsap.matchMedia();

        mm.add('(min-width: 761px)', () => {
          document.querySelectorAll('.about-media').forEach((media) => {
            gsap.fromTo(media,
              { y: 24 },
              {
                y: -24,
                ease: 'none',
                scrollTrigger: {
                  trigger: media,
                  start: 'top bottom',
                  end: 'bottom top',
                  scrub: 0.6
                }
              }
            );
          });
        });

        mm.add('(max-width: 760px)', () => {
          if (window.ScrollToPlugin) {
            gsap.registerPlugin(ScrollToPlugin);
          }
          ScrollTrigger.config({ ignoreMobileResize: true });
          document.body.classList.add('gsap-mobile');

          // Smooth anchor scrolling via GSAP ScrollToPlugin on phone
          const mobileAnchorLinks = Array.from(document.querySelectorAll('a[href^="#"]'));
          const mobileAnchorHandlers = [];
          if (window.ScrollToPlugin) {
            mobileAnchorLinks.forEach((link) => {
              const handler = (event) => {
                const href = link.getAttribute('href');
                if (!href || !/^#[A-Za-z_][A-Za-z0-9_-]*$/.test(href)) return;
                const target = document.querySelector(href);
                if (!target) return;
                event.preventDefault();
                event.stopImmediatePropagation();
                gsap.to(window, {
                  duration: 1.0,
                  scrollTo: href === '#top' ? { y: 0, autoKill: true } : { y: target, offsetY: 72, autoKill: true },
                  ease: 'power3.inOut'
                });
              };
              link.addEventListener('click', handler, true);
              mobileAnchorHandlers.push({ link, handler });
            });
          }

          // Mobile Hamburger Menu + Language Switcher with GSAP
          const hamBtn = document.getElementById('mobileHamburgerBtn');
          const navDrawer = document.getElementById('mobileNavDrawer');
          const navClose = document.getElementById('mobileNavClose');
          const mobThemeBtn = document.getElementById('mobileThemeToggle');
          const mobLangBtn = document.getElementById('mobileLangBtn');
          const mobLangMenu = document.getElementById('mobileLangMenu');
          const mobLangOpts = mobLangMenu ? Array.from(mobLangMenu.querySelectorAll('.mobile-lang-option')) : [];
          const drawerLinks = navDrawer ? Array.from(navDrawer.querySelectorAll('.mobile-nav-link, .mobile-nav-footer')) : [];
          let isDrawerOpen = false;
          let isMobLangOpen = false;

          const syncMobThemeIcon = () => {
            if (!mobThemeBtn) return;
            const isLight = root.getAttribute('data-theme') !== 'dark';
            const ic = mobThemeBtn.querySelector('i');
            if (ic) ic.className = isLight ? 'ph ph-moon' : 'ph ph-sun';
          };
          syncMobThemeIcon();

          const syncMobLangActive = () => {
            const currentLang = root.dataset.i18nLang || 'en-GB';
            mobLangOpts.forEach((opt) => {
              const active = opt.dataset.lang === currentLang;
              opt.classList.toggle('is-active', active);
              opt.setAttribute('aria-selected', active ? 'true' : 'false');
            });
          };
          syncMobLangActive();

          const setMobLangOpen = (open) => {
            if (!mobLangMenu || !mobLangBtn) return;
            isMobLangOpen = open;
            mobLangBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
            if (open) {
              syncMobLangActive();
              mobLangMenu.classList.add('is-open');
              gsap.fromTo(mobLangMenu, { opacity: 0, y: 10, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.24, ease: 'power3.out' });
            } else {
              mobLangMenu.classList.remove('is-open');
            }
          };

          const openDrawer = () => {
            if (!navDrawer || isDrawerOpen) return;
            isDrawerOpen = true;
            navDrawer.classList.add('is-open');
            navDrawer.setAttribute('aria-hidden', 'false');
            hamBtn?.setAttribute('aria-expanded', 'true');
            gsap.killTweensOf([navDrawer, ...drawerLinks]);
            gsap.fromTo(navDrawer, { opacity: 0 }, { opacity: 1, duration: 0.28, ease: 'power2.out' });
            gsap.fromTo(
              drawerLinks,
              { y: 22, opacity: 0 },
              { y: 0, opacity: 1, duration: 0.42, stagger: 0.055, ease: 'power3.out', delay: 0.05 }
            );
          };

          const closeDrawer = () => {
            if (!navDrawer || !isDrawerOpen) return;
            setMobLangOpen(false);
            isDrawerOpen = false;
            hamBtn?.setAttribute('aria-expanded', 'false');
            gsap.killTweensOf([navDrawer, ...drawerLinks]);
            gsap.to(navDrawer, {
              opacity: 0,
              duration: 0.24,
              ease: 'power2.in',
              onComplete: () => {
                navDrawer.classList.remove('is-open');
                navDrawer.setAttribute('aria-hidden', 'true');
              }
            });
          };

          const onHamClick = () => (isDrawerOpen ? closeDrawer() : openDrawer());
          const onMobThemeClick = () => {
            if (themeToggle) themeToggle.click();
            syncMobThemeIcon();
          };
          const onMobLangBtnClick = (e) => {
            e.stopPropagation();
            setMobLangOpen(!isMobLangOpen);
          };
          const onMobLangDocClick = (e) => {
            if (isMobLangOpen && mobLangMenu && !mobLangMenu.contains(e.target) && e.target !== mobLangBtn) {
              setMobLangOpen(false);
            }
          };
          const onDrawerEsc = (e) => {
            if (e.key === 'Escape' && isDrawerOpen) closeDrawer();
          };
          const onDrawerLinkClick = () => closeDrawer();

          hamBtn?.addEventListener('click', onHamClick);
          navClose?.addEventListener('click', closeDrawer);
          mobThemeBtn?.addEventListener('click', onMobThemeClick);
          mobLangBtn?.addEventListener('click', onMobLangBtnClick);
          navDrawer?.addEventListener('click', onMobLangDocClick);
          document.addEventListener('keydown', onDrawerEsc);
          navDrawer?.querySelectorAll('a').forEach((a) => a.addEventListener('click', onDrawerLinkClick));
          mobLangOpts.forEach((opt) => {
            opt.addEventListener('click', () => {
              const targetLang = opt.dataset.lang;
              const desktopOpt = document.querySelector(`.lang-option[data-lang="${targetLang}"]`);
              if (desktopOpt) desktopOpt.click();
              syncMobLangActive();
              setMobLangOpen(false);
            });
          });

          // Sincere GSAP ScrollTrigger animations for mobile sections
          const bnccHeadKids = gsap.utils.toArray('#top .bncc-header > *');
          if (bnccHeadKids.length) {
            gsap.from(bnccHeadKids, {
              y: 22,
              opacity: 0,
              duration: 0.72,
              stagger: 0.1,
              ease: 'power3.out',
              clearProps: 'transform,opacity'
            });
          }

          gsap.utils.toArray('.about-media').forEach((media) => {
            gsap.from(media, {
              y: 28,
              scale: 0.96,
              opacity: 0,
              duration: 0.8,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: media,
                start: 'top 86%',
                once: true
              }
            });
          });

          gsap.utils.toArray('.bncc-copy > *, .athlete-intro-copy > *, .racing-lead h3, .lap-records, .volunteer-aside > *, .edu-header, .lifestyle-copy > *, .social-editorial > div').forEach((el) => {
            gsap.from(el, {
              y: 24,
              opacity: 0,
              duration: 0.7,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: el,
                start: 'top 88%',
                once: true
              }
            });
          });

          gsap.utils.toArray('.edu-row, .lifestyle-list li, .social-row-link').forEach((row) => {
            gsap.from(row, {
              y: 18,
              opacity: 0,
              duration: 0.58,
              ease: 'power2.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: row,
                start: 'top 90%',
                once: true
              }
            });
          });

          return () => {
            document.body.classList.remove('gsap-mobile');
            mobileAnchorHandlers.forEach(({ link, handler }) => {
              link.removeEventListener('click', handler, true);
            });
            hamBtn?.removeEventListener('click', onHamClick);
            navClose?.removeEventListener('click', closeDrawer);
            mobThemeBtn?.removeEventListener('click', onMobThemeClick);
            mobLangBtn?.removeEventListener('click', onMobLangBtnClick);
            navDrawer?.removeEventListener('click', onMobLangDocClick);
            document.removeEventListener('keydown', onDrawerEsc);
            navDrawer?.querySelectorAll('a').forEach((a) => a.removeEventListener('click', onDrawerLinkClick));
            setMobLangOpen(false);
            if (navDrawer) {
              navDrawer.classList.remove('is-open');
              navDrawer.setAttribute('aria-hidden', 'true');
            }
          };
        });

        window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
        document.fonts?.ready?.then(() => ScrollTrigger.refresh()).catch(() => { });
      }
    })();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

document.querySelectorAll('footer a[href="#top"], footer a[href="#home"]').forEach((el) => {
  el.addEventListener('click', (e) => {
    e.preventDefault();
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  });
});
