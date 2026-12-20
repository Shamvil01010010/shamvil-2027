(function () {
      const root = document.documentElement;
      const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      function getStored(key, fallback) {
        try { return localStorage.getItem(key) || fallback; }
        catch (_) { return fallback; }
      }
      function setStored(key, val) {
        try { localStorage.setItem(key, val); }
        catch (_) { }
      }

      /* --- THEME TOGGLE --- */
      const themeToggle = document.getElementById('themeToggle');
      const mobileThemeToggle = document.getElementById('mobileThemeToggle');
      const themeMeta = document.querySelector('meta[name="theme-color"]');

      function applyTheme(theme) {
        const isDark = theme === 'dark';
        root.setAttribute('data-theme', isDark ? 'dark' : 'light');
        if (themeMeta) themeMeta.setAttribute('content', isDark ? '#000000' : '#fbfbfd');
        const iconClass = isDark ? 'ph ph-sun' : 'ph ph-moon';
        const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';
        [themeToggle, mobileThemeToggle].forEach(btn => {
          if (!btn) return;
          const icon = btn.querySelector('i');
          if (icon) icon.className = iconClass;
          btn.setAttribute('aria-label', label);
          btn.setAttribute('title', label);
        });
      }

      applyTheme(getStored('theme', 'light'));

      function toggleTheme() {
        const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        setStored('theme', next);
      }
      if (themeToggle) themeToggle.addEventListener('click', toggleTheme);
      if (mobileThemeToggle) mobileThemeToggle.addEventListener('click', toggleTheme);

      /* --- SLIDING NAV INDICATOR (copied from about.html) --- */
      let refreshNavIndicator = () => { };
      (function () {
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
          } catch (_) { }

          const targetLeft = active.offsetLeft;
          const targetWidth = active.offsetWidth;
          if (!reduced && prev && typeof prev.left === 'number' && typeof prev.width === 'number') {
            placeIndicator(prev.left, prev.width, false);
            requestAnimationFrame(() => placeIndicator(targetLeft, targetWidth, true));
          } else {
            placeIndicator(targetLeft, targetWidth, false);
          }

          window.addEventListener('resize', refreshNavIndicator, { passive: true });
          if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(refreshNavIndicator).catch(() => { });
          }
        }

        nav.querySelectorAll('a').forEach(link => {
          link.addEventListener('click', () => {
            const source = active || link;
            try {
              sessionStorage.setItem('nav_prev_pill', JSON.stringify({
                left: source.offsetLeft,
                width: source.offsetWidth
              }));
            } catch (_) { }
          });
        });
      })();

      /* --- LANGUAGE SWITCHER WITH SLIDING HIGHLIGHT (copied from about.html) --- */
      const TRANSLATIONS = {
        'en-GB': {
          nav_contact: 'Talk to me', nav_home: 'Home', nav_about: 'About',
          nav_live_works: 'Live Works', nav_contact_link: 'Contact', theme_label: 'Theme',
          lang_tooltip: 'Change Language', page_eyebrow: 'Selected Builds',
          page_title_1: 'My', page_title_2: 'creations.',
          page_desc: 'Every website here reflects a process I handle from the first design and line of code to production, deployment, and ongoing maintenance. Every detail, every function, every fix, built brick by brick.',
          case_study: 'Case Study', meta_category: 'Category', meta_delivered: 'Delivered',
          meta_modules: 'Key Modules', meta_status: 'Live Status', meta_role: 'Role',
          meta_scope: 'Scope', meta_contribution: 'Contribution',
          cta_live: 'Live Experience', cta_next: 'Next Build', cta_athlete_page: 'Athlete Profile Page',
          capture_label: 'Screen Recordings — Desktop & Mobile',
          next_project_label: 'Next project →', back_top_arrow: 'Back to top ↑',
          confidential_title: 'Confidential', cta_request_access: 'Request Access',
          footer_title: 'Find me online.', footer_sub: 'Check out my social media accounts and connect with me'
        },
        es: {
          nav_contact: 'Hablemos', nav_home: 'Inicio', nav_about: 'Sobre mí',
          nav_live_works: 'Proyectos', nav_contact_link: 'Contacto', theme_label: 'Tema',
          lang_tooltip: 'Cambiar idioma', page_eyebrow: 'Proyectos seleccionados',
          page_title_1: 'Mis', page_title_2: 'creaciones.',
          page_desc: 'Cada sitio web aquí refleja un proceso que gestiono desde el primer diseño y línea de código hasta producción, despliegue y mantenimiento continuo.',
          case_study: 'Caso de estudio', meta_category: 'Categoría', meta_delivered: 'Entregado',
          meta_modules: 'Módulos', meta_status: 'Estado en vivo', meta_role: 'Rol',
          meta_scope: 'Alcance', meta_contribution: 'Contribución',
          cta_live: 'Ver sitio en vivo', cta_next: 'Siguiente', cta_athlete_page: 'Perfil de atleta',
          capture_label: 'Grabaciones de pantalla — Escritorio y móvil',
          next_project_label: 'Siguiente proyecto →', back_top_arrow: 'Volver arriba ↑',
          confidential_title: 'Confidencial', cta_request_access: 'Solicitar acceso',
          footer_title: 'Encuéntrame en línea.', footer_sub: 'Explora mis redes sociales y conéctate conmigo'
        },
        bn: {
          nav_contact: 'কথা বলুন', nav_home: 'হোম', nav_about: 'আমার সম্পর্কে',
          nav_live_works: 'লাইভ কাজ', nav_contact_link: 'যোগাযোগ', theme_label: 'থিম',
          lang_tooltip: 'ভাষা পরিবর্তন করুন', page_eyebrow: 'নির্বাচিত কাজ',
          page_title_1: 'আমার', page_title_2: 'সৃষ্টি।',
          page_desc: 'এখানে প্রতিটি ওয়েবসাইট প্রথম ডিজাইন ও কোড লেখা থেকে শুরু করে প্রোডাকশন, ডিপ্লয়মেন্ট ও রক্ষণাবেক্ষণ পর্যন্ত আমার পুরো কাজের প্রক্রিয়া তুলে ধরে।',
          case_study: 'কেস স্টাডি', meta_category: 'বিভাগ', meta_delivered: 'সম্পন্ন কাজ',
          meta_modules: 'মূল ফিচার', meta_status: 'লাইভ অবস্থা', meta_role: 'ভূমিকা',
          meta_scope: 'কাজের পরিধি', meta_contribution: 'অবদান',
          cta_live: 'লাইভ ওয়েবসাইট দেখুন', cta_next: 'পরবর্তী কাজ', cta_athlete_page: 'অ্যাথলেট প্রোফাইল',
          capture_label: 'স্ক্রিন রেকর্ডিং — ডেস্কটপ ও মোবাইল',
          next_project_label: 'পরবর্তী প্রজেক্ট →', back_top_arrow: 'উপরে যান ↑',
          confidential_title: 'গোপনীয়', cta_request_access: 'অ্যাক্সেস চাইুন',
          footer_title: 'অনলাইনে আমাকে খুঁজুন।', footer_sub: 'আমার সোশ্যাল মিডিয়া অ্যাকাউন্টগুলো দেখুন এবং যুক্ত থাকুন'
        },
        ja: {
          nav_contact: 'お問い合わせ', nav_home: 'ホーム', nav_about: '自己紹介',
          nav_live_works: '制作実績', nav_contact_link: '連絡先', theme_label: 'テーマ',
          lang_tooltip: '言語を変更', page_eyebrow: '制作実績',
          page_title_1: '制作', page_title_2: '作品。',
          page_desc: 'ここにあるすべてのウェブサイトは、最初のデザインとコードから本番公開、保守運用まで一貫して手掛けたものです。',
          case_study: 'ケーススタディ', meta_category: 'カテゴリー', meta_delivered: '担当範囲',
          meta_modules: '主な機能', meta_status: '公開状況', meta_role: '役割',
          meta_scope: '範囲', meta_contribution: '貢献内容',
          cta_live: 'サイトを見る', cta_next: '次の制作物', cta_athlete_page: '選手プロフィール',
          capture_label: '画面収録 — デスクトップ & モバイル',
          next_project_label: '次のプロジェクト →', back_top_arrow: 'トップへ戻る ↑',
          confidential_title: '非公開案件', cta_request_access: 'アクセスをリクエスト',
          footer_title: 'オンラインで繋がる。', footer_sub: '各種SNSアカウントはこちらからご覧いただけます'
        },
        ru: {
          nav_contact: 'Связаться', nav_home: 'Главная', nav_about: 'Обо мне',
          nav_live_works: 'Проекты', nav_contact_link: 'Контакты', theme_label: 'Тема',
          lang_tooltip: 'Сменить язык', page_eyebrow: 'Избранные работы',
          page_title_1: 'Мои', page_title_2: 'работы.',
          page_desc: 'Каждый сайт здесь отражает полный цикл моей работы: от первого макета и строки кода до запуска и поддержки.',
          case_study: 'Кейс', meta_category: 'Категория', meta_delivered: 'Реализация',
          meta_modules: 'Модули', meta_status: 'Статус', meta_role: 'Роль',
          meta_scope: 'Объём', meta_contribution: 'Вклад',
          cta_live: 'Открыть сайт', cta_next: 'Следующий проект', cta_athlete_page: 'Профиль атлета',
          capture_label: 'Запись экрана — десктоп и мобильный',
          next_project_label: 'Следующий проект →', back_top_arrow: 'Наверх ↑',
          confidential_title: 'Конфиденциально', cta_request_access: 'Запросить доступ',
          footer_title: 'Я в сети.', footer_sub: 'Мои социальные сети и контакты'
        },
        hi: {
          nav_contact: 'बात करें', nav_home: 'होम', nav_about: 'मेरे बारे में',
          nav_live_works: 'लाइव कार्य', nav_contact_link: 'संपर्क', theme_label: 'थीम',
          lang_tooltip: 'भाषा बदलें', page_eyebrow: 'चुनिंदा कार्य',
          page_title_1: 'मेरी', page_title_2: 'रचनाएँ।',
          page_desc: 'यहाँ हर वेबसाइट पहले डिज़ाइन और कोड से लेकर लाइव डिप्लॉयमेंट और रखरखाव तक की पूरी प्रक्रिया को दर्शाती है।',
          case_study: 'केस स्टडी', meta_category: 'श्रेणी', meta_delivered: 'कार्य',
          meta_modules: 'मुख्य फीचर्स', meta_status: 'लाइव स्थिति', meta_role: 'भूमिका',
          meta_scope: 'दायरा', meta_contribution: 'योगदान',
          cta_live: 'लाइव वेबसाइट देखें', cta_next: 'अगला प्रोजेक्ट', cta_athlete_page: 'एथलीट प्रोफ़ाइल',
          capture_label: 'स्क्रीन रिकॉर्डिंग — डेस्कटॉप और मोबाइल',
          next_project_label: 'अगला प्रोजेक्ट →', back_top_arrow: 'ऊपर जाएं ↑',
          confidential_title: 'गोपनीय', cta_request_access: 'एक्सेस का अनुरोध करें',
          footer_title: 'ऑनलाइन जुड़ें।', footer_sub: 'मेरे सोशल मीडिया अकाउंट देखें और जुड़ें'
        },
        ur: {
          nav_contact: 'بات کریں', nav_home: 'ہوم', nav_about: 'میرے بارے میں',
          nav_live_works: 'لائیو کام', nav_contact_link: 'رابطہ', theme_label: 'تھیم',
          lang_tooltip: 'زبان تبدیل کریں', page_eyebrow: 'منتخب کام',
          page_title_1: 'میری', page_title_2: 'تخلیقات۔',
          page_desc: 'یہاں موجود ہر ویب سائٹ پہلے ڈیزائن اور کوڈ سے لے کر ڈپلائمنٹ اور دیکھ بھال تک کے پورے عمل کی عکاسی کرتی ہے۔',
          case_study: 'کیس اسٹڈی', meta_category: 'زمرہ', meta_delivered: 'کام',
          meta_modules: 'فیچرز', meta_status: 'لائیو اسٹیٹس', meta_role: 'کردار',
          meta_scope: 'دائرہ کار', meta_contribution: 'حصہ داری',
          cta_live: 'لائیو ویب سائٹ', cta_next: 'اگلا پراجیکٹ', cta_athlete_page: 'ایتھلیٹ پروفائل',
          capture_label: 'اسکرین ریکارڈنگ — ڈیسک ٹاپ اور موبائل',
          next_project_label: 'اگلا پراجیکٹ →', back_top_arrow: 'اوپر جائیں ↑',
          confidential_title: 'خفیہ', cta_request_access: 'رسائی کی درخواست کریں',
          footer_title: 'آن لائن رابطہ کریں۔', footer_sub: 'میرے سوشل میڈیا اکاؤنٹس دیکھیں'
        },
        ar: {
          nav_contact: 'تحدث معي', nav_home: 'الرئيسية', nav_about: 'نبذة عني',
          nav_live_works: 'الأعمال', nav_contact_link: 'تواصل', theme_label: 'المظهر',
          lang_tooltip: 'تغيير اللغة', page_eyebrow: 'أعمال مختارة',
          page_title_1: 'إبداعات', page_title_2: 'مختارة.',
          page_desc: 'يعكس كل موقع هنا عملية متكاملة أتولاها من أول تصميم وسطر برمجي حتى النشر والصيانة المستمرة.',
          case_study: 'دراسة حالة', meta_category: 'الفئة', meta_delivered: 'التنفيذ',
          meta_modules: 'المكونات', meta_status: 'الحالة', meta_role: 'الدور',
          meta_scope: 'النطاق', meta_contribution: 'المساهمة',
          cta_live: 'زيارة الموقع', cta_next: 'المشروع التالي', cta_athlete_page: 'ملف الرياضي',
          capture_label: 'تسجيلات الشاشة — سطح المكتب والجوال',
          next_project_label: 'المشروع التالي →', back_top_arrow: 'العودة للأعلى ↑',
          confidential_title: 'سري', cta_request_access: 'طلب الوصول',
          footer_title: 'تجدني عبر الإنترنت.', footer_sub: 'تصفح حساباتي على مواقع التواصل وتواصل معي'
        },
        syl: {
          nav_contact: 'ꠝꠣꠔꠂꠘ', nav_home: 'ꠢꠥꠝ', nav_about: 'ꠀꠝꠣꠞ ꠛꠤꠡꠄ',
          nav_live_works: 'ꠟꠣꠁꠜ ꠇꠣꠝ', nav_contact_link: 'ꠎꠥꠉꠣꠎꠥꠉ', theme_label: 'ꠕꠤꠝ',
          lang_tooltip: 'ꠝꠣꠔ ꠛꠖꠟꠣꠁꠘ', page_eyebrow: 'ꠀꠝꠣꠞ ꠇꠣꠝ',
          page_title_1: 'ꠀꠝꠣꠞ', page_title_2: 'ꠡ꠆ꠞꠤꠡ꠆ꠐꠤ।',
          page_desc: 'Every website here reflects a process I handle from the first design and line of code to production, deployment, and ongoing maintenance.',
          case_study: 'Case Study', meta_category: 'Category', meta_delivered: 'Delivered',
          meta_modules: 'Key Modules', meta_status: 'Live Status', meta_role: 'Role',
          meta_scope: 'Scope', meta_contribution: 'Contribution',
          cta_live: 'Live Experience', cta_next: 'Next Build', cta_athlete_page: 'Athlete Profile Page',
          capture_label: 'Screen Recordings — Desktop & Mobile',
          next_project_label: 'Next project →', back_top_arrow: 'Back to top ↑',
          confidential_title: 'Confidential', cta_request_access: 'Request Access',
          footer_title: 'Find me online.', footer_sub: 'Check out my social media accounts and connect with me'
        }
      };

      const langSwitcher = document.getElementById('langSwitcher');
      const langTrigger = document.getElementById('langTrigger');
      const langList = document.getElementById('langList');
      const langHighlight = document.getElementById('langHighlight');
      const langOptions = langList ? Array.from(langList.querySelectorAll('.lang-option')) : [];
      const mobileLangBtn = document.getElementById('mobileLangBtn');
      const mobileLangMenu = document.getElementById('mobileLangMenu');

      const moveLangHighlight = (targetBtn, animate = true) => {
        if (!langHighlight || !targetBtn) return;
        if (!animate) langHighlight.style.transition = 'none';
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
          const activeOption = langList && (langList.querySelector('.lang-option.is-active') || langOptions[0]);
          requestAnimationFrame(() => moveLangHighlight(activeOption, false));
        }
      };

      function applyLanguage(lang) {
        const dict = TRANSLATIONS[lang] || TRANSLATIONS['en-GB'];
        root.setAttribute('lang', lang === 'en-GB' ? 'en' : lang);
        root.dataset.i18nLang = lang;
        root.setAttribute('dir', (lang === 'ar' || lang === 'ur') ? 'rtl' : 'ltr');
        document.querySelectorAll('[data-i18n]').forEach(el => {
          const key = el.getAttribute('data-i18n');
          if (dict[key]) el.textContent = dict[key];
        });
        document.querySelectorAll('.lang-option, .mobile-lang-option').forEach(btn => {
          const active = btn.getAttribute('data-lang') === lang;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-selected', String(active));
        });
        setStored('preferredLang', lang);
        requestAnimationFrame(() => {
          refreshNavIndicator();
          refreshTopBarPull();
        });
      }

      /* --- TOP BAR PULL & HIDE ON FOOTER (copied from about.html) --- */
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
            setFooterHidden(currentScrollY >= lastScrollY);
          } else {
            setFooterHidden(false);
          }
          lastScrollY = currentScrollY;
        }, { passive: true });
      }

      const topBar = document.querySelector('.top-bar');
      const brandEl = topBar && topBar.querySelector('.brand');
      const ctaEl = topBar && topBar.querySelector('.nav-contact');
      const firstSection = document.querySelector('main > header, main > section');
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

      /* Apply saved language now that nav helpers exist */
      applyLanguage(getStored('preferredLang', 'en-GB'));
      if (langList) {
        const initActive = langList.querySelector('.lang-option.is-active') || langOptions[0];
        moveLangHighlight(initActive, false);
      }

      if (langTrigger && langSwitcher) {
        langTrigger.addEventListener('click', (e) => {
          e.stopPropagation();
          setLangMenuOpen(!langSwitcher.classList.contains('is-open'));
        });
      }

      langOptions.forEach(btn => {
        btn.addEventListener('click', () => {
          moveLangHighlight(btn, true);
          applyLanguage(btn.getAttribute('data-lang'));
        });
      });

      if (mobileLangBtn && mobileLangMenu) {
        mobileLangBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const open = mobileLangMenu.classList.toggle('is-open');
          mobileLangBtn.setAttribute('aria-expanded', String(open));
        });
      }

      document.querySelectorAll('.mobile-lang-option').forEach(btn => {
        btn.addEventListener('click', () => {
          applyLanguage(btn.getAttribute('data-lang'));
          if (mobileLangMenu) mobileLangMenu.classList.remove('is-open');
          if (mobileLangBtn) mobileLangBtn.setAttribute('aria-expanded', 'false');
        });
      });

      /* --- MOBILE DRAWER --- */
      const hamburgerBtn = document.getElementById('mobileHamburgerBtn');
      const mobileDrawer = document.getElementById('mobileNavDrawer');
      const mobileClose = document.getElementById('mobileNavClose');
      const mobileLiveWorksLink = document.getElementById('mobileLiveWorksLink');

      function setDrawerOpen(open) {
        if (!mobileDrawer || !hamburgerBtn) return;
        mobileDrawer.classList.toggle('is-open', open);
        mobileDrawer.setAttribute('aria-hidden', String(!open));
        hamburgerBtn.setAttribute('aria-expanded', String(open));
        document.body.style.overflow = open ? 'hidden' : '';
      }

      if (hamburgerBtn) hamburgerBtn.addEventListener('click', () => setDrawerOpen(true));
      if (mobileClose) mobileClose.addEventListener('click', () => setDrawerOpen(false));
      if (mobileLiveWorksLink) mobileLiveWorksLink.addEventListener('click', () => setDrawerOpen(false));

      /* --- FOOTER GITHUB DROPDOWN --- */
      const ghWrap = document.getElementById('footerGithubWrap');
      const ghTrigger = document.getElementById('footerGithubTrigger');
      const ghMenu = document.getElementById('footerGithubMenu');
      if (ghTrigger && ghWrap && ghMenu) {
        ghTrigger.addEventListener('click', (e) => {
          e.stopPropagation();
          const open = ghWrap.classList.toggle('is-open');
          ghTrigger.setAttribute('aria-expanded', String(open));
          ghMenu.setAttribute('aria-hidden', String(!open));
        });
      }

      /* Close popovers on outside click / Escape */
      document.addEventListener('click', (e) => {
        if (langSwitcher && !langSwitcher.contains(e.target)) setLangMenuOpen(false);
        if (mobileLangMenu && mobileLangBtn && !mobileLangMenu.contains(e.target) && e.target !== mobileLangBtn) {
          mobileLangMenu.classList.remove('is-open');
          mobileLangBtn.setAttribute('aria-expanded', 'false');
        }
        if (ghWrap && !ghWrap.contains(e.target)) {
          ghWrap.classList.remove('is-open');
          if (ghTrigger) ghTrigger.setAttribute('aria-expanded', 'false');
          if (ghMenu) ghMenu.setAttribute('aria-hidden', 'true');
        }
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          setDrawerOpen(false);
          setLangMenuOpen(false);
          if (ghWrap) ghWrap.classList.remove('is-open');
        }
      });

      /* --- AUTOPLAY LOOPING DUAL VIDEO PREVIEWS (PAUSE BUTTON ONLY) --- */
      document.querySelectorAll('[data-project-player]').forEach(section => {
        const stage = section.querySelector('.capture-stage');
        const videos = Array.from(section.querySelectorAll('video.sync-video'));
        const pauseBtn = section.querySelector('[data-action="toggle-pause"]');
        const pauseLabel = section.querySelector('[data-pause-label]');
        const switchBtns = section.querySelectorAll('[data-switch-view]');
        let isPaused = false;

        videos.forEach(video => {
          video.muted = true;
          video.loop = true;
          const box = video.closest('.viewport-desktop, .mobile-screen');
          const source = video.querySelector('source');
          const markError = () => { if (box) box.classList.add('is-video-error'); };
          const markReady = () => { if (box) box.classList.remove('is-video-error'); };
          video.addEventListener('error', markError);
          if (source) source.addEventListener('error', markError);
          video.addEventListener('loadeddata', markReady);
          if (video.readyState === 0 && video.networkState === 3) markError();
          const playAttempt = video.play();
          if (playAttempt && typeof playAttempt.catch === 'function') playAttempt.catch(() => { });
        });

        function updatePauseUI() {
          if (!pauseBtn) return;
          const icon = pauseBtn.querySelector('i');
          if (icon) icon.className = isPaused ? 'ph ph-play' : 'ph ph-pause';
          if (pauseLabel) pauseLabel.textContent = isPaused ? 'Resume' : 'Pause';
          pauseBtn.setAttribute('aria-pressed', String(isPaused));
        }

        if (pauseBtn) {
          pauseBtn.addEventListener('click', () => {
            isPaused = !isPaused;
            videos.forEach(v => {
              if (isPaused) {
                v.pause();
              } else {
                const p = v.play();
                if (p && typeof p.catch === 'function') p.catch(() => { });
              }
            });
            updatePauseUI();
          });
        }

        switchBtns.forEach(btn => {
          btn.addEventListener('click', () => {
            const view = btn.getAttribute('data-switch-view');
            if (stage) stage.setAttribute('data-active-view', view);
            switchBtns.forEach(b => {
              const active = b === btn;
              b.classList.toggle('is-active', active);
              b.setAttribute('aria-selected', String(active));
            });
          });
        });
      });

      /* --- REVEAL ON SCROLL + ACTIVE JUMP PILL --- */
      const revealEls = document.querySelectorAll('.reveal');
      const jumpPills = document.querySelectorAll('.jump-pill');
      const projectSections = document.querySelectorAll('.project-showcase');

      if ('IntersectionObserver' in window) {
        const revealObserver = new IntersectionObserver((entries, obs) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              obs.unobserve(entry.target);
            }
          });
        }, { threshold: 0.12 });
        revealEls.forEach(el => {
          if (!el.classList.contains('is-visible')) revealObserver.observe(el);
        });

        const navObserver = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              const id = entry.target.id;
              jumpPills.forEach(p => {
                p.classList.toggle('is-active', p.getAttribute('data-jump') === id);
              });
            }
          });
        }, { rootMargin: '-35% 0px -50% 0px' });
        projectSections.forEach(sec => navObserver.observe(sec));
      } else {
        revealEls.forEach(el => el.classList.add('is-visible'));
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
