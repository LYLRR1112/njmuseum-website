/* ============================================================
   南京博物院首页 交互脚本
   ============================================================ */

const navbar = document.getElementById('navbar');
const backTop = document.getElementById('backTop');
const scrollHint = document.getElementById('scrollHint');
const footerEl = document.getElementById('footer');

const sections = [
  document.getElementById('carousel'),
  document.getElementById('info'),
  document.getElementById('pavilion'),
  document.getElementById('activity'),
  document.getElementById('relic'),
  document.getElementById('creative'),
  footerEl
];
let currentSection = 0;
let isAnimating = false;
const SCROLL_COOLDOWN = 900;

/* 移动端不启用整屏翻页，使用自然滚动 */
const mobileQuery = window.matchMedia('(max-width: 768px)');
function fullPageEnabled() { return !mobileQuery.matches; }

/* ---------- 0. 整屏滚动（鼠标滚轮一下 = 切一屏） ---------- */
function goToSection(index) {
  if (index < 0 || index >= sections.length) return;
  if (isAnimating) return;
  isAnimating = true;
  currentSection = index;
  window.scrollTo({
    top: sections[index].offsetTop,
    behavior: 'smooth'
  });
  setTimeout(() => { isAnimating = false; }, SCROLL_COOLDOWN);
}

let wheelAccum = 0;
let wheelTimer = null;
window.addEventListener('wheel', (e) => {
  if (!fullPageEnabled()) return;
  e.preventDefault();
  if (isAnimating) return;
  if (document.getElementById('modalMask').classList.contains('show')) return;
  const rm = document.getElementById('reserveMask');
  if (rm && rm.classList.contains('show')) return;
  wheelAccum += e.deltaY;
  clearTimeout(wheelTimer);
  wheelTimer = setTimeout(() => { wheelAccum = 0; }, 300);
  if (Math.abs(wheelAccum) < 30) return;
  if (wheelAccum > 0) goToSection(currentSection + 1);
  else goToSection(currentSection - 1);
  wheelAccum = 0;
}, { passive: false });

/* 触摸上下滑动（仅桌面大屏触控场景；移动端自然滚动） */
let touchStartY = 0;
window.addEventListener('touchstart', (e) => {
  touchStartY = e.touches[0].clientY;
}, { passive: true });
window.addEventListener('touchend', (e) => {
  if (!fullPageEnabled()) return;
  const diff = touchStartY - e.changedTouches[0].clientY;
  if (Math.abs(diff) < 50) return;
  if (diff > 0) goToSection(currentSection + 1);
  else goToSection(currentSection - 1);
}, { passive: true });

/* 方向键上下 */
window.addEventListener('keydown', (e) => {
  if (!fullPageEnabled()) return;
  if (e.key === 'ArrowDown' || e.key === 'PageDown') goToSection(currentSection + 1);
  if (e.key === 'ArrowUp' || e.key === 'PageUp') goToSection(currentSection - 1);
});

/* ---------- 1. 轮播图自动播放（2张，无提示条） ---------- */
const track = document.getElementById('carouselTrack');
let slideIndex = 0;
const slideCount = track.children.length;
setInterval(() => {
  slideIndex = (slideIndex + 1) % slideCount;
  track.style.transform = `translateX(-${slideIndex * 100}%)`;
}, 4000);
/* 手机端：首屏轮播支持左右滑动切换 */
let carTouchX = 0, carTouchY = 0;
const carouselEl = document.getElementById('carousel');
carouselEl.addEventListener('touchstart', (e) => {
  carTouchX = e.touches[0].clientX;
  carTouchY = e.touches[0].clientY;
}, { passive: true });
carouselEl.addEventListener('touchend', (e) => {
  const dx = e.changedTouches[0].clientX - carTouchX;
  const dy = e.changedTouches[0].clientY - carTouchY;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
    slideIndex = (slideIndex + (dx < 0 ? 1 : slideCount - 1)) % slideCount;
    track.style.transform = `translateX(-${slideIndex * 100}%)`;
  }
}, { passive: true });

/* ---------- 2. 滚动状态：导航栏变白 / 返回顶部 / 下滑提示 ---------- */
const carouselH = document.getElementById('carousel').offsetHeight;

function syncOnScroll() {
  const y = window.scrollY;

  if (!isAnimating) {
    const atBottom = y + window.innerHeight >= document.documentElement.scrollHeight - 4;
    if (atBottom) {
      currentSection = sections.length - 1;
    } else {
      for (let i = sections.length - 1; i >= 0; i--) {
        if (y >= sections[i].offsetTop - window.innerHeight / 2) {
          currentSection = i;
          break;
        }
      }
    }
  }

  // 离开轮播图：导航栏变白 + 显示返回顶部
  if (y > carouselH - 10) {
    navbar.classList.add('scrolled');
    backTop.classList.add('show');
  } else {
    navbar.classList.remove('scrolled');
    backTop.classList.remove('show');
  }

  // 到达页脚：下滑提示消失
  const footerTop = footerEl.getBoundingClientRect().top + y;
  if (y + window.innerHeight >= footerTop + 20) {
    scrollHint.style.opacity = '0';
  } else {
    scrollHint.style.opacity = '1';
  }

}
window.addEventListener('scroll', syncOnScroll);
window.addEventListener('resize', syncOnScroll);

backTop.addEventListener('click', () => {
  currentSection = 0;
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

/* 导航"首页"回到顶部 */
document.querySelector('.nav-item.active').addEventListener('click', (e) => {
  e.preventDefault();
  currentSection = 0;
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

/* ---------- 3. 移动端汉堡菜单 ---------- */
const navToggle = document.getElementById('navToggle');
const navMenu = document.getElementById('navMenu');
navToggle.addEventListener('click', () => {
  navMenu.classList.toggle('open');
});

/* ---------- 4. 板块二 4张信息图片入场晃动动画：每次进入视口重播 ---------- */
const infoSection = document.getElementById('info');
let infoPlayed = false;
function playInfoAnim() {
  infoPlayed = true;
  infoSection.classList.remove('in-view');
  void infoSection.offsetWidth;   // 强制重排，让动画可重复播放
  infoSection.classList.add('in-view');
}
if ('IntersectionObserver' in window) {
  const infoObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) {
        // 完全离开视口：复位，下次进入重新播放
        infoPlayed = false;
        infoSection.classList.remove('in-view');
        return;
      }
      // 桌面端露出 50% 时播放，保证页面到位后动画仍在进行；小屏自然滚动露出 20% 即播
      if (!infoPlayed && (entry.intersectionRatio >= 0.5 || window.innerWidth <= 992)) {
        playInfoAnim();
      }
    });
  }, { threshold: [0.2, 0.5] });
  infoObserver.observe(infoSection);
}

/* 板块三 入场动画：每次进入视口（且大部分露出时）播放，离开后重置，上滑/下滑都能重播 */
const pavilionSection = document.getElementById('pavilion');
let pavilionPlayed = false;
function playPavilionAnim() {
  pavilionPlayed = true;
  pavilionSection.classList.remove('in-view');
  void pavilionSection.offsetWidth;   // 强制重排，让动画可重复播放
  pavilionSection.classList.add('in-view');
}
if ('IntersectionObserver' in window) {
  const pavObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) {
        // 完全离开视口：复位，下次进入时重新播放
        pavilionPlayed = false;
        pavilionSection.classList.remove('in-view');
        return;
      }
      // 桌面端等板块露出 70% 再播，避免滚动中途就把动画播完；小屏自然滚动时露出 20% 即播
      if (!pavilionPlayed && (entry.intersectionRatio >= 0.7 || window.innerWidth <= 992)) {
        playPavilionAnim();
      }
    });
  }, { threshold: [0.2, 0.7] });
  pavObserver.observe(pavilionSection);
}

/* ---------- 5. 板块三 南博展馆 联动 ---------- */
const pavilionIntros = [
  '江苏地处长江下游，山川秀美，物华天宝，历史源远流长。南京博物院丰富的馆藏文物向您展示了从数十万年前的旧石器时代到唐、宋、元、明、清时期，中国南方典型的水乡文化。',
  '特展馆重点打造国内外精品展览和以院藏宫廷文物为主的专题展：《盛世华彩》、《走进佛前》、《陈设清宫》、《精准与华美》。',
  '中国书法、绘画是中华五千年璀璨文明的结晶，是炎黄子孙对于人类艺术的伟大奉献，凝聚了各个时代艺术家们的智慧与创造。“艺术之始，雕塑为先”，雕塑是世界上最古老、最重要的艺术种类之一。除了历代绘画、书法、雕塑，艺术馆另设有傅抱石、陈之佛、苏天赐、吴为山四个名人专馆。',
  '数字馆以“萌动与发轫、进取与成长、扩张与融合、封闭与开放、生命因你永恒”为篇章线索，运用数字化手段再现文明演进历程：敬畏自然、历史断层、歌颂神明、开启文明，让观众在虚实之间感受文物背后的故事。',
  '非物质文化遗产是各族人民世代相传的传统文化表现形式，以及与传统文化表现形式相关的实物和场所。江苏省非物质文化遗产馆集中展示我省入选“人类非物质文化遗产代表作名录”和“国家级非物质文化遗产名录”的项目，以此弘扬中华民族的优秀传统文化。',
  '南京，作为民国的首都，见证了中国近代化的岁月。民国馆通过建筑场景的真实还原，再现了那段传统与现代、东方与西方交融的时代记忆。在这片历史的天空下，让我们循着老南京的街巷，走到记忆的深处。'
];
const pavilionItems = document.querySelectorAll('.pavilion-item');
const pavilionImgs = document.querySelectorAll('.pavilion-img');
const pavilionIntroEl = document.getElementById('pavilionIntro');

function switchPavilion(idx) {
  pavilionIntroEl.textContent = pavilionIntros[idx];
  pavilionItems.forEach((it, i) => it.classList.toggle('active', i === idx));
  pavilionImgs.forEach((imgEl, i) => imgEl.classList.toggle('active', i === idx));
}
pavilionItems.forEach(item => {
  item.addEventListener('mouseenter', () => switchPavilion(Number(item.dataset.idx)));
});
pavilionImgs.forEach(imgEl => {
  imgEl.addEventListener('mouseenter', () => {
    // 鼠标移到图片时也走统一切换：只保留当前这一张为 active（彩色），其余恢复黑白
    switchPavilion(Number(imgEl.dataset.idx));
  });
});
// 点击左侧「历史馆」在新窗口打开历史馆介绍页（第二页面）
const historyEntry = document.querySelector('.pavilion-item[data-idx="0"]');
if (historyEntry) {
  historyEntry.addEventListener('click', () => {
    window.open('history.html', '_blank');
  });
}

/* ---------- 6. 板块四 活动 弹窗 ---------- */
const modalData = {
  exhibition: {
    img: 'img/板块四_活动/2展览彩图.png',
    title: '展览',
    list: [
      { name: '养真尚美——陈之佛诞辰130周年纪念展', meta: '地点：艺术馆 21号展厅| 时间：2026.12.11 - 2027.03.31' },
      { name: '铁笔文心——明清文人印章集萃', meta: '地点：艺术馆 28号展厅| 时间：常设' },
      { name: '苏秀——江苏非遗艺术空间', meta: '地点：非遗馆| 时间：常设' },
      { name: '灯影——南京博物院藏陕西皮影艺术展', meta: '地点：特展馆3楼 10号展厅| 时间：2026年5月15日开幕' },
      { name: '大成至巧——南京博物院藏清乾隆“行围图”旋转盖瓶特展', meta: '地点：特展馆2楼9号镇院之宝展厅| 时间：2026年2月开幕' }
    ]
  },
  performance: {
    img: 'img/板块四_活动/4表演彩图.png',
    title: '表演',
    list: [
      { name: '展演预告 | 窗含西岭千秋雪（12月15日至27日）', meta: '地点：南京博物院老茶馆' },
      { name: '展演预告 | 淮左名都竹西路（12月8日—12月13日）', meta: '地点：南京博物院老茶馆' },
      { name: '展演预告 | 清歌一曲月如霜（12月1日至6日）', meta: '地点：南京博物院老茶馆' },
      { name: '展演预告 | 铁骑突出刀枪鸣（11月24日至29日）', meta: '地点：南京博物院老茶馆' },
      { name: '展演预告 | 请君为我倾耳听（11月16日至22日）', meta: '地点：南京博物院老茶馆' }
    ]
  },
  creative: {
    img: 'img/板块四_活动/6文创彩图.png',
    title: '文创',
    list: [
      { name: '龙蕴华彩-四季平安手机链（山岚）', meta: '' },
      { name: '世界珍宝·一叶知初手链', meta: '' },
      { name: '世界珍宝·一叶知初耳饰', meta: '' },
      { name: '世界珍宝·一叶知初戒指', meta: '' },
      { name: '盘古览今冰箱贴-粉彩花卉纹高足瓷盘', meta: '' },
      { name: '镶嵌碧玺翡翠带扣-发夹', meta: '' },
      { name: '“莓”有烦恼·手串', meta: '' },
      { name: '东汉陶马-龙马精神冰箱贴', meta: '' }
    ]
  },
  event: {
    img: 'img/板块四_活动/8活动彩图.png',
    title: '活动',
    list: [
      { name: '瓷器的“纹样密码”', meta: '地点：特展馆五楼教育活动室16号厅| 时间：2026-12-20 09:30' },
      { name: '六朝小名士：穿越时光趣漫游', meta: '地点：特展馆5楼教育活动室18号厅| 时间：2026-12-19 10:00' },
      { name: '2026南博艺术季｜笔墨叙四时——古画中的二十四节气', meta: '地点：特展馆五楼教育活动室18号厅| 时间：2026-12-25 14:00' },
      { name: '遇见——你好，大报恩寺琉璃拱门', meta: '地点：历史馆、特展馆五楼教育活动室18号厅| 时间：2026-12-20 13:30' },
      { name: '光影定岁时', meta: '地点：特展馆五楼教育活动室18号厅| 时间：2026-12-19 13:30' }
    ]
  }
};
const modalMask = document.getElementById('modalMask');
const modalImg = document.getElementById('modalImg');
const modalTitle = document.getElementById('modalTitle');
const modalDesc = document.getElementById('modalDesc');

document.querySelectorAll('.activity-cell[data-modal]').forEach(cell => {
  cell.addEventListener('click', () => {
    const data = modalData[cell.dataset.modal];
    modalImg.src = data.img;
    modalTitle.textContent = data.title;
    modalDesc.innerHTML = data.list.map(item =>
      `<div class="modal-item"><div class="modal-item-name">${item.name}</div>${item.meta ? `<div class="modal-item-meta">${item.meta}</div>` : ''}</div>`
    ).join('');
    modalMask.classList.add('show');
  });
});
document.getElementById('modalClose').addEventListener('click', () => {
  modalMask.classList.remove('show');
});
modalMask.addEventListener('click', (e) => {
  if (e.target === modalMask) modalMask.classList.remove('show');
});

/* 板块四：悬停 2/4/6/8 图片时，放大中间对应的文字 */
const catIndexMap = { exhibition: 0, performance: 1, creative: 2, event: 3 };
const catSpans = document.querySelectorAll('.activity-cell.center .cat-list span');
document.querySelectorAll('.activity-cell[data-modal]').forEach(cell => {
  const span = catSpans[catIndexMap[cell.dataset.modal]];
  cell.addEventListener('mouseenter', () => span.classList.add('active'));
  cell.addEventListener('mouseleave', () => span.classList.remove('active'));
});

/* 板块四 入场动画：四叶草模块上下晃动，每次进入视口重播 */
const activitySection = document.getElementById('activity');
let activityPlayed = false;
function playActivityAnim() {
  activityPlayed = true;
  activitySection.classList.remove('in-view');
  void activitySection.offsetWidth;   // 强制重排，让动画可重复播放
  activitySection.classList.add('in-view');
}
if ('IntersectionObserver' in window) {
  const activityObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) {
        activityPlayed = false;
        activitySection.classList.remove('in-view');
        return;
      }
      if (!activityPlayed && (entry.intersectionRatio >= 0.5 || window.innerWidth <= 992)) {
        playActivityAnim();
      }
    });
  }, { threshold: [0.2, 0.5] });
  activityObserver.observe(activitySection);
}

/* ---------- 7. 板块五 文物切换 ---------- */
const relicData = [
  {
    title: '错金银立鸟几何纹铜壶',
    desc: '战国（前475-前221年）1965年涟水三里墩出土。盖钮上立一飞鸟，盖周与足下均立三飞鸟，耳上作兽面，通体错银并镶嵌绿松石。',
    img: 'img/板块五_文物介绍/1错金银立鸟几何纹铜壶.png'
  },
  {
    title: '景德镇官窑青花寿山福海纹瓷香炉',
    desc: '明 造型为青铜鼎样式，盘口，方唇，束颈，圆腹，小平底。纹样以苏麻离青料绘蓝地白花寿山福海纹，青花发色浓重。',
    img: 'img/板块五_文物介绍/2景德镇官窑青花寿山福海纹瓷香炉.png'
  },
  {
    title: '明洪武釉里红三友带盖瓷梅瓶',
    desc: '明洪武 系永乐帝女安成公主之陪葬品。瓶浅足沙底，盖成铎形，釉质细腻，釉里红发色欠佳、窑变黑色。瓶身装饰有七组图案组成，颈上蕉叶纹，肩部纹饰三道（如意云、卷草、缠枝菊花）正中以岁寒三友图为主题，夹饰芭蕉、山石等。',
    img: 'img/板块五_文物介绍/3明洪武釉里红三友带盖瓷梅瓶.png'
  },
  {
    title: '汉代错银铜牛灯',
    desc: '1980年出土于江苏扬州邗江县甘泉2号东汉墓。该铜牛灯不但设计精美，而且在制作时巧用铜银二种不同材质的色泽，形成颜色的完美搭配。铜牛灯通体光滑，工艺精湛，整体纹饰运用流云纹、三角纹、螺旋纹图案为地。',
    img: 'img/板块五_文物介绍/4汉代错银铜牛灯.png'
  }
];
const relicNums = document.querySelectorAll('#relicNums button');
const relicTitle = document.getElementById('relicTitle');
const relicDesc = document.getElementById('relicDesc');
const relicImg = document.getElementById('relicImg');

relicNums.forEach(btn => {
  btn.addEventListener('click', () => {
    const idx = Number(btn.dataset.idx);
    relicNums.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    relicTitle.textContent = relicData[idx].title;
    relicDesc.textContent = relicData[idx].desc;
    relicImg.src = relicData[idx].img;
  });
});

/* ---------- 8. 从后端接口获取文物数据（失败时沿用本地默认数据） ---------- */
fetch('/api/relics')
  .then(res => res.ok ? res.json() : null)
  .then(list => {
    if (!Array.isArray(list)) return;
    list.forEach((item, i) => {
      if (relicData[i]) {
        relicData[i].title = item.title;
        relicData[i].desc = item.desc;
        relicData[i].img = item.img;
      }
    });
  })
  .catch(() => {});

/* ---------- 9. 参观预约弹窗（POST /api/reservations） ---------- */
const reserveMask = document.getElementById('reserveMask');
const reserveBox = document.getElementById('reserveBox');
const bookBtn = document.getElementById('bookBtn');
const reserveForm = document.getElementById('reserveForm');
const reserveClose = document.getElementById('reserveClose');
const reserveErr = document.getElementById('reserveErr');
const reserveTip = document.getElementById('reserveTip');
const reserveSubmit = document.getElementById('reserveSubmit');
const rvName = document.getElementById('rvName');
const rvPhone = document.getElementById('rvPhone');
const rvDate = document.getElementById('rvDate');
const rvSession = document.getElementById('rvSession');
const rvCount = document.getElementById('rvCount');

function fmtDate(d) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}
function initReserveDate() {
  const today = new Date();
  const max = new Date();
  max.setDate(max.getDate() + 30);
  rvDate.min = fmtDate(today);
  rvDate.max = fmtDate(max);
  if (!rvDate.value) rvDate.value = fmtDate(today);
}
function loadReserveStats() {
  if (!rvDate.value) return;
  fetch('/api/stats?date=' + encodeURIComponent(rvDate.value))
    .then(res => res.ok ? res.json() : null)
    .then(data => {
      if (!data) {
        reserveTip.textContent = '请填写信息提交预约（当前为静态预览模式，提交需启动后端服务 node server.js）';
        return;
      }
      const morning = data.sessions['上午 09:00-12:00'] || 0;
      const afternoon = data.sessions['下午 12:00-16:00'] || 0;
      reserveTip.textContent = `${data.date} 已预约 ${data.booked} 人（上午 ${morning} 人 / 下午 ${afternoon} 人），每时段限额 ${data.capacityPerSession} 人`;
    })
    .catch(() => {
      reserveTip.textContent = '当前为静态预览模式，预约提交需启动后端服务（node server.js）';
    });
}
function openReserve() {
  initReserveDate();
  reserveErr.textContent = '';
  reserveBox.classList.remove('done');
  reserveMask.classList.add('show');
  loadReserveStats();
}
function closeReserve() {
  reserveMask.classList.remove('show');
}
if (bookBtn) {
  bookBtn.addEventListener('click', (e) => {
    e.preventDefault();
    openReserve();
  });
}
reserveClose.addEventListener('click', closeReserve);
reserveMask.addEventListener('click', (e) => {
  if (e.target === reserveMask) closeReserve();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeReserve();
});
rvDate.addEventListener('change', loadReserveStats);

reserveForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  reserveErr.textContent = '';
  const payload = {
    name: rvName.value.trim(),
    phone: rvPhone.value.trim(),
    date: rvDate.value,
    session: rvSession.value,
    visitors: Number(rvCount.value)
  };
  reserveSubmit.disabled = true;
  reserveSubmit.textContent = '提交中…';
  try {
    const res = await fetch('/api/reservations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data && data.ok) {
      const r = data.reservation;
      document.getElementById('rvCode').textContent = r.code;
      document.getElementById('rvInfo').innerHTML =
        `${r.name}（${r.phoneMask}）<br/>参观日期：${r.date} &nbsp; ${r.session}<br/>参观人数：${r.visitors} 人<br/>请凭预约编号与身份证件按时入馆`;
      reserveBox.classList.add('done');
    } else {
      reserveErr.textContent = (data && data.message) || '预约失败，请稍后重试';
    }
  } catch (err) {
    reserveErr.textContent = '无法连接后端服务，请在项目目录运行 node server.js 后重试';
  } finally {
    reserveSubmit.disabled = false;
    reserveSubmit.textContent = '提交预约';
  }
});
document.getElementById('reserveAgain').addEventListener('click', () => {
  reserveForm.reset();
  rvDate.value = '';
  closeReserve();
});

/* 初始化滚动状态（放在最后，确保上方变量都已初始化） */
syncOnScroll();
