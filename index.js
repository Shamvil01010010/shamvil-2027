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
      const applyTheme = (theme) => {
        const normalized = sanitizeValue(theme, ALLOWED_THEMES) || 'light';
        const isLight = normalized === 'light';
        root.setAttribute('data-theme', normalized);
        if (themeMeta) themeMeta.setAttribute('content', isLight ? '#fbfbfd' : '#08090a');
        if (themeToggle) {
          const activeLang = root.dataset.i18nLang || 'en-GB';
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
          const nextLabel = labels[activeLang] || labels['en-GB'];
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
      const aboutSection = document.getElementById('about');
      let themePromptHandled = false;
      let themePromptClosing = false;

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
      };

      const openThemePrompt = () => {
        if (!themePromptBackdrop || themePromptHandled) return;
        themePromptHandled = true;
        themePromptClosing = false;
        syncPromptActiveState();
        themePromptBackdrop.classList.add('is-open');
        themePromptBackdrop.setAttribute('aria-hidden', 'false');
      };

      const maybeShowThemePrompt = () => {
        if (!revealed || themePromptHandled || !aboutSection) return;
        const rect = aboutSection.getBoundingClientRect();
        if (rect.top <= window.innerHeight * 0.72) {
          openThemePrompt();
        }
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

        window.addEventListener('scroll', maybeShowThemePrompt, { passive: true });
      }

      const hero = document.querySelector('.hero');
      const video = document.getElementById('heroVideo');
      const loader = document.getElementById('loader');
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let revealed = false;

      const SCROLL_COOKIE_NAME = 'scroll_y';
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
        if (!revealed) return;
        const y = Math.max(0, Math.round(window.scrollY));
        SiteCookies.set(SCROLL_COOKIE_NAME, String(y), {
          maxAge: 3600,
          category: 'essential'
        });
      };

      let scrollSaveTimer = null;
      window.addEventListener('scroll', () => {
        if (!revealed) return;
        clearTimeout(scrollSaveTimer);
        scrollSaveTimer = setTimeout(saveScrollPosition, 180);
      }, { passive: true });

      window.addEventListener('pagehide', saveScrollPosition);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') saveScrollPosition();
      });

      const revealHero = () => {
        if (revealed) return;
        revealed = true;
        hero.classList.add('is-revealed');
        hero.querySelector('.nav').classList.add('is-visible');
        document.body.classList.add('site-ready');
        document.body.classList.remove('is-loading');
        loader.classList.add('is-hidden');
        loader.setAttribute('aria-hidden', 'true');
        try { sessionStorage.setItem('site_visited', '1'); } catch { }

        if (pendingRestoreY > 0) {
          requestAnimationFrame(() => {
            const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
            window.scrollTo({ top: Math.min(pendingRestoreY, maxScroll), behavior: 'auto' });
            if (window.ScrollTrigger) window.ScrollTrigger.refresh();
          });
        } else {
          maybeShowThemePrompt();
        }

        if (typeof startHeroNameScramble === 'function') {
          startHeroNameScramble();
        }
      };

      // Start the video without making playback a prerequisite for page rendering.
      if (video) video.play().catch(() => { });

      const pageReady = document.readyState === 'complete'
        ? Promise.resolve()
        : new Promise(resolve => window.addEventListener('load', resolve, { once: true }));
      const fontsReady = document.fonts?.ready?.catch(() => { }) || Promise.resolve();
      const videoReady = new Promise(resolve => {
        if (!video || video.readyState >= 3) return resolve();
        video.addEventListener('canplay', resolve, { once: true });
        video.addEventListener('error', resolve, { once: true });
      });
      const safetyLimit = new Promise(resolve => setTimeout(resolve, 8000));

      let hasVisitedSite = false;
      try { hasVisitedSite = sessionStorage.getItem('site_visited') === '1'; } catch { }

      const isSameSiteNav = !isPageReload && (
        navEntry?.type === 'back_forward' ||
        hasVisitedSite ||
        (document.referrer && (() => {
          try {
            const ref = new URL(document.referrer);
            return ref.origin === window.location.origin;
          } catch {
            return false;
          }
        })())
      );

      if (isSameSiteNav) {
        requestAnimationFrame(revealHero);
      } else {
        Promise.race([Promise.all([pageReady, fontsReady, videoReady]), safetyLimit])
          .then(() => setTimeout(revealHero, reduced ? 0 : 500));
      }


      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.16, rootMargin: '0px 0px -4% 0px' });
      document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

      document.querySelectorAll('a[href^="#"]').forEach(link => {
        link.addEventListener('click', event => {
          const href = link.getAttribute('href');
          if (!href || !/^#[A-Za-z_][A-Za-z0-9_-]*$/.test(href)) return;
          const target = document.querySelector(href);
          if (!target) return;
          event.preventDefault();
          if (href === '#home') {
            window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
            return;
          }
          target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        });
      });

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
          langHighlight.offsetHeight;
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

      const setFooterHidden = (hidden) => {
        if (navFixed) navFixed.classList.toggle('is-hidden', hidden);
        const mobHam = document.getElementById('mobileHamburgerBtn');
        if (mobHam) mobHam.classList.toggle('is-hidden', hidden);
        if (langSwitcher) {
          langSwitcher.classList.toggle('is-hidden', hidden);
          if (hidden) setLangMenuOpen(false);
        }
      };

      const navFixed = document.querySelector('.nav-links-fixed');
      const footer = document.querySelector('footer');
      const contactSection = document.getElementById('contact');
      if (navFixed && footer) {
        let footerInView = false;
        let lastScrollY = Math.max(0, window.scrollY);
        const isFooterRevealed = () => footerInView && (!contactSection || contactSection.getBoundingClientRect().bottom < window.innerHeight);

        const footerObserver = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            footerInView = entry.isIntersecting;
            setFooterHidden(isFooterRevealed());
          });
        }, { threshold: 0 });
        footerObserver.observe(footer);

        window.addEventListener('scroll', () => {
          const currentScrollY = Math.max(0, window.scrollY);
          if (isFooterRevealed()) {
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

      const heroNav = hero?.querySelector('.nav');
      const brandEl = heroNav?.querySelector('.brand');
      const ctaEl = heroNav?.querySelector('.nav-contact');

      const TRANSLATABLE_LANGS = ['en-GB', 'bn', 'ja', 'ru', 'hi', 'ur', 'es', 'ar', 'syl'];
      const translations = {
        'en-GB': {
          nav_contact: 'Let’s talk',
          loader: 'A moment, please',
          hero_kicker: 'Developer · Athlete · Cadet',
          hero_explore: 'Explore my work',
          hero_contact: 'Get in touch',
          hero_scroll: 'Scroll',
          hero_since: 'Since 2019',
          nav_about: 'About',
          nav_athletics: 'Athletics',
          nav_live_works: 'Live Works',
          nav_contact_link: 'Contact',
          theme_eyebrow: 'Appearance',
          theme_title: 'Would you like a dark or light theme?',
          theme_sub: 'You can switch anytime from the navigation bar.',
          theme_dark: 'Dark',
          theme_light: 'Light',
          access_title: 'ACCESS DENIED',
          access_desc: "The information you're trying to access is protected under a confidentiality agreement. Access is restricted to authorised individuals only.",
          access_auth: 'Authenticate',
          access_cancel: 'Cancel',
          about_title_1: 'About',
          about_title_2: 'Myself',
          about_p1: 'I’m a web developer with a parallel academic background in Laboratory Medicine, alongside experience in digital operations.',
          about_p2: 'I work with clients in the UK and beyond, shaping websites, managing digital systems and bringing structure to day-to-day operations. My approach is practical: understand the brief, get the details right, and deliver something that works and looks good.',
          about_p3: 'Every experience has taught me the value of patience, the discipline of consistency, and the courage to keep moving when progress feels uncomfortable. These lessons shape not only how I work, but how I approach life.',
          statement_mark: 'MY TAKE ON THE AI REVOLUTION',
          statement_q1: '"Anyone can have access to the same tools. ',
          statement_q2: 'Not everyone knows what to build with them',
          exp_heading: 'What are my skills & capabilities?',
          exp_sub: 'I get things done the way it should be, in a professional and experienced way',
          cap1_title: 'Web Development',
          cap1_p1: "Building websites from the ground up, from designing responsive layouts and developing functionality to deployment, hosting, and ongoing maintenance. My work doesn't stop when a website goes live. I manage updates, troubleshoot bugs, resolve technical issues, handle Google Search Console indexing, and implement SEO strategies to improve search visibility and rankings. Beyond traditional SEO, I also work with ",
          cap1_p2: ' and ',
          cap1_p3: ", making websites more discoverable, understandable, and relevant across AI-powered search engines and answer platforms. I don't just build websites; I take responsibility for keeping them functional, discoverable, and evolving.",
          cap1_tag1: 'Development',
          cap1_tag2: 'Hosting',
          cap1_tag6: 'Maintenance',
          cap2_title: 'Data management and operations',
          cap2_p1: 'I use Microsoft Excel to automate repetitive tasks, organize information, and build efficient data workflows using formulas and spreadsheet functions. Alongside Excel, I am comfortable with everyday office productivity tools, including Microsoft Word, PowerPoint, and other software used for documentation, reporting, data entry, and administrative work. I focus on making routine tasks more organized, accurate, and less time consuming.',
          cap2_p2: 'I spent a year working remotely as an ',
          cap2_role: 'Operations Manager',
          cap2_p3: ' for a UK-based security agency. My responsibilities included managing staff schedules, maintaining personnel records, coordinating operational requirements, and keeping track of essential office documentation digitally. The role involved maintaining organization across remote operations, keeping records up to date, and ensuring that day-to-day administrative processes ran smoothly.',
          cap2_tag1: 'Software operating',
          cap2_tag2: 'Data organization',
          cap2_tag3: 'Documentation',
          cap2_tag4: 'Management',
          cap3_title: 'Medical Technology',
          cap3_p1: "Currently pursuing a Diploma in Laboratory Medicine at Institute of Health Technology, a government medical technology institute, as part of the 2025-26 academic session, where I'm building a foundation in laboratory sciences, diagnostic procedures, and the role of medical technology in modern healthcare.",
          cap3_tag1: 'Laboratory Medicine',
          cap3_tag2: 'Laboratory Technology',
          cap3_tag3: 'Laboratory Science',
          cap4_title: 'Work Ethic',
          cap4_p1: "I work for functionality, reliability, and long-term value, not simply to tick off tasks and call a project complete. I'm willing to go the extra mile, take on pressure, and work through challenges to get things done properly. Once I take responsibility for a project, I treat its outcome as my own responsibility, from the smallest details to the final result. I don't believe in cutting corners or compromising standards just to finish faster. I value working with people who understand the effort behind good work, respect professional commitment, and recognize that having access to AI or the same tools doesn't automatically mean having the knowledge, judgment, and ability to use them effectively.",
          cap4_tag1: 'Ownership',
          cap4_tag2: 'Communication',
          cap4_tag3: 'Consistency',
          work_hist_heading: "Where I've worked.",
          work_hist_sub: 'Digital work across organizations, with a focus on delivery and long-term upkeep.',
          role1_title: 'Senior Frontend Developer',
          loc_uk_sylhet: 'UK and Sylhet',
          role1_years: '1 Year',
          role1_desc: "I've been part of Envision Analytics for over a year as a Senior Frontend Developer, working on different client websites and projects. My work includes building layouts and frontend structures from scratch, making interfaces responsive, adding functionality, fixing issues, and getting websites ready for deployment. I also help out with the team's marketing work whenever needed, so my role goes beyond development alone.",
          role2_title: 'Developer | Athlete | Ambassador',
          loc_uk_sylhet_2: 'UK and Sylhet',
          role2_years: '3 Years',
          role2_desc: "I manage OYB International's online presence, serve as its Brand Ambassador, and developed the organization's official website. My journey with OYB began at its opening ceremony in 2023, when I joined as a member. Over time, I became a sponsored athlete and a competitive racer, with OYB standing alongside me throughout the early years of my racing journey. The organization played a big part in pushing me to become a better, more disciplined athlete and encouraged me to keep raising my standards. Today, my relationship with OYB goes beyond sport, combining my experience as an athlete with my work in web development and digital management.",
          role3_org: 'Confidential Agreement Based',
          role3_title: 'Web Developer & Digital Manager',
          role3_years: '2 Years',
          role3_desc: "I remotely manage the digital operations and website development of a security group agency in the United Kingdom, working under a confidentiality agreement. My responsibilities include building and deploying their official website, managing its online presence, handling updates, fixing bugs, and keeping everything running smoothly. Beyond development, I also manage operational workflows, Excel based systems, staff scheduling, personnel records, and day to day digital administration for the organization. The company's identity and client-specific details remain confidential.",
          board_title: 'My creations',
          board_desc: 'Every website here reflects a process I handle from the first design and line of code to production, deployment, and ongoing maintenance. Every detail, every function, every fix, built brick by brick.',
          board_cta: 'See project details',
          board_more: 'more ...',
          ath_eyebrow: 'NOT JUST A DEVELOPER',
          ath_title_1: 'Cycling',
          ath_title_2: 'Racer',
          ath_p1: "Cycling has been a significant part of my life, long before web development became a serious part of it. I've competed in races across Bangladesh, from local events in Sylhet to national-level competitions, with most of my experience in mountain biking and time trials.",
          ath_p2: "Over the years, I've learned to appreciate more than just the results. The preparation, race strategy, technical improvements, and the ability to push through difficult moments are what keep me invested in the sport. I still carry that competitive mindset into other areas of my life.",
          ath_cta_primary: 'View athlete profile',
          ath_cta_secondary: 'Follow on Strava',
          cadet_title_1: 'Cadet',
          cadet_title_2: 'Lance Corporal',
          cadet_p1: "My time in the Bangladesh National Cadet Corps (BNCC) introduced me to a different kind of discipline. Through regular training, parade drills, field activities, and working alongside fellow cadets, I learned to take responsibility, follow instructions, and work as part of a team. I also had the opportunity to attend battalion camp and earn the rank of Lance Corporal.",
          cadet_p2: "The experience taught me to stay organised, communicate clearly, and remain composed when things don't go as planned. From maintaining discipline on the parade ground to taking responsibility for others, BNCC gave me lessons that I still carry into my work and everyday life.",
          cadet_quote: 'Knowledge & Discipline',
          lab_title_1: 'Student of',
          lab_title_2: 'Laboratory Medicine',
          lab_p1: "I'm pursuing a Diploma in Laboratory Medicine at a government Institute of Health Technology. My academic training covers clinical laboratory procedures, biomedical sample collection and analysis, diagnostic testing, and the proper handling of laboratory equipment and materials.",
          lab_p2: "Much of the work comes down to precision, patience, and following the right procedures. From preparing samples and performing tests to recording findings and maintaining laboratory safety, I'm learning how even the smallest details can make a difference in medical diagnostics.",
          lab_cta: 'See full details',
          contact_title_1: 'Have something',
          contact_title_2: 'in mind?',
          contact_p: 'I’m open to development projects, digital management enquiries and professional collaborations. If you have a clear brief or simply want to discuss an idea, send me a message.',
          contact_cta: 'Email me',
          contact_email_label: 'Email',
          contact_based_label: 'Based in',
          contact_working_label: 'Working with',
          contact_working_val: 'UK & international clients',
          contact_status_label: 'Current status',
          contact_status_val: 'Open to selected projects'
        },
        bn: {
          nav_contact: 'কথা বলুন',
          loader: 'একটু অপেক্ষা করুন',
          hero_kicker: 'ডেভেলপার · অ্যাথলেট · ক্যাডেট',
          hero_explore: 'আমার কাজ দেখুন',
          hero_contact: 'যোগাযোগ করুন',
          hero_scroll: 'স্ক্রল করুন',
          hero_since: '২০১৯ থেকে',
          nav_about: 'আমার সম্পর্কে',
          nav_athletics: 'অ্যাথলেটিক্স',
          nav_live_works: 'লাইভ কাজ',
          nav_contact_link: 'যোগাযোগ',
          theme_eyebrow: 'থিম',
          theme_title: 'আপনি কি ডার্ক নাকি লাইট থিম পছন্দ করেন?',
          theme_sub: 'আপনি যেকোনো সময় নেভিগেশন বার থেকে এটি পরিবর্তন করতে পারেন।',
          theme_dark: 'ডার্ক',
          theme_light: 'লাইট',
          access_title: 'প্রবেশাধিকার সংরক্ষিত',
          access_desc: 'আপনি যে তথ্যটি দেখার চেষ্টা করছেন তা একটি গোপনীয়তা চুক্তির আওতায় সুরক্ষিত। শুধুমাত্র অনুমোদিত ব্যক্তিরাই এতে প্রবেশ করতে পারবেন।',
          access_auth: 'যাচাই করুন',
          access_cancel: 'বাতিল',
          about_title_1: 'আমার',
          about_title_2: 'পরিচিতি',
          about_p1: 'আমি একজন ওয়েব ডেভেলপার; পাশাপাশি Laboratory Medicine বিষয়ে আমার প্রাতিষ্ঠানিক পড়াশোনা এবং ডিজিটাল অপারেশনস পরিচালনায় অভিজ্ঞতা রয়েছে।',
          about_p2: 'আমি UK এবং এর বাইরের ক্লায়েন্টদের সাথে কাজ করি—ওয়েবসাইট তৈরি, ডিজিটাল সিস্টেম পরিচালনা এবং দৈনন্দিন কার্যক্রমে শৃঙ্খলা আনতে সাহায্য করি। আমার কাজের ধরন বাস্তবমুখী: কাজের চাহিদা ভালোভাবে বোঝা, সূক্ষ্ম বিষয়গুলো ঠিক রাখা এবং এমন কিছু তৈরি করা যা কার্যকর ও দৃষ্টিনন্দন।',
          about_p3: 'প্রতিটি অভিজ্ঞতা আমাকে ধৈর্যের মূল্য, ধারাবাহিকতার শৃঙ্খলা এবং অগ্রগতি কঠিন মনে হলেও এগিয়ে যাওয়ার সাহস শিখিয়েছে। এই শিক্ষাগুলো শুধু আমার কাজের ধরনই নয়, আমার জীবনদৃষ্টিকেও গড়ে তুলেছে।',
          statement_mark: 'AI বিপ্লব নিয়ে আমার ভাবনা',
          statement_q1: '"একই টুলসের অ্যাক্সেস সবারই থাকতে পারে। ',
          statement_q2: 'কিন্তু সেগুলো দিয়ে কী তৈরি করতে হয়, তা সবাই জানে না',
          exp_heading: 'আমার দক্ষতা ও সক্ষমতা কী কী?',
          exp_sub: 'আমি প্রতিটি কাজ পেশাদারিত্ব ও অভিজ্ঞতার সাথে যথাযথভাবে সম্পন্ন করি',
          cap1_title: 'ওয়েব ডেভেলপমেন্ট',
          cap1_p1: 'রেসপন্সিভ লেআউট ডিজাইন এবং ফাংশনালিটি ডেভেলপমেন্ট থেকে শুরু করে ডিপ্লয়মেন্ট, হোস্টিং এবং নিয়মিত রক্ষণাবেক্ষণ—শুরু থেকেই সম্পূর্ণ ওয়েবসাইট তৈরি করি। ওয়েবসাইট লাইভ হলেই আমার কাজ শেষ হয় না। সার্চ ভিজিবিলিটি ও র‍্যাঙ্কিং বাড়াতে আমি নিয়মিত আপডেট, বাগ ফিক্স, প্রযুক্তিগত সমস্যা সমাধান, Google Search Console ইনডেক্সিং এবং SEO কৌশল পরিচালনা করি। প্রচলিত SEO-এর পাশাপাশি আমি ',
          cap1_p2: ' এবং ',
          cap1_p3: '-এর কাজও করি, যাতে AI-ভিত্তিক সার্চ ইঞ্জিন ও উত্তর প্ল্যাটফর্মে ওয়েবসাইটগুলো আরও সহজে খুঁজে পাওয়া যায়, স্পষ্টভাবে বোঝা যায় এবং প্রাসঙ্গিক থাকে। আমি শুধু ওয়েবসাইট তৈরিই করি না; সেগুলোকে সচল, দৃশ্যমান ও যুগোপযোগী রাখার দায়িত্বও নিই।',
          cap1_tag1: 'ডেভেলপমেন্ট',
          cap1_tag2: 'হোস্টিং',
          cap1_tag6: 'রক্ষণাবেক্ষণ',
          cap2_title: 'ডেটা ম্যানেজমেন্ট ও অপারেশনস',
          cap2_p1: 'পুনরাবৃত্তিমূলক কাজ স্বয়ংক্রিয় করতে, তথ্য গুছিয়ে রাখতে এবং ফর্মুলা ও স্প্রেডশিট ফাংশনের মাধ্যমে কার্যকর ডেটা ওয়ার্কফ্লো তৈরি করতে আমি Microsoft Excel ব্যবহার করি। Excel-এর পাশাপাশি ডকুমেন্টেশন, রিপোর্টিং, ডেটা এন্ট্রি ও প্রশাসনিক কাজের জন্য Microsoft Word, PowerPoint এবং দৈনন্দিন অফিস প্রোডাক্টিভিটি সফটওয়্যারেও আমি দক্ষ। নিয়মিত কাজগুলোকে আরও গোছানো, নির্ভুল ও সময়সাশ্রয়ী করাই আমার লক্ষ্য।',
          cap2_p2: 'আমি UK-ভিত্তিক একটি সিকিউরিটি এজেন্সিতে এক বছর রিমোটলি ',
          cap2_role: 'অপারেশনস ম্যানেজার',
          cap2_p3: ' হিসেবে কাজ করেছি। আমার দায়িত্বের মধ্যে ছিল কর্মীদের সময়সূচি পরিচালনা, কর্মী তথ্য সংরক্ষণ, অপারেশনাল চাহিদা সমন্বয় এবং প্রয়োজনীয় অফিস ডকুমেন্টেশন ডিজিটালভাবে সংরক্ষণ করা। রিমোট কার্যক্রমে শৃঙ্খলা বজায় রাখা, তথ্য হালনাগাদ রাখা এবং দৈনন্দিন প্রশাসনিক প্রক্রিয়াগুলো নির্বিঘ্ন রাখা ছিল এই কাজের মূল অংশ।',
          cap2_tag1: 'সফটওয়্যার পরিচালনা',
          cap2_tag2: 'ডেটা বিন্যাস',
          cap2_tag3: 'ডকুমেন্টেশন',
          cap2_tag4: 'ব্যবস্থাপনা',
          cap3_title: 'মেডিকেল টেকনোলজি',
          cap3_p1: 'বর্তমানে ২০২৫-২৬ শিক্ষাবর্ষে সরকারি মেডিকেল টেকনোলজি প্রতিষ্ঠান Institute of Health Technology-তে Diploma in Laboratory Medicine-এ অধ্যয়ন করছি, যেখানে ল্যাবরেটরি সায়েন্স, ডায়াগনস্টিক পদ্ধতি এবং আধুনিক স্বাস্থ্যসেবায় মেডিকেল টেকনোলজির ভূমিকা নিয়ে ভিত্তি গড়ে তুলছি।',
          cap3_tag1: 'ল্যাবরেটরি মেডিসিন',
          cap3_tag2: 'ল্যাবরেটরি টেকনোলজি',
          cap3_tag3: 'ল্যাবরেটরি সায়েন্স',
          cap4_title: 'কর্মনিষ্ঠা',
          cap4_p1: 'আমি কেবল কাজ শেষ করার জন্য নয়, বরং কার্যকারিতা, নির্ভরযোগ্যতা এবং দীর্ঘমেয়াদি মানের জন্য কাজ করি। সঠিকভাবে কাজ সম্পন্ন করতে আমি বাড়তি প্রচেষ্টা দিতে, চাপ সামলাতে এবং চ্যালেঞ্জ মোকাবিলা করতে প্রস্তুত থাকি। কোনো প্রকল্পের দায়িত্ব নিলে ক্ষুদ্রতম খুঁটিনাটি থেকে চূড়ান্ত ফলাফল পর্যন্ত পুরো ফলাফলকে নিজের দায়িত্ব হিসেবেই দেখি। দ্রুত শেষ করার জন্য মানের সাথে আপস করায় আমি বিশ্বাস করি না। যারা ভালো কাজের পেছনের পরিশ্রম বোঝেন, পেশাদার প্রতিশ্রুতিকে সম্মান করেন এবং বোঝেন যে AI বা একই টুলস থাকলেই সেগুলো কার্যকরভাবে ব্যবহার করার জ্ঞান, বিচারবুদ্ধি ও দক্ষতা আপনাআপনি আসে না—আমি তাদের সাথে কাজ করতেই গুরুত্ব দিই।',
          cap4_tag1: 'দায়িত্ববোধ',
          cap4_tag2: 'যোগাযোগ',
          cap4_tag3: 'ধারাবাহিকতা',
          work_hist_heading: 'আমার কর্মক্ষেত্র।',
          work_hist_sub: 'বিভিন্ন প্রতিষ্ঠানের সাথে ডিজিটাল কাজ—সঠিক ডেলিভারি ও দীর্ঘমেয়াদি রক্ষণাবেক্ষণের ওপর গুরুত্ব দিয়ে।',
          role1_title: 'সিনিয়র ফ্রন্টএন্ড ডেভেলপার',
          loc_uk_sylhet: 'UK এবং Sylhet',
          role1_years: '১ বছর',
          role1_desc: 'এক বছরেরও বেশি সময় ধরে আমি Envision Analytics-এ সিনিয়র ফ্রন্টএন্ড ডেভেলপার হিসেবে বিভিন্ন ক্লায়েন্টের ওয়েবসাইট ও প্রকল্পে কাজ করছি। শুরু থেকেই লেআউট ও ফ্রন্টএন্ড কাঠামো তৈরি, ইন্টারফেস রেসপন্সিভ করা, ফাংশনালিটি যোগ করা, সমস্যা সমাধান এবং ওয়েবসাইট ডিপ্লয়মেন্টের জন্য প্রস্তুত করা আমার কাজের অংশ। প্রয়োজনে দলের মার্কেটিং কাজেও সহায়তা করি, তাই আমার ভূমিকা কেবল ডেভেলপমেন্টেই সীমাবদ্ধ নয়।',
          role2_title: 'ডেভেলপার | অ্যাথলেট | অ্যাম্বাসেডর',
          loc_uk_sylhet_2: 'UK এবং Sylhet',
          role2_years: '৩ বছর',
          role2_desc: 'আমি OYB International-এর অনলাইন উপস্থিতি পরিচালনা করি, এর ব্র্যান্ড অ্যাম্বাসেডর হিসেবে দায়িত্ব পালন করি এবং প্রতিষ্ঠানটির অফিসিয়াল ওয়েবসাইট তৈরি করেছি। OYB-এর সাথে আমার যাত্রা শুরু হয় ২০২৩ সালে এর উদ্বোধনী অনুষ্ঠানে সদস্য হিসেবে যোগদানের মাধ্যমে। সময়ের সাথে আমি একজন স্পনসরড অ্যাথলেট ও প্রতিযোগিতামূলক রেসার হয়ে উঠি, আর আমার রেসিং জীবনের শুরুর বছরগুলোতে OYB সবসময় আমার পাশে ছিল। আমাকে আরও ভালো ও সুশৃঙ্খল অ্যাথলেট হয়ে উঠতে এবং নিজের মান ক্রমাগত বাড়াতে প্রতিষ্ঠানটি বড় ভূমিকা রেখেছে। আজ OYB-এর সাথে আমার সম্পর্ক কেবল খেলাধুলাতেই সীমাবদ্ধ নয়; এটি একজন অ্যাথলেট হিসেবে আমার অভিজ্ঞতাকে ওয়েব ডেভেলপমেন্ট ও ডিজিটাল ব্যবস্থাপনার কাজের সাথে যুক্ত করেছে।',
          role3_org: 'গোপনীয়তা চুক্তিভিত্তিক',
          role3_title: 'ওয়েব ডেভেলপার ও ডিজিটাল ম্যানেজার',
          role3_years: '২ বছর',
          role3_desc: 'গোপনীয়তা চুক্তির আওতায় আমি United Kingdom-এর একটি সিকিউরিটি গ্রুপ এজেন্সির ডিজিটাল অপারেশনস ও ওয়েবসাইট ডেভেলপমেন্ট রিমোটলি পরিচালনা করি। তাদের অফিসিয়াল ওয়েবসাইট তৈরি ও ডিপ্লয়মেন্ট, অনলাইন উপস্থিতি পরিচালনা, নিয়মিত আপডেট, বাগ ফিক্স এবং সবকিছু নির্বিঘ্নে সচল রাখা আমার দায়িত্বের অন্তর্ভুক্ত। ডেভেলপমেন্টের পাশাপাশি প্রতিষ্ঠানটির অপারেশনাল ওয়ার্কফ্লো, Excel-ভিত্তিক সিস্টেম, কর্মীদের সময়সূচি, কর্মী তথ্য এবং দৈনন্দিন ডিজিটাল প্রশাসনও আমি পরিচালনা করি। প্রতিষ্ঠানটির পরিচয় ও ক্লায়েন্ট-সংক্রান্ত তথ্য গোপন রাখা হয়েছে।',
          board_title: 'আমার কাজসমূহ',
          board_desc: 'এখানকার প্রতিটি ওয়েবসাইট এমন একটি প্রক্রিয়ার প্রতিফলন, যেখানে প্রথম ডিজাইন ও কোডের প্রথম লাইন থেকে শুরু করে প্রোডাকশন, ডিপ্লয়মেন্ট এবং চলমান রক্ষণাবেক্ষণ পর্যন্ত সবকিছুই আমি সামলাই। প্রতিটি খুঁটিনাটি, প্রতিটি ফাংশন, প্রতিটি সমাধান—ইটের পর ইট গেঁথে তৈরি।',
          board_cta: 'প্রকল্প শুরু করুন',
          board_more: 'আরও ...',
          ath_eyebrow: '০৫ / স্ক্রিনের বাইরে',
          ath_title_1: 'ভেতরের',
          ath_title_2: 'অ্যাথলেট।',
          ath_p1: 'খেলাধুলা আমার জীবনের কোনো গৌণ অধ্যায় নয়। প্রতিযোগিতামূলক সাইক্লিং আমাকে শিখিয়েছে কীভাবে প্রস্তুতি নিতে হয়, অগ্রগতি পরিমাপ করতে হয় এবং চাপের মধ্যেও স্থির থাকতে হয়। Sylhet-এর স্থানীয় ইভেন্ট থেকে শুরু করে জাতীয় পর্যায়ের রেস পর্যন্ত আমি Bangladesh জুড়ে প্রতিযোগিতায় অংশ নিয়েছি।',
          ath_p2: 'আমার প্রতিযোগিতামূলক অভিজ্ঞতা মাউন্টেন বাইকিং এবং টাইম ট্রায়ালে। ফলাফলের মতোই আমি পুরো প্রক্রিয়াটিকেও সমান গুরুত্ব দিই—ভোরের শুরু, ছোট ছোট উন্নতি এবং প্রতিদিন ফিরে আসার শৃঙ্খলা।',
          ath_quote: '“সবচেয়ে সেরা হওয়াটাই মূল কথা নয়; গতকালের চেয়ে আজ নিজেকে আরও একটু ভালো করাই আসল।”',
          cadet_title_1: 'ভেতরের',
          cadet_title_2: 'ক্যাডেট।',
          cadet_p1: 'Bangladesh National Cadet Corps (BNCC)-তে ক্যাডেট হিসেবে কাজ করা আমার মধ্যে শৃঙ্খলা, নেতৃত্বগুণ এবং নাগরিক দায়িত্ববোধকে আরও দৃঢ় করেছে। সহকর্মী ক্যাডেটদের সাথে প্রশিক্ষণ আমাকে সেই স্থিরতা ও জবাবদিহিতা দিয়েছে, যা আমি প্রতিটি প্রকল্পে নিয়ে আসি।',
          cadet_p2: 'প্যারেড গ্রাউন্ডের ড্রিল থেকে শুরু করে সমন্বিত মাঠপর্যায়ের কাজ—BNCC-এর অভিজ্ঞতা আমার পরিকল্পনা করা, চাপের মধ্যে যোগাযোগ রাখা এবং প্রতিশ্রুতি পূরণের দক্ষতাকে শাণিত করেছে।',
          cadet_quote: '“শৃঙ্খলাই হলো ইচ্ছা এবং বাস্তবায়নের মাঝের সেতুবন্ধন।”',
          lab_eyebrow: '০৫.২ / ল্যাবরেটরি মেডিসিন',
          lab_title_1: 'ল্যাবে',
          lab_title_2: 'সূক্ষ্মতা।',
          lab_p1: 'Institute of Health Technology, Sylhet-এ Laboratory Medicine-এ বিশেষজ্ঞ প্যারামেডিকেল শিক্ষার্থী হিসেবে নির্ভুলতা আমার কাছে আপসহীন, আর সঠিক পদ্ধতিই ফলাফল নির্ধারণ করে।',
          lab_p2: 'আমার প্রশিক্ষণের মূল ক্ষেত্র হলো ক্লিনিক্যাল ল্যাবরেটরি বিশ্লেষণ ও ডায়াগনস্টিকস, বায়োমেডিকেল নমুনা প্রস্তুতি ও পরীক্ষা, বৈজ্ঞানিক ডকুমেন্টেশন এবং মেডিকেল নিরাপত্তা প্রোটোকল কঠোরভাবে অনুসরণ করা।',
          lab_quote: '“ল্যাবরেটরির নির্ভুলতাই প্রতিটি রোগ নির্ণয়ের নীরব ভিত্তি।”',
          contact_eyebrow: '০৬ / কথা শুরু করুন',
          contact_title_1: 'মনে কোনো',
          contact_title_2: 'পরিকল্পনা আছে?',
          contact_p: 'ওয়েব ডেভেলপমেন্ট প্রকল্প, ডিজিটাল ম্যানেজমেন্ট সংক্রান্ত আলোচনা এবং পেশাদার সহযোগিতার জন্য আমি উন্মুক্ত। আপনার কাছে স্পষ্ট কোনো পরিকল্পনা থাকুক বা কেবল একটি ধারণা নিয়ে কথা বলতে চান, আমাকে বার্তা পাঠাতে পারেন।',
          contact_cta: 'ইমেইল করুন',
          contact_email_label: 'ইমেইল',
          contact_based_label: 'অবস্থান',
          contact_working_label: 'কাজ করছি',
          contact_working_val: 'UK ও আন্তর্জাতিক ক্লায়েন্টদের সাথে',
          contact_status_label: 'বর্তমান অবস্থা',
          contact_status_val: 'নির্বাচিত প্রকল্পের জন্য উন্মুক্ত'
        },
        ja: {
          nav_contact: 'お問い合わせ',
          loader: '少々お待ちください',
          hero_kicker: '開発者 · アスリート · カデット',
          hero_explore: '制作実績を見る',
          hero_contact: '連絡する',
          hero_scroll: 'スクロール',
          hero_since: '2019年から',
          nav_about: '私について',
          nav_athletics: '競技活動',
          nav_live_works: '公開作品',
          nav_contact_link: '連絡先',
          theme_eyebrow: '外観',
          theme_title: 'ダークテーマとライトテーマのどちらにしますか？',
          theme_sub: 'ナビゲーションバーからいつでも切り替えられます。',
          theme_dark: 'ダーク',
          theme_light: 'ライト',
          access_title: 'アクセス拒否',
          access_desc: '閲覧しようとしている情報は守秘義務契約により保護されています。許可された関係者のみがアクセスできます。',
          access_auth: '認証する',
          access_cancel: 'キャンセル',
          about_title_1: '私に',
          about_title_2: 'ついて',
          about_p1: '私は臨床検査医学を並行して学びながら、デジタル運用の経験も持つウェブ開発者です。',
          about_p2: 'UKをはじめとする海外のクライアントと協働し、ウェブサイトの構築やデジタルシステムの管理、日々の業務の仕組みづくりを行っています。私のアプローチは実践的です。要件を正確に理解し、細部まで丁寧に仕上げ、機能的で美しい成果物を届けることを大切にしています。',
          about_p3: 'これまでの経験から、忍耐の価値、継続することの規律、そして前進が苦しく感じる時でも動き続ける勇気を学びました。これらの教えは、仕事の姿勢だけでなく生き方そのものを形づくっています。',
          statement_mark: 'AI革命に対する私の考え',
          statement_q1: '「誰もが同じツールを手にできる。',
          statement_q2: 'だが、それで何を作るかを知っている人は限られている',
          exp_heading: 'スキルと専門領域',
          exp_sub: 'プロフェッショナルとして、経験に基づき確実かつ丁寧に仕事を遂行します',
          cap1_title: 'ウェブ開発',
          cap1_p1: 'レスポンシブなレイアウト設計や機能開発から、デプロイ、ホスティング、継続的な保守までウェブサイトを一から構築します。サイトを公開して終わりではありません。アップデートの管理、バグ修正、技術的なトラブル対応、Google Search Console のインデックス管理、検索順位と可視性を高める SEO 施策まで一貫して担当します。従来の SEO に加え、',
          cap1_p2: ' や ',
          cap1_p3: ' にも取り組み、AI 検索エンジンや回答プラットフォームにおいてウェブサイトがより見つけやすく、理解され、関連性の高い存在になるよう最適化します。ただ作るだけでなく、機能し続け、発見され、進化し続けるサイトへと育てます。',
          cap1_tag1: '開発',
          cap1_tag2: 'ホスティング',
          cap1_tag6: '保守運用',
          cap2_title: 'データ管理とオペレーション',
          cap2_p1: 'Microsoft Excel を活用して反復作業を自動化し、情報を整理し、数式やスプレッドシート関数を用いた効率的なデータワークフローを構築しています。Excel に加え、Microsoft Word や PowerPoint など、文書作成、レポート、データ入力、事務作業に使う日常的なオフィスツールにも精通しています。定型業務をより整理され、正確で、時間のかからないものへと整えることを重視しています。',
          cap2_p2: 'UK を拠点とする警備会社で、1年間リモートの ',
          cap2_role: 'オペレーションズ・マネージャー',
          cap2_p3: ' として勤務しました。スタッフのシフト管理、人事記録の維持、業務要件の調整、重要なオフィス文書のデジタル管理などを担当し、リモート環境下での組織的な運用と記録の最新化、日々の管理業務の円滑な進行を支えました。',
          cap2_tag1: 'ソフトウェア運用',
          cap2_tag2: 'データ整理',
          cap2_tag3: '文書作成',
          cap2_tag4: 'マネジメント',
          cap3_title: '臨床検査技術',
          cap3_p1: '現在、2025〜26年度の課程として国立の医療技術教育機関である Institute of Health Technology にて Diploma in Laboratory Medicine を履修しており、検査科学、診断手順、そして現代医療における医療技術の役割について基礎を築いています。',
          cap3_tag1: '臨床検査医学',
          cap3_tag2: '臨床検査技術',
          cap3_tag3: '検査科学',
          cap4_title: '仕事への姿勢',
          cap4_p1: '私は単にタスクを消化して完了とするのではなく、機能性、信頼性、そして長期的な価値のために働きます。物事を適切に仕上げるためなら、もう一歩踏み込み、プレッシャーを引き受け、困難を乗り越える覚悟があります。一度引き受けたプロジェクトは、細部から最終結果に至るまで自分の責任として向き合います。早く終わらせるために手を抜いたり基準を下げたりすることはしません。良い仕事の背後にある努力を理解し、プロとしての誠実さを尊重し、AI や同じツールを持っていても、それを効果的に使いこなす知識・判断力・能力が自動的に備わるわけではないと理解している方々と仕事をすることを大切にしています。',
          cap4_tag1: '当事者意識',
          cap4_tag2: 'コミュニケーション',
          cap4_tag3: '一貫性',
          work_hist_heading: 'これまでの経歴',
          work_hist_sub: '確実な納品と長期的な運用保守を重視した、各組織でのデジタル業務。',
          role1_title: 'シニアフロントエンド開発者',
          loc_uk_sylhet: 'UK・Sylhet',
          role1_years: '1年',
          role1_desc: '1年以上にわたり Envision Analytics のシニアフロントエンド開発者として、さまざまなクライアントのウェブサイトやプロジェクトに携わっています。レイアウトやフロントエンド構造のゼロからの構築、レスポンシブ対応、機能実装、不具合修正、デプロイ準備などを担当しています。必要に応じてチームのマーケティング業務も支援しており、役割は開発だけにとどまりません。',
          role2_title: '開発者 | アスリート | アンバサダー',
          loc_uk_sylhet_2: 'UK・Sylhet',
          role2_years: '3年',
          role2_desc: 'OYB International のオンラインプレゼンスを管理し、ブランドアンバサダーを務めるとともに、同団体の公式ウェブサイトを開発しました。OYB との歩みは2023年の開会式にメンバーとして参加したことから始まりました。やがてスポンサー付きアスリートおよび競技レーサーとなり、レースキャリアの初期を通じて OYB が常に支えてくれました。より優れた、規律あるアスリートへと成長し、自身の基準を高め続ける上で同団体は大きな原動力となりました。現在、OYB との関係はスポーツの枠を超え、アスリートとしての経験とウェブ開発・デジタル管理の仕事を結びつけています。',
          role3_org: '守秘義務契約に基づく業務',
          role3_title: 'ウェブ開発者 & デジタルマネージャー',
          role3_years: '2年',
          role3_desc: '守秘義務契約のもと、United Kingdom の警備グループ企業のデジタル運用とウェブサイト開発をリモートで統括しています。公式ウェブサイトの構築・デプロイ、オンラインプレゼンスの管理、アップデート対応、バグ修正、安定稼働の維持などを担当しています。開発に加え、業務ワークフロー、Excel ベースのシステム、スタッフのスケジュール管理、人事記録、日々のデジタル管理業務も行っています。企業名およびクライアント固有の詳細は非公開としています。',
          board_title: '制作実績',
          board_desc: 'ここにあるすべてのウェブサイトは、最初のデザインとコードの一行から、本番環境への構築、デプロイ、そして継続的なメンテナンスまで私が手がけるプロセスを映し出しています。細部のひとつひとつ、すべての機能、すべての修正を、レンガを一つずつ積み上げるように作り上げています。',
          board_cta: 'プロジェクトを始める',
          board_more: 'その他 ...',
          ath_eyebrow: '05 / スクリーンの向こう側',
          ath_title_1: '内なる',
          ath_title_2: 'アスリート。',
          ath_p1: 'スポーツは単なる余談ではありません。競技サイクリングを通じて、準備の仕方、進歩の測り方、そしてプレッシャーの中で冷静さを保つ力を学びました。Sylhet の地域大会から全国レベルのレースまで、Bangladesh 各地で走ってきました。',
          ath_p2: '競技の主戦場はマウンテンバイクとタイムトライアルです。結果と同じくらい、早朝のスタート、小さな積み重ね、そして再び挑み続ける規律といったプロセスを大切にしています。',
          ath_quote: '「最高であることではなく、昨日の自分より優れていることが大切なのです。」',
          cadet_title_1: '内なる',
          cadet_title_2: 'カデット。',
          cadet_p1: 'Bangladesh National Cadet Corps (BNCC) でのカデットとしての活動は、規律、リーダーシップ、そして市民としての責任感をより強固なものにしました。仲間のカデットと共に訓練を重ねることで、あらゆるプロジェクトに活かせる冷静さと責任感が培われました。',
          cadet_p2: 'パレードグラウンドでの訓練から連携したフィールドワークまで、BNCC での経験は計画力、プレッシャー下でのコミュニケーション力、そして約束をやり抜く力を磨いてくれました。',
          cadet_quote: '「規律とは、意図と実行を結ぶ架け橋である。」',
          lab_eyebrow: '05.2 / 臨床検査医学',
          lab_title_1: 'ラボにおける',
          lab_title_2: '精密さ。',
          lab_p1: 'Institute of Health Technology, Sylhet で Laboratory Medicine を専攻するパラメディカル学生として、正確さは妥協できないものであり、適切な手法が結果を決定づけます。',
          lab_p2: '私の学びは、臨床検査分析と診断、生体試料の調製と検査、科学的記録の作成、そして医療安全プロトコルの厳格な遵守を中心としています。',
          lab_quote: '「検査室での正確さは、あらゆる診断を支える静かな土台である。」',
          contact_eyebrow: '06 / お問い合わせ',
          contact_title_1: '何かお考えのことが',
          contact_title_2: 'ありますか？',
          contact_p: '開発プロジェクト、デジタル管理のご相談、プロフェッショナルな協働を随時受け付けています。明確な要件がある場合も、アイデアを話し合いたいだけの場合も、ぜひメッセージをお送りください。',
          contact_cta: 'メールを送る',
          contact_email_label: 'メール',
          contact_based_label: '拠点',
          contact_working_label: '対象',
          contact_working_val: 'UK および海外クライアント',
          contact_status_label: '現在の状況',
          contact_status_val: '厳選したプロジェクトを受付中'
        },
        ru: {
          nav_contact: 'Связаться',
          loader: 'Пожалуйста, подождите',
          hero_kicker: 'Разработчик · Спортсмен · Кадет',
          hero_explore: 'Смотреть работы',
          hero_contact: 'Написать мне',
          hero_scroll: 'Листайте',
          hero_since: 'С 2019 года',
          nav_about: 'Обо мне',
          nav_athletics: 'Спорт',
          nav_live_works: 'Проекты',
          nav_contact_link: 'Контакты',
          theme_eyebrow: 'Оформление',
          theme_title: 'Какую тему вы предпочитаете: тёмную или светлую?',
          theme_sub: 'Вы можете переключить её в любой момент в панели навигации.',
          theme_dark: 'Тёмная',
          theme_light: 'Светлая',
          access_title: 'ДОСТУП ЗАПРЕЩЁН',
          access_desc: 'Информация, к которой вы пытаетесь получить доступ, защищена соглашением о конфиденциальности. Доступ разрешён только уполномоченным лицам.',
          access_auth: 'Подтвердить',
          access_cancel: 'Отмена',
          about_title_1: 'О',
          about_title_2: 'себе',
          about_p1: 'Я веб-разработчик с параллельной академической подготовкой в области лабораторной медицины и опытом в управлении цифровыми операциями.',
          about_p2: 'Я работаю с клиентами из UK и других стран, создавая веб-сайты, управляя цифровыми системами и выстраивая порядок в повседневных процессах. Мой подход практичен: точно понять задачу, проработать детали и создать продукт, который надёжно работает и достойно выглядит.',
          about_p3: 'Каждый опыт научил меня ценить терпение, дисциплину постоянства и смелость двигаться дальше, даже когда прогресс даётся нелегко. Эти принципы определяют не только мою работу, но и взгляд на жизнь.',
          statement_mark: 'МОЙ ВЗГЛЯД НА РЕВОЛЮЦИЮ ИИ',
          statement_q1: '«Доступ к одним и тем же инструментам может быть у каждого. ',
          statement_q2: 'Но не каждый знает, что с ними создать',
          exp_heading: 'Мои навыки и компетенции',
          exp_sub: 'Я выполняю задачи так, как должно — профессионально и со знанием дела',
          cap1_title: 'Веб-разработка',
          cap1_p1: 'Создание веб-сайтов с нуля: от проектирования адаптивных макетов и разработки функционала до развёртывания, хостинга и постоянной поддержки. Моя работа не заканчивается в момент запуска сайта. Я управляю обновлениями, устраняю ошибки, решаю технические задачи, настраиваю индексацию в Google Search Console и внедряю стратегии SEO для повышения видимости и позиций в поиске. Помимо классического SEO, я также работаю с ',
          cap1_p2: ' и ',
          cap1_p3: ', делая сайты более заметными, понятными и релевантными для поисковых систем и платформ ответов на базе ИИ. Я не просто создаю сайты — я беру на себя ответственность за их работоспособность, видимость и развитие.',
          cap1_tag1: 'Разработка',
          cap1_tag2: 'Хостинг',
          cap1_tag6: 'Поддержка',
          cap2_title: 'Управление данными и операциями',
          cap2_p1: 'Я использую Microsoft Excel для автоматизации рутинных задач, систематизации информации и создания эффективных рабочих процессов с формулами и функциями таблиц. Помимо Excel, я уверенно работаю с повседневными офисными инструментами, включая Microsoft Word, PowerPoint и другие программы для документооборота, отчётности, ввода данных и административных задач. Моя цель — сделать регулярные процессы более организованными, точными и менее затратными по времени.',
          cap2_p2: 'Я проработал год удалённо в должности ',
          cap2_role: 'операционного менеджера',
          cap2_p3: ' в охранном агентстве в UK. В мои обязанности входило управление графиками сотрудников, ведение кадровых записей, координация операционных потребностей и цифровое ведение ключевой офисной документации. Эта роль требовала поддержания порядка в удалённых процессах, своевременного обновления данных и бесперебойной работы повседневного администрирования.',
          cap2_tag1: 'Работа с ПО',
          cap2_tag2: 'Организация данных',
          cap2_tag3: 'Документация',
          cap2_tag4: 'Управление',
          cap3_title: 'Медицинские технологии',
          cap3_p1: 'В настоящее время я обучаюсь по программе Diploma in Laboratory Medicine в государственном медицинском технологическом институте Institute of Health Technology в рамках учебного набора 2025–26 годов, где закладываю фундамент в области лабораторных наук, диагностических процедур и роли медицинских технологий в современном здравоохранении.',
          cap3_tag1: 'Лабораторная медицина',
          cap3_tag2: 'Лабораторные технологии',
          cap3_tag3: 'Лабораторная наука',
          cap4_title: 'Трудовая этика',
          cap4_p1: 'Я работаю ради функциональности, надёжности и долгосрочной ценности, а не просто чтобы отметить задачу выполненной. Я готов прикладывать дополнительные усилия, выдерживать нагрузку и преодолевать трудности, чтобы довести дело до должного результата. Взяв на себя ответственность за проект, я отношусь к его итогу как к личной ответственности — от мельчайших деталей до финального результата. Я не верю в упрощения в ущерб качеству ради скорости. Я ценю сотрудничество с людьми, которые понимают цену качественной работы, уважают профессиональную преданность делу и осознают, что наличие доступа к ИИ или тем же инструментам ещё не означает наличия знаний, опыта и умения применять их эффективно.',
          cap4_tag1: 'Ответственность',
          cap4_tag2: 'Коммуникация',
          cap4_tag3: 'Постоянство',
          work_hist_heading: 'Опыт работы.',
          work_hist_sub: 'Цифровые проекты в различных организациях с акцентом на результат и долгосрочную поддержку.',
          role1_title: 'Старший фронтенд-разработчик',
          loc_uk_sylhet: 'UK и Sylhet',
          role1_years: '1 год',
          role1_desc: 'Более года я работаю в Envision Analytics на позиции старшего фронтенд-разработчика, участвуя в создании различных клиентских сайтов и проектов. В мои задачи входит вёрстка и построение фронтенд-архитектуры с нуля, адаптация интерфейсов, добавление функционала, исправление ошибок и подготовка сайтов к запуску. При необходимости я также помогаю команде с маркетинговыми задачами, поэтому моя роль выходит за рамки одной лишь разработки.',
          role2_title: 'Разработчик | Спортсмен | Амбассадор',
          loc_uk_sylhet_2: 'UK и Sylhet',
          role2_years: '3 года',
          role2_desc: 'Я управляю онлайн-присутствием OYB International, являюсь бренд-амбассадором организации и разработал её официальный веб-сайт. Мой путь с OYB начался на церемонии открытия в 2023 году, когда я присоединился в качестве участника. Со временем я стал спонсируемым спортсменом и выступающим гонщиком, а OYB поддерживала меня на протяжении первых лет моей спортивной карьеры. Организация сыграла важную роль в моём становлении как более сильного и дисциплинированного атлета и вдохновляла постоянно повышать планку. Сегодня моё сотрудничество с OYB выходит за пределы спорта, объединяя опыт спортсмена с работой в веб-разработке и цифровом управлении.',
          role3_org: 'По соглашению о конфиденциальности',
          role3_title: 'Веб-разработчик и цифровой менеджер',
          role3_years: '2 года',
          role3_desc: 'Я удалённо управляю цифровыми операциями и разработкой веб-сайта для группы охранных компаний в United Kingdom в рамках соглашения о конфиденциальности. В мои обязанности входит создание и запуск официального сайта, управление онлайн-присутствием, выпуск обновлений, устранение ошибок и поддержание стабильной работы. Помимо разработки, я также курирую рабочие процессы, системы на базе Excel, планирование графиков персонала, кадровый учёт и повседневное цифровое администрирование. Название компании и детали клиентов остаются конфиденциальными.',
          board_title: 'Мои проекты',
          board_desc: 'Каждый сайт здесь отражает процесс, который я веду от первого макета и строчки кода до продакшена, деплоя и дальнейшей поддержки. Каждая деталь, каждая функция, каждое исправление — выстроено кирпичик за кирпичиком.',
          board_cta: 'Начать проект',
          board_more: 'ещё ...',
          ath_eyebrow: '05 / За пределами экрана',
          ath_title_1: 'Спортсмен',
          ath_title_2: 'внутри.',
          ath_p1: 'Спорт — это не второстепенная деталь. Соревновательный велоспорт научил меня готовиться, оценивать прогресс и сохранять хладнокровие под давлением. Я выступал на соревнованиях по всей Bangladesh — от местных стартов в Sylhet до национальных гонок.',
          ath_p2: 'Моя специализация — маунтинбайк и гонки с раздельным стартом. Я ценю сам процесс не меньше результата: ранние подъёмы, небольшие шаги вперёд и дисциплину возвращаться на тренировку снова и снова.',
          ath_quote: '«Дело не в том, чтобы быть лучшим. Дело в том, чтобы стать лучше, чем ты был вчера.»',
          cadet_title_1: 'Кадет',
          cadet_title_2: 'внутри.',
          cadet_p1: 'Служба кадетом в Bangladesh National Cadet Corps (BNCC) укрепила во мне дисциплину, лидерские качества и гражданскую ответственность. Совместные тренировки с другими кадетами выработали выдержку и ответственность, которые я переношу в каждый проект.',
          cadet_p2: 'От строевой подготовки на плацу до слаженной полевой работы — опыт в BNCC отточил умение планировать, общаться в напряжённых условиях и доводить взятые обязательства до конца.',
          cadet_quote: '«Дисциплина — это мост между намерением и исполнением.»',
          lab_eyebrow: '05.2 / Лабораторная медицина',
          lab_title_1: 'Точность в',
          lab_title_2: 'лаборатории.',
          lab_p1: 'Как студенту-парамедику, специализирующемуся на Laboratory Medicine в Institute of Health Technology, Sylhet, точность для меня не подлежит компромиссу, а методология определяет результат.',
          lab_p2: 'Моё обучение сосредоточено на клиническом лабораторном анализе и диагностике, подготовке и исследовании биомедицинских образцов, научной документации и строгом соблюдении протоколов медицинской безопасности.',
          lab_quote: '«Точность в лаборатории — тихая основа каждого диагноза.»',
          contact_eyebrow: '06 / Начать разговор',
          contact_title_1: 'Есть идея',
          contact_title_2: 'или проект?',
          contact_p: 'Я открыт для проектов по разработке, запросов по цифровому управлению и профессионального сотрудничества. Если у вас есть готовое задание или вы просто хотите обсудить идею — напишите мне.',
          contact_cta: 'Написать письмо',
          contact_email_label: 'Эл. почта',
          contact_based_label: 'Локация',
          contact_working_label: 'Сотрудничество',
          contact_working_val: 'Клиенты из UK и других стран',
          contact_status_label: 'Статус',
          contact_status_val: 'Открыт для избранных проектов'
        },
        hi: {
          nav_contact: 'बात करें',
          loader: 'कृपया प्रतीक्षा करें',
          hero_kicker: 'डेवलपर · एथलीट · कैडेट',
          hero_explore: 'मेरे कार्य देखें',
          hero_contact: 'संपर्क करें',
          hero_scroll: 'स्क्रॉल करें',
          hero_since: '2019 से',
          nav_about: 'मेरे बारे में',
          nav_athletics: 'एथलेटिक्स',
          nav_live_works: 'लाइव कार्य',
          nav_contact_link: 'संपर्क',
          theme_eyebrow: 'रूप-रंग',
          theme_title: 'क्या आप डार्क या लाइट थीम पसंद करेंगे?',
          theme_sub: 'आप नेविगेशन बार से इसे कभी भी बदल सकते हैं।',
          theme_dark: 'डार्क',
          theme_light: 'लाइट',
          access_title: 'प्रवेश निषिद्ध',
          access_desc: 'आप जिस जानकारी तक पहुँचने का प्रयास कर रहे हैं वह गोपनीयता समझौते के तहत सुरक्षित है। केवल अधिकृत व्यक्तियों को ही प्रवेश की अनुमति है।',
          access_auth: 'सत्यापित करें',
          access_cancel: 'रद्द करें',
          about_title_1: 'मेरे',
          about_title_2: 'बारे में',
          about_p1: 'मैं एक वेब डेवलपर हूँ, जिसके पास Laboratory Medicine में समानांतर शैक्षणिक पृष्ठभूमि के साथ-साथ डिजिटल संचालन का अनुभव भी है।',
          about_p2: 'मैं UK और उसके बाहर के क्लाइंट्स के साथ काम करता हूँ—वेबसाइट तैयार करना, डिजिटल सिस्टम का प्रबंधन करना और दैनिक कार्यों में व्यवस्था लाना मेरा कार्य है। मेरा दृष्टिकोण व्यावहारिक है: आवश्यकता को समझना, बारीकियों को सही रखना और ऐसा परिणाम देना जो उपयोगी भी हो और आकर्षक भी।',
          about_p3: 'हर अनुभव ने मुझे धैर्य का महत्व, निरंतरता का अनुशासन और प्रगति कठिन लगने पर भी आगे बढ़ते रहने का साहस सिखाया है। ये सीख केवल मेरे काम करने के तरीके को ही नहीं, बल्कि जीवन के प्रति मेरे दृष्टिकोण को भी आकार देती हैं।',
          statement_mark: 'AI क्रांति पर मेरा दृष्टिकोण',
          statement_q1: '"एक जैसे टूल्स हर किसी के पास हो सकते हैं। ',
          statement_q2: 'लेकिन हर कोई यह नहीं जानता कि उनसे क्या बनाना है',
          exp_heading: 'मेरे कौशल और क्षमताएँ क्या हैं?',
          exp_sub: 'मैं हर काम को पेशेवर और अनुभवी तरीके से, जैसा होना चाहिए वैसे ही पूरा करता हूँ',
          cap1_title: 'वेब डेवलपमेंट',
          cap1_p1: 'रिस्पॉन्सिव लेआउट डिज़ाइन और फ़ंक्शनैलिटी विकसित करने से लेकर डिप्लॉयमेंट, होस्टिंग और निरंतर रखरखाव तक—मैं शुरुआत से पूरी वेबसाइट बनाता हूँ। वेबसाइट लाइव होने पर मेरा काम समाप्त नहीं होता। मैं अपडेट्स का प्रबंधन करता हूँ, बग्स ठीक करता हूँ, तकनीकी समस्याएँ हल करता हूँ, Google Search Console इंडेक्सिंग संभालता हूँ और सर्च विज़िबिलिटी व रैंकिंग बेहतर बनाने के लिए SEO रणनीतियाँ लागू करता हूँ। पारंपरिक SEO के साथ-साथ मैं ',
          cap1_p2: ' और ',
          cap1_p3: ' पर भी काम करता हूँ, ताकि AI-आधारित सर्च इंजन और उत्तर प्लेटफ़ॉर्म पर वेबसाइटें अधिक खोजने योग्य, समझने योग्य और प्रासंगिक बन सकें। मैं केवल वेबसाइट बनाता नहीं हूँ; उन्हें क्रियाशील, दृश्यमान और समय के साथ विकसित रखने की ज़िम्मेदारी भी लेता हूँ।',
          cap1_tag1: 'डेवलपमेंट',
          cap1_tag2: 'होस्टिंग',
          cap1_tag6: 'रखरखाव',
          cap2_title: 'डेटा प्रबंधन और संचालन',
          cap2_p1: 'दोहराए जाने वाले कार्यों को स्वचालित करने, जानकारी व्यवस्थित करने और फ़ॉर्मूला व स्प्रेडशीट फ़ंक्शंस के माध्यम से कुशल डेटा वर्कफ़्लो बनाने के लिए मैं Microsoft Excel का उपयोग करता हूँ। Excel के साथ-साथ मैं दस्तावेज़ीकरण, रिपोर्टिंग, डेटा एंट्री और प्रशासनिक कार्यों के लिए Microsoft Word, PowerPoint और अन्य दैनिक ऑफिस उत्पादकता टूल्स में भी सहज हूँ। मेरा ध्यान नियमित कार्यों को अधिक व्यवस्थित, सटीक और कम समय लेने वाला बनाने पर रहता है।',
          cap2_p2: 'मैंने UK स्थित एक सुरक्षा एजेंसी के लिए एक वर्ष तक रिमोट रूप से ',
          cap2_role: 'ऑपरेशंस मैनेजर',
          cap2_p3: ' के रूप में कार्य किया। मेरी ज़िम्मेदारियों में स्टाफ शेड्यूल प्रबंधित करना, कार्मिक रिकॉर्ड बनाए रखना, संचालन संबंधी आवश्यकताओं का समन्वय करना और महत्वपूर्ण कार्यालय दस्तावेज़ों का डिजिटल रिकॉर्ड रखना शामिल था। इस भूमिका में रिमोट संचालन में व्यवस्था बनाए रखना, रिकॉर्ड अद्यतन रखना और दैनिक प्रशासनिक प्रक्रियाओं को सुचारू रूप से चलाना शामिल था।',
          cap2_tag1: 'सॉफ़्टवेयर संचालन',
          cap2_tag2: 'डेटा संगठन',
          cap2_tag3: 'दस्तावेज़ीकरण',
          cap2_tag4: 'प्रबंधन',
          cap3_title: 'मेडिकल टेक्नोलॉजी',
          cap3_p1: 'वर्तमान में 2025-26 शैक्षणिक सत्र के अंतर्गत सरकारी मेडिकल टेक्नोलॉजी संस्थान Institute of Health Technology में Diploma in Laboratory Medicine की पढ़ाई कर रहा हूँ, जहाँ मैं प्रयोगशाला विज्ञान, निदान प्रक्रियाओं और आधुनिक स्वास्थ्य सेवा में मेडिकल टेक्नोलॉजी की भूमिका की मजबूत नींव तैयार कर रहा हूँ।',
          cap3_tag1: 'लैबोरेटरी मेडिसिन',
          cap3_tag2: 'लैबोरेटरी टेक्नोलॉजी',
          cap3_tag3: 'लैबोरेटरी साइंस',
          cap4_title: 'कार्य नीति',
          cap4_p1: 'मैं केवल कार्यों की सूची पूरी करने के लिए नहीं, बल्कि कार्यक्षमता, विश्वसनीयता और दीर्घकालिक मूल्य के लिए काम करता हूँ। किसी काम को सही ढंग से पूरा करने के लिए मैं अतिरिक्त प्रयास करने, दबाव संभालने और चुनौतियों से जूझने के लिए तैयार रहता हूँ। एक बार किसी प्रोजेक्ट की ज़िम्मेदारी लेने के बाद, सबसे छोटी बारीकियों से लेकर अंतिम परिणाम तक मैं उसके नतीजे को अपनी ज़िम्मेदारी मानता हूँ। मैं सिर्फ़ जल्दी खत्म करने के लिए शॉर्टकट लेने या गुणवत्ता से समझौता करने में विश्वास नहीं रखता। मैं उन लोगों के साथ काम करने को महत्व देता हूँ जो अच्छे काम के पीछे की मेहनत को समझते हैं, पेशेवर प्रतिबद्धता का सम्मान करते हैं और यह जानते हैं कि AI या समान टूल्स तक पहुँच होने का मतलब यह नहीं है कि उन्हें प्रभावी ढंग से उपयोग करने का ज्ञान, विवेक और क्षमता भी अपने आप आ जाती है।',
          cap4_tag1: 'स्वामित्व',
          cap4_tag2: 'संचार',
          cap4_tag3: 'निरंतरता',
          work_hist_heading: 'मैंने कहाँ काम किया है।',
          work_hist_sub: 'विभिन्न संगठनों में डिजिटल कार्य, डिलीवरी और दीर्घकालिक रखरखाव पर विशेष ध्यान के साथ।',
          role1_title: 'सीनियर फ्रंटएंड डेवलपर',
          loc_uk_sylhet: 'UK और Sylhet',
          role1_years: '1 वर्ष',
          role1_desc: 'मैं एक वर्ष से अधिक समय से Envision Analytics में सीनियर फ्रंटएंड डेवलपर के रूप में विभिन्न क्लाइंट वेबसाइटों और प्रोजेक्ट्स पर काम कर रहा हूँ। मेरे काम में शुरुआत से लेआउट और फ्रंटएंड संरचना तैयार करना, इंटरफ़ेस को रिस्पॉन्सिव बनाना, फ़ंक्शनैलिटी जोड़ना, समस्याएँ ठीक करना और वेबसाइटों को डिप्लॉयमेंट के लिए तैयार करना शामिल है। आवश्यकता पड़ने पर मैं टीम के मार्केटिंग कार्यों में भी मदद करता हूँ, इसलिए मेरी भूमिका केवल डेवलपमेंट तक सीमित नहीं है।',
          role2_title: 'डेवलपर | एथलीट | एंबेसडर',
          loc_uk_sylhet_2: 'UK और Sylhet',
          role2_years: '3 वर्ष',
          role2_desc: 'मैं OYB International की ऑनलाइन उपस्थिति का प्रबंधन करता हूँ, इसके ब्रांड एंबेसडर के रूप में कार्य करता हूँ और मैंने इस संगठन की आधिकारिक वेबसाइट विकसित की है। OYB के साथ मेरा सफ़र 2023 में इसके उद्घाटन समारोह में एक सदस्य के रूप में जुड़ने से शुरू हुआ। समय के साथ मैं एक प्रायोजित एथलीट और प्रतिस्पर्धी रेसर बना, और मेरे रेसिंग सफ़र के शुरुआती वर्षों में OYB हमेशा मेरे साथ खड़ा रहा। मुझे एक बेहतर और अधिक अनुशासित एथलीट बनने तथा अपने मानकों को लगातार ऊँचा रखने के लिए प्रेरित करने में इस संगठन ने बड़ी भूमिका निभाई। आज OYB के साथ मेरा जुड़ाव खेल से आगे बढ़कर, एक एथलीट के रूप में मेरे अनुभव को वेब डेवलपमेंट और डिजिटल प्रबंधन के मेरे काम से जोड़ता है।',
          role3_org: 'गोपनीयता समझौते पर आधारित',
          role3_title: 'वेब डेवलपर और डिजिटल मैनेजर',
          role3_years: '2 वर्ष',
          role3_desc: 'मैं गोपनीयता समझौते के तहत United Kingdom की एक सुरक्षा समूह एजेंसी के डिजिटल संचालन और वेबसाइट डेवलपमेंट का रिमोट प्रबंधन करता हूँ। मेरी ज़िम्मेदारियों में उनकी आधिकारिक वेबसाइट बनाना और डिप्लॉय करना, ऑनलाइन उपस्थिति संभालना, अपडेट्स करना, बग्स ठीक करना और सब कुछ सुचारू रूप से चलाना शामिल है। डेवलपमेंट के अलावा मैं संगठन के लिए ऑपरेशनल वर्कफ़्लो, Excel-आधारित सिस्टम, स्टाफ शेड्यूलिंग, कार्मिक रिकॉर्ड और दैनिक डिजिटल प्रशासन भी संभालता हूँ। कंपनी की पहचान और क्लाइंट-विशिष्ट विवरण गोपनीय रखे गए हैं।',
          board_title: 'मेरी कृतियाँ',
          board_desc: 'यहाँ की हर वेबसाइट उस प्रक्रिया को दर्शाती है जिसे मैं पहले डिज़ाइन और कोड की पहली पंक्ति से लेकर प्रोडक्शन, डिप्लॉयमेंट और निरंतर रखरखाव तक स्वयं संभालता हूँ। हर बारीकी, हर फ़ंक्शन, हर सुधार—ईंट-दर-ईंट गढ़ा गया है।',
          board_cta: 'प्रोजेक्ट शुरू करें',
          board_more: 'और ...',
          ath_eyebrow: '05 / स्क्रीन से परे',
          ath_title_1: 'भीतर का',
          ath_title_2: 'एथलीट।',
          ath_p1: 'खेल मेरे लिए कोई मामूली बात नहीं है। प्रतिस्पर्धी साइक्लिंग ने मुझे तैयारी करना, प्रगति को मापना और दबाव में शांत रहना सिखाया। मैंने Sylhet के स्थानीय आयोजनों से लेकर राष्ट्रीय स्तर की प्रतियोगिताओं तक पूरे Bangladesh में रेस की है।',
          ath_p2: 'मेरी प्रतिस्पर्धी पृष्ठभूमि माउंटेन बाइकिंग और टाइम ट्रायल्स में है। मैं परिणाम जितना ही प्रक्रिया को भी महत्व देता हूँ: सुबह की शुरुआती प्रैक्टिस, छोटे-छोटे सुधार और हर दिन लौटने का अनुशासन।',
          ath_quote: '“बात सर्वश्रेष्ठ होने की नहीं है। बात कल से बेहतर होने की है।”',
          cadet_title_1: 'भीतर का',
          cadet_title_2: 'कैडेट।',
          cadet_p1: 'Bangladesh National Cadet Corps (BNCC) में कैडेट के रूप में सेवा करने से अनुशासन, नेतृत्व और नागरिक ज़िम्मेदारी की भावना मजबूत हुई। साथी कैडेट्स के साथ प्रशिक्षण ने वह संयम और जवाबदेही विकसित की, जिसे मैं हर प्रोजेक्ट में साथ लेकर चलता हूँ।',
          cadet_p2: 'परेड-ग्राउंड ड्रिल से लेकर समन्वित फ़ील्डवर्क तक, BNCC के अनुभव ने मेरी योजना बनाने, दबाव में संवाद करने और प्रतिबद्धताओं को पूरा करने की क्षमता को निखारा।',
          cadet_quote: '“अनुशासन इरादे और क्रियान्वयन के बीच का सेतु है।”',
          lab_eyebrow: '05.2 / लैबोरेटरी मेडिसिन',
          lab_title_1: 'लैब में',
          lab_title_2: 'सटीकता।',
          lab_p1: 'Institute of Health Technology, Sylhet में Laboratory Medicine में विशेषज्ञता प्राप्त पैरामेडिकल छात्र के रूप में, मेरे लिए सटीकता से कोई समझौता नहीं है और कार्यपद्धति ही परिणाम तय करती है।',
          lab_p2: 'मेरा प्रशिक्षण क्लिनिकल प्रयोगशाला विश्लेषण और निदान, बायोमेडिकल नमूना तैयार करने व परीक्षण, वैज्ञानिक दस्तावेज़ीकरण और चिकित्सा सुरक्षा प्रोटोकॉल के कड़े पालन पर केंद्रित है।',
          lab_quote: '“प्रयोगशाला में सटीकता हर निदान की शांत नींव होती है।”',
          contact_eyebrow: '06 / बातचीत शुरू करें',
          contact_title_1: 'मन में कोई',
          contact_title_2: 'विचार है?',
          contact_p: 'मैं डेवलपमेंट प्रोजेक्ट्स, डिजिटल प्रबंधन संबंधी पूछताछ और पेशेवर सहयोग के लिए उपलब्ध हूँ। यदि आपके पास स्पष्ट योजना है या आप केवल किसी विचार पर चर्चा करना चाहते हैं, तो मुझे संदेश भेजें।',
          contact_cta: 'ईमेल करें',
          contact_email_label: 'ईमेल',
          contact_based_label: 'स्थान',
          contact_working_label: 'कार्य क्षेत्र',
          contact_working_val: 'UK और अंतरराष्ट्रीय क्लाइंट्स',
          contact_status_label: 'वर्तमान स्थिति',
          contact_status_val: 'चुनिंदा प्रोजेक्ट्स के लिए उपलब्ध'
        },
        ur: {
          nav_contact: 'بات کریں',
          loader: 'براہ کرم انتظار کریں',
          hero_kicker: 'ڈویلپر · ایتھلیٹ · کیڈٹ',
          hero_explore: 'میرا کام دیکھیں',
          hero_contact: 'رابطہ کریں',
          hero_scroll: 'اسکرول کریں',
          hero_since: '2019 سے',
          nav_about: 'میرے بارے میں',
          nav_athletics: 'ایتھلیٹکس',
          nav_live_works: 'لائیو کام',
          nav_contact_link: 'رابطہ',
          theme_eyebrow: 'ظاہری شکل',
          theme_title: 'کیا آپ ڈارک یا لائٹ تھیم پسند کریں گے؟',
          theme_sub: 'آپ نیویگیشن بار سے کسی بھی وقت اسے تبدیل کر سکتے ہیں۔',
          theme_dark: 'ڈارک',
          theme_light: 'لائٹ',
          access_title: 'رسائی ممنوع ہے',
          access_desc: 'آپ جس معلومات تک رسائی حاصل کرنے کی کوشش کر رہے ہیں وہ رازداری کے معاہدے کے تحت محفوظ ہے۔ رسائی صرف مجاز افراد تک محدود ہے۔',
          access_auth: 'تصدیق کریں',
          access_cancel: 'منسوخ کریں',
          about_title_1: 'میرے',
          about_title_2: 'بارے میں',
          about_p1: 'میں ایک ویب ڈویلپر ہوں جس کے پاس Laboratory Medicine میں متوازی تعلیمی پس منظر کے ساتھ ساتھ ڈیجیٹل آپریشنز کا تجربہ بھی ہے۔',
          about_p2: 'میں UK اور اس سے باہر کے کلائنٹس کے ساتھ کام کرتا ہوں—ویب سائٹس بنانا، ڈیجیٹل سسٹمز کا انتظام کرنا اور روزمرہ کے کاموں میں ترتیب لانا میری ذمہ داری ہے۔ میرا اندازِ کار عملی ہے: تقاضوں کو سمجھنا، باریکیوں کو درست رکھنا اور ایسی چیز تیار کرنا جو مؤثر بھی ہو اور خوبصورت بھی۔',
          about_p3: 'ہر تجربے نے مجھے صبر کی قدر، تسلسل کا نظم و ضبط اور جب پیش رفت مشکل محسوس ہو تب بھی آگے بڑھتے رہنے کا حوصلہ سکھایا ہے۔ یہ اسباق نہ صرف میرے کام کرنے کے طریقے بلکہ زندگی کے بارے میں میرے نقطۂ نظر کو بھی تشکیل دیتے ہیں۔',
          statement_mark: 'AI انقلاب پر میری رائے',
          statement_q1: '"ایک جیسے ٹولز تک ہر کسی کی رسائی ہو سکتی ہے۔ ',
          statement_q2: 'مگر ہر کوئی یہ نہیں جانتا کہ ان سے کیا بنانا ہے',
          exp_heading: 'میری مہارتیں اور صلاحیتیں کیا ہیں؟',
          exp_sub: 'میں کام کو پیشہ ورانہ اور تجربہ کار انداز میں ویسے ہی مکمل کرتا ہوں جیسا ہونا چاہیے',
          cap1_title: 'ویب ڈویلپمنٹ',
          cap1_p1: 'ریسپانسیو لے آؤٹ ڈیزائن اور فنکشنلٹی کی تیاری سے لے کر ڈپلائمنٹ، ہوسٹنگ اور مسلسل دیکھ بھال تک—میں بنیاد سے مکمل ویب سائٹس بناتا ہوں۔ ویب سائٹ لائیو ہونے پر میرا کام ختم نہیں ہوتا۔ میں اپ ڈیٹس کا انتظام کرتا ہوں، بگز دور کرتا ہوں، تکنیکی مسائل حل کرتا ہوں، Google Search Console انڈیکسنگ سنبھالتا ہوں اور سرچ وزیبلٹی و رینکنگ بہتر بنانے کے لیے SEO حکمتِ عملیاں نافذ کرتا ہوں۔ روایتی SEO کے علاوہ میں ',
          cap1_p2: ' اور ',
          cap1_p3: ' پر بھی کام کرتا ہوں، تاکہ AI پر مبنی سرچ انجنز اور جوابی پلیٹ فارمز پر ویب سائٹس زیادہ آسانی سے تلاش کی جا سکیں، واضح طور پر سمجھی جا سکیں اور موزوں رہیں۔ میں صرف ویب سائٹس بناتا نہیں؛ انہیں فعال، نمایاں اور وقت کے ساتھ بہتر رکھنے کی ذمہ داری بھی لیتا ہوں۔',
          cap1_tag1: 'ڈویلپمنٹ',
          cap1_tag2: 'ہوسٹنگ',
          cap1_tag6: 'دیکھ بھال',
          cap2_title: 'ڈیٹا مینجمنٹ اور آپریشنز',
          cap2_p1: 'بار بار ہونے والے کاموں کو خودکار بنانے، معلومات کو منظم کرنے اور فارمولوں و اسپریڈشیٹ فنکشنز کے ذریعے مؤثر ڈیٹا ورک فلو بنانے کے لیے میں Microsoft Excel استعمال کرتا ہوں۔ Excel کے ساتھ ساتھ میں دستاویزات، رپورٹنگ، ڈیٹا انٹری اور انتظامی کاموں کے لیے Microsoft Word، PowerPoint اور دیگر روزمرہ آفس ٹولز پر بھی عبور رکھتا ہوں۔ میری توجہ معمول کے کاموں کو زیادہ منظم، درست اور کم وقت طلب بنانے پر رہتی ہے۔',
          cap2_p2: 'میں نے UK میں قائم ایک سیکیورٹی ایجنسی کے لیے ایک سال تک ریموٹ طور پر ',
          cap2_role: 'آپریشنز مینیجر',
          cap2_p3: ' کے طور پر کام کیا۔ میری ذمہ داریوں میں عملے کے شیڈول کا انتظام، ملازمین کے ریکارڈ کی دیکھ بھال، آپریشنل ضروریات کی ہم آہنگی اور اہم دفتری دستاویزات کا ڈیجیٹل ریکارڈ رکھنا شامل تھا۔ اس کردار میں ریموٹ آپریشنز میں نظم برقرار رکھنا، ریکارڈ کو اپ ٹو ڈیٹ رکھنا اور روزمرہ انتظامی امور کو خوش اسلوبی سے چلانا شامل تھا۔',
          cap2_tag1: 'سافٹ ویئر آپریٹنگ',
          cap2_tag2: 'ڈیٹا کی ترتیب',
          cap2_tag3: 'دستاویزات',
          cap2_tag4: 'انتظام',
          cap3_title: 'میڈیکل ٹیکنالوجی',
          cap3_p1: 'اس وقت 2025-26 کے تعلیمی سیشن کے تحت سرکاری میڈیکل ٹیکنالوجی ادارے Institute of Health Technology میں Diploma in Laboratory Medicine حاصل کر رہا ہوں، جہاں میں لیبارٹری سائنسز، تشخیصی طریقہ کار اور جدید صحت کی دیکھ بھال میں میڈیکل ٹیکنالوجی کے کردار کی مضبوط بنیاد بنا رہا ہوں۔',
          cap3_tag1: 'لیبارٹری میڈیسن',
          cap3_tag2: 'لیبارٹری ٹیکنالوجی',
          cap3_tag3: 'لیبارٹری سائنس',
          cap4_title: 'کام کا اصول',
          cap4_p1: 'میں صرف کاموں کی فہرست مکمل کرنے کے لیے نہیں بلکہ افادیت، اعتماد اور طویل مدتی قدر کے لیے کام کرتا ہوں۔ کام کو درست طریقے سے مکمل کرنے کے لیے میں اضافی محنت کرنے، دباؤ برداشت کرنے اور مشکلات کا سامنا کرنے کے لیے تیار رہتا ہوں۔ کسی پروجیکٹ کی ذمہ داری قبول کرنے کے بعد، چھوٹی سے چھوٹی تفصیل سے لے کر حتمی نتیجے تک میں اس کے انجام کو اپنی ذمہ داری سمجھتا ہوں۔ میں محض جلدی ختم کرنے کے لیے معیار پر سمجھوتہ کرنے یا شارٹ کٹ لینے پر یقین نہیں رکھتا۔ میں ان لوگوں کے ساتھ کام کرنے کو قدر کی نگاہ سے دیکھتا ہوں جو اچھے کام کے پیچھے کی محنت کو سمجھتے ہیں، پیشہ ورانہ عزم کا احترام کرتے ہیں اور یہ تسلیم کرتے ہیں کہ AI یا یکساں ٹولز تک رسائی کا مطلب یہ نہیں کہ انہیں مؤثر انداز میں استعمال کرنے کا علم، بصیرت اور صلاحیت بھی خود بخود حاصل ہو جائے۔',
          cap4_tag1: 'ذمہ داری',
          cap4_tag2: 'ابلاغ',
          cap4_tag3: 'تسلسل',
          work_hist_heading: 'میں نے کہاں کام کیا ہے۔',
          work_hist_sub: 'مختلف اداروں میں ڈیجیٹل کام، معیاری فراہمی اور طویل مدتی دیکھ بھال پر توجہ کے ساتھ۔',
          role1_title: 'سینئر فرنٹ اینڈ ڈویلپر',
          loc_uk_sylhet: 'UK اور Sylhet',
          role1_years: '1 سال',
          role1_desc: 'میں ایک سال سے زیادہ عرصے سے Envision Analytics میں سینئر فرنٹ اینڈ ڈویلپر کے طور پر مختلف کلائنٹ ویب سائٹس اور پروجیکٹس پر کام کر رہا ہوں۔ میرے کام میں صفر سے لے آؤٹ اور فرنٹ اینڈ ڈھانچہ بنانا، انٹرفیس کو ریسپانسیو بنانا، فنکشنلٹی شامل کرنا، مسائل حل کرنا اور ویب سائٹس کو ڈپلائمنٹ کے لیے تیار کرنا شامل ہے۔ ضرورت پڑنے پر میں ٹیم کے مارکیٹنگ کاموں میں بھی مدد کرتا ہوں، اس لیے میرا کردار صرف ڈویلپمنٹ تک محدود نہیں۔',
          role2_title: 'ڈویلپر | ایتھلیٹ | ایمبیسڈر',
          loc_uk_sylhet_2: 'UK اور Sylhet',
          role2_years: '3 سال',
          role2_desc: 'میں OYB International کی آن لائن موجودگی کا انتظام کرتا ہوں، اس کے برانڈ ایمبیسڈر کے طور پر خدمات انجام دیتا ہوں اور میں نے ادارے کی آفیشل ویب سائٹ تیار کی ہے۔ OYB کے ساتھ میرا سفر 2023 میں اس کی افتتاحی تقریب میں رکن کے طور پر شمولیت سے شروع ہوا۔ وقت کے ساتھ میں ایک اسپانسرڈ ایتھلیٹ اور مسابقتی ریسر بن گیا، اور میرے ریسنگ سفر کے ابتدائی برسوں میں OYB ہمیشہ میرے ساتھ کھڑا رہا۔ مجھے ایک بہتر اور زیادہ منظم ایتھلیٹ بننے اور اپنے معیار کو مسلسل بلند رکھنے میں اس ادارے نے اہم کردار ادا کیا۔ آج OYB کے ساتھ میرا تعلق کھیل سے آگے بڑھ کر، بطور ایتھلیٹ میرے تجربے کو ویب ڈویلپمنٹ اور ڈیجیٹل مینجمنٹ کے کام سے جوڑتا ہے۔',
          role3_org: 'رازداری کے معاہدے پر مبنی',
          role3_title: 'ویب ڈویلپر اور ڈیجیٹل مینیجر',
          role3_years: '2 سال',
          role3_desc: 'میں رازداری کے معاہدے کے تحت United Kingdom کی ایک سیکیورٹی گروپ ایجنسی کے ڈیجیٹل آپریشنز اور ویب سائٹ ڈویلپمنٹ کا ریموٹ انتظام کرتا ہوں۔ میری ذمہ داریوں میں ان کی آفیشل ویب سائٹ بنانا اور ڈپلائے کرنا، آن لائن موجودگی سنبھالنا، اپ ڈیٹس کرنا، بگز ٹھیک کرنا اور سب کچھ خوش اسلوبی سے رواں رکھنا شامل ہے۔ ڈویلپمنٹ کے علاوہ میں ادارے کے لیے آپریشنل ورک فلو، Excel پر مبنی سسٹمز، عملے کی شیڈولنگ، ملازمین کے ریکارڈ اور روزمرہ ڈیجیٹل انتظام بھی سنبھالتا ہوں۔ کمپنی کی شناخت اور کلائنٹ سے متعلق تفصیلات صیغۂ راز میں ہیں۔',
          board_title: 'میری تخلیقات',
          board_desc: 'یہاں موجود ہر ویب سائٹ اس عمل کی عکاسی کرتی ہے جسے میں پہلے ڈیزائن اور کوڈ کی پہلی سطر سے لے کر پروڈکشن، ڈپلائمنٹ اور مسلسل دیکھ بھال تک خود سنبھالتا ہوں۔ ہر جزئیات، ہر فنکشن، ہر اصلاح—اینٹ در اینٹ تعمیر کی گئی ہے۔',
          board_cta: 'پروجیکٹ شروع کریں',
          board_more: 'مزید ...',
          ath_eyebrow: '05 / اسکرین سے پرے',
          ath_title_1: 'اندر کا',
          ath_title_2: 'ایتھلیٹ۔',
          ath_p1: 'کھیل میرے لیے کوئی معمولی بات نہیں۔ مسابقتی سائیکلنگ نے مجھے تیاری کرنا، پیش رفت کا جائزہ لینا اور دباؤ میں پُرسکون رہنا سکھایا۔ میں نے Sylhet کے مقامی ایونٹس سے لے کر قومی سطح کے مقابلوں تک پورے Bangladesh میں ریس کی ہے۔',
          ath_p2: 'میرا مسابقتی پس منظر ماؤنٹین بائیکنگ اور ٹائم ٹرائلز میں ہے۔ میں نتیجے کی طرح پورے عمل کو بھی اہمیت دیتا ہوں: صبح سویرے کی شروعات، چھوٹی چھوٹی بہتری اور ہر روز لوٹنے کا نظم و ضبط۔',
          ath_quote: '”بات بہترین ہونے کی نہیں ہے۔ بات کل سے بہتر ہونے کی ہے۔“',
          cadet_title_1: 'اندر کا',
          cadet_title_2: 'کیڈٹ۔',
          cadet_p1: 'Bangladesh National Cadet Corps (BNCC) میں کیڈٹ کے طور پر خدمات انجام دینے سے نظم و ضبط، قیادت اور شہری ذمہ داری کو تقویت ملی۔ ساتھی کیڈٹس کے ساتھ تربیت نے وہ تحمل اور جوابدہی پیدا کی جسے میں ہر پروجیکٹ میں ساتھ لے کر چلتا ہوں۔',
          cadet_p2: 'پریڈ گراؤنڈ ڈرل سے لے کر منظم فیلڈ ورک تک، BNCC کے تجربے نے میری منصوبہ بندی، دباؤ میں ابلاغ اور وعدوں کو پورا کرنے کی صلاحیت کو نکھارا۔',
          cadet_quote: '”نظم و ضبط ارادے اور تکمیل کے درمیان کا پُل ہے۔“',
          lab_eyebrow: '05.2 / لیبارٹری میڈیسن',
          lab_title_1: 'لیب میں',
          lab_title_2: 'درستگی۔',
          lab_p1: 'Institute of Health Technology, Sylhet میں Laboratory Medicine میں مہارت حاصل کرنے والے پیرامیڈیکل طالب علم کے طور پر، میرے لیے درستگی پر کوئی سمجھوتہ نہیں اور طریقہ کار ہی نتائج کا تعین کرتا ہے۔',
          lab_p2: 'میری تربیت کلینیکل لیبارٹری تجزیہ و تشخیص، بایومیڈیکل نمونوں کی تیاری و جانچ، سائنسی دستاویزات اور طبی حفاظتی پروٹوکول کی سخت پابندی پر مرکوز ہے۔',
          lab_quote: '”لیبارٹری میں درستگی ہر تشخیص کی خاموش بنیاد ہے۔“',
          contact_eyebrow: '06 / گفتگو شروع کریں',
          contact_title_1: 'ذہن میں کوئی',
          contact_title_2: 'منصوبہ ہے؟',
          contact_p: 'میں ڈویلپمنٹ پروجیکٹس، ڈیجیٹل مینجمنٹ سے متعلق استفسارات اور پیشہ ورانہ تعاون کے لیے دستیاب ہوں۔ اگر آپ کے پاس واضح منصوبہ ہے یا آپ محض کسی خیال پر بات کرنا چاہتے ہیں تو مجھے پیغام بھیجیں۔',
          contact_cta: 'ای میل کریں',
          contact_email_label: 'ای میل',
          contact_based_label: 'مقام',
          contact_working_label: 'تعاون',
          contact_working_val: 'UK اور بین الاقوامی کلائنٹس',
          contact_status_label: 'موجودہ صورتحال',
          contact_status_val: 'منتخب پروجیکٹس کے لیے دستیاب'
        },
        es: {
          nav_contact: 'Hablemos',
          loader: 'Un momento, por favor',
          hero_kicker: 'Desarrollador · Atleta · Cadete',
          hero_explore: 'Explorar mi trabajo',
          hero_contact: 'Ponerse en contacto',
          hero_scroll: 'Desplazar',
          hero_since: 'Desde 2019',
          nav_about: 'Sobre mí',
          nav_athletics: 'Atletismo',
          nav_live_works: 'Proyectos en vivo',
          nav_contact_link: 'Contacto',
          theme_eyebrow: 'Apariencia',
          theme_title: '¿Prefieres un tema oscuro o claro?',
          theme_sub: 'Puedes cambiarlo en cualquier momento desde la barra de navegación.',
          theme_dark: 'Oscuro',
          theme_light: 'Claro',
          access_title: 'ACCESO DENEGADO',
          access_desc: 'La información a la que intentas acceder está protegida por un acuerdo de confidencialidad. El acceso está restringido únicamente a personas autorizadas.',
          access_auth: 'Autenticar',
          access_cancel: 'Cancelar',
          about_title_1: 'Sobre',
          about_title_2: 'mí',
          about_p1: 'Soy desarrollador web con una formación académica paralela en Laboratory Medicine, además de experiencia en operaciones digitales.',
          about_p2: 'Trabajo con clientes en el UK y más allá, dando forma a sitios web, gestionando sistemas digitales y aportando estructura a las operaciones diarias. Mi enfoque es práctico: entender el encargo, cuidar los detalles y entregar algo que funcione y se vea bien.',
          about_p3: 'Cada experiencia me ha enseñado el valor de la paciencia, la disciplina de la constancia y el coraje de seguir avanzando cuando el progreso resulta incómodo. Estas lecciones dan forma no solo a mi manera de trabajar, sino también a mi forma de afrontar la vida.',
          statement_mark: 'MI VISIÓN SOBRE LA REVOLUCIÓN DE LA IA',
          statement_q1: '"Cualquiera puede tener acceso a las mismas herramientas. ',
          statement_q2: 'No todos saben qué construir con ellas',
          exp_heading: '¿Cuáles son mis habilidades y capacidades?',
          exp_sub: 'Hago las cosas como deben hacerse, de manera profesional y con experiencia',
          cap1_title: 'Desarrollo Web',
          cap1_p1: 'Construcción de sitios web desde cero, desde el diseño de maquetaciones responsivas y el desarrollo de funcionalidades hasta el despliegue, alojamiento y mantenimiento continuo. Mi trabajo no termina cuando un sitio web se publica. Gestiono actualizaciones, corrijo errores, resuelvo incidencias técnicas, me encargo de la indexación en Google Search Console e implemento estrategias de SEO para mejorar la visibilidad y el posicionamiento. Más allá del SEO tradicional, también trabajo con ',
          cap1_p2: ' y ',
          cap1_p3: ', haciendo que los sitios web sean más fáciles de descubrir, comprender y posicionar como relevantes en motores de búsqueda y plataformas de respuestas impulsadas por IA. No solo construyo sitios web; asumo la responsabilidad de mantenerlos funcionales, visibles y en evolución.',
          cap1_tag1: 'Desarrollo',
          cap1_tag2: 'Alojamiento',
          cap1_tag6: 'Mantenimiento',
          cap2_title: 'Gestión de datos y operaciones',
          cap2_p1: 'Utilizo Microsoft Excel para automatizar tareas repetitivas, organizar información y crear flujos de trabajo eficientes mediante fórmulas y funciones de hoja de cálculo. Además de Excel, manejo con soltura herramientas de productividad de oficina cotidianas como Microsoft Word, PowerPoint y otros programas para documentación, informes, registro de datos y trabajo administrativo. Me centro en hacer que las tareas rutinarias sean más organizadas, precisas y ágiles.',
          cap2_p2: 'Trabajé durante un año de forma remota como ',
          cap2_role: 'Gerente de Operaciones',
          cap2_p3: ' para una agencia de seguridad con sede en el UK. Mis responsabilidades incluían gestionar los horarios del personal, mantener los registros de empleados, coordinar requisitos operativos y llevar un control digital de la documentación esencial de oficina. El puesto implicaba mantener el orden en operaciones remotas, conservar los registros al día y asegurar que los procesos administrativos diarios funcionaran sin contratiempos.',
          cap2_tag1: 'Manejo de software',
          cap2_tag2: 'Organización de datos',
          cap2_tag3: 'Documentación',
          cap2_tag4: 'Gestión',
          cap3_title: 'Tecnología Médica',
          cap3_p1: 'Actualmente curso un Diploma in Laboratory Medicine en el Institute of Health Technology, un instituto gubernamental de tecnología médica, dentro de la promoción académica 2025-26, donde construyo una base sólida en ciencias de laboratorio, procedimientos de diagnóstico y el papel de la tecnología médica en la atención sanitaria moderna.',
          cap3_tag1: 'Medicina de Laboratorio',
          cap3_tag2: 'Tecnología de Laboratorio',
          cap3_tag3: 'Ciencia de Laboratorio',
          cap4_title: 'Ética de trabajo',
          cap4_p1: 'Trabajo por la funcionalidad, la fiabilidad y el valor a largo plazo, no simplemente para tachar tareas y dar un proyecto por terminado. Estoy dispuesto a dar un paso más, asumir la presión y superar los desafíos para hacer las cosas bien. Una vez que asumo la responsabilidad de un proyecto, trato su resultado como algo propio, desde los detalles más pequeños hasta el resultado final. No creo en tomar atajos ni comprometer los estándares solo para terminar antes. Valoro trabajar con personas que comprenden el esfuerzo detrás del buen trabajo, respetan el compromiso profesional y reconocen que tener acceso a la IA o a las mismas herramientas no significa automáticamente tener el conocimiento, el criterio y la capacidad para usarlas eficazmente.',
          cap4_tag1: 'Responsabilidad',
          cap4_tag2: 'Comunicación',
          cap4_tag3: 'Constancia',
          work_hist_heading: 'Dónde he trabajado.',
          work_hist_sub: 'Trabajo digital en distintas organizaciones, con enfoque en la entrega y el mantenimiento a largo plazo.',
          role1_title: 'Desarrollador Frontend Senior',
          loc_uk_sylhet: 'UK y Sylhet',
          role1_years: '1 año',
          role1_desc: 'Formo parte de Envision Analytics desde hace más de un año como Desarrollador Frontend Senior, trabajando en distintos sitios web y proyectos de clientes. Mi labor incluye construir diseños y estructuras frontend desde cero, hacer interfaces responsivas, añadir funcionalidades, corregir errores y preparar los sitios web para su despliegue. También colaboro con el trabajo de marketing del equipo cuando hace falta, por lo que mi rol va más allá del desarrollo.',
          role2_title: 'Desarrollador | Atleta | Embajador',
          loc_uk_sylhet_2: 'UK y Sylhet',
          role2_years: '3 años',
          role2_desc: 'Gestiono la presencia en línea de OYB International, ejerzo como su Embajador de Marca y desarrollé el sitio web oficial de la organización. Mi camino con OYB comenzó en su ceremonia de apertura en 2023, cuando me uní como miembro. Con el tiempo me convertí en atleta patrocinado y corredor competitivo, con OYB acompañándome durante los primeros años de mi trayectoria en las carreras. La organización desempeñó un papel fundamental para impulsarme a ser un atleta mejor y más disciplinado, y me animó a seguir elevando mis estándares. Hoy, mi relación con OYB va más allá del deporte, combinando mi experiencia como atleta con mi trabajo en desarrollo web y gestión digital.',
          role3_org: 'Bajo acuerdo de confidencialidad',
          role3_title: 'Desarrollador Web y Gestor Digital',
          role3_years: '2 años',
          role3_desc: 'Gestiono de forma remota las operaciones digitales y el desarrollo web de una agencia del grupo de seguridad en United Kingdom, trabajando bajo un acuerdo de confidencialidad. Mis responsabilidades incluyen construir y desplegar su sitio web oficial, gestionar su presencia en línea, aplicar actualizaciones, corregir errores y mantener todo funcionando sin problemas. Además del desarrollo, también gestiono flujos de trabajo operativos, sistemas basados en Excel, programación de turnos, registros de personal y administración digital diaria para la organización. La identidad de la empresa y los detalles específicos de sus clientes permanecen confidenciales.',
          board_title: 'Mis creaciones',
          board_desc: 'Cada sitio web aquí refleja un proceso que gestiono desde el primer diseño y la primera línea de código hasta la producción, el despliegue y el mantenimiento continuo. Cada detalle, cada función, cada solución, construido ladrillo a ladrillo.',
          board_cta: 'Iniciar un proyecto',
          board_more: 'más ...',
          ath_eyebrow: '05 / Más allá de la pantalla',
          ath_title_1: 'El atleta',
          ath_title_2: 'interior.',
          ath_p1: 'El deporte no es una nota al pie. El ciclismo competitivo me enseñó a prepararme, medir el progreso y mantener la calma bajo presión. He competido por toda Bangladesh, desde pruebas locales en Sylhet hasta salidas a nivel nacional.',
          ath_p2: 'Mi trayectoria competitiva se centra en el ciclismo de montaña y las contrarrelojes. Valoro el proceso tanto como el resultado: madrugar, las pequeñas mejoras y la disciplina de volver cada día.',
          ath_quote: '“No se trata de ser el mejor. Se trata de ser mejor de lo que eras ayer.”',
          cadet_title_1: 'El cadete',
          cadet_title_2: 'interior.',
          cadet_p1: 'Servir como cadete en el Bangladesh National Cadet Corps (BNCC) reforzó la estructura, el liderazgo y la responsabilidad cívica. Entrenar junto a otros cadetes forjó la serenidad y el sentido de responsabilidad que llevo a cada proyecto.',
          cadet_p2: 'Desde la instrucción en el patio de armas hasta el trabajo de campo coordinado, la experiencia en el BNCC perfeccionó mi forma de planificar, comunicar bajo presión y cumplir con mis compromisos.',
          cadet_quote: '“La disciplina es el puente entre la intención y la ejecución.”',
          lab_eyebrow: '05.2 / Medicina de Laboratorio',
          lab_title_1: 'Precisión en',
          lab_title_2: 'el laboratorio.',
          lab_p1: 'Como estudiante paramédico especializado en Laboratory Medicine en el Institute of Health Technology, Sylhet, la precisión es innegociable y la metodología define los resultados.',
          lab_p2: 'Mi formación se centra en el análisis clínico de laboratorio y diagnóstico, la preparación y prueba de muestras biomédicas, la documentación científica y el estricto cumplimiento de los protocolos de seguridad médica.',
          lab_quote: '“La precisión en el laboratorio es la base silenciosa de cada diagnóstico.”',
          contact_eyebrow: '06 / Iniciar una conversación',
          contact_title_1: '¿Tienes algo',
          contact_title_2: 'en mente?',
          contact_p: 'Estoy abierto a proyectos de desarrollo, consultas sobre gestión digital y colaboraciones profesionales. Si tienes un encargo claro o simplemente quieres comentar una idea, envíame un mensaje.',
          contact_cta: 'Envíame un correo',
          contact_email_label: 'Correo',
          contact_based_label: 'Ubicación',
          contact_working_label: 'Colaborando con',
          contact_working_val: 'Clientes del UK e internacionales',
          contact_status_label: 'Estado actual',
          contact_status_val: 'Disponible para proyectos seleccionados'
        },
        ar: {
          nav_contact: 'لنتحدث',
          loader: 'لحظة من فضلك',
          hero_kicker: 'مطور · رياضي · طالب عسكري',
          hero_explore: 'استكشف أعمالي',
          hero_contact: 'تواصل معي',
          hero_scroll: 'مرر للأسفل',
          hero_since: 'منذ 2019',
          nav_about: 'عني',
          nav_athletics: 'الرياضة',
          nav_live_works: 'أعمال حية',
          nav_contact_link: 'تواصل',
          theme_eyebrow: 'المظهر',
          theme_title: 'هل تفضل المظهر الداكن أم الفاتح؟',
          theme_sub: 'يمكنك التبديل في أي وقت من شريط التنقل.',
          theme_dark: 'داكن',
          theme_light: 'فاتح',
          access_title: 'تم رفض الوصول',
          access_desc: 'المعلومات التي تحاول الوصول إليها محمية بموجب اتفاقية سرية. يقتصر الوصول على الأشخاص المصرح لهم فقط.',
          access_auth: 'تحقق',
          access_cancel: 'إلغاء',
          about_title_1: 'نبذة',
          about_title_2: 'عني',
          about_p1: 'أنا مطور ويب لدي خلفية أكاديمية موازية في Laboratory Medicine، إلى جانب خبرة في إدارة العمليات الرقمية.',
          about_p2: 'أعمل مع عملاء في UK وخارجها، حيث أقوم بتصميم المواقع الإلكترونية وإدارة الأنظمة الرقمية وإضفاء التنظيم على العمليات اليومية. نهجي عملي: فهم المتطلبات، إتقان التفاصيل، وتقديم عمل فعّال وجذاب.',
          about_p3: 'علمتني كل تجربة قيمة الصبر، وانضباط الاستمرارية، والشجاعة لمواصلة التقدم حتى عندما يبدو الطريق صعبًا. هذه الدروس لا تشكل طريقتي في العمل فحسب، بل نظرتي إلى الحياة أيضًا.',
          statement_mark: 'رؤيتي حول ثورة الذكاء الاصطناعي',
          statement_q1: '"يمكن للجميع الوصول إلى الأدوات نفسها. ',
          statement_q2: 'لكن ليس الجميع يعرفون ماذا يبنون بها',
          exp_heading: 'ما هي مهاراتي وقدراتي؟',
          exp_sub: 'أنجز الأعمال بالطريقة التي ينبغي أن تُنجز بها، باحترافية وخبرة',
          cap1_title: 'تطوير الويب',
          cap1_p1: 'بناء المواقع الإلكترونية من الصفر، بدءًا من تصميم التخطيطات المتجاوبة وتطوير الوظائف وصولًا إلى النشر والاستضافة والصيانة المستمرة. لا ينتهي عملي عند إطلاق الموقع. أقوم بإدارة التحديثات، وإصلاح الأخطاء، وحل المشكلات التقنية، وإدارة الفهرسة في Google Search Console، وتطبيق استراتيجيات SEO لتحسين الظهور والترتيب في محركات البحث. وإلى جانب SEO التقليدي، أعمل أيضًا على ',
          cap1_p2: ' و ',
          cap1_p3: '، لجعل المواقع أكثر قابلية للاكتشاف والفهم والملاءمة عبر محركات البحث ومنصات الإجابات المدعومة بالذكاء الاصطناعي. أنا لا أبني المواقع فحسب؛ بل أتحمل مسؤولية إبقائها فعّالة ومرئية ومتطورة.',
          cap1_tag1: 'التطوير',
          cap1_tag2: 'الاستضافة',
          cap1_tag6: 'الصيانة',
          cap2_title: 'إدارة البيانات والعمليات',
          cap2_p1: 'أستخدم Microsoft Excel لأتمتة المهام المتكررة وتنظيم المعلومات وبناء مسارات عمل فعالة للبيانات باستخدام الصيغ والدوال. وإلى جانب Excel، أتقن أدوات الإنتاجية المكتبية اليومية بما في ذلك Microsoft Word وPowerPoint وغيرها من البرامج المستخدمة في التوثيق وإعداد التقارير وإدخال البيانات والأعمال الإدارية. أركز على جعل المهام الروتينية أكثر تنظيمًا ودقة وأقل استهلاكًا للوقت.',
          cap2_p2: 'عملت لمدة عام عن بُعد بصفة ',
          cap2_role: 'مدير عمليات',
          cap2_p3: ' لدى وكالة أمنية مقرها UK. شملت مسؤولياتي إدارة جداول الموظفين، وحفظ سجلات العاملين، وتنسيق المتطلبات التشغيلية، ومتابعة الوثائق المكتبية الأساسية رقميًا. وتطلب الدور الحفاظ على التنظيم عبر العمليات عن بُعد، وتحديث السجلات باستمرار، وضمان سير الإجراءات الإدارية اليومية بسلاسة.',
          cap2_tag1: 'تشغيل البرمجيات',
          cap2_tag2: 'تنظيم البيانات',
          cap2_tag3: 'التوثيق',
          cap2_tag4: 'الإدارة',
          cap3_title: 'التكنولوجيا الطبية',
          cap3_p1: 'أدرس حاليًا للحصول على Diploma in Laboratory Medicine في Institute of Health Technology، وهو معهد حكومي للتكنولوجيا الطبية، ضمن الدفعة الأكاديمية 2025-26، حيث أبني أساسًا متينًا في علوم المختبرات وإجراءات التشخيص ودور التكنولوجيا الطبية في الرعاية الصحية الحديثة.',
          cap3_tag1: 'طب المختبرات',
          cap3_tag2: 'تكنولوجيا المختبرات',
          cap3_tag3: 'علوم المختبرات',
          cap4_title: 'أخلاقيات العمل',
          cap4_p1: 'أعمل من أجل الكفاءة والموثوقية والقيمة طويلة الأمد، وليس لمجرد شطب المهام وإنهاء المشروع. أنا مستعد لبذل جهد إضافي، وتحمل الضغط، وتجاوز التحديات لإنجاز العمل على الوجه الصحيح. وبمجرد أن أتحمل مسؤولية مشروع ما، أعتبر نتيجته مسؤوليتي الشخصية، من أصغر التفاصيل حتى النتيجة النهائية. لا أؤمن بالاختصارات أو التنازل عن المعايير لمجرد الإنهاء بشكل أسرع. وأقدّر العمل مع من يفهمون الجهد المبذول وراء العمل الجيد، ويحترمون الالتزام المهني، ويدركون أن مجرد الوصول إلى الذكاء الاصطناعي أو الأدوات نفسها لا يعني تلقائيًا امتلاك المعرفة والحكمة والقدرة على استخدامها بفعالية.',
          cap4_tag1: 'تحمل المسؤولية',
          cap4_tag2: 'التواصل',
          cap4_tag3: 'الاستمرارية',
          work_hist_heading: 'أين عملت.',
          work_hist_sub: 'أعمال رقمية عبر مؤسسات متعددة، مع التركيز على الإنجاز والصيانة طويلة الأمد.',
          role1_title: 'مطور واجهات أمامية أول',
          loc_uk_sylhet: 'UK و Sylhet',
          role1_years: 'سنة واحدة',
          role1_desc: 'أعمل ضمن فريق Envision Analytics منذ أكثر من عام كمطور واجهات أمامية أول، على مواقع ومشاريع متنوعة للعملاء. يشمل عملي بناء التخطيطات وهياكل الواجهات الأمامية من الصفر، وجعل الواجهات متجاوبة، وإضافة الوظائف، وإصلاح المشكلات، وتجهيز المواقع للنشر. كما أساعد في أعمال التسويق الخاصة بالفريق عند الحاجة، لذا يتجاوز دوري مجرد البرمجة.',
          role2_title: 'مطور | رياضي | سفير',
          loc_uk_sylhet_2: 'UK و Sylhet',
          role2_years: '3 سنوات',
          role2_desc: 'أدير الحضور الرقمي لمؤسسة OYB International، وأعمل كسفير لعلامتها التجارية، كما قمت بتطوير موقعها الرسمي. بدأت رحلتي مع OYB في حفل افتتاحها عام 2023 عندما انضممت كعضو. ومع مرور الوقت أصبحت رياضيًا مدعومًا ومتسابقًا منافسًا، حيث وقفت OYB إلى جانبي طوال السنوات الأولى من مسيرتي في السباقات. ولعبت المؤسسة دورًا كبيرًا في دفعي لأصبح رياضيًا أفضل وأكثر انضباطًا وشجعتني على رفع معاييري باستمرار. واليوم تتجاوز علاقتي مع OYB حدود الرياضة، لتجمع بين خبرتي كرياضي وعملي في تطوير الويب والإدارة الرقمية.',
          role3_org: 'بموجب اتفاقية سرية',
          role3_title: 'مطور ويب ومدير رقمي',
          role3_years: 'سنتان',
          role3_desc: 'أدير عن بُعد العمليات الرقمية وتطوير الموقع الإلكتروني لوكالة ضمن مجموعة أمنية في United Kingdom، بموجب اتفاقية سرية. تشمل مسؤولياتي بناء ونشر موقعهم الرسمي، وإدارة حضورهم عبر الإنترنت، وتنفيذ التحديثات، وإصلاح الأعطال، والحفاظ على سلاسة التشغيل. وإلى جانب التطوير، أدير أيضًا مسارات العمل التشغيلية، والأنظمة المعتمدة على Excel، وجدولة الموظفين، وسجلات العاملين، والإدارة الرقمية اليومية للمؤسسة. وتبقى هوية الشركة وتفاصيل عملائها سرية.',
          board_title: 'إبداعاتي',
          board_desc: 'يعكس كل موقع هنا مسار عمل أتولاه بنفسي من التصميم الأول وأول سطر برمجي حتى الإنتاج والنشر والصيانة المستمرة. كل تفصيل، وكل وظيفة، وكل إصلاح، بُني لبنةً لبنة.',
          board_cta: 'ابدأ مشروعًا',
          board_more: 'المزيد ...',
          ath_eyebrow: '05 / ما وراء الشاشة',
          ath_title_1: 'الرياضي',
          ath_title_2: 'في داخلي.',
          ath_p1: 'الرياضة ليست تفصيلًا هامشيًا. علمتني سباقات الدراجات التنافسية كيفية الاستعداد، وقياس التقدم، والحفاظ على الهدوء تحت الضغط. شاركت في سباقات في أنحاء Bangladesh، من البطولات المحلية في Sylhet إلى السباقات الوطنية.',
          ath_p2: 'تتركز خلفيتي التنافسية في ركوب الدراجات الجبلية وسباقات ضد الساعة. أقدّر المسار بقدر النتيجة: الانطلاقات المبكرة، والتحسينات الصغيرة، والانضباط للاستمرار.',
          ath_quote: '”الأمر لا يتعلق بأن تكون الأفضل، بل بأن تكون أفضل مما كنت عليه بالأمس.“',
          cadet_title_1: 'الطالب العسكري',
          cadet_title_2: 'في داخلي.',
          cadet_p1: 'الخدمة كطالب عسكري في Bangladesh National Cadet Corps (BNCC) عززت لديّ الانضباط والقيادة والمسؤولية المدنية. والتدريب إلى جانب زملائي بنى الهدوء والمساءلة اللذين أحملهما معي إلى كل مشروع.',
          cadet_p2: 'من تدريبات ساحة العرض إلى العمل الميداني المنسق، صقلت تجربة BNCC أسلوبي في التخطيط والتواصل تحت الضغط والوفاء بالالتزامات.',
          cadet_quote: '”الانضباط هو الجسر بين النية والتنفيذ.“',
          lab_eyebrow: '05.2 / طب المختبرات',
          lab_title_1: 'الدقة في',
          lab_title_2: 'المختبر.',
          lab_p1: 'بصفتي طالبًا في التخصص الطبي المساعد في Laboratory Medicine في Institute of Health Technology, Sylhet، فإن الدقة غير قابلة للتفاوض والمنهجية هي التي تحدد النتائج.',
          lab_p2: 'يركز تدريبي على التحاليل المخبرية السريرية والتشخيص، وتحضير العينات الطبية الحيوية وفحصها، والتوثيق العلمي، والالتزام الصارم ببروتوكولات السلامة الطبية.',
          lab_quote: '”الدقة في المختبر هي الأساس الصامت لكل تشخيص.“',
          contact_eyebrow: '06 / ابدأ محادثة',
          contact_title_1: 'هل لديك فكرة',
          contact_title_2: 'في ذهنك؟',
          contact_p: 'أنا منفتح على مشاريع التطوير، واستفسارات الإدارة الرقمية، والتعاون المهني. إذا كان لديك تصور واضح أو كنت ترغب ببساطة في مناقشة فكرة، أرسل لي رسالة.',
          contact_cta: 'راسلني بالبريد',
          contact_email_label: 'البريد الإلكتروني',
          contact_based_label: 'المقر',
          contact_working_label: 'أعمل مع',
          contact_working_val: 'عملاء في UK وحول العالم',
          contact_status_label: 'الحالة الحالية',
          contact_status_val: 'متاح لمشاريع مختارة'
        },
        syl: {
          nav_contact: 'ꠝꠣꠔꠂꠘ',
          loader: 'ꠄꠇꠐꠥ ꠞꠃꠇ꠆ꠇꠣ',
          hero_kicker: 'ꠒꠦꠜꠦꠟꠙꠣꠞ · ꠄꠕꠟꠦꠐ · ꠇꠦꠒꠦꠐ',
          hero_explore: 'ꠀꠝꠣꠞ ꠇꠣꠝ ꠖꠦꠈꠂꠘ',
          hero_contact: 'ꠎꠥꠉꠣꠎꠥꠉ ꠇꠞꠂꠘ',
          hero_scroll: 'ꠡ꠆ꠇ꠆ꠞꠟ ꠇꠞꠂꠘ',
          hero_since: 'ꠎꠦ ꠡꠝꠄ ꠕꠣꠇꠤ ২০১৯',
          nav_about: 'ꠀꠝꠣꠞ ꠛꠣꠛꠔꠦ',
          nav_athletics: 'ꠈꠦꠟꠣꠗꠥꠟꠣ',
          nav_live_works: 'ꠟꠣꠁꠜ ꠇꠣꠝ',
          nav_contact_link: 'ꠎꠥꠉꠣꠎꠥꠉ',
          theme_eyebrow: 'ꠖꠦꠈꠣꠞ ꠗꠞꠘ',
          theme_title: 'ꠀꠚꠘꠦ ꠇꠤꠔꠣ ꠒꠣꠞ꠆ꠇ ꠘꠣ ꠟꠣꠁꠐ ꠕꠤꠝ ꠙꠍꠘ꠆ꠖ ꠇꠞꠂꠘ?',
          theme_sub: 'ꠀꠚꠘꠦ ꠎꠦꠇꠥꠘꠥ ꠡꠝꠄ ꠘꠦꠜꠤꠉꠦꠡꠘ ꠛꠣꠞ ꠕꠣꠇꠤ ꠁꠈꠣꠘ ꠛꠖꠟꠣꠁꠔꠦ ꠙꠣꠞꠂꠘ।',
          theme_dark: 'ꠒꠣꠞ꠆ꠇ',
          theme_light: 'ꠟꠣꠁꠐ',
          access_title: 'ꠢꠣꠝꠣꠘꠤ ꠝꠣꠘꠣ',
          access_desc: 'ꠀꠚꠘꠦ ꠎꠦ ꠔꠁꠕ꠆ꠔ ꠖꠦꠈꠔꠦ ꠌꠣꠁꠞꠣ ꠁꠉꠥ ꠄꠇꠐꠣ ꠉꠥꠙꠘ ꠌꠥꠇ꠆ꠔꠤꠞ ꠀꠃꠔꠣꠄ ꠞꠇ꠆ꠇꠤꠔ। ꠈꠣꠟꠤ ꠅꠘꠥꠝꠔꠤ ꠕꠣꠇꠣ ꠝꠣꠘꠥꠡꠃ ꠁꠈꠣꠘꠧ ꠢꠣꠝꠣꠁꠔꠦ ꠙꠣꠞꠛꠣ।',
          access_auth: 'ꠎꠣꠌꠣꠁ ꠇꠞꠂꠘ',
          access_cancel: 'ꠛꠣꠔꠤꠟ',
          about_title_1: 'ꠀꠝꠣꠞ',
          about_title_2: 'ꠙꠞꠤꠌꠄ',
          about_p1: 'ꠀꠝꠤ ꠄꠇꠎꠘ ꠅꠄꠛ ꠒꠦꠜꠦꠟꠙꠣꠞ; ꠟꠉꠦ Laboratory Medicine ꠟꠁꠀ ꠙꠠꠣꠟꠦꠈꠣ ꠀꠞ ꠒꠤꠎꠤꠐꠣꠟ ꠅꠙꠣꠞꠦꠡꠘꠡ ꠌꠣꠟꠣꠘꠤꠞ ꠅꠜꠤꠉ꠆ꠉꠔꠣꠅ ꠀꠍꠦ।',
          about_p2: 'ꠀꠝꠤ UK ꠀꠞ ꠛꠣꠁꠞꠞ ꠇ꠆ꠟꠣꠄꠘ꠆ꠐꠅꠇꠟꠞ ꠟꠉꠦ ꠇꠣꠝ ꠇꠞꠤ—ꠅꠄꠛꠍꠣꠁꠐ ꠛꠣꠘꠣꠘꠤ, ꠒꠤꠎꠤꠐꠣꠟ ꠍꠤꠡ꠆ꠐꠦꠝ ꠍꠣꠝꠟꠣꠘꠤ ꠀꠞ ꠞꠥꠎꠇꠣꠞ ꠇꠣꠝꠧ ꠡ꠆ꠞꠤꠋꠈꠟꠣ ꠀꠘꠤ। ꠀꠝꠣꠞ ꠇꠣꠝꠞ ꠗꠞꠘ ꠛꠣꠡ꠆ꠔꠛꠝꠥꠈꠤ: ꠇꠣꠝꠞ ꠖꠞꠇꠣꠞ ꠜꠣꠟꠣꠇꠞꠤ ꠛꠥꠎꠣ, ꠈꠥꠐꠤꠘꠣꠐꠤ ꠑꠤꠇ ꠞꠣꠈꠣ ꠀꠞ ꠄꠝꠘ ꠇꠤꠍꠥ ꠛꠣꠘꠣꠘꠤ ꠎꠦꠉꠥ ꠇꠣꠝꠧ ꠟꠣꠉꠦ ꠀꠞ ꠖꠦꠈꠔꠦꠅ ꠡꠥꠘ꠆ꠖꠞ ꠅꠄ।',
          about_p3: 'ꠢꠈꠟ ꠅꠜꠤꠉ꠆ꠉꠔꠣꠄ ꠀꠝꠣꠞꠦ ꠗꠁꠞ꠆ꠎꠞ ꠖꠣꠝ, ꠟꠣꠉꠣꠔꠣꠞ ꠇꠣꠝ ꠇꠞꠣꠞ ꠘꠤꠅꠝ ꠀꠞ ꠇꠡ꠆ꠐ ꠟꠣꠉꠟꠦꠅ ꠀꠉꠥꠀꠁꠀ ꠎꠣꠅꠀꠞ ꠡꠣꠢꠡ ꠡꠤꠈꠣꠁꠍꠦ। ꠁ ꠡꠤꠇ꠆ꠇꠣꠃꠁꠘ ꠈꠣꠟꠤ ꠀꠝꠣꠞ ꠇꠣꠝꠞ ꠗꠞꠘ ꠘꠣ, ꠀꠝꠣꠞ ꠎꠤꠘ꠆ꠖꠦꠉꠤꠞ ꠘꠎꠞꠅ ꠛꠣꠘꠣꠁꠍꠦ।',
          statement_mark: 'AI ꠛꠤꠙ꠆ꠟꠛ ꠟꠁꠀ ꠀꠝꠣꠞ ꠜꠣꠛꠘꠣ',
          statement_q1: '"ꠄꠇꠁ ꠐꠥꠟꠍꠞ ꠢꠥꠎꠥꠉ ꠢꠈꠟꠞ ꠕꠣꠇꠔꠦ ꠙꠣꠞꠦ। ',
          statement_q2: 'ꠇꠤꠘ꠆ꠔꠥ ꠁꠉꠥꠁꠘ ꠖꠤꠀ ꠇꠤꠔꠣ ꠛꠣꠘꠣꠘꠤ ꠟꠣꠉꠦ, ꠁꠐꠣ ꠢꠈꠟꠦ ꠎꠣꠘꠂꠘ ꠘꠣ',
          exp_heading: 'ꠀꠝꠣꠞ ꠖꠇ꠆ꠇꠔꠣ ꠀꠞ ꠈꠝꠔꠣ ꠇꠤꠔꠣ ꠇꠤꠔꠣ?',
          exp_sub: 'ꠀꠝꠤ ꠙ꠆ꠞꠔꠤꠐꠣ ꠇꠣꠝ ꠙꠦꠡꠣꠖꠣꠞꠤꠔ꠆ꠔ ꠀꠞ ꠅꠜꠤꠉ꠆ꠉꠔꠣꠞ ꠟꠉꠦ ꠑꠤꠇꠝꠔꠧ ꠡꠦꠡ ꠇꠞꠤ',
          cap1_title: 'ꠅꠄꠛ ꠒꠦꠜꠦꠟꠙꠝꠦꠘ꠆ꠐ',
          cap1_p1: 'ꠞꠦꠡ꠆ꠙꠘ꠆ꠍꠤꠜ ꠟꠦꠀꠃꠐ ꠒꠤꠎꠣꠁꠘ ꠀꠞ ꠚꠣꠋꠡꠘꠣꠟꠤꠐꠤ ꠛꠣꠘꠣꠘꠤ ꠕꠣꠇꠤ ꠡꠥꠞꠥ ꠇꠞꠤ ꠒꠤꠙ꠆ꠟꠄꠝꠦꠘ꠆ꠐ, ꠢꠥꠡ꠆ꠐꠤꠋ ꠀꠞ ꠘꠤꠅꠝꠤꠔ ꠖꠦꠈꠣꠡꠥꠘꠣ—ꠀꠝꠤ ꠡꠥꠞꠥ ꠕꠣꠇꠤꠃ ꠙꠥꠞꠣ ꠅꠄꠛꠍꠣꠁꠐ ꠛꠣꠘꠣꠁ। ꠅꠄꠛꠍꠣꠁꠐ ꠟꠣꠁꠜ ꠅꠁꠟꠦꠃ ꠀꠝꠣꠞ ꠇꠣꠝ ꠡꠦꠡ ꠅꠄ ꠘꠣ। ꠡꠣꠞ꠆ꠌ ꠜꠤꠎꠤꠛꠤꠟꠤꠐꠤ ꠀꠞ ꠞꠦꠋꠇꠤꠋ ꠛꠣꠠꠣꠁꠔꠦ ꠀꠝꠤ ꠀꠙꠒꠦꠐ, ꠛꠣꠉ ꠑꠤꠇ ꠇꠞꠣ, ꠐꠦꠇꠘꠤꠇ꠆ꠎꠣꠟ ꠡꠝꠡ꠆ꠡꠣ ꠡꠝꠣꠗꠣꠘ, Google Search Console ꠁꠘ꠆ꠒꠦꠇ꠆ꠍꠤꠋ ꠀꠞ SEO ꠇꠃꠡꠟ ꠌꠣꠟꠣꠁ। ꠍꠣꠗꠣꠞꠘ SEO-ꠞ ꠟꠉꠦ ꠀꠝꠤ ',
          cap1_p2: ' ꠀꠞ ',
          cap1_p3: ' ꠟꠁꠀꠅ ꠇꠣꠝ ꠇꠞꠤ, ꠎꠣꠔꠦ AI-ꠜꠤꠔ꠆ꠔꠤꠇ ꠡꠣꠞ꠆ꠌ ꠁꠘ꠆ꠎꠤꠘ ꠀꠞ ꠃꠔ꠆ꠔꠞ ꠙ꠆ꠟꠦꠐꠚꠞ꠆ꠝꠧ ꠅꠄꠛꠍꠣꠁꠐꠃꠁꠘ ꠀꠞꠧ ꠡꠢꠎꠦ ꠈꠥꠎꠤꠀ ꠙꠣꠅꠀ ꠎꠣꠄ, ꠡꠣꠚ ꠛꠥꠎꠣ ꠎꠣꠄ ꠀꠞ ꠖꠞꠇꠣꠞꠤ ꠕꠣꠇꠦ। ꠀꠝꠤ ꠈꠣꠟꠤ ꠅꠄꠛꠍꠣꠁꠐ ꠛꠣꠘꠣꠁ ꠘꠣ; ꠁꠉꠥꠁꠘ꠆ꠞꠦ ꠌꠣꠟꠥ, ꠖꠦꠈꠣꠞ ꠝꠔꠧ ꠀꠞ ꠡꠝꠄꠞ ꠟꠉꠦ ꠀꠉꠥꠀꠁꠀ ꠞꠣꠈꠣꠞ ꠖꠣꠁꠔ꠆ꠔꠅ ꠘꠦꠁ।',
          cap1_tag1: 'ꠒꠦꠜꠦꠟꠙꠝꠦꠘ꠆ꠐ',
          cap1_tag2: 'ꠢꠥꠡ꠆ꠐꠤꠋ',
          cap1_tag6: 'ꠖꠦꠈꠣꠡꠥꠘꠣ',
          cap2_title: 'ꠒꠦꠐꠣ ꠝꠦꠘꠦꠎꠝꠦꠘ꠆ꠐ ꠀꠞ ꠅꠙꠣꠞꠦꠡꠘꠡ',
          cap2_p1: 'ꠛꠣꠞꠛꠣꠞ ꠇꠞꠣ ꠇꠣꠝ ꠘꠤꠎꠦ ꠕꠣꠇꠤ ꠇꠞꠔꠦ, ꠔꠁꠕ꠆ꠔ ꠉꠥꠍꠣꠁꠀ ꠞꠣꠈꠔꠦ ꠀꠞ ꠚꠞ꠆ꠝꠥꠟꠣ ꠅ ꠍ꠆ꠙ꠆ꠞꠦꠒꠡꠤꠐ ꠚꠣꠋꠡꠘ ꠖꠤꠀ ꠜꠣꠟꠣ ꠒꠦꠐꠣ ꠅꠀꠞ꠆ꠇꠚ꠆ꠟꠧ ꠛꠣꠘꠣꠁꠔꠦ ꠀꠝꠤ Microsoft Excel ꠛꠦꠛꠢꠣꠞ ꠇꠞꠤ। Excel-ꠞ ꠟꠉꠦ ꠒꠇꠥꠝꠦꠘ꠆ꠐꠦꠡꠘ, ꠞꠤꠙꠥꠞ꠆ꠐꠤꠋ, ꠒꠦꠐꠣ ꠄꠘ꠆ꠐ꠆ꠞꠤ ꠀꠞ ꠅꠚꠤꠡꠞ ꠇꠣꠝꠞ ꠟꠣꠉꠤ Microsoft Word, PowerPoint ꠀꠞ ꠞꠥꠎꠇꠣꠞ ꠅꠚꠤꠡ ꠍꠚ꠆ꠐꠅꠄꠀꠞꠧ ꠀꠝꠤ ꠖꠇ꠆ꠇ। ꠘꠤꠅꠝꠤꠔ ꠇꠣꠝꠃꠁꠘ꠆ꠞꠦ ꠀꠞꠧ ꠉꠥꠍꠣꠘꠥ, ꠘꠤꠞ꠆ꠜꠥꠟ ꠀꠞ ꠇꠝ ꠡꠝꠄꠧ ꠡꠦꠡ ꠇꠞꠣꠃ ꠀꠝꠣꠞ ꠟꠇ꠆ꠇꠧ।',
          cap2_p2: 'ꠀꠝꠤ UK-ꠞ ꠄꠇꠐꠣ ꠍꠤꠇꠤꠃꠞꠤꠐꠤ ꠄꠎꠦꠘ꠆ꠍꠤꠔ ꠄꠇ ꠛꠍꠞ ꠞꠤꠝꠥꠐꠟꠤ ',
          cap2_role: 'ꠅꠙꠣꠞꠦꠡꠘꠡ ꠝꠦꠘꠦꠎꠣꠞ',
          cap2_p3: ' ꠢꠤꠡꠣꠛꠦ ꠇꠣꠝ ꠇꠞꠍꠤ। ꠀꠝꠣꠞ ꠖꠣꠁꠔ꠆ꠔꠞ ꠝꠣꠏꠦ ꠀꠍꠤꠟ ꠡ꠆ꠐꠣꠚꠅꠇꠟꠞ ꠡꠝꠄ ꠑꠤꠇ ꠇꠞꠣ, ꠇꠞ꠆ꠝꠤꠞ ꠞꠦꠇꠞ꠆ꠒ ꠞꠣꠈꠣ, ꠇꠣꠝꠞ ꠖꠞꠇꠣꠞ ꠝꠤꠟꠣꠘꠤ ꠀꠞ ꠎꠞꠥꠞꠤ ꠅꠚꠤꠡ ꠇꠣꠉꠎꠙꠔ꠆ꠞ ꠒꠤꠎꠤꠐꠣꠟꠤ ꠎꠝꠣ ꠞꠣꠈꠣ। ꠞꠤꠝꠥꠐ ꠇꠣꠝꠧ ꠡ꠆ꠞꠤꠋꠈꠟꠣ ꠛꠎꠣꠄ ꠞꠣꠈꠣ, ꠞꠦꠇꠞ꠆ꠒ ꠢꠣꠟꠘꠣꠉꠣꠖ ꠞꠣꠈꠣ ꠀꠞ ꠞꠥꠎꠇꠣꠞ ꠅꠚꠤꠡ ꠇꠣꠝ ꠑꠤꠇꠝꠔꠧ ꠌꠣꠟꠣꠘꠤ ꠁ ꠇꠣꠝꠞ ꠝꠥꠟ ꠅꠋꠡ ꠀꠍꠤꠟ।',
          cap2_tag1: 'ꠍꠚ꠆ꠐꠅꠄꠀꠞ ꠌꠣꠟꠣꠘꠤ',
          cap2_tag2: 'ꠒꠦꠐꠣ ꠉꠥꠍꠣꠘꠤ',
          cap2_tag3: 'ꠒꠇꠥꠝꠦꠘ꠆ꠐꠦꠡꠘ',
          cap2_tag4: 'ꠙꠞꠤꠌꠣꠟꠘꠣ',
          cap3_title: 'ꠝꠦꠒꠤꠇꠦꠟ ꠐꠦꠇꠘꠥꠟꠎꠤ',
          cap3_p1: 'ꠄꠈꠘ ২০২৫-২৬ ꠡꠤꠇ꠆ꠇꠣꠛꠞ꠆ꠡꠧ ꠡꠞꠇꠣꠞꠤ ꠝꠦꠒꠤꠇꠦꠟ ꠐꠦꠇꠘꠥꠟꠎꠤ ꠙ꠆ꠞꠔꠤꠡ꠆ꠑꠣꠘ Institute of Health Technology-ꠔ Diploma in Laboratory Medicine ꠙꠠꠞꠣꠝ, ꠎꠦꠘꠧ ꠟꠦꠛꠞꠦꠐꠞꠤ ꠛꠤꠉ꠆ꠉꠣꠘ, ꠒꠣꠄꠉꠘꠡ꠆ꠐꠤꠇ ꠘꠤꠅꠝ ꠀꠞ ꠀꠗꠥꠘꠤꠇ ꠍꠤꠇꠤꠔ꠆ꠡꠣꠄ ꠝꠦꠒꠤꠇꠦꠟ ꠐꠦꠇꠘꠥꠟꠎꠤꠞ ꠜꠥꠝꠤꠇꠣ ꠟꠁꠀ ꠜꠤꠔ꠆ꠔꠤ ꠉꠠꠤꠀ ꠔꠥꠟꠞꠣꠝ।',
          cap3_tag1: 'ꠟꠦꠛꠞꠦꠐꠞꠤ ꠝꠦꠒꠤꠍꠤꠘ',
          cap3_tag2: 'ꠟꠦꠛꠞꠦꠐꠞꠤ ꠐꠦꠇꠘꠥꠟꠎꠤ',
          cap3_tag3: 'ꠟꠦꠛꠞꠦꠐꠞꠤ ꠡꠣꠄꠘ꠆ꠍ',
          cap4_title: 'ꠇꠣꠝꠞ ꠘꠤꠔꠤ',
          cap4_p1: 'ꠀꠝꠤ ꠈꠣꠟꠤ ꠇꠣꠝ ꠡꠦꠡ ꠇꠞꠣꠞ ꠟꠣꠉꠤ ꠘꠣ, ꠇꠣꠝꠞ ꠡꠑꠤꠇꠔꠣ, ꠜꠞꠡꠣ ꠀꠞ ꠟꠝ꠆ꠛꠣ ꠡꠝꠄꠞ ꠝꠣꠘꠞ ꠟꠣꠉꠤ ꠇꠣꠝ ꠇꠞꠤ। ꠑꠤꠇꠝꠔꠧ ꠇꠣꠝ ꠡꠦꠡ ꠇꠞꠔꠦ ꠀꠝꠤ ꠛꠣꠠꠔꠤ ꠝꠦꠢꠘꠔ ꠇꠞꠔꠦ, ꠌꠣꠙ ꠍꠣꠝꠟꠣꠁꠔꠦ ꠀꠞ ꠛꠣꠗꠣ ꠙꠣꠞ ꠅꠁꠔꠦ ꠞꠣꠎꠤ ꠕꠣꠇꠤ। ꠇꠥꠘꠥ ꠙ꠆ꠞꠎꠦꠇ꠆ꠐꠞ ꠖꠣꠁꠔ꠆ꠔ ꠘꠤꠟꠦ ꠢꠥꠞꠥ ꠕꠣꠇꠤ ꠛꠠ ꠢꠈꠟ ꠚꠟꠣꠚꠟꠞꠦ ꠘꠤꠎꠞ ꠖꠣꠁꠔ꠆ꠔ ꠝꠘꠦ ꠇꠞꠤ। ꠎꠟ꠆ꠖꠤ ꠡꠦꠡ ꠇꠞꠣꠞ ꠟꠣꠉꠤ ꠝꠣꠘ ꠇꠝꠣꠘꠤꠔ ꠀꠝꠤ ꠛꠤꠡ꠆ꠡꠣꠡ ꠇꠞꠤ ꠘꠣ। ꠎꠣꠞꠣ ꠜꠣꠟꠣ ꠇꠣꠝꠞ ꠙꠤꠍꠞ ꠝꠦꠢꠘꠔ ꠛꠥꠏꠂꠘ, ꠙꠦꠡꠣꠖꠣꠞ ꠇꠕꠣꠞ ꠝꠣꠘ ꠞꠣꠈꠂꠘ ꠀꠞ ꠛꠥꠏꠂꠘ ꠎꠦ AI ꠛꠣ ꠄꠇꠁ ꠐꠥꠟꠍ ꠕꠣꠇꠟꠦꠃ ꠁꠉꠥꠁꠘ ꠑꠤꠇꠝꠔꠧ ꠛꠦꠛꠢꠣꠞ ꠇꠞꠣꠞ ꠉꠤꠀꠘ, ꠛꠥꠖ꠆ꠗꠤ ꠀꠞ ꠖꠇ꠆ꠇꠔꠣ ꠘꠤꠎꠦ ꠕꠣꠇꠤ ꠀꠄ ꠘꠣ—ꠀꠝꠤ ꠔꠣꠞꠣꠞ ꠟꠉꠦ ꠇꠣꠝ ꠇꠞꠔꠦꠃ ꠉꠥꠞꠥꠔ꠆ꠔ ꠖꠦꠁ।',
          cap4_tag1: 'ꠖꠣꠁꠔ꠆ꠔꠛꠥꠗ',
          cap4_tag2: 'ꠎꠥꠉꠣꠎꠥꠉ',
          cap4_tag3: 'ꠗꠣꠞꠣꠛꠣꠢꠤꠇꠔꠣ',
          work_hist_heading: 'ꠀꠝꠣꠞ ꠇꠣꠝꠞ ꠎꠣꠉꠣ।',
          work_hist_sub: 'ꠛꠤꠜꠤꠘ꠆ꠘ ꠙ꠆ꠞꠔꠤꠡ꠆ꠑꠣꠘꠞ ꠟꠉꠦ ꠒꠤꠎꠤꠐꠣꠟ ꠇꠣꠝ—ꠡꠑꠤꠇ ꠒꠦꠟꠤꠜꠣꠞꠤ ꠀꠞ ꠟꠝ꠆ꠛꠣ ꠡꠝꠄꠞ ꠖꠦꠈꠣꠡꠥꠘꠣꠞ ꠃꠙꠞꠦ ꠉꠥꠞꠥꠔ꠆ꠔ ꠖꠤꠀ।',
          role1_title: 'ꠍꠤꠘꠤꠅꠞ ꠚ꠆ꠞꠘ꠆ꠐꠄꠘ꠆ꠒ ꠒꠦꠜꠦꠟꠙꠣꠞ',
          loc_uk_sylhet: 'UK ꠀꠞ Sylhet',
          role1_years: '১ ꠛꠍꠞ',
          role1_desc: 'ꠄꠇ ꠛꠍꠞꠞꠅ ꠛꠦꠡꠤ ꠡꠝꠄ ꠗꠞꠤ ꠀꠝꠤ Envision Analytics-ꠅ ꠍꠤꠘꠤꠅꠞ ꠚ꠆ꠞꠘ꠆ꠐꠄꠘ꠆ꠒ ꠒꠦꠜꠦꠟꠙꠣꠞ ꠢꠤꠡꠣꠛꠦ ꠛꠤꠜꠤꠘ꠆ꠘ ꠇ꠆ꠟꠣꠄꠘ꠆ꠐꠞ ꠅꠄꠛꠍꠣꠁꠐ ꠀꠞ ꠙ꠆ꠞꠎꠦꠇ꠆ꠐꠧ ꠇꠣꠝ ꠇꠞꠞꠣꠝ। ꠡꠥꠞꠥ ꠕꠣꠇꠤ ꠟꠦꠀꠃꠐ ꠀꠞ ꠚ꠆ꠞꠘ꠆ꠐꠄꠘ꠆ꠒ ꠉꠑꠘ ꠛꠣꠘꠣꠘꠤ, ꠁꠘ꠆ꠐꠣꠞꠚꠦꠍ ꠞꠦꠡ꠆ꠙꠘ꠆ꠍꠤꠜ ꠇꠞꠣ, ꠚꠣꠋꠡꠘꠣꠟꠤꠐꠤ ꠟꠣꠉꠣꠘꠤ, ꠡꠝꠡ꠆ꠡꠣ ꠑꠤꠇ ꠇꠞꠣ ꠀꠞ ꠅꠄꠛꠍꠣꠁꠐ ꠒꠤꠙ꠆ꠟꠄꠝꠦꠘ꠆ꠐꠞ ꠟꠣꠉꠤ ꠔꠁꠀꠞ ꠇꠞꠣ ꠀꠝꠣꠞ ꠇꠣꠝ। ꠖꠞꠇꠣꠞ ꠅꠁꠟꠦ ꠐꠤꠝꠞ ꠝꠣꠞ꠆ꠇꠦꠐꠤꠋ ꠇꠣꠝꠧꠅ ꠡꠣꠢꠣꠎ꠆ꠎ ꠇꠞꠤ, ꠔꠣꠁ ꠀꠝꠣꠞ ꠇꠣꠝ ꠈꠣꠟꠤ ꠒꠦꠜꠦꠟꠙꠝꠦꠘ꠆ꠐꠧꠃ ꠀꠐꠇꠣ ꠘꠣ।',
          role2_title: 'ꠒꠦꠜꠦꠟꠙꠣꠞ | ꠄꠕꠟꠦꠐ | ꠄꠝ꠆ꠛꠣꠍꠦꠒꠞ',
          loc_uk_sylhet_2: 'UK ꠀꠞ Sylhet',
          role2_years: '৩ ꠛꠍꠞ',
          role2_desc: 'ꠀꠝꠤ OYB International-ꠞ ꠅꠘꠟꠣꠁꠘ ꠃꠙꠡ꠆ꠕꠤꠔꠤ ꠍꠣꠝꠟꠣꠁ, ꠁꠉꠥꠞ ꠛ꠆ꠞꠦꠘ꠆ꠒ ꠄꠝ꠆ꠛꠣꠍꠦꠒꠞ ꠢꠤꠡꠣꠛꠦ ꠖꠣꠁꠔ꠆ꠔ ꠙꠣꠟꠘ ꠇꠞꠤ ꠀꠞ ꠙ꠆ꠞꠔꠤꠡ꠆ꠑꠣꠘꠞ ꠅꠚꠤꠡꠤꠀꠟ ꠅꠄꠛꠍꠣꠁꠐ ꠛꠣꠘꠣꠁꠍꠤ। OYB-ꠞ ꠟꠉꠦ ꠀꠝꠣꠞ ꠡꠚꠞ ꠡꠥꠞꠥ ꠅꠄ ২০২৩ ꠡꠣꠟꠧ ꠃꠖ꠆ꠛꠥꠗꠘꠤ ꠅꠘꠥꠡ꠆ꠑꠣꠘꠧ ꠡꠖꠡ꠆ꠡ ꠢꠤꠡꠣꠛꠦ ꠎꠥꠉ ꠖꠤꠀ। ꠡꠝꠄꠞ ꠟꠉꠦ ꠀꠝꠤ ꠄꠇꠎꠘ ꠡ꠆ꠙꠘ꠆ꠍꠞꠒ ꠄꠕꠟꠦꠐ ꠀꠞ ꠙ꠆ꠞꠔꠤꠎꠥꠉꠤꠔꠣꠝꠥꠟꠇ ꠞꠦꠍꠣꠞ ꠅꠁ, ꠀꠞ ꠀꠝꠣꠞ ꠞꠦꠍꠤꠋ ꠎꠤꠛꠘꠞ ꠡꠥꠞꠥꠞ ꠛꠍꠞꠃꠁꠘ꠆ꠔ OYB ꠢꠈꠟ ꠡꠝꠄ ꠀꠝꠣꠞ ꠙꠣꠡꠦ ꠀꠍꠤꠟ। ꠀꠝꠣꠞꠦ ꠀꠞꠧ ꠜꠣꠟꠣ ꠀꠞ ꠘꠤꠅꠝ ꠝꠣꠘꠣ ꠄꠕꠟꠦꠐ ꠛꠣꠘꠣꠁꠔꠦ ꠀꠞ ꠘꠤꠎꠞ ꠝꠣꠘ ꠛꠣꠠꠣꠁꠔꠦ ꠁ ꠙ꠆ꠞꠔꠤꠡ꠆ꠑꠣꠘ ꠛꠠ ꠜꠥꠝꠤꠇꠣ ꠞꠣꠈꠍꠦ। ꠀꠁꠎ OYB-ꠞ ꠟꠉꠦ ꠀꠝꠣꠞ ꠡꠝ꠆ꠙꠞ꠆ꠇ ꠈꠣꠟꠤ ꠈꠦꠟꠣꠗꠥꠟꠣꠔ ꠀꠐꠇꠣ ꠘꠣ; ꠁꠐꠣ ꠄꠇꠎꠘ ꠄꠕꠟꠦꠐ ꠢꠤꠡꠣꠛꠦ ꠀꠝꠣꠞ ꠅꠜꠤꠉ꠆ꠉꠔꠣꠞꠦ ꠅꠄꠛ ꠒꠦꠜꠦꠟꠙꠝꠦꠘ꠆ꠐ ꠀꠞ ꠒꠤꠎꠤꠐꠣꠟ ꠙꠞꠤꠌꠣꠟꠘꠣꠞ ꠇꠣꠝꠞ ꠟꠉꠦ ꠎꠥꠠꠍꠦ।',
          role3_org: 'ꠉꠥꠙꠘ ꠌꠥꠇ꠆ꠔꠤꠞ ꠜꠤꠔ꠆ꠔꠤꠔ',
          role3_title: 'ꠅꠄꠛ ꠒꠦꠜꠦꠟꠙꠣꠞ ꠀꠞ ꠒꠤꠎꠤꠐꠣꠟ ꠝꠦꠘꠦꠎꠣꠞ',
          role3_years: '২ ꠛꠍꠞ',
          role3_desc: 'ꠉꠥꠙꠘ ꠌꠥꠇ꠆ꠔꠤꠞ ꠀꠃꠔꠣꠄ ꠀꠝꠤ United Kingdom-ꠞ ꠄꠇꠐꠣ ꠍꠤꠇꠤꠃꠞꠤꠐꠤ ꠉ꠆ꠞꠥꠙ ꠄꠎꠦꠘ꠆ꠍꠤꠞ ꠒꠤꠎꠤꠐꠣꠟ ꠅꠙꠣꠞꠦꠡꠘꠡ ꠀꠞ ꠅꠄꠛꠍꠣꠁꠐ ꠒꠦꠜꠦꠟꠙꠝꠦꠘ꠆ꠐ ꠞꠤꠝꠥꠐꠟꠤ ꠍꠣꠝꠟꠣꠁ। ꠔꠣꠞꠣꠞ ꠅꠚꠤꠡꠤꠀꠟ ꠅꠄꠛꠍꠣꠁꠐ ꠛꠣꠘꠣꠘꠤ ꠀꠞ ꠒꠤꠙ꠆ꠟꠄꠝꠦꠘ꠆ꠐ, ꠅꠘꠟꠣꠁꠘ ꠃꠙꠡ꠆ꠕꠤꠔꠤ ꠌꠣꠟꠣꠘꠤ, ꠘꠤꠅꠝꠤꠔ ꠀꠙꠒꠦꠐ, ꠛꠣꠉ ꠑꠤꠇ ꠇꠞꠣ ꠀꠞ ꠢꠈꠟ ꠇꠤꠍꠥ ꠑꠤꠇꠝꠔꠧ ꠌꠣꠟꠥ ꠞꠣꠈꠣ ꠀꠝꠣꠞ ꠖꠣꠁꠔ꠆ꠔ। ꠒꠦꠜꠦꠟꠙꠝꠦꠘ꠆ꠐꠞ ꠟꠉꠦ ꠙ꠆ꠞꠔꠤꠡ꠆ꠑꠣꠘꠞ ꠅꠙꠣꠞꠦꠡꠘꠣꠟ ꠅꠀꠞ꠆ꠇꠚ꠆ꠟꠧ, Excel-ꠜꠤꠔ꠆ꠔꠤꠇ ꠍꠤꠡ꠆ꠐꠦꠝ, ꠡ꠆ꠐꠣꠚꠅꠇꠟꠞ ꠡꠝꠄꠡꠥꠌꠤ, ꠇꠞ꠆ꠝꠤꠞ ꠔꠁꠕ꠆ꠔ ꠀꠞ ꠞꠥꠎꠇꠣꠞ ꠒꠤꠎꠤꠐꠣꠟ ꠙ꠆ꠞꠡꠣꠡꠘꠅ ꠀꠝꠤ ꠍꠣꠝꠟꠣꠁ। ꠙ꠆ꠞꠔꠤꠡ꠆ꠑꠣꠘꠞ ꠙꠞꠤꠌꠄ ꠀꠞ ꠇ꠆ꠟꠣꠄꠘ꠆ꠐꠞ ꠔꠁꠕ꠆ꠔ ꠉꠥꠙꠘ ꠞꠣꠈꠣ ꠅꠁꠍꠦ।',
          board_title: 'ꠀꠝꠣꠞ ꠇꠣꠝꠃꠁꠘ',
          board_desc: 'ꠄꠈꠣꠘꠞ ꠢꠇꠟ ꠅꠄꠛꠍꠣꠁꠐ ꠄꠝꠘ ꠄꠇ ꠙ꠆ꠞꠇ꠆ꠞꠤꠀꠞ ꠙ꠆ꠞꠔꠤꠚꠟꠘ, ꠎꠦꠈꠣꠘꠧ ꠙꠕꠝ ꠒꠤꠎꠣꠁꠘ ꠀꠞ ꠇꠥꠒꠞ ꠙꠕꠝ ꠟꠣꠁꠘ ꠕꠣꠇꠤ ꠙ꠆ꠞꠒꠣꠇꠡꠘ, ꠒꠤꠙ꠆ꠟꠄꠝꠦꠘ꠆ꠐ ꠀꠞ ꠌꠟꠔꠤ ꠞꠇ꠆ꠈꠘꠣꠛꠦꠇ꠆ꠈꠘ ꠙꠞ꠆ꠎꠘ꠆ꠔ ꠢꠇꠟꠐꠣ ꠀꠝꠤ ꠡꠣꠝꠟꠣꠁ। ꠢꠇꠟ ꠈꠥꠐꠤꠘꠣꠐꠤ, ꠢꠇꠟ ꠚꠣꠋꠡꠘ, ꠢꠇꠟ ꠡꠝꠣꠗꠣꠘ—ꠁꠐꠞ ꠛꠣꠖꠦ ꠁꠐ ꠉꠣꠕꠤ ꠛꠣꠘꠣꠘꠤ।',
          board_cta: 'ꠙ꠆ꠞꠎꠦꠇ꠆ꠐ ꠡꠥꠞꠥ ꠇꠞꠂꠘ',
          board_more: 'ꠀꠞꠧ ...',
          ath_eyebrow: '০৫ / ꠡ꠆ꠇ꠆ꠞꠤꠘꠞ ꠛꠣꠁꠞꠦ',
          ath_title_1: 'ꠜꠤꠔꠞꠞ',
          ath_title_2: 'ꠄꠕꠟꠦꠐ।',
          ath_p1: 'ꠈꠦꠟꠣꠗꠥꠟꠣ ꠀꠝꠣꠞ ꠎꠤꠛꠘꠞ ꠇꠥꠘꠥ ꠍꠥꠐ ꠅꠋꠡ ꠘꠣ। ꠙ꠆ꠞꠔꠤꠎꠥꠉꠤꠔꠣꠝꠥꠟꠇ ꠍꠣꠁꠇ꠆ꠟꠤꠋ ꠀꠝꠣꠞꠦ ꠡꠤꠈꠣꠁꠍꠦ ꠇꠤꠟꠣ ꠙ꠆ꠞꠡ꠆ꠔꠥꠔꠤ ꠘꠦꠅꠀ ꠟꠣꠉꠦ, ꠀꠉꠛꠣꠠꠣ ꠝꠣꠙꠣ ꠟꠣꠉꠦ ꠀꠞ ꠌꠣꠙꠞ ꠝꠣꠏꠦꠅ ꠑꠣꠘ꠆ꠒꠣ ꠕꠣꠇꠣ ꠟꠣꠉꠦ। Sylhet-ꠞ ꠁꠡ꠆ꠕꠣꠘꠤꠅ ꠁꠜꠦꠘ꠆ꠐ ꠣꠇꠤ ꠡꠥꠞꠥ ꠇꠞꠤ ꠎꠣꠔꠤꠅ ꠙꠞ꠆ꠎꠣꠄꠞ ꠞꠦꠍ ꠙꠞ꠆ꠎꠘ꠆ꠔ ꠀꠝꠤ Bangladesh ꠎꠥꠠꠤ ꠙ꠆ꠞꠔꠤꠎꠥꠉꠤꠔꠣꠔ ꠀꠋꠡꠧ ꠘꠤꠍꠤ।',
          ath_p2: 'ꠀꠝꠣꠞ ꠙ꠆ꠞꠔꠤꠎꠥꠉꠤꠔꠣꠞ ꠅꠜꠤꠉ꠆ꠉꠔꠣ ꠝꠣꠃꠘ꠆ꠐꠦꠘ ꠛꠣꠁꠇꠤꠋ ꠀꠞ ꠐꠣꠁꠝ ꠐ꠆ꠞꠣꠄꠣꠟꠧ। ꠚꠟꠣꠚꠟꠞ ꠝꠔꠧꠃ ꠀꠝꠤ ꠙꠥꠞꠣ ꠇꠣꠝꠞ ꠗꠣꠞꠣꠞꠦꠅ ꠡꠝꠣꠘ ꠉꠥꠞꠥꠔ꠆ꠔ ꠖꠦꠁ—ꠛꠤꠀꠘꠦꠞ ꠡꠥꠞꠥ, ꠢꠥꠞꠥ ꠢꠥꠞꠥ ꠃꠘ꠆ꠘꠔꠤ ꠀꠞ ꠞꠥꠎ ꠚꠤꠞꠤꠀ ꠀꠅꠀꠞ ꠘꠤꠅꠝ।',
          ath_quote: '“ꠢꠈꠟꠞ ꠍꠦꠄ ꠛꠠ ꠅꠅꠀꠐꠣꠃ ꠝꠥꠟ ꠇꠕꠣ ꠘꠣ; ꠉꠔꠇꠣꠁꠟꠞ ꠍꠦꠄ ꠀꠁꠎ ꠘꠤꠎꠞꠦ ꠀꠞꠧ ꠄꠇꠐꠥ ꠜꠣꠟꠣ ꠇꠞꠣꠃ ꠀꠡꠟ।”',
          cadet_title_1: 'ꠜꠤꠔꠞꠞ',
          cadet_title_2: 'ꠇꠦꠒꠦꠐ।',
          cadet_p1: 'Bangladesh National Cadet Corps (BNCC)-ꠔ ꠇꠦꠒꠦꠐ ꠢꠤꠡꠣꠛꠦ ꠇꠣꠝ ꠇꠞꠣꠄ ꠀꠝꠣꠞ ꠝꠣꠏꠦ ꠡ꠆ꠞꠤꠋꠈꠟꠣ, ꠘꠦꠔ꠆ꠞꠤꠔ꠆ꠔ ꠀꠞ ꠘꠣꠉꠞꠤꠇ ꠖꠣꠁꠔ꠆ꠔꠛꠥꠗ ꠀꠞꠧ ꠝꠎꠛꠥꠔ ꠇꠞꠍꠦ। ꠟꠉꠞ ꠇꠦꠒꠦꠐꠅꠇꠟꠞ ꠟꠉꠦ ꠐ꠆ꠞꠦꠘꠤꠋ ꠀꠝꠣꠞꠦ ꠁ ꠡ꠆ꠕꠤꠞꠔꠣ ꠀꠞ ꠎꠛꠣꠛꠖꠤꠢꠤꠔꠣ ꠖꠤꠍꠦ, ꠎꠦꠐꠣ ꠀꠝꠤ ꠙ꠆ꠞꠔꠤꠐꠣ ꠙ꠆ꠞꠎꠦꠇ꠆ꠐꠧ ꠘꠤꠀ ꠀꠁ।',
          cadet_p2: 'ꠙꠦꠞꠦꠒ ꠉ꠆ꠞꠣꠃꠘ꠆ꠒꠞ ꠒ꠆ꠞꠤꠟ ꠕꠣꠇꠤ ꠡꠥꠞꠥ ꠇꠞꠤ ꠝꠣꠑꠞ ꠇꠣꠝ—BNCC-ꠞ ꠅꠜꠤꠉ꠆ꠉꠔꠣ ꠀꠝꠣꠞ ꠙꠞꠤꠇꠟ꠆ꠙꠘꠣ ꠇꠞꠣ, ꠌꠣꠙꠞ ꠝꠣꠏꠦ ꠝꠣꠔꠣ ꠀꠞ ꠖꠦꠅꠀ ꠇꠕꠣ ꠞꠣꠈꠣꠞ ꠈꠝꠔꠣꠞꠦ ꠗꠣꠞꠣꠟꠧ ꠇꠞꠍꠦ।',
          cadet_quote: '“ꠡ꠆ꠞꠤꠋꠈꠟꠣꠃ ꠅꠁꠟꠧ ꠁꠌ꠆ꠍꠣ ꠀꠞ ꠇꠣꠝꠧ ꠇꠞꠣꠞ ꠝꠣꠏꠞ ꠙꠥꠟ।”',
          lab_eyebrow: '০৫.২ / ꠟꠦꠛꠞꠦꠐꠞꠤ ꠝꠦꠒꠤꠍꠤꠘ',
          lab_title_1: 'ꠟꠦꠛꠧ',
          lab_title_2: 'ꠘꠤꠞ꠆ꠜꠥꠟꠔꠣ।',
          lab_p1: 'Institute of Health Technology, Sylhet-ꠅ Laboratory Medicine-ꠅ ꠙꠠꠥꠀ ꠙꠦꠞꠣꠝꠦꠒꠤꠇꠦꠟ ꠍꠣꠔ꠆ꠞ ꠢꠤꠡꠣꠛꠦ, ꠘꠤꠞ꠆ꠜꠥꠟꠔꠣ ꠀꠝꠣꠞ ꠉꠦꠍꠦ ꠇꠥꠘꠥ ꠍꠣꠠ ꠘꠣꠁ ꠀꠞ ꠡꠑꠤꠇ ꠘꠤꠅꠝꠃ ꠚꠟꠣꠚꠟ ꠑꠤꠇ ꠇꠞꠦ।',
          lab_p2: 'ꠀꠝꠣꠞ ꠐ꠆ꠞꠦꠘꠤꠋꠞ ꠝꠥꠟ ꠎꠣꠉꠣ ꠅꠁꠟꠧ ꠇ꠆ꠟꠤꠘꠤꠇꠦꠟ ꠟꠦꠛꠞꠦꠐꠞꠤ ꠛꠤꠡ꠆ꠟꠦꠡꠘ ꠀꠞ ꠒꠣꠄꠉꠘꠡ꠆ꠐꠤꠇꠍ, ꠛꠣꠄꠅꠝꠦꠒꠤꠇꠦꠟ ꠘꠝꠥꠘꠣ ꠔꠁꠀꠞ ꠀꠞ ꠙꠞꠤꠇ꠆ꠇꠣ, ꠛꠂꠉ꠆ꠉꠣꠘꠤꠇ ꠒꠇꠥꠝꠦꠘ꠆ꠐꠦꠡꠘ ꠀꠞ ꠝꠦꠒꠤꠇꠦꠟ ꠘꠤꠞꠣꠙꠔ꠆ꠔꠣ ꠘꠤꠅꠝ ꠇꠠꠣꠇꠠꠤꠜꠣꠛꠦ ꠝꠣꠘꠣ।',
          lab_quote: '“ꠟꠦꠛꠞꠦꠐꠞꠤꠞ ꠘꠤꠞ꠆ꠜꠥꠟꠔꠣꠃ ꠙ꠆ꠞꠔꠤꠐꠣ ꠞꠥꠉ ꠘꠤꠞ꠆ꠘꠄꠞ ꠘꠤꠞꠛ ꠜꠤꠔ꠆ꠔꠤ।”',
          contact_eyebrow: '০৬ / ꠝꠣꠔ ꠡꠥꠞꠥ ꠇꠞꠂꠘ',
          contact_title_1: 'ꠝꠘꠧ ꠇꠥꠘꠥ',
          contact_title_2: 'ꠚꠤꠇꠤꠞ ꠀꠍꠦꠘꠤ?',
          contact_p: 'ꠅꠄꠛ ꠒꠦꠜꠦꠟꠙꠝꠦꠘ꠆ꠐ ꠙ꠆ꠞꠎꠦꠇ꠆ꠐ, ꠒꠤꠎꠤꠐꠣꠟ ꠝꠦꠘꠦꠎꠝꠦꠘ꠆ꠐ ꠟꠁꠀ ꠇꠕꠣ ꠀꠞ ꠙꠦꠡꠣꠖꠣꠞ ꠡꠢꠎꠥꠉꠤꠔꠣꠞ ꠟꠣꠉꠤ ꠀꠝꠤ ꠈꠥꠟꠣ ꠀꠍꠤ। ꠀꠚꠘꠣꠞ ꠉꠦꠍꠦ ꠡꠣꠚ ꠇꠥꠘꠥ ꠙ꠆ꠟꠦꠘ ꠕꠣꠇꠥꠇ ꠛꠣ ꠈꠣꠟꠤ ꠄꠇꠐꠣ ꠀꠁꠒꠤꠀ ꠟꠁꠀ ꠝꠣꠔꠔꠦ ꠌꠣꠁꠟꠦ ꠀꠝꠣꠞꠦ ꠝꠦꠍꠦꠎ ꠖꠤꠔꠦ ꠙꠣꠞꠂꠘ।',
          contact_cta: 'ꠁꠝꠦꠁꠟ ꠇꠞꠂꠘ',
          contact_email_label: 'ꠁꠝꠦꠁꠟ',
          contact_based_label: 'ꠎꠣꠉꠣ',
          contact_working_label: 'ꠇꠣꠝ ꠇꠞꠤ',
          contact_working_val: 'UK ꠀꠞ ꠛꠣꠁꠞꠞ ꠇ꠆ꠟꠣꠄꠘ꠆ꠐꠅꠇꠟꠞ ꠟꠉꠦ',
          contact_status_label: 'ꠄꠈꠘꠇꠣꠞ ꠅꠛꠡ꠆ꠕꠣ',
          contact_status_val: 'ꠛꠣꠍꠣꠁ ꠇꠞꠣ ꠙ꠆ꠞꠎꠦꠇ꠆ꠐꠞ ꠟꠣꠉꠤ ꠈꠥꠟꠣ'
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
        const heroNames = {
          'en-GB': { label: 'Shamvil Rahman', first: 'Shamvil ', last: 'Rahman.', script: 'latin', code: 'en' },
          bn: { label: 'শামভীল রহমান', first: 'শামভীল ', last: 'রহমান', script: 'non-latin', code: 'bn' },
          ja: { label: 'シャムビル・ラフマン', first: 'シャムビル', last: '・ラフマン', script: 'jp', code: 'ja' },
          ru: { label: 'Шамвил Рахман', first: 'Шамвил ', last: 'Рахман', script: 'cyrillic', code: 'ru' },
          hi: { label: 'शामवील रहमान', first: 'शामवील ', last: 'रहमान', script: 'non-latin', code: 'hi' },
          ur: { label: 'شامویل رحمن', first: 'شامویل ', last: 'رحمن', script: 'non-latin', code: 'ur' },
          es: { label: 'Shamvil Rahman', first: 'Shamvil ', last: 'Rahman.', script: 'latin', code: 'es' },
          ar: { label: 'شامويل رحمن', first: 'شامويل ', last: 'رحمن', script: 'non-latin', code: 'ar' },
          syl: { label: 'ꠡꠣꠝꠜꠤꠟ ꠞꠢꠝꠣꠘ', first: 'ꠡꠣꠝꠜꠤꠟ ', last: 'ꠞꠢꠝꠣꠘ', script: 'non-latin', code: 'syl' }
        };
        const heroInfo = heroNames[lang] || heroNames['en-GB'];
        const heroHeading = document.getElementById('heroName');
        if (heroHeading) {
          heroHeading.setAttribute('aria-label', heroInfo.label);
          if (reduced) {
            heroHeading.dataset.lang = heroInfo.code;
            heroHeading.dataset.script = heroInfo.script;
            heroHeading.innerHTML = `${heroInfo.first}<span>${heroInfo.last}</span>`;
          }
        }
        if (themeToggle) {
          const isLight = root.getAttribute('data-theme') === 'light';
          const themeLabels = {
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
          const nextLabel = themeLabels[lang] || themeLabels['en-GB'];
          themeToggle.setAttribute('aria-label', nextLabel);
          themeToggle.setAttribute('title', nextLabel);
        }
        SiteStorage.set('preferredLang', lang, TRANSLATABLE_LANGS);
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
          }
        });
      }

      if (hero && heroNav && brandEl && ctaEl) {
        let isPulled = false;
        let lastHeroScrollY = Math.max(0, window.scrollY);

        const setPullOffsets = () => {
          const centerX = window.innerWidth / 2;
          const brandRect = brandEl.getBoundingClientRect();
          const ctaRect = ctaEl.getBoundingClientRect();
          brandEl.style.setProperty('--pull-x', `${centerX - (brandRect.left + brandRect.width / 2)}px`);
          ctaEl.style.setProperty('--pull-x', `${centerX - (ctaRect.left + ctaRect.width / 2)}px`);
        };

        const updateHeroNavPull = () => {
          const currentScrollY = Math.max(0, window.scrollY);
          const heroHeight = hero.offsetHeight || window.innerHeight;
          const heroRect = hero.getBoundingClientRect();
          const scrollingUp = currentScrollY < lastHeroScrollY;
          const pastThreshold = currentScrollY >= heroHeight * 0.4;
          const heroOnScreen = heroRect.bottom > 70 && heroRect.top < window.innerHeight;

          if (!isPulled && pastThreshold && !scrollingUp) {
            setPullOffsets();
            heroNav.classList.add('is-pulled');
            if (langSwitcher) langSwitcher.classList.add('is-visible');
            isPulled = true;
          } else if (isPulled && (!pastThreshold || (scrollingUp && heroOnScreen))) {
            heroNav.classList.remove('is-pulled');
            if (langSwitcher) {
              langSwitcher.classList.remove('is-visible');
              setLangMenuOpen(false);
            }
            isPulled = false;
          }

          lastHeroScrollY = currentScrollY;
        };

        window.addEventListener('scroll', updateHeroNavPull, { passive: true });
        window.addEventListener('resize', () => {
          if (!isPulled) setPullOffsets();
        }, { passive: true });
      }

      if (!reduced && window.gsap && window.ScrollTrigger) {
        gsap.registerPlugin(ScrollTrigger);

        if (hero) {
          ScrollTrigger.create({
            trigger: hero,
            start: 'top top',
            end: 'bottom top',
            pin: true,
            pinSpacing: false,
            invalidateOnRefresh: true
          });
        }

        const athleteSection = document.getElementById('athlete');
        if (athleteSection) {
          let athleteLocked = false;
          let hasLockedAthleteEntry = false;
          let athleteLockTimer = null;
          let unlockAthleteSection = null;
          const scrollKeys = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

          const lockAthleteSection = () => {
            if (window.matchMedia('(max-width: 760px)').matches) return;
            if (athleteLocked || hasLockedAthleteEntry) return;
            hasLockedAthleteEntry = true;
            athleteLocked = true;
            athleteSection.classList.add('athlete--locked');

            const blockIfInAthlete = (e) => {
              if (athleteLocked && (e.target === athleteSection || athleteSection.contains(e.target))) {
                e.preventDefault();
                e.stopPropagation();
              }
            };
            const blockWheelOrTouch = (e) => {
              if (!athleteLocked) return;
              const targetEl = e.target;
              const isNav = targetEl && targetEl.closest && targetEl.closest('nav, .nav, .nav-links-fixed, header');
              if (!isNav) {
                e.preventDefault();
              }
            };
            const blockScrollKeys = (e) => {
              if (athleteLocked && scrollKeys.has(e.key)) {
                e.preventDefault();
              }
            };
            const allowNavClick = (e) => {
              const targetEl = e.target;
              if (targetEl && targetEl.closest && targetEl.closest('nav, .nav, .nav-links-fixed')) {
                if (unlockAthleteSection) unlockAthleteSection();
              }
            };

            unlockAthleteSection = () => {
              athleteLocked = false;
              clearTimeout(athleteLockTimer);
              athleteSection.classList.remove('athlete--locked');
              window.removeEventListener('wheel', blockWheelOrTouch);
              window.removeEventListener('touchmove', blockWheelOrTouch);
              window.removeEventListener('keydown', blockScrollKeys);
              document.removeEventListener('click', allowNavClick, true);
              athleteSection.removeEventListener('pointerdown', blockIfInAthlete, true);
              athleteSection.removeEventListener('click', blockIfInAthlete, true);
            };

            window.addEventListener('wheel', blockWheelOrTouch, { passive: false });
            window.addEventListener('touchmove', blockWheelOrTouch, { passive: false });
            window.addEventListener('keydown', blockScrollKeys, { passive: false });
            document.addEventListener('click', allowNavClick, true);
            athleteSection.addEventListener('pointerdown', blockIfInAthlete, true);
            athleteSection.addEventListener('click', blockIfInAthlete, true);

            clearTimeout(athleteLockTimer);
            athleteLockTimer = setTimeout(unlockAthleteSection, 500);
          };

          ScrollTrigger.create({
            trigger: athleteSection,
            start: 'top top',
            end: 'bottom top',
            onEnter: lockAthleteSection,
            onLeaveBack: () => {
              hasLockedAthleteEntry = false;
            }
          });
        }

        const mm = gsap.matchMedia();

        mm.add('(min-width: 761px)', () => {
          const athletePanel = document.querySelector('.athlete-panel--athlete');
          const cadetPanel = document.querySelector('.athlete-panel--cadet');
          const labPanel = document.querySelector('.athlete-panel--lab');
          const flipCard = document.getElementById('athleteFlipCard');
          const frontImg = document.getElementById('athleteFrontImg');
          if (!athletePanel || !cadetPanel || !labPanel || !flipCard || !frontImg) return;

          const athleteSrc = 'assets/images/athlete.jpg';
          const labSrc = 'assets/images/lab-student.jpg';
          let currentFront = 'athlete';

          const syncFrontFace = () => {
            const rot = Number(gsap.getProperty(flipCard, 'rotateY')) || 0;
            const nextFront = rot >= 180 ? 'lab' : 'athlete';
            if (nextFront !== currentFront) {
              currentFront = nextFront;
              frontImg.src = nextFront === 'lab' ? labSrc : athleteSrc;
              frontImg.alt = nextFront === 'lab'
                ? 'Shamvil Rahman — Laboratory Medicine Student'
                : 'Shamvil Rahman — Athlete';
            }
          };

          gsap.set(athletePanel, { y: 0, opacity: 1 });
          gsap.set(cadetPanel, { y: () => window.innerHeight * 1.05, opacity: 1 });
          gsap.set(labPanel, { y: () => window.innerHeight * 1.05, opacity: 1 });
          gsap.set(flipCard, { rotateY: 0 });
          syncFrontFace();

          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: '#athlete',
              start: 'top top',
              end: () => `+=${Math.round(window.innerHeight * 3.4)}`,
              pin: true,
              scrub: 0.6,
              invalidateOnRefresh: true,
              anticipatePin: 1,
              onUpdate: syncFrontFace
            }
          });

          // 5 -> 5.1
          tl.to(athletePanel, {
            y: () => -window.innerHeight * 1.05,
            ease: 'none',
            duration: 0.42
          }, 0);

          tl.to(flipCard, {
            rotateY: 180,
            ease: 'power1.inOut',
            duration: 0.50
          }, 0.10);

          tl.to(cadetPanel, {
            y: 0,
            ease: 'none',
            duration: 0.46
          }, 0.32);

          // 5.1 -> 5.2
          tl.to(cadetPanel, {
            y: () => -window.innerHeight * 1.05,
            ease: 'none',
            duration: 0.42
          }, 0.92);

          tl.to(flipCard, {
            rotateY: 360,
            ease: 'power1.inOut',
            duration: 0.50
          }, 1.02);

          tl.to(labPanel, {
            y: 0,
            ease: 'none',
            duration: 0.46
          }, 1.24);

          tl.to({}, { duration: 0.15 });
        });

        mm.add('(max-width: 760px)', () => {
          if (window.ScrollToPlugin) {
            gsap.registerPlugin(ScrollToPlugin);
          }
          ScrollTrigger.config({ ignoreMobileResize: true });
          document.body.classList.add('gsap-mobile');

          // GSAP smooth scrolling for in-page anchor links on mobile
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
                  duration: 1.05,
                  scrollTo: href === '#home' ? { y: 0, autoKill: true } : { y: target, offsetY: 72, autoKill: true },
                  ease: 'power3.inOut'
                });
              };
              link.addEventListener('click', handler, true);
              mobileAnchorHandlers.push({ link, handler });
            });
          }

          // Hero subtle scroll parallax on mobile
          if (hero) {
            const heroContent = hero.querySelector('.hero-content');
            const heroMetaEl = hero.querySelector('.hero-meta');
            if (heroContent) {
              gsap.to(heroContent, {
                y: -38,
                opacity: 0.25,
                ease: 'none',
                scrollTrigger: {
                  trigger: hero,
                  start: 'top top',
                  end: 'bottom top',
                  scrub: 0.5
                }
              });
            }
            if (heroMetaEl) {
              gsap.to(heroMetaEl, {
                opacity: 0,
                y: 12,
                ease: 'none',
                scrollTrigger: {
                  trigger: hero,
                  start: 'top top',
                  end: '35% top',
                  scrub: 0.4
                }
              });
            }
          }

          // About section staggered copy + portrait parallax
          const introCopyChildren = gsap.utils.toArray('#about .intro-copy > *');
          if (introCopyChildren.length) {
            gsap.from(introCopyChildren, {
              y: 26,
              opacity: 0,
              duration: 0.75,
              stagger: 0.1,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: '#about .intro-copy',
                start: 'top 84%',
                once: true
              }
            });
          }

          const introMedia = document.querySelector('#about .intro-media');
          if (introMedia) {
            gsap.from(introMedia, {
              y: 30,
              scale: 0.94,
              opacity: 0,
              duration: 0.85,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: introMedia,
                start: 'top 86%',
                once: true
              }
            });
          }

          // Statement section
          const statementItems = gsap.utils.toArray('.statement-mark, .statement h2');
          if (statementItems.length) {
            gsap.from(statementItems, {
              y: 28,
              opacity: 0,
              duration: 0.8,
              stagger: 0.12,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: '.statement',
                start: 'top 84%',
                once: true
              }
            });
          }

          // Section headings
          gsap.utils.toArray('.section-head').forEach((head) => {
            gsap.from(head.children, {
              y: 24,
              opacity: 0,
              duration: 0.72,
              stagger: 0.1,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: head,
                start: 'top 86%',
                once: true
              }
            });
          });

          // Capabilities cards
          gsap.utils.toArray('#expertise .cap').forEach((card, idx) => {
            gsap.from(card, {
              y: 34,
              scale: 0.97,
              opacity: 0,
              duration: 0.75,
              delay: idx === 0 ? 0 : 0.04,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: card,
                start: 'top 88%',
                once: true
              }
            });
          });

          // Experience timeline roles
          gsap.utils.toArray('#experience .role').forEach((role) => {
            gsap.from(role, {
              y: 30,
              opacity: 0,
              duration: 0.75,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: role,
                start: 'top 88%',
                once: true
              }
            });
          });

          // Mobile Hamburger Menu with GSAP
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

          const syncMobThemeIcon = () => {
            if (!mobThemeBtn) return;
            const isLight = root.getAttribute('data-theme') !== 'dark';
            const ic = mobThemeBtn.querySelector('i');
            if (ic) ic.className = isLight ? 'ph ph-moon' : 'ph ph-sun';
          };
          syncMobThemeIcon();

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
          const onDrawerEsc = (e) => {
            if (e.key === 'Escape' && isDrawerOpen) closeDrawer();
          };
          const onDrawerLinkClick = () => closeDrawer();

          hamBtn?.addEventListener('click', onHamClick);
          navClose?.addEventListener('click', closeDrawer);
          mobThemeBtn?.addEventListener('click', onMobThemeClick);
          document.addEventListener('keydown', onDrawerEsc);
          navDrawer?.querySelectorAll('a').forEach((a) => a.addEventListener('click', onDrawerLinkClick));
          const onMobLangBtnClick = (e) => {
            e.stopPropagation();
            setMobLangOpen(!isMobLangOpen);
          };
          const onMobLangDocClick = (e) => {
            if (isMobLangOpen && mobLangMenu && !mobLangMenu.contains(e.target) && e.target !== mobLangBtn) {
              setMobLangOpen(false);
            }
          };
          mobLangBtn?.addEventListener('click', onMobLangBtnClick);
          navDrawer?.addEventListener('click', onMobLangDocClick);
          mobLangOpts.forEach((opt) => {
            opt.addEventListener('click', () => {
              const targetLang = opt.dataset.lang;
              const desktopOpt = document.querySelector(`.lang-option[data-lang="${targetLang}"]`);
              if (desktopOpt) desktopOpt.click();
              syncMobLangActive();
              setMobLangOpen(false);
            });
          });

          // Phone-only Athlete section GSAP reveal
          const mobAthleteKids = gsap.utils.toArray('#athlete .athlete-mobile-only > *');
          if (mobAthleteKids.length) {
            gsap.from(mobAthleteKids, {
              y: 28,
              opacity: 0,
              duration: 0.78,
              stagger: 0.1,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: '#athlete .athlete-mobile-only',
                start: 'top 85%',
                once: true
              }
            });
          }

          // Contact panel
          const contactPanel = document.querySelector('#contact .contact-panel');
          if (contactPanel) {
            gsap.from(contactPanel, {
              y: 34,
              scale: 0.98,
              opacity: 0,
              duration: 0.8,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: contactPanel,
                start: 'top 86%',
                once: true
              }
            });
          }

          // Footer social items
          const footerSocials = gsap.utils.toArray('.footer-social-item');
          if (footerSocials.length) {
            gsap.from(footerSocials, {
              y: 16,
              opacity: 0,
              duration: 0.55,
              stagger: 0.05,
              ease: 'power2.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: '.footer-connect',
                start: 'top 90%',
                once: true
              }
            });
          }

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
            setMobLangOpen(false);
            document.removeEventListener('keydown', onDrawerEsc);
            navDrawer?.querySelectorAll('a').forEach((a) => a.removeEventListener('click', onDrawerLinkClick));
            if (navDrawer) {
              navDrawer.classList.remove('is-open');
              navDrawer.setAttribute('aria-hidden', 'true');
            }
          };
        });

        const mainEl = document.querySelector('main');
        if (footer && mainEl) {
          const syncFooterReveal = () => {
            gsap.set(footer, { clearProps: 'transform' });
            const footerHeight = footer.offsetHeight;
            if (footerHeight <= window.innerHeight) {
              footer.style.position = 'fixed';
              footer.style.left = '0';
              footer.style.right = '0';
              footer.style.bottom = '0';
              mainEl.style.marginBottom = `${footerHeight}px`;
            } else {
              footer.style.position = 'relative';
              footer.style.left = '';
              footer.style.right = '';
              footer.style.bottom = '';
              mainEl.style.marginBottom = '';
            }
          };

          syncFooterReveal();
          ScrollTrigger.addEventListener('refreshInit', syncFooterReveal);
          ScrollTrigger.refresh();
        }
      }
      const heroName = document.getElementById('heroName');
      const nameVariants = [
        { first: 'Shamvil', last: 'Rahman.', sep: ' ', lang: 'en', dir: 'ltr', script: 'latin' },
        { first: 'シャムビル', last: '・ラフマン', sep: '', lang: 'ja', dir: 'ltr', script: 'jp' },
        { first: 'ꠡꠣꠝꠜꠤꠟ', last: 'ꠞꠢꠝꠣꠘ', sep: ' ', lang: 'syl', dir: 'ltr', script: 'non-latin' },
        { first: 'শামভীল', last: 'রহমান', sep: ' ', lang: 'bn', dir: 'ltr', script: 'non-latin' },
        { first: 'شامويل', last: 'رحمن', sep: ' ', lang: 'ar', dir: 'rtl', script: 'non-latin' },
        { first: 'Шамвил', last: 'Рахман', sep: ' ', lang: 'ru', dir: 'ltr', script: 'cyrillic' },
        { first: 'शामवील', last: 'रहमान', sep: ' ', lang: 'hi', dir: 'ltr', script: 'non-latin' }
      ];

      let scrambleStarted = false;
      function startHeroNameScramble() {
        if (scrambleStarted || reduced || !heroName) return;
        scrambleStarted = true;

        const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter
          ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
          : null;
        const toGraphemes = (str) => segmenter
          ? Array.from(segmenter.segment(str), s => s.segment)
          : Array.from(str);

        const preparedVariants = nameVariants.map(v => {
          const firstG = toGraphemes(v.first);
          const lastG = toGraphemes(v.last);
          return {
            ...v,
            firstG,
            lastG,
            pool: firstG.concat(lastG).filter(g => g.trim().length > 0)
          };
        });
        const allGlyphs = preparedVariants.flatMap(v => v.pool);

        const lastSpan = heroName.querySelector('span') || document.createElement('span');
        const firstNode = document.createTextNode((preparedVariants[0].first) + preparedVariants[0].sep);
        heroName.replaceChildren(firstNode, lastSpan);

        const renderName = (firstText, sepText, lastText) => {
          firstNode.nodeValue = firstText + sepText;
          lastSpan.textContent = lastText;
        };

        const applyVariantMeta = (variant) => {
          if (heroName.dataset.script !== variant.script) heroName.dataset.script = variant.script;
          if (heroName.dataset.lang !== variant.lang) heroName.dataset.lang = variant.lang;
          if (heroName.lang !== variant.lang) heroName.lang = variant.lang;
          if (heroName.dir !== variant.dir) heroName.dir = variant.dir;
        };

        let index = 0;
        const HOLD_MS = 1500;
        const SCRAMBLE_MS = 650;
        const INITIAL_SCRAMBLE_MS = 900;
        const GLYPH_TICK_MS = 32;

        const runScramble = (fromItem, toItem, durationMs, initialPool, onDone) => {
          const fromFirstLen = fromItem.firstG.length;
          const fromLastLen = fromItem.lastG.length;
          const toFirst = toItem.firstG;
          const toLast = toItem.lastG;
          const fallbackPool = initialPool || fromItem.pool;
          const targetPool = toItem.pool;

          const totalSlots = Math.max(fromFirstLen, toFirst.length) + Math.max(fromLastLen, toLast.length);
          const randomSlots = new Array(totalSlots);
          const pickFrom = (pool) => pool[Math.floor(Math.random() * pool.length)] || '';

          const refreshRandomSlots = (progress) => {
            const activePool = progress >= 0.25 && targetPool.length ? targetPool : fallbackPool;
            for (let i = 0; i < totalSlots; i++) {
              randomSlots[i] = pickFrom(activePool);
            }
          };

          refreshRandomSlots(0);

          const startTime = performance.now();
          let lastGlyphTime = startTime;
          let lastSettledFirst = -1;
          let lastSettledLast = -1;
          let metaSwitched = false;

          const step = (now) => {
            const elapsed = now - startTime;
            const rawProgress = Math.min(1, elapsed / durationMs);
            const progress = 1 - Math.pow(1 - rawProgress, 2);

            if (!metaSwitched && rawProgress >= 0.25) {
              metaSwitched = true;
              applyVariantMeta(toItem);
            }

            if (rawProgress >= 1) {
              applyVariantMeta(toItem);
              renderName(toItem.first, toItem.sep, toItem.last);
              onDone();
              return;
            }

            const firstLen = Math.round(fromFirstLen + (toFirst.length - fromFirstLen) * progress);
            const lastLen = Math.round(fromLastLen + (toLast.length - fromLastLen) * progress);
            const settledFirst = Math.floor(progress * toFirst.length);
            const settledLast = Math.floor(progress * toLast.length);

            const glyphDue = (now - lastGlyphTime) >= GLYPH_TICK_MS;
            if (glyphDue) {
              lastGlyphTime = now;
              refreshRandomSlots(rawProgress);
            }

            if (glyphDue || settledFirst !== lastSettledFirst || settledLast !== lastSettledLast) {
              lastSettledFirst = settledFirst;
              lastSettledLast = settledLast;

              let firstOut = '';
              for (let i = 0; i < firstLen; i++) {
                firstOut += i < settledFirst && i < toFirst.length ? toFirst[i] : randomSlots[i];
              }

              let lastOut = '';
              const lastOffset = Math.max(fromFirstLen, toFirst.length);
              for (let i = 0; i < lastLen; i++) {
                lastOut += i < settledLast && i < toLast.length ? toLast[i] : randomSlots[lastOffset + i];
              }

              const sep = rawProgress >= 0.25 ? toItem.sep : fromItem.sep;
              renderName(firstOut, sep, lastOut);
            }

            requestAnimationFrame(step);
          };

          requestAnimationFrame(step);
        };

        const cycleNext = () => {
          if (document.hidden) {
            setTimeout(cycleNext, 400);
            return;
          }

          const fromItem = preparedVariants[index];
          const nextIndex = (index + 1) % preparedVariants.length;
          const toItem = preparedVariants[nextIndex];

          runScramble(fromItem, toItem, SCRAMBLE_MS, null, () => {
            index = nextIndex;
            setTimeout(cycleNext, HOLD_MS);
          });
        };

        const entryItem = preparedVariants[0];
        runScramble(entryItem, entryItem, INITIAL_SCRAMBLE_MS, allGlyphs, () => {
          index = 0;
          setTimeout(cycleNext, HOLD_MS);
        });
      }
    })();

(function () {
      const hasGsap = typeof gsap !== "undefined";
      const hasScrollTrigger = typeof ScrollTrigger !== "undefined";
      if (hasGsap && hasScrollTrigger) {
        gsap.registerPlugin(ScrollTrigger);
      }

      const canvas = document.getElementById("webgl-canvas");
      const boardLayer = document.getElementById("board-layer");
      const cards = Array.from(document.querySelectorAll(".disorganized-card"));
      const wraps = cards.map((c) => c.parentElement);
      const fallbackBg = document.getElementById("fallback-bg");
      const copyItems = Array.from(document.querySelectorAll("#board-copy .copy-item"));

      // Exact measured board bounds in watermarked_img_17918762120715051318.jpg (1405 x 704)
      const IMG_W = 1405;
      const IMG_H = 704;
      const IMG_ASPECT = IMG_W / IMG_H;
      // Measured from the plaster board (incl. its dark frame) in the 1405 x 704 wall image
      const BOARD_CX = 0.505;
      const BOARD_CY = 0.490;
      const BOARD_NORM_W = 0.365;
      const BOARD_NORM_H = 0.340;

      const PLANE_H = 5.0;
      const PLANE_W = PLANE_H * IMG_ASPECT;
      const BOARD_WORLD_X = (BOARD_CX - 0.5) * PLANE_W;
      const BOARD_WORLD_Y = (0.5 - BOARD_CY) * PLANE_H;
      const BOARD_WORLD_W = BOARD_NORM_W * PLANE_W;
      const BOARD_WORLD_H = BOARD_NORM_H * PLANE_H;

      const state = {
        progress: 0,
        display: 0,
        mouseX: 0,
        mouseY: 0,
        targetMouseX: 0,
        targetMouseY: 0,
        boardRevealed: false
      };

      // --- Three.js Scene Setup ---
      let renderer, scene, camera, wallMesh, particlesMesh;
      const FOV = 42;
      const TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

      function computeCameraEndpoints() {
        const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
        // Start: wide courtyard framing (cover height cleanly without edge gaps)
        const zCoverH = PLANE_H / (2 * TAN_HALF_FOV);
        const zCoverW = PLANE_W / (2 * TAN_HALF_FOV * aspect);
        const zStart = Math.min(zCoverH, zCoverW) * 0.98;

        // End: zoom IN so the board fills the screen cleanly (never zoom out on narrow screens)
        const zBoardH = (BOARD_WORLD_H * 0.8) / (2 * TAN_HALF_FOV);
        const zBoardW = (BOARD_WORLD_W * 0.8) / (2 * TAN_HALF_FOV * aspect);
        const zEnd = Math.min(zBoardH, zBoardW);

        return { zStart, zEnd };
      }

      let camBounds = computeCameraEndpoints();

      function initThree() {
        try {
          renderer = new THREE.WebGLRenderer({
            canvas: canvas,
            antialias: true,
            alpha: false,
            powerPreference: "high-performance"
          });
        } catch (err) {
          console.warn("WebGL unavailable, using CSS fallback", err);
          return;
        }

        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setSize(window.innerWidth, window.innerHeight);

        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x0e0d0c);

        camera = new THREE.PerspectiveCamera(
          FOV,
          window.innerWidth / Math.max(window.innerHeight, 1),
          0.1,
          50
        );
        camera.position.set(0, 0, camBounds.zStart);

        const wallImgSrc = document.getElementById("fallback-bg").src;

        const img = new Image();
        img.onload = function () {
          const texture = new THREE.Texture(img);
          texture.needsUpdate = true;
          texture.minFilter = THREE.LinearMipmapLinearFilter;
          texture.magFilter = THREE.LinearFilter;
          texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

          const geometry = new THREE.PlaneGeometry(PLANE_W, PLANE_H, 16, 8);

          const material = new THREE.ShaderMaterial({
            uniforms: {
              uTexture: { value: texture },
              uProgress: { value: 0 },
              uMouse: { value: new THREE.Vector2(0, 0) },
              uTime: { value: 0 }
            },
            vertexShader: `
              uniform sampler2D uTexture;
              uniform float uProgress;
              uniform vec2 uMouse;
              varying vec2 vUv;
              varying float vDepth;

              void main() {
                vUv = uv;
                vec4 tex = texture2D(uTexture, uv);
                float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));

                // Micro 3D architectural relief without warping straight brick/window lines
                float relief = (lum - 0.45) * 0.06;

                vec3 pos = position;
                pos.z += relief * (1.0 - uProgress * 0.5);
                vDepth = pos.z;

                gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
              }
            `,
            fragmentShader: `
              uniform sampler2D uTexture;
              uniform float uProgress;
              varying vec2 vUv;
              varying float vDepth;

              void main() {
                vec4 color = texture2D(uTexture, vUv);
                // Subtle micro-contrast & warm filmic tone
                vec3 col = color.rgb;
                col = mix(col, smoothstep(0.02, 0.98, col), 0.12);
                // Very subtle depth shading
                col *= 0.96 + 0.08 * clamp(vDepth + 0.5, 0.0, 1.0);
                gl_FragColor = vec4(col, 1.0);
              }
            `
          });

          wallMesh = new THREE.Mesh(geometry, material);
          scene.add(wallMesh);
          const fb = document.getElementById("fallback-bg");
          if (fb) fb.style.opacity = "0";
          requestRender();
        };
        img.onerror = function () { console.warn("Wall texture failed to load"); };
        img.src = wallImgSrc;

      }

      const titleEl = document.querySelector("#board-copy h2");
      const articleEl = document.querySelector("#board-copy p");
      const ctaEl = document.querySelector("#board-copy .copy-cta");

      const workSection = document.getElementById("work");

      // --- Board Reveal GSAP Timeline ---
      let boardTl = null;

      if (hasGsap) {
        boardTl = gsap.timeline({ paused: true });
        if (titleEl) {
          gsap.set(titleEl, {
            opacity: 0,
            y: 24,
            force3D: true
          });
        }
        if (articleEl) {
          gsap.set(articleEl, {
            opacity: 0,
            y: 20,
            force3D: true
          });
        }
        if (ctaEl) {
          gsap.set(ctaEl, {
            opacity: 0,
            y: 16,
            pointerEvents: "none",
            force3D: true
          });
        }
        cards.forEach((card) => {
          gsap.set(card, {
            opacity: 0,
            y: 26,
            scale: 0.96,
            rotation: 0,
            force3D: true
          });
        });

        boardTl
          .to(
            boardLayer,
            {
              opacity: 1,
              duration: 0.3,
              ease: "power2.out",
              onStart: () => {
                boardLayer.classList.add("is-active");
                boardLayer.setAttribute("aria-hidden", "false");
              }
            },
            0
          )
          .to(
            titleEl,
            {
              opacity: 1,
              y: 0,
              duration: 0.75,
              ease: "power3.out",
              force3D: true
            },
            0.06
          )
          .to(
            articleEl,
            {
              opacity: 1,
              y: 0,
              duration: 0.7,
              ease: "power3.out",
              force3D: true
            },
            0.16
          )
          .to(
            ctaEl,
            {
              opacity: 1,
              y: 0,
              duration: 0.65,
              ease: "power3.out",
              force3D: true,
              onStart: () => {
                if (ctaEl) ctaEl.style.pointerEvents = "auto";
              }
            },
            0.28
          )
          .to(
            cards,
            {
              opacity: 1,
              y: 0,
              scale: 1,
              rotation: 0,
              duration: 0.75,
              stagger: 0.1,
              ease: "power3.out",
              force3D: true
            },
            0.18
          );
      }

      function hideBoardImmediately() {
        state.boardRevealed = false;
        if (ctaEl && hasGsap) {
          gsap.killTweensOf(ctaEl);
          gsap.set(ctaEl, { opacity: 0, pointerEvents: "none" });
        }
        if (boardTl) {
          boardTl.progress(0).pause();
        } else {
          boardLayer.style.opacity = "0";
          if (ctaEl) {
            ctaEl.style.opacity = "0";
            ctaEl.style.pointerEvents = "none";
          }
        }
        boardLayer.classList.remove("is-active");
        boardLayer.setAttribute("aria-hidden", "true");
      }

      function handleScrollProgress(raw) {
        const zoomP = Math.min(raw / 0.9, 1);
        state.progress = zoomP * zoomP * (3 - 2 * zoomP);
        requestRender();

        if (raw >= 0.88 && !state.boardRevealed) {
          state.boardRevealed = true;
          if (boardTl) boardTl.play(0);
          else {
            boardLayer.style.opacity = "1";
            boardLayer.classList.add("is-active");
            if (ctaEl) {
              ctaEl.style.opacity = "1";
              ctaEl.style.pointerEvents = "auto";
            }
          }
        } else if (raw < 0.86 && state.boardRevealed) {
          // Instant vanish (no reverse animation) when scrolling back up; WebGL zoom undoes backwards smoothly
          hideBoardImmediately();
        }
      }

      if (hasGsap && hasScrollTrigger) {
        ScrollTrigger.create({
          trigger: "#scroll-track",
          start: "top top",
          end: "bottom bottom",
          onUpdate: (self) => handleScrollProgress(self.progress)
        });
      } else {
        window.addEventListener("scroll", () => {
          const max = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
          handleScrollProgress(Math.min(Math.max(window.scrollY / max, 0), 1));
        });
      }

      // --- Mouse 3D Parallax (only active while scrolling, disabled once revealed) ---
      window.addEventListener("pointermove", (e) => {
        if (state.boardRevealed) return;
        state.targetMouseX = (e.clientX / window.innerWidth - 0.5) * 2;
        state.targetMouseY = (e.clientY / window.innerHeight - 0.5) * 2;
        requestRender();
      });

      // --- On-Demand Smooth Render Loop (avoids idle GPU/CPU lag) ---
      let isWorkVisible = true;
      if ("IntersectionObserver" in window && workSection) {
        const io = new IntersectionObserver(
          (entries) => {
            isWorkVisible = entries[0].isIntersecting;
            if (isWorkVisible) requestRender();
          },
          { rootMargin: "200px 0px" }
        );
        io.observe(workSection);
      }

      const clock = new THREE.Clock();
      let rafRunning = false;

      function requestRender() {
        if (!rafRunning && isWorkVisible) {
          rafRunning = true;
          requestAnimationFrame(animate);
        }
      }

      function animate() {
        rafRunning = false;
        if (!isWorkVisible) return;

        state.mouseX += (state.targetMouseX - state.mouseX) * 0.1;
        state.mouseY += (state.targetMouseY - state.mouseY) * 0.1;

        state.display += (state.progress - state.display) * 0.28;
        const p = state.display;
        const t = clock.getElapsedTime();

        if (renderer && scene && camera) {
          const baseX = THREE.MathUtils.lerp(0, BOARD_WORLD_X, p);
          const baseY = THREE.MathUtils.lerp(0, BOARD_WORLD_Y, p);
          const baseZ = THREE.MathUtils.lerp(camBounds.zStart, camBounds.zEnd, p);

          const parallaxAmp = state.boardRevealed ? 0 : THREE.MathUtils.lerp(0.24, 0.06, p);
          camera.position.x = baseX + state.mouseX * parallaxAmp;
          camera.position.y = baseY - state.mouseY * parallaxAmp * 0.7;
          camera.position.z = baseZ;

          camera.lookAt(
            baseX + state.mouseX * parallaxAmp * 0.25,
            baseY - state.mouseY * parallaxAmp * 0.18,
            0
          );

          if (wallMesh) {
            wallMesh.material.uniforms.uProgress.value = p;
            wallMesh.material.uniforms.uMouse.value.set(state.mouseX, state.mouseY);
            wallMesh.material.uniforms.uTime.value = t;
          }

          renderer.render(scene, camera);
        }

        if (!renderer && fallbackBg) {
          fallbackBg.style.transformOrigin = (BOARD_CX * 100) + "% " + (BOARD_CY * 100) + "%";
          fallbackBg.style.transform = `scale(${(1 + p * 2.6).toFixed(3)})`;
        }

        const stillSettling =
          Math.abs(state.progress - state.display) > 0.0008 ||
          (!state.boardRevealed &&
            (Math.abs(state.targetMouseX - state.mouseX) > 0.002 ||
              Math.abs(state.targetMouseY - state.mouseY) > 0.002));

        if (stillSettling) {
          requestRender();
        }
      }

      // --- Resize Handling ---
      window.addEventListener("resize", () => {
        camBounds = computeCameraEndpoints();
        if (renderer && camera) {
          camera.aspect = window.innerWidth / Math.max(window.innerHeight, 1);
          camera.updateProjectionMatrix();
          renderer.setSize(window.innerWidth, window.innerHeight);
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        }
        if (hasScrollTrigger) ScrollTrigger.refresh();
        requestRender();
      });

      initThree();
      animate();
    })();

(function () {
      const trigger = document.getElementById("moreCardTrigger");
      const backdrop = document.getElementById("accessDeniedBackdrop");
      const closeBtn = document.getElementById("accessDeniedClose");
      const cancelBtn = document.getElementById("accessDeniedCancel");
      if (!trigger || !backdrop) return;

      function openAccessModal() {
        backdrop.classList.add("is-open");
        backdrop.setAttribute("aria-hidden", "false");
        if (cancelBtn) cancelBtn.focus();
      }

      function closeAccessModal() {
        backdrop.classList.remove("is-open");
        backdrop.setAttribute("aria-hidden", "true");
        trigger.focus();
      }

      trigger.addEventListener("click", openAccessModal);
      if (closeBtn) closeBtn.addEventListener("click", closeAccessModal);
      if (cancelBtn) cancelBtn.addEventListener("click", closeAccessModal);
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeAccessModal();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && backdrop.classList.contains("is-open")) {
          closeAccessModal();
        }
      });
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
