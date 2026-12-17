document.addEventListener('DOMContentLoaded', () => {
  // 1. Mobile Menu
  const menuToggle = document.getElementById('menuToggle');
  const mainNav = document.getElementById('mainNav');

  if (menuToggle && mainNav) {
    menuToggle.addEventListener('click', () => {
      mainNav.classList.toggle('open');
    });

    mainNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => mainNav.classList.remove('open'));
    });
  }

  // 2. Scroll / Drag Between Artworks (No Auto-Interval)
  const track = document.getElementById('artTrack');
  const viewport = document.getElementById('artViewport');
  let isDragging = false;
  let dragStartX = 0;
  let dragStartScrollLeft = 0;
  let draggedDistance = 0;

  if (track && viewport) {
    viewport.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      isDragging = true;
      draggedDistance = 0;
      dragStartX = e.pageX;
      dragStartScrollLeft = viewport.scrollLeft;
      viewport.classList.add('is-dragging');
    });

    window.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      const dx = e.pageX - dragStartX;
      draggedDistance = Math.max(draggedDistance, Math.abs(dx));
      viewport.scrollLeft = dragStartScrollLeft - dx;
    });

    window.addEventListener('mouseup', () => {
      if (!isDragging) return;
      isDragging = false;
      viewport.classList.remove('is-dragging');
    });
  }

  // 3. Lightbox: Click any artwork to see it full screen
  const lightbox = document.getElementById('artLightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxClose = document.getElementById('lightboxClose');

  function closeLightbox() {
    if (!lightbox || !lightboxImg) return;
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
    lightboxImg.src = '';
  }

  if (lightbox && lightboxImg && track) {
    track.querySelectorAll('.art-piece img').forEach((img) => {
      img.addEventListener('click', () => {
        if (draggedDistance > 6) return;
        lightboxImg.src = img.currentSrc || img.src;
        lightbox.classList.add('open');
        lightbox.setAttribute('aria-hidden', 'false');
      });
    });

    if (lightboxClose) {
      lightboxClose.addEventListener('click', closeLightbox);
    }

    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLightbox();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && lightbox.classList.contains('open')) {
        closeLightbox();
      }
    });
  }

  // 4. Arabic <-> English Toggle Button
  const langToggle = document.getElementById('langToggle');
  const langLabel = document.getElementById('langLabel');
  let lang = 'ar';

  if (langToggle) {
    langToggle.addEventListener('click', () => {
      lang = lang === 'ar' ? 'en' : 'ar';
      const isAr = lang === 'ar';

      document.documentElement.lang = lang;
      document.documentElement.dir = isAr ? 'rtl' : 'ltr';
      document.title = isAr ? 'Mody81 | محمد' : 'Mody81 | Mohammed';

      if (langLabel) {
        langLabel.textContent = isAr ? 'English' : 'العربية';
      }

      document.querySelectorAll('[data-ar][data-en]').forEach((el) => {
        el.textContent = el.getAttribute(`data-${lang}`);
      });
    });
  }

  // 5. Stream Live / Stream-Over Toggle
  const streamBox = document.getElementById('streamBox');
  const streamModeBtn = document.getElementById('streamModeBtn');
  let isStreamOver = true;

  function updateStreamView() {
    if (!streamBox || !streamModeBtn) return;
    streamBox.classList.toggle('is-offline', isStreamOver);
    const isAr = document.documentElement.lang === 'ar';
    if (isStreamOver) {
      streamModeBtn.textContent = isAr ? 'معاينة: عرض البث' : 'Preview: Show Live';
    } else {
      streamModeBtn.textContent = isAr ? 'معاينة: البث متوقف' : 'Preview: Stream Over';
    }
  }

  if (streamModeBtn) {
    streamModeBtn.addEventListener('click', () => {
      isStreamOver = !isStreamOver;
      updateStreamView();
    });
  }

  if (langToggle) {
    langToggle.addEventListener('click', () => {
      setTimeout(updateStreamView, 20);
    });
  }

  updateStreamView();
});