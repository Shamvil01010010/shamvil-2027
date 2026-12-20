(() => {
      if (window.top !== window.self) {
        try { window.top.location = window.self.location.href; } catch {
          document.documentElement.style.display = 'none';
          return;
        }
      }

      const ALLOWED_THEMES = ['light', 'dark'];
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
        }
      });

      const root = document.documentElement;
      const themeToggle = document.getElementById('themeToggle');
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      const applyTheme = (theme) => {
        const normalized = sanitizeValue(theme, ALLOWED_THEMES) || 'light';
        const isLight = normalized === 'light';
        root.setAttribute('data-theme', normalized);
        if (themeMeta) themeMeta.setAttribute('content', isLight ? '#fbfbfd' : '#08090a');
        if (themeToggle) {
          const nextLabel = isLight ? 'Switch to dark mode' : 'Switch to light mode';
          themeToggle.setAttribute('aria-label', nextLabel);
          themeToggle.setAttribute('title', nextLabel);
          const icon = themeToggle.querySelector('i') || document.createElement('i');
          icon.className = isLight ? 'ph ph-moon' : 'ph ph-sun';
          icon.setAttribute('aria-hidden', 'true');
          if (!icon.parentNode) themeToggle.replaceChildren(icon);
        }
      };

      applyTheme(SiteStorage.get('theme', ALLOWED_THEMES) || 'light');

      if (themeToggle) {
        themeToggle.addEventListener('click', () => {
          const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
          applyTheme(next);
          SiteStorage.set('theme', next, ALLOWED_THEMES);
        });
      }

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -4% 0px' });
      document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

      document.querySelectorAll('a[href^="#"]').forEach(link => {
        link.addEventListener('click', event => {
          const href = link.getAttribute('href');
          if (!href || !/^#[A-Za-z_][A-Za-z0-9_-]*$/.test(href)) return;
          const target = document.querySelector(href);
          if (!target) return;
          event.preventDefault();
          target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        });
      });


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

          window.addEventListener('resize', () => {
            placeIndicator(active.offsetLeft, active.offsetWidth, false);
          }, { passive: true });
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

      const navFixed = document.querySelector('.nav-links-fixed');
      const footer = document.querySelector('footer');
      if (navFixed && footer) {
        let footerInView = false;
        let lastScrollY = Math.max(0, window.scrollY);
        const footerObserver = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            footerInView = entry.isIntersecting;
            navFixed.classList.toggle('is-hidden', footerInView);
            const mobHam = document.getElementById('mobileHamburgerBtn');
            if (mobHam) mobHam.classList.toggle('is-hidden', footerInView);
          });
        }, { threshold: 0 });
        footerObserver.observe(footer);

        window.addEventListener('scroll', () => {
          const currentScrollY = Math.max(0, window.scrollY);
          if (footerInView) {
            navFixed.classList.toggle('is-hidden', currentScrollY > lastScrollY);
            const mobHam = document.getElementById('mobileHamburgerBtn');
            if (mobHam) mobHam.classList.toggle('is-hidden', currentScrollY > lastScrollY);
          }
          lastScrollY = currentScrollY;
        }, { passive: true });
      }

      const timeEl = document.getElementById('localTime');
      const updateLocalTime = () => {
        if (!timeEl) return;
        try {
          timeEl.textContent = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Asia/Dhaka',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
          }).format(new Date());
        } catch {
          timeEl.textContent = 'UTC+6';
        }
      };
      updateLocalTime();
      setInterval(updateLocalTime, 30000);

      const copyEmailBtn = document.getElementById('copyEmailBtn');
      const EMAIL_ADDRESS = 'shamvil.work@gmail.com';
      if (copyEmailBtn) {
        let copyTimer = null;
        copyEmailBtn.addEventListener('click', async () => {
          let copied = false;
          try {
            if (navigator.clipboard?.writeText) {
              await navigator.clipboard.writeText(EMAIL_ADDRESS);
              copied = true;
            }
          } catch { }
          if (!copied) {
            try {
              const temp = document.createElement('textarea');
              temp.value = EMAIL_ADDRESS;
              temp.setAttribute('readonly', '');
              temp.style.position = 'fixed';
              temp.style.opacity = '0';
              document.body.appendChild(temp);
              temp.select();
              copied = document.execCommand('copy');
              document.body.removeChild(temp);
            } catch { }
          }
          if (copied) {
            const label = copyEmailBtn.querySelector('span');
            copyEmailBtn.classList.add('is-copied');
            if (label) label.textContent = 'Copied';
            clearTimeout(copyTimer);
            copyTimer = setTimeout(() => {
              copyEmailBtn.classList.remove('is-copied');
              if (label) label.textContent = 'Copy';
            }, 2200);
          }
        });
      }

      const socialGithubWrap = document.getElementById('socialGithubWrap');
      const socialGithubTrigger = document.getElementById('socialGithubTrigger');
      const socialGithubMenu = document.getElementById('socialGithubMenu');
      if (socialGithubWrap && socialGithubTrigger && socialGithubMenu) {
        const setSocialGithubOpen = (open) => {
          socialGithubWrap.classList.toggle('is-open', open);
          socialGithubTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
          socialGithubMenu.setAttribute('aria-hidden', open ? 'false' : 'true');
        };
        socialGithubTrigger.addEventListener('click', (e) => {
          e.stopPropagation();
          setSocialGithubOpen(!socialGithubWrap.classList.contains('is-open'));
        });
        document.addEventListener('click', (e) => {
          if (socialGithubWrap.classList.contains('is-open') && !socialGithubWrap.contains(e.target)) {
            setSocialGithubOpen(false);
          }
        });
        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape' && socialGithubWrap.classList.contains('is-open')) {
            setSocialGithubOpen(false);
            socialGithubTrigger.focus();
          }
        });
      }

      const topicSelect = document.getElementById('topicSelect');
      const topicTrigger = document.getElementById('topicTrigger');
      const topicValue = document.getElementById('topicValue');
      const topicList = document.getElementById('topicList');
      const topicHighlight = document.getElementById('topicHighlight');
      const topicOptions = topicList ? Array.from(topicList.querySelectorAll('.topic-option')) : [];
      const topicHiddenInput = document.getElementById('enquiryTopic');

      if (topicSelect && topicTrigger && topicList && topicOptions.length) {
        const moveTopicHighlight = (targetBtn, animate = true) => {
          if (!topicHighlight || !targetBtn) return;
          if (!animate) topicHighlight.style.transition = 'none';
          topicHighlight.style.height = `${targetBtn.offsetHeight}px`;
          topicHighlight.style.transform = `translateY(${targetBtn.offsetTop}px)`;
          if (!animate) {
            void topicHighlight.offsetHeight;
            topicHighlight.style.transition = '';
          }
        };

        const setTopicOpen = (open) => {
          topicSelect.classList.toggle('is-open', open);
          topicTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
          if (open) {
            const activeOpt = topicList.querySelector('.topic-option.is-active') || topicOptions[0];
            requestAnimationFrame(() => moveTopicHighlight(activeOpt, false));
          }
        };

        const selectTopicOption = (option, closeAfter = true) => {
          topicOptions.forEach(btn => {
            const isSelected = btn === option;
            btn.classList.toggle('is-active', isSelected);
            btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
          });
          moveTopicHighlight(option, true);
          const val = option.dataset.value || option.textContent.trim();
          if (topicValue) topicValue.textContent = val;
          if (topicHiddenInput) topicHiddenInput.value = val;
          if (closeAfter) {
            setTimeout(() => setTopicOpen(false), reduced ? 0 : 140);
          }
        };

        moveTopicHighlight(topicOptions[0], false);

        topicTrigger.addEventListener('click', (e) => {
          e.stopPropagation();
          setTopicOpen(!topicSelect.classList.contains('is-open'));
        });

        topicTrigger.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!topicSelect.classList.contains('is-open')) setTopicOpen(true);
            const idx = Math.max(0, topicOptions.findIndex(o => o.classList.contains('is-active')));
            const nextIdx = e.key === 'ArrowDown'
              ? (idx + 1) % topicOptions.length
              : (idx - 1 + topicOptions.length) % topicOptions.length;
            selectTopicOption(topicOptions[nextIdx], false);
            topicOptions[nextIdx].focus();
          }
        });

        topicOptions.forEach((option, idx) => {
          option.addEventListener('click', () => selectTopicOption(option, true));
          option.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              const next = topicOptions[(idx + 1) % topicOptions.length];
              selectTopicOption(next, false);
              next.focus();
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              const prev = topicOptions[(idx - 1 + topicOptions.length) % topicOptions.length];
              selectTopicOption(prev, false);
              prev.focus();
            } else if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              selectTopicOption(option, true);
              topicTrigger.focus();
            }
          });
        });

        document.addEventListener('click', (e) => {
          if (topicSelect.classList.contains('is-open') && !topicSelect.contains(e.target)) {
            setTopicOpen(false);
          }
        });

        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape' && topicSelect.classList.contains('is-open')) {
            setTopicOpen(false);
            topicTrigger.focus();
          }
        });
      }

      const enquiryForm = document.getElementById('enquiryForm');
      const formSuccess = document.getElementById('formSuccess');
      const mailtoDispatch = document.getElementById('mailtoDispatch');
      const resetFormBtn = document.getElementById('resetFormBtn');
      const nameInput = document.getElementById('senderName');
      const emailInput = document.getElementById('senderEmail');
      const topicInput = document.getElementById('enquiryTopic');
      const messageInput = document.getElementById('enquiryMessage');

      if (enquiryForm && formSuccess && mailtoDispatch) {
        const setFieldError = (input, hasError) => {
          const field = input?.closest('.field');
          if (field) field.classList.toggle('has-error', hasError);
        };

        [nameInput, emailInput, messageInput].forEach(input => {
          input?.addEventListener('input', () => setFieldError(input, false));
        });

        enquiryForm.addEventListener('submit', (event) => {
          event.preventDefault();
          const nameVal = (nameInput?.value || '').trim();
          const emailVal = (emailInput?.value || '').trim();
          const topicVal = (topicInput?.value || 'General enquiry').trim();
          const messageVal = (messageInput?.value || '').trim();

          const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal);
          setFieldError(nameInput, !nameVal);
          setFieldError(emailInput, !emailValid);
          setFieldError(messageInput, !messageVal);

          if (!nameVal || !emailValid || !messageVal) return;

          const subject = `${topicVal} — ${nameVal}`;
          const body = `Name: ${nameVal}\nEmail: ${emailVal}\nTopic: ${topicVal}\n\n${messageVal}`;
          mailtoDispatch.href = `mailto:${EMAIL_ADDRESS}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

          enquiryForm.style.display = 'none';
          formSuccess.classList.add('is-visible');
        });

        resetFormBtn?.addEventListener('click', () => {
          formSuccess.classList.remove('is-visible');
          enquiryForm.style.display = '';
        });
      }

      if (!reduced && window.gsap && window.ScrollTrigger) {
        gsap.registerPlugin(ScrollTrigger);
        const mm = gsap.matchMedia();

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

          // Mobile Hamburger Menu with GSAP
          const hamBtn = document.getElementById('mobileHamburgerBtn');
          const navDrawer = document.getElementById('mobileNavDrawer');
          const navClose = document.getElementById('mobileNavClose');
          const mobThemeBtn = document.getElementById('mobileThemeToggle');
          const drawerLinks = navDrawer ? Array.from(navDrawer.querySelectorAll('.mobile-nav-link, .mobile-nav-footer')) : [];
          let isDrawerOpen = false;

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

          // Sincere GSAP ScrollTrigger animations for mobile
          const headerKids = gsap.utils.toArray('.contact-header > *');
          if (headerKids.length) {
            gsap.from(headerKids, {
              y: 24,
              opacity: 0,
              duration: 0.72,
              stagger: 0.1,
              ease: 'power3.out',
              clearProps: 'transform,opacity'
            });
          }

          const linksPanel = document.querySelector('.contact-links-panel');
          if (linksPanel) {
            gsap.from(linksPanel, {
              y: 28,
              opacity: 0,
              duration: 0.75,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: linksPanel,
                start: 'top 88%',
                once: true
              }
            });
          }

          const formCard = document.querySelector('.form-card');
          if (formCard) {
            gsap.from(formCard, {
              y: 34,
              scale: 0.98,
              opacity: 0,
              duration: 0.82,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: formCard,
                start: 'top 86%',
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
            document.removeEventListener('keydown', onDrawerEsc);
            navDrawer?.querySelectorAll('a').forEach((a) => a.removeEventListener('click', onDrawerLinkClick));
            if (navDrawer) {
              navDrawer.classList.remove('is-open');
              navDrawer.setAttribute('aria-hidden', 'true');
            }
          };
        });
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
