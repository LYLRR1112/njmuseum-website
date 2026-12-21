/* ============================================================
   历史馆介绍页 —— 交互脚本
   ============================================================ */

/* ---------- 1. 移动端汉堡菜单 ---------- */
const navToggle = document.getElementById('navToggle');
const navMenu = document.getElementById('navMenu');
navToggle.addEventListener('click', () => {
  navMenu.classList.toggle('open');
});

/* ---------- 2. 首屏横幅轮播 ---------- */
const heroSlides = document.querySelectorAll('.h-hero-slide');
const heroDots = document.querySelectorAll('.h-hero-dots button');
let heroIdx = 0;
let heroTimer = null;

function showHeroSlide(idx) {
  heroIdx = (idx + heroSlides.length) % heroSlides.length;
  heroSlides.forEach((s, i) => s.classList.toggle('active', i === heroIdx));
  heroDots.forEach((d, i) => d.classList.toggle('active', i === heroIdx));
}
function startHeroAuto() {
  clearInterval(heroTimer);
  heroTimer = setInterval(() => showHeroSlide(heroIdx + 1), 5200);
}
heroDots.forEach(dot => {
  dot.addEventListener('click', () => {
    showHeroSlide(Number(dot.dataset.idx));
    startHeroAuto();
  });
});
startHeroAuto();

/* 手机端：首屏横幅支持左右滑动切换 */
const heroEl = document.getElementById('hero');
let heroTouchX = 0, heroTouchY = 0;
heroEl.addEventListener('touchstart', (e) => {
  heroTouchX = e.touches[0].clientX;
  heroTouchY = e.touches[0].clientY;
}, { passive: true });
heroEl.addEventListener('touchend', (e) => {
  const dx = e.changedTouches[0].clientX - heroTouchX;
  const dy = e.changedTouches[0].clientY - heroTouchY;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
    showHeroSlide(heroIdx + (dx < 0 ? 1 : -1));
    startHeroAuto();
  }
}, { passive: true });

/* ---------- 3. 滚动显现动画 ---------- */
const revealEls = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  revealEls.forEach(el => revealObserver.observe(el));
} else {
  revealEls.forEach(el => el.classList.add('visible'));
}

/* ---------- 4. 返回顶部 ---------- */
const backTop = document.getElementById('backTop');
window.addEventListener('scroll', () => {
  backTop.classList.toggle('show', window.scrollY > 360);
});
backTop.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

/* ---------- 5. 导览图放大查看 ---------- */
const lightbox = document.getElementById('lightbox');
const lightboxImg = document.getElementById('lightboxImg');
const lightboxClose = document.getElementById('lightboxClose');
const guideMap = document.getElementById('guideMap');
const mapFrame = guideMap.closest('.h-map-frame');

function openLightbox() {
  lightboxImg.src = guideMap.src;
  lightbox.classList.add('show');
}
function closeLightbox() {
  lightbox.classList.remove('show');
}
mapFrame.addEventListener('click', openLightbox);
lightboxClose.addEventListener('click', closeLightbox);
lightbox.addEventListener('click', (e) => {
  if (e.target === lightbox) closeLightbox();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeLightbox();
});
