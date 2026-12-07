/**
 * ============================================================================
 *  main.js —— 前台渲染与交互引擎（融合版）
 * ============================================================================
 *  职责：
 *    1. 把 data.js（内容）与 config.js（配置）渲染成页面
 *    2. 实现交互：轮播、分类切换、条目切换、复制微信、下单弹层、图片放大
 *    3. URL 锚点同步（#cat=分类id&item=条目id），方便分享到具体玩法
 *
 *  ★ 一般情况下不需要改这个文件：
 *    · 改文字 / 图片 -> assets/js/config.js、assets/js/data.js
 *    · 改样式        -> assets/css/base.css、assets/css/layout.css
 * ============================================================================
 */

(function () {
  'use strict';

  /* ==========================================================================
   * 0. 小工具
   * ======================================================================== */

  function $(id) { return document.getElementById(id); }

  /* 创建元素：el('div', 'cls', '文字') */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  function clear(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  /* 空白图片：用于清空 lightbox，避免出现「碎图」图标 */
  var BLANK_IMG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

  /* 图片加载失败时的兜底图（可在 config.js -> SITE_CONFIG.fallbackImage 里改） */
  var FALLBACK_IMG = (typeof SITE_CONFIG !== 'undefined' && SITE_CONFIG.fallbackImage)
    ? SITE_CONFIG.fallbackImage
    : (typeof ASSETS !== 'undefined' ? ASSETS : 'assets') + '/images/default-avatar.svg';

  /* 提示语（config.js -> UI_TEXT），缺字段时用这里的默认值兜底 */
  var TEXT = (typeof UI_TEXT !== 'undefined' && UI_TEXT) || {};
  function txt(key, fallback) {
    return (TEXT[key] !== undefined && TEXT[key] !== '') ? TEXT[key] : fallback;
  }

  /* 价格格式化：纯数字前面补 ¥，「送20 / 半价 / 免费」这类描述原样显示 */
  function fmtPrice(v) {
    v = (v === undefined || v === null) ? '' : String(v).trim();
    if (!v) return '';
    return /^\d+(\.\d+)?$/.test(v) ? '¥' + v : v;
  }

  /* --------------------------------------------------------------------------
   * 图片地址的版本号 —— 解决「换了图片但网站还是显示旧的」
   *
   * 关键设计：**每张图各自一个版本号**（后台维护，存在 SITE_CONFIG.imageVer 里）。
   *
   * 为什么不是「所有图共用一个版本号」：
   *   共用的话，你发布一次内容 → 版本号变了 → 浏览器会把这 2MB 多的图**全部重新下一次**，
   *   哪怕你只改了一个字。实测过，页面下载量直接翻倍。
   *   各自一个版本号之后，只有你真正换过的那张图地址会变，其它图继续吃浏览器缓存。
   * ------------------------------------------------------------------------ */

  function imgVerMap() {
    var m = (typeof SITE_CONFIG !== 'undefined' && SITE_CONFIG && SITE_CONFIG.imageVer) || {};
    return (m && typeof m === 'object') ? m : {};
  }

  /* 图片的原始宽高（后台上传时一起记下来的）。
     为什么要它：懒加载的图在下载完之前是没有高度的，如果不预留位置，
     整页会「瘪」下去，结果下面的图反而被判定成「就在屏幕附近」而提前下载 ——
     那就等于懒加载白做了。按真实宽高预留之后，页面高度是对的，懒加载才真的有效。 */
  function imgSizeMap() {
    var m = (typeof SITE_CONFIG !== 'undefined' && SITE_CONFIG && SITE_CONFIG.imageSize) || {};
    return (m && typeof m === 'object') ? m : {};
  }

  function withVer(src) {
    if (!src || !/^assets\//.test(src)) return src;      /* 外链图片不加 */
    var v = imgVerMap()[src];
    if (!v) return src;                                   /* 没登记过就用原地址 */
    return src + (src.indexOf('?') >= 0 ? '&' : '?') + 'v=' + v;
  }

  /* 懒加载观察器。
     为什么不用浏览器自带的 loading="lazy"：它是在**图片插入那一刻**判断位置的，
     而页面刚渲染时下面的内容还没生成、整页很短，底部那些图会被误判成「在首屏附近」
     而立刻下载 —— 实测过，一张 463KB 的底部长图照样在首屏就被拉下来了。
     自己用 IntersectionObserver 判断，位置一定准。

     600px 是实测调优后的结果，**不要轻易加大**（2026-10-03 试过 1000px 又改回来）：
       实测（1440×900、不滚动、禁缓存、CDP 逐像素步进记录首次请求时的 scrollY）：
         提前量 600px → 首屏共下 3 张图：轮播 175KB + 封面 109KB + favicon
         提前量 1000px → 首屏多下 1 张价目表长图 151KB（它距屏下沿 603px）
       收益侧：慢 4G（0.4Mbps）页脚长图要 6.5s 下完，600px 只能给 0.86s 缓冲、
       1000px 给 1.43s —— 两个都不够，所以「加大提前量」在弱网下避免不了空白；
       而它确实让「正常网速下滚动」更顺一点。
       代价侧：首屏稳定多 151KB ≈ 弱网 +3.1 秒、一般 4G +0.77 秒，
       且会让 _verify/verify-lazy.mjs 判定「远处图被提前下载」而不通过。
       结论：首屏代价是**每次访问都付的确定成本**，滚动顺滑的收益只在中等网速下可感，
       故保持 600px。真要在弱网下不出现空白，正确做法是压图（页脚长图已从
       463KB/1080×5063 压到 290KB/900×4219）+ 把长图切成多段，而不是加大提前量。 */
  var lazyObserver = (typeof IntersectionObserver !== 'undefined')
    ? new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        lazyObserver.unobserve(e.target);
        var s = e.target.getAttribute('data-lazy-src');
        if (s) { e.target.removeAttribute('data-lazy-src'); e.target.src = s; }
      });
    }, { rootMargin: '600px 0px' })
    : null;

  /* 创建带兜底的图片。
     eager=true 用于首屏第一眼就要看到的图（比如轮播第 1 张），其余一律懒加载。 */
  function img(src, cls, alt, eager) {
    var i = document.createElement('img');
    if (cls) i.className = cls;
    if (alt) i.alt = alt;
    i.decoding = 'async';
    if (src) {
      var real = withVer(src);
      var sz = imgSizeMap()[src];
      if (sz && sz[0] && sz[1]) { i.width = sz[0]; i.height = sz[1]; }   /* 预留位置，避免整页瘪下去 */
      if (eager || !lazyObserver) {
        i.src = real;
      } else {
        i.loading = 'lazy';                                  /* 双保险 */
        i.setAttribute('data-lazy-src', real);
        lazyObserver.observe(i);
      }
      i.addEventListener('error', function () {
        if (i.dataset.fallbackApplied) return;
        i.dataset.fallbackApplied = '1';
        i.src = withVer(FALLBACK_IMG);   /* 兜底图也要带版本号，否则它自己会被缓存钉住 */
      });
    }
    return i;
  }

  /* ==========================================================================
   * 1. 站点级配置注入（标题 / SEO / 图标 / 页面底色）
   * ======================================================================== */

  function setMeta(name, content) {
    if (!content) return;
    var m = document.querySelector('meta[name="' + name + '"]');
    if (!m) {
      m = document.createElement('meta');
      m.setAttribute('name', name);
      document.head.appendChild(m);
    }
    m.setAttribute('content', content);
  }

  function applySiteConfig() {
    if (typeof SITE_CONFIG === 'undefined') return;

    if (SITE_CONFIG.title) document.title = SITE_CONFIG.title;
    setMeta('description', SITE_CONFIG.description);
    setMeta('keywords', SITE_CONFIG.keywords);

    if (SITE_CONFIG.favicon) {
      var link = document.querySelector('link[rel="icon"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = SITE_CONFIG.favicon;
    }

    /* 页面底色：base.css 里 body 读的是 --page-bg */
    if (SITE_CONFIG.background) {
      document.documentElement.style.setProperty('--page-bg', SITE_CONFIG.background);
    }

    applyThemeColor();
  }

  /* --------------------------------------------------------------------------
   * 主题强调色（config.js -> SITE_CONFIG.themeColor，形如 '#ec4899'）
   *
   * 设计边界（重要，别扩大）：
   *   只换「强调色」这一层 —— 主色变量 --pink、品牌渐变、胶囊渐变、两处阴影。
   *   背景渐变（--page-bg）和紫色副色 --purple 保持原样，否则整体配色会跑掉。
   *   留空 / 格式不对 → 一行都不改，完全走 base.css 的默认粉。
   * ------------------------------------------------------------------------ */

  function hexToRgb(hex) {
    var h = String(hex || '').replace(/^#/, '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  function applyThemeColor() {
    if (typeof SITE_CONFIG === 'undefined' || !SITE_CONFIG) return;

    var s = document.documentElement.style;
    var rgb = hexToRgb(SITE_CONFIG.themeColor);

    /* 没配 / 非法 → **把内联覆盖删掉**，让 base.css 的默认粉重新生效。
       只 return 不清理是不行的：实时同步把 themeColor 删掉后，页面会一直挂着上一次的颜色。
       （这条是 _scratch-verify-p0-batch.mjs 抓出来的真 bug，别改回去） */
    if (!rgb) {
      THEME_VARS.forEach(function (k) { s.removeProperty(k); });
      return;
    }

    var hex = '#' + rgb.map(function (n) {
      return ('0' + n.toString(16)).slice(-2);
    }).join('');
    function a(alpha) {
      return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + alpha + ')';
    }

    s.setProperty('--pink', hex);
    s.setProperty('--gradient-brand', 'linear-gradient(135deg,' + hex + ' 0%,var(--purple) 100%)');
    s.setProperty('--gradient-subtab', 'linear-gradient(135deg,' + a(0.72) + ',' + hex + ')');
    s.setProperty('--shadow-card', '0 4px 16px ' + a(0.08));
    s.setProperty('--shadow-cta', '0 6px 20px ' + a(0.4));
  }

  /* 主题色会覆盖的全部变量 —— 清理时必须一个不漏，否则会留下半套主题 */
  var THEME_VARS = ['--pink', '--gradient-brand', '--gradient-subtab', '--shadow-card', '--shadow-cta'];

  /* ==========================================================================
   * 2. 顶部主视觉轮播
   * ======================================================================== */

  var heroSlides = [];
  var heroIdx = 0;
  var heroTimer = null;

  function applyHero() {
    var track = $('heroTrack');
    var dots = $('heroDots');
    if (!track) return;

    track.style.transform = 'translateX(' + (-heroIdx * 100) + '%)';

    if (dots) {
      for (var i = 0; i < dots.children.length; i++) {
        dots.children[i].className = 'hero-dot' + (i === heroIdx ? ' on' : '');
      }
    }
  }

  function showHero(i, manual) {
    if (!heroSlides.length) return;
    heroIdx = ((i % heroSlides.length) + heroSlides.length) % heroSlides.length;
    applyHero();
    if (manual) startHeroTimer();   /* 手动切换后重新计时，避免刚点完就自动翻页 */
  }

  function stopHeroTimer() {
    if (heroTimer) { window.clearInterval(heroTimer); heroTimer = null; }
  }

  function startHeroTimer() {
    stopHeroTimer();
    var cfg = (typeof HERO_CONFIG !== 'undefined' && HERO_CONFIG) || {};
    if (!cfg.autoplay || heroSlides.length < 2) return;
    heroTimer = window.setInterval(function () { showHero(heroIdx + 1); }, cfg.interval || 4000);
  }

  function renderHero() {
    var hero = $('hero');
    var track = $('heroTrack');
    var dots = $('heroDots');
    if (!hero || !track) return;

    var cfg = (typeof HERO_CONFIG !== 'undefined' && HERO_CONFIG) || {};
    heroSlides = cfg.slides || [];

    clear(track);
    clear(dots);

    /* 没配轮播就整块不显示，不留空白 */
    if (!heroSlides.length) { hero.style.display = 'none'; return; }

    heroSlides.forEach(function (s, i) {
      var slide = el('div', 'hero-slide' + (s.fit === 'contain' ? ' is-contain' : ''));
      slide.appendChild(img(s.image, null, s.alt || '', i === 0));

      if (s.title || s.subtitle) {
        var cap = el('div', 'hero-cap');
        if (s.title) cap.appendChild(el('div', 't fun', s.title));
        if (s.subtitle) cap.appendChild(el('div', 's', s.subtitle));
        slide.appendChild(cap);
      }

      /* 配了 toCategory 就整张图可点击，跳到对应分类 */
      if (s.toCategory) {
        slide.style.cursor = 'pointer';
        slide.addEventListener('click', function () { go(s.toCategory, null, false); });
      }

      track.appendChild(slide);

      var dot = el('button', 'hero-dot' + (i === 0 ? ' on' : ''));
      dot.type = 'button';
      dot.setAttribute('aria-label', '第 ' + (i + 1) + ' 张');
      dot.addEventListener('click', function () { showHero(i, true); });
      dots.appendChild(dot);
    });

    heroIdx = 0;
    applyHero();

    /* 只有一张图时不显示箭头和指示点 */
    var single = heroSlides.length < 2;
    $('heroPrev').style.display = single ? 'none' : '';
    $('heroNext').style.display = single ? 'none' : '';
    dots.style.display = single ? 'none' : '';

    startHeroTimer();

    /* 鼠标停在轮播上时暂停自动播放 */
    hero.addEventListener('mouseenter', stopHeroTimer);
    hero.addEventListener('mouseleave', startHeroTimer);
  }

  /* ==========================================================================
   * 3. 分类导航 + 路由（URL 锚点）
   * ======================================================================== */

  var ALL = 'all';
  var state = { cat: ALL, item: null };

  function categories() {
    return (typeof SERVICE_CATEGORIES !== 'undefined' && SERVICE_CATEGORIES) ? SERVICE_CATEGORIES : [];
  }

  function findCat(id) {
    var list = categories();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function parseHash() {
    var raw = (window.location.hash || '').replace(/^#/, '');
    var out = {};
    if (!raw) return out;
    raw.split('&').forEach(function (kv) {
      if (!kv) return;
      var p = kv.split('=');
      try { out[p[0]] = decodeURIComponent(p[1] || ''); }
      catch (e) { out[p[0]] = p[1] || ''; }
    });
    return out;
  }

  /* 把当前状态写进地址栏（方便分享 / 刷新后停在原处）。
     file:// 下 history API 不可用时静默失败，不影响使用。 */
  function syncUrl() {
    var h = '#cat=' + encodeURIComponent(state.cat);
    if (state.item) h += '&item=' + encodeURIComponent(state.item);
    try {
      window.history.replaceState(null, '', h);
    } catch (e) {
      /* 忽略：只是个便利功能 */
    }
  }

  /* 跳转：catId 必填，itemId 可选，scroll 控制是否回到顶部 */
  function go(catId, itemId, scroll) {
    var nextItem = itemId || null;
    if (catId === ALL) nextItem = null;

    /* 2026-12-08：点到的就是当前这一格（吸顶后手指误触、连点都很常见）→ 什么都不做。
       原来会走完 renderTabs + renderContent：整段 #content 被清空重建，滚动位置
       当场丢失，加上最后的 scrollTo(top:0)，表现就是「手指一碰，页面回顶」。 */
    if (catId === state.cat && nextItem === state.item) return;

    state.cat = catId;
    state.item = nextItem;

    renderTabs();
    renderContent();
    syncUrl();

    /* 2026-12-08：behavior 从 smooth 改 auto。切分类本来就该立刻到顶，
       没必要再来一段 0.5 秒的滚动动画（iOS 上任何滚动动画都容易和手势打架）。 */
    if (scroll !== false) {
      cxMarkJump();   /* 2026-12-08：告诉「回顶护栏」这次回顶是用户点的，别拦 */
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  function renderTabs() {
    var box = $('tabs');
    if (!box) return;
    clear(box);

    var nav = (typeof NAV_CONFIG !== 'undefined' && NAV_CONFIG) || {};

    function mkTab(label, id) {
      var b = el('button', 'tab' + (state.cat === id ? ' on' : ''), label);
      b.type = 'button';
      b.addEventListener('click', function () { go(id, null); });
      return b;
    }

    box.appendChild(mkTab(nav.allLabel || '全部', ALL));
    categories().forEach(function (c) { box.appendChild(mkTab(c.title, c.id)); });
  }

  /* ==========================================================================
   * 4. 内容区渲染
   * ======================================================================== */

  function renderContent() {
    var wrap = $('content');
    if (!wrap) return;
    clear(wrap);

    if (state.cat === ALL) {
      renderAllView(wrap);
    } else {
      renderCategoryView(wrap, findCat(state.cat));
    }

    /* 内容刚重建过：重新挂一次吸顶钩子（「全部」视图里没有胶囊行，函数自己会跳过） */
    initSubtabsSticky();
  }

  /* 2026-12-08：内容重建 = 先清空 #content 再重建。清空的那一瞬间文档高度会掉到
     很短，浏览器立刻把 scrollY 夹到新的上限（实测 1500 → 1165，正好是胶囊行
     吸顶前后 394→59 的那 335px 差额），访客看到的是「页面往下跳 / 直接回到顶部」。
     云端每 10 秒的 rev 轮询一旦命中更新就会走一遍重建，所以长页面里这现象会反复出现。
     下面这个包装器在重建前后记住 scrollY 再写回去，写回时临时关掉平滑滚动，
     避免又演出一段回弹动画。用户的主动操作（切分类 / 点玩法）不套这个包装，
     它们本来就该回到顶部。 */
  function keepScrollAround(rebuild) {
    var de = document.documentElement;
    var y = window.pageYOffset || de.scrollTop || 0;
    rebuild();
    if (y <= 0) return;
    var prev = de.style.scrollBehavior;
    de.style.scrollBehavior = 'auto';
    window.scrollTo(0, y);
    de.style.scrollBehavior = prev;
  }

  /* ---- 4.1 「全部」视图：每个分类一张卡片 ---- */
  function renderAllView(wrap) {
    var nav = (typeof NAV_CONFIG !== 'undefined' && NAV_CONFIG) || {};
    var content = (typeof CONTENT_CONFIG !== 'undefined' && CONTENT_CONFIG) || {};

    wrap.appendChild(el('div', 'big-title fun', nav.allTitle || '全部价目'));

    var list = el('div', 'cat-list');

    categories().forEach(function (cat) {
      var card = el('div', 'cat-card');

      /* 圆形图取图顺序（2026-10-03 定）：
         ① 分类自己的「主页圆形图」= cat.cover（后台分类那一层可直接传，用户要的就是这个）
         ② 没传 → 第一个玩法的价目表大图（兜底，不改动也能看）
         ③ 还没有 → 第一个有图玩法的任意图
         ④ 都没有 → 默认头像图 */
      var firstItem = (cat.items || [])[0] || {};
      var circleSrc = cat.cover || '';
      if (!circleSrc) circleSrc = firstItem.contentImage || '';
      if (!circleSrc) {
        (cat.items || []).some(function (it) {
          circleSrc = it.contentImage || it.image || '';
          return !!circleSrc;
        });
      }

      var cover = el('div', 'cat-card-cover');
      var coverCircle = el('div', 'cat-card-cover-circle');
      coverCircle.appendChild(img(circleSrc || FALLBACK_IMG, null, firstItem.title || cat.title));
      cover.appendChild(coverCircle);
      cover.appendChild(el('div', 'cat-card-name fun', cat.title));
      card.appendChild(cover);

      var body = el('div', 'cat-card-body');

      var chips = el('div', 'cat-card-items');
      (cat.items || []).forEach(function (item) {
        var chip = el('button', 'cat-chip', item.title);
        chip.type = 'button';
        chip.addEventListener('click', function () { go(cat.id, item.id); });
        chips.appendChild(chip);
      });
      body.appendChild(chips);

      var btn = el('button', 'cat-card-btn fun', content.viewMoreText || '查看玩法');
      btn.type = 'button';
      btn.addEventListener('click', function () { go(cat.id, null); });
      body.appendChild(btn);

      card.appendChild(body);
      list.appendChild(card);
    });

    wrap.appendChild(list);
  }

  /* ---- 4.2 分类视图：大标题 + 搜索 + 玩法胶囊 + 海报卡 + 下单须知 + 价目表 ---- */

  /* 玩法少于这个数就不显示搜索框：三五个胶囊一眼扫完，多个输入框反而是干扰 */
  var SEARCH_MIN = 6;

  function renderCategoryView(wrap, cat) {
    if (!cat) { renderAllView(wrap); return; }

    var items = cat.items || [];

    /* 先确定当前条目：地址栏指定的那个，找不到就用第一个。
       必须在渲染胶囊按钮之前定下来，否则第一个按钮不会被高亮。 */
    var current = null;
    for (var i = 0; i < items.length; i++) {
      if (items[i].id === state.item) current = items[i];
    }
    if (!current) current = items[0];
    if (current) state.item = current.id;

    wrap.appendChild(el('div', 'big-title fun', cat.title));

    /* 玩法胶囊按钮（+ 可选搜索框） */
    if (items.length) {
      /* 搜索框放在胶囊行**外面**：胶囊行吸顶后会收成一行并横向滚动，
         输入框塞进去会跟着被裁掉。顺序必须是「搜索框 → 胶囊行」。 */
      if (items.length >= SEARCH_MIN) wrap.appendChild(buildSearch(items));
      wrap.appendChild(buildSubtabs(cat, items));
    }

    if (!current) return;

    wrap.appendChild(buildPoster(cat, current));

    /* 下单须知（文本）。config.js -> CONTENT_CONFIG.orderNotice 留空就整块不渲染 */
    var noticeText = buildOrderNotice();
    if (noticeText) {
      wrap.appendChild(noticeText);
      /* 必须在挂进 DOM 之后量，否则 scrollHeight / clientHeight 都是 0 */
      var measure = function () { syncNoticeToggle(noticeText); };
      if (window.requestAnimationFrame) window.requestAnimationFrame(measure);
      else measure();
    }

    wrap.appendChild(buildPriceSheet(cat, current));
  }

  /* 玩法胶囊行。item.group 有值就插一个不可点的分组小标签。
     没有 group 的老数据 → 渲染结果与改造前**逐字节一致**（不能影响既有验证）。 */
  function buildSubtabs(cat, items) {
    var subs = el('div', 'subtabs');

    items.forEach(function (item) {
      var g = (item.group || '').trim();

      /* 分组小标签：只在「和上一个不同」时插一个，避免重复 */
      if (g && g !== buildSubtabs.lastGroup) {
        subs.appendChild(el('span', 'subtab-group', g));
      }
      buildSubtabs.lastGroup = g;

      var on = (state.item === item.id);
      var b = el('button', 'subtab' + (on ? ' on' : ''), item.title);
      b.type = 'button';
      /* data-hay：搜索用的匹配串（标题 + 副标题），预先小写去空格，省得每次输入都算 */
      b.setAttribute('data-hay', (item.title + ' ' + (item.subtitle || '')).toLowerCase().replace(/\s+/g, ''));
      b.addEventListener('click', function () { go(cat.id, item.id); });
      subs.appendChild(b);
    });

    buildSubtabs.lastGroup = '';   /* 下次调用从头算 */
    return subs;
  }

  /* 玩法搜索框。
     ⚠️ 过滤只改 DOM 的显隐（加 is-hidden），**不重绘**：
        一重绘输入框就被重建、焦点丢失，中文输入法直接报废。 */
  function buildSearch(items) {
    var box = el('div', 'sub-search');

    var input = el('input', 'sub-search-input');
    input.type = 'search';
    input.id = 'subSearch';
    input.placeholder = txt('searchPlaceholder', '搜玩法名，比如「保险」「趣味单」');
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('aria-label', txt('searchPlaceholder', '搜索玩法'));
    box.appendChild(input);

    var clearBtn = el('button', 'sub-search-clear', '×');
    clearBtn.type = 'button';
    clearBtn.setAttribute('aria-label', txt('searchClear', '清除搜索'));
    clearBtn.hidden = true;
    box.appendChild(clearBtn);

    var count = el('span', 'sub-search-count');
    box.appendChild(count);

    var total = items.length;

    function refresh() {
      var on = !!input.value.trim();
      var shown = applySearchFilter(input.value);
      clearBtn.hidden = !on;
      box.classList.toggle('is-filtering', on);
      if (!on) { count.textContent = ''; return; }
      count.textContent = shown
        ? shown + ' / ' + total
        : txt('searchEmpty', '没找到，换个词试试');
    }

    input.addEventListener('input', refresh);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { input.value = ''; refresh(); }
    });
    clearBtn.addEventListener('click', function () {
      input.value = '';
      refresh();
      input.focus();
    });

    return box;
  }

  /* 按关键词显隐胶囊，返回可见数量。
     q 为空 = 全部显示（回到初始状态，一个 class 都不留）。 */
  function applySearchFilter(q) {
    var subs = document.querySelector('#content .subtabs');
    if (!subs) return 0;

    var qq = String(q || '').trim().toLowerCase().replace(/\s+/g, '');
    var shown = 0;

    /* 分组小标签的显隐要「看它后面那一段胶囊里有没有可见的」，
       所以一边遍历一边记住当前分组标签和它的命中状态。 */
    var curGroup = null;
    var curGroupHit = false;

    Array.prototype.forEach.call(subs.children, function (n) {
      if (n.classList.contains('subtab')) {
        var hay = n.getAttribute('data-hay') || '';
        var hit = !qq || hay.indexOf(qq) >= 0;
        n.classList.toggle('is-hidden', !hit);
        if (hit) { shown++; curGroupHit = true; }
        return;
      }

      if (n.classList.contains('subtab-group')) {
        if (curGroup) curGroup.classList.toggle('is-hidden', !!qq && !curGroupHit);
        curGroup = n;
        curGroupHit = false;
      }
    });

    if (curGroup) curGroup.classList.toggle('is-hidden', !!qq && !curGroupHit);
    return shown;
  }

  /* 下单须知（纯文本渲染）。
     为什么不用 innerHTML：这份文字来自后台，一旦放开 HTML 就等于给后台开了 XSS 口子。
     支持的写法就三种：空行分段、`- ` / `· ` / `1. ` 开头的列表项、其余按段落。 */
  function buildOrderNotice() {
    var content = (typeof CONTENT_CONFIG !== 'undefined' && CONTENT_CONFIG) || {};
    var text = String(content.orderNotice || '').replace(/\r/g, '').trim();
    if (!text) return null;

    var box = el('div', 'notice-text anim-up');

    var head = el('div', 'notice-text-head');
    head.appendChild(el('span', 'nt-title fun', content.orderNoticeTitle || '下单须知'));
    box.appendChild(head);

    var bodyEl = el('div', 'notice-text-body');
    var list = null;

    text.split('\n').forEach(function (raw) {
      var s = raw.replace(/\s+$/, '');
      if (!s.trim()) { list = null; return; }

      /* 列表项：`-` `·` `•` `*` → 圆点列表；
         `1.` `1、` `1)` → **带编号的有序列表**。
         编号必须保留：注意须知里「连续炸单 3 把」「24H 内」「30w」这些数字是有意义的，
         把 "3." 抹成圆点会让整条规则读不通（第一版就是这么错的）。 */
      var m = s.match(/^\s*(?:([-·•*])|(\d+)\s*[.、)])\s+(.+)$/);
      if (m) {
        var isNum = m[2] !== undefined;
        var tag = isNum ? 'ol' : 'ul';
        if (!list || list.tagName.toLowerCase() !== tag) {
          list = el(tag, 'notice-list' + (isNum ? ' notice-list-num' : ''));
          bodyEl.appendChild(list);
        }
        var li = el('li', null, m[3].trim());
        if (isNum) li.value = Number(m[2]);   /* 编号不连续也照原样显示 */
        list.appendChild(li);
        return;
      }

      list = null;
      bodyEl.appendChild(el('p', null, s.trim()));
    });

    box.appendChild(bodyEl);

    /* 「展开全部」按钮**总是**先建出来但默认 hidden，等挂进 DOM 后由
       syncNoticeToggle() 实测有没有真超出去再决定显不显示。
       为什么不用「行数 > 5」猜：短句一行能塞两条，行数和实际高度根本对不上
       —— 猜错的后果是按钮出现了，点下去高度一点没变（这个 bug 被
       _scratch-verify-p0-batch.mjs 抓到过）。 */
    var btn = el('button', 'notice-text-toggle', txt('noticeExpand', '展开全部'));
    btn.type = 'button';
    btn.hidden = true;
    btn.addEventListener('click', function () {
      var open = box.classList.toggle('is-open');
      btn.textContent = open ? txt('noticeCollapse', '收起') : txt('noticeExpand', '展开全部');
    });
    box.appendChild(btn);

    return box;
  }

  /* 量「须知正文有没有被 max-height 截断」：只在这一刻决定要不要露出展开按钮。
     截断时才加 is-overflow（CSS 靠它决定要不要画那层渐隐）。 */
  function syncNoticeToggle(box) {
    if (!box || !box.parentNode) return;
    var bodyEl = box.querySelector('.notice-text-body');
    var btn = box.querySelector('.notice-text-toggle');
    if (!bodyEl || !btn) return;

    var over = bodyEl.scrollHeight > bodyEl.clientHeight + 2;
    btn.hidden = !over;
    box.classList.toggle('is-overflow', over);
  }

  /* ==========================================================================
   * 4.4 胶囊行吸顶（2026-10-03）
   * ========================================================================
   *  为什么做：14 个玩法时胶囊行是 6 行 301px。访客滚到价格表时它早已滚出屏幕，
   *        想换玩法必须一路滚回顶部（实测得滚回 y≈454）。
   *
   *  为什么「吸住后收成一行」：纯吸顶会让它连同上方的分类标签栏常驻遮挡
   *        67 + 301 = 368px = 手机屏高的 44%，把访客最想看的价格表挤没了 ——
   *        与吸顶的目的相反。收成一行后只占约 129px（屏高 15%），不遮挡价格，
   *        且 14 个玩法仍然全部可达（左右滑动 + 选中项自动居中）。
   *
   *  判据用「哨兵」而不是 scrollTop 阈值：胶囊行在文档里的高度会随分类切换 /
   *        字体加载 / 断点换行而变化，写死数字早晚错位。在它前面放一个 1px 的哨兵，
   *        哨兵顶到标签栏下沿 = 刚好吸住。
   * ======================================================================== */

  var subsEl = null;
  var subsSealEl = null;
  var subsTabsEl = null;     /* 分类标签栏 .tabs 那个 nav（注意不是 id="tabs" 的元素！） */
  var subsStuck = null;      /* 上一次的状态：只在「变了」的时候动 DOM */
  var subsRaf = 0;

  function subsMeasureTabs() {
    /* 胶囊行要吸在分类标签栏正下方 —— 返回该用多少 top。
       ⚠️ 坑：分类标签栏的 DOM 是
            <nav class="tabs">            ← 真正吸顶、真正有高度的是这一层
              <div class="tabs-inner" id="tabs">   ← id 却叫 tabs，但没有上下内边距
            所以**不能**用 $('tabs')（那是 .tabs-inner，实测 64.8px），
            必须按 class 取 <nav>（实测 66.8px），否则会重叠约 2px。

       为什么要多加下边框：sticky 的 top 是按「不含 border 的 padding box 上沿」
       对齐的，而 getBoundingClientRect().height 含 border。
       ⚠️ 也不要缓存：首屏字体 / 图片加载会让标签栏高度变化，缓存值会过期。 */
    if (!subsTabsEl) subsTabsEl = document.querySelector('.tabs');
    if (!subsTabsEl) return 0;
    var cs = window.getComputedStyle(subsTabsEl);
    var border = parseFloat(cs.borderBottomWidth) || 0;
    return Math.round(subsTabsEl.getBoundingClientRect().height + border);
  }

  function subsCenterActive() {
    /* 把选中的胶囊滚到可视区中间 —— 否则切到靠后的玩法时，选中项会落在
       横向滚动区外面，访客看不到自己选的是哪个。 */
    if (!subsEl || !subsEl.classList.contains('is-stuck')) return;
    var on = subsEl.querySelector('.subtab.on');
    if (!on) return;
    var box = subsEl.getBoundingClientRect();
    var cur = on.getBoundingClientRect();
    /* 选中项中心在「内容坐标系」里的位置 = 当前偏移 + 它相对容器的位置 + 半个自身宽 */
    var centerInContent = (cur.left - box.left) + subsEl.scrollLeft + cur.width / 2;
    var max = subsEl.scrollWidth - subsEl.clientWidth;
    if (max <= 0) return;   /* 没得滚（玩法少 / 屏幕宽）就别动 */
    var target = Math.max(0, Math.min(max, centerInContent - subsEl.clientWidth / 2));
    /* 2026-12-08：只在真的需要移动时才写 scrollLeft。
       subsSync 挂在 window 的 scroll 事件上，滚动过程中这里每帧都会被调用；
       每帧写入同一个值会不停重启横向平滑动画，在 iOS 上等于把竖向手势抢走
       （手指往下滑，页面一动不动）。差不到 1.5px 就当已经在位，直接返回。 */
    if (Math.abs(target - subsEl.scrollLeft) < 1.5) return;
    subsEl.scrollLeft = target;
  }

  function subsSync() {
    subsRaf = 0;
    if (!subsEl || !subsSealEl) return;

    /* 每次都重新量：标签栏高度会随字体 / 断点变化，不能用缓存值 */
    var tabsH = subsMeasureTabs();
    /* 2026-12-08：进出吸顶各留 6px 回差（迟滞）。原来进出用同一个阈值，
       停在阈值附近上下抖 1px 就会把「多行 394px」和「单行 59px」来回切，
       文档高度跟着 2738↔2403 反复跳变 —— 这是「滑到某个位置就卡住 / 被拽回顶」的
       直接原因之一。 */
    var edge = subsSealEl.getBoundingClientRect().top;
    var stuck = (subsStuck === true) ? edge <= tabsH + 6 : edge <= tabsH + 1;

    if (stuck !== subsStuck) {
      subsStuck = stuck;
      if (stuck) {
        /* ★ 就在这一刻把 top 定下来（而非首屏算一次存着）——
           这样无论标签栏之后怎么变高变矮，吸住的位置都是准的 */
        subsEl.style.top = tabsH + 'px';
        subsEl.classList.add('is-stuck');
        subsCenterActive();          /* 状态一变宽度就变，立刻用新宽度重新居中 */
      } else {
        subsEl.style.top = '';
        subsEl.classList.remove('is-stuck');
        subsEl.scrollLeft = 0;       /* 回到多行布局时清掉横向偏移 */
      }
    } else if (stuck) {
      subsEl.style.top = tabsH + 'px';   /* 窗口尺寸变了就跟着更新 */
      subsCenterActive();
    }
  }

  function subsOnScroll() {
    if (subsRaf) return;
    subsRaf = (window.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(subsSync);
  }

  function initSubtabsSticky() {
    var wrap = $('content');
    if (!wrap) return;

    /* 每次内容重绘 #content 都会被清空重建，所以在这里重新挂钩子 */
    subsEl = wrap.querySelector('.subtabs');

    if (subsSealEl && subsSealEl.parentNode) subsSealEl.parentNode.removeChild(subsSealEl);
    subsSealEl = null;
    subsStuck = null;

    /* 「全部」视图没有胶囊行 —— 什么都不用挂 */
    if (!subsEl) return;

    subsSealEl = document.createElement('div');
    subsSealEl.setAttribute('aria-hidden', 'true');
    subsSealEl.style.cssText = 'height:1px;margin-bottom:-1px;pointer-events:none;';
    subsEl.parentNode.insertBefore(subsSealEl, subsEl);

    if (!initSubtabsSticky.hooked) {
      initSubtabsSticky.hooked = true;
      window.addEventListener('scroll', subsOnScroll, { passive: true });
      /* resize 会让换行数 / 标签栏高度变化，重算一次（subsSync 自己会重量） */
      window.addEventListener('resize', subsOnScroll);
      /* 字体加载完宽度会变 → 影响有没有换行，所以也要重量一次 */
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () { subsOnScroll(); });
      }
    }

    subsSync();
  }

  /* 海报卡：标题 / 价格盒 / 规则。
     ⚠️ 2026-10-03 起**不再使用分类封面做底图**（用户要求：主页与详情页都不再出现那张封面图）。
     所以这里不读 cat.cover；旧数据里残留的 cover 字段只是历史数据，前台完全不展示。
     想恢复底图：把下面那行 `if (posterBgOn && cat.cover) …` 接回来（图片仍在仓库 assets/images/covers/）。 */
  function buildPoster(cat, item) {
    var content = (typeof CONTENT_CONFIG !== 'undefined' && CONTENT_CONFIG) || {};

    var poster = el('div', 'poster anim-up');

    /* 逃生开关：内容配置里显式写 posterBg: true 才会显示底图（默认关闭） */
    var posterBgOn = content.posterBg === true;
    if (posterBgOn && cat.cover) poster.appendChild(img(cat.cover, 'poster-bg', ''));

    var body = el('div', 'poster-body');

    body.appendChild(el('div', 'p-title fun', item.title));

    var sub = item.subtitle || cat.subtitle || content.posterBrand || '';
    if (sub) body.appendChild(el('div', 'p-sub', sub));

    /* 价格盒 */
    var prices = item.prices || [];
    if (prices.length) {
      var box = el('div', 'prices');
      prices.forEach(function (p) {
        var pb = el('div', 'price-box');
        if (p.n) pb.appendChild(el('div', 'n', p.n));

        var v = el('div', 'v');
        v.appendChild(document.createTextNode(fmtPrice(p.v)));
        if (p.u) v.appendChild(el('span', 'u', ' ' + p.u));
        pb.appendChild(v);

        box.appendChild(pb);
      });
      body.appendChild(box);
    }

    /* 规则：该条目没写规则就不显示这一块（避免出现与分类无关的内容） */
    var rule = (item.rule || '').trim();
    if (rule) {
      var r = el('div', 'rule');
      r.appendChild(el('span', 'rt', content.ruleLabel || '规则'));
      r.appendChild(el('p', null, rule));
      body.appendChild(r);
    }

    /* 没有底图时整张卡只剩两行字，卡片外观（渐变底/圆角/阴影/大内边距，
       桌面还有 300px 最小高度）会让页面出现一大片空卡片 —— 用户反馈桌面端
       「这个太大了，改成只有文字在那里」。这里打上 cx-plain，由 CSS 去掉卡片外观。
       底图重新打开时（posterBg: true）不加这个类，外观自动恢复。 */
    if (!posterBgOn) poster.classList.add('cx-plain');

    poster.appendChild(body);
    return poster;
  }

  /* 价目表大图卡 */
  function buildPriceSheet(cat, item) {
    var sheet = el('div', 'price-sheet');

    var head = el('div', 'price-sheet-head');
    head.appendChild(el('span', null, item.title + ' · 价目表'));
    if (item.contentImage) head.appendChild(el('span', 'hint', '点击图片可放大'));
    sheet.appendChild(head);

    if (item.contentImage) {
      var im = img(item.contentImage, 'price-sheet-img', item.title + ' 价目表');
      im.addEventListener('click', function () { openLightbox(item.contentImage, item.title + ' · 价目表'); });
      sheet.appendChild(im);
    } else {
      sheet.appendChild(el('div', 'price-sheet-empty', txt('noPriceSheet', '这个玩法暂时没有价目表图片，可以在后台补上')));
    }

    return sheet;
  }

  /* ---- 4.3 底部横幅 + 页脚（整页只渲染一次，切换分类时不会闪烁） ---- */
  function renderSiteParts() {
    var box = $('siteparts');
    if (!box) return;
    clear(box);

    /* 底部装饰横幅（板板须知长图） */
    var notice = (typeof NOTICE_CONFIG !== 'undefined' && NOTICE_CONFIG) || {};
    if (notice.image) {
      var n = el('div', 'notice');
      if (notice.title) n.appendChild(el('div', 'notice-head fun', notice.title));

      var ni = img(notice.image, 'notice-img', notice.title || '板板须知');
      ni.addEventListener('click', function () { openLightbox(notice.image, notice.title || ''); });
      n.appendChild(ni);

      box.appendChild(n);
    }

    /* 页脚 */
    var F = (typeof FOOTER_CONFIG !== 'undefined' && FOOTER_CONFIG) || {};

    var footer = el('footer', 'footer');
    var inner = el('div', 'footer-inner');

    var lines = [
      ['highlight', F.highlightText],
      ['features', F.serviceFeatures],
      ['desc', F.serviceDescription],
      ['vip', F.vipService],
      ['closing', F.closingText]
    ];
    lines.forEach(function (pair) {
      if (!pair[1]) return;
      inner.appendChild(el('p', pair[0] + (pair[0] === 'highlight' || pair[0] === 'closing' ? ' fun' : ''), pair[1]));
    });

    if (F.contacts && F.contacts.length) {
      var contacts = el('div', 'footer-contacts');
      F.contacts.forEach(function (c) {
        var d = el('div', 'footer-contact');
        d.appendChild(el('span', 'k', c.label));
        d.appendChild(el('span', 'v', c.value));
        contacts.appendChild(d);
      });
      inner.appendChild(contacts);
    }

    var beian = el('div', 'footer-beian');
    if (F.beian && F.beian.text) {
      var a = document.createElement('a');
      a.href = F.beian.url || '#';
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = F.beian.text;
      beian.appendChild(a);
    }
    if (F.copyright) beian.appendChild(el('div', 'footer-copy', F.copyright));
    inner.appendChild(beian);

    footer.appendChild(inner);
    box.appendChild(footer);
  }

  /* ==========================================================================
   * 5. 底部按钮 / 下单弹层 / 复制微信 / 轻提示
   * ======================================================================== */

  var toastTimer = null;

  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { t.classList.remove('show'); }, 1800);
  }

  /* 老式复制（file:// 下 navigator.clipboard 常常不可用，用这个兜底） */
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function wechatId() {
    return (typeof SHEET_CONFIG !== 'undefined' && SHEET_CONFIG && SHEET_CONFIG.wechat) || '';
  }

  function copyWx() {
    var wx = wechatId();

    /* 还没填微信号时：如果配了二维码，就弹出来让访客扫码；
       二维码也没有，才提示还没设置 —— 避免访客看到一个「半成品」提示。 */
    if (!wx) {
      var sheet = (typeof SHEET_CONFIG !== 'undefined' && SHEET_CONFIG) || {};
      if (sheet.qrImage) { openSheet(); return; }
      toast(txt('noWechat', '客服联系方式还没设置好，请稍后再试'));
      return;
    }

    var ok = function () { toast(txt('copiedWx', '已复制微信号: ') + wx); };
    var fail = function () { toast(txt('copyFailWx', '客服微信号: ') + wx); };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(wx).then(ok)['catch'](function () {
        if (legacyCopy(wx)) ok(); else fail();
      });
    } else {
      if (legacyCopy(wx)) ok(); else fail();
    }
  }

  function openSheet() {
    var mask = $('mask');
    if (mask) mask.classList.add('show');
  }

  function closeSheet() {
    var mask = $('mask');
    if (mask) mask.classList.remove('show');
  }

  function initCta() {
    var cfg = (typeof CTA_CONFIG !== 'undefined' && CTA_CONFIG) || {};

    var copyBtn = $('ctaCopy');
    var orderBtn = $('ctaOrder');
    if (!copyBtn || !orderBtn) return;

    copyBtn.textContent = cfg.copyLabel || '复制客服微信';
    orderBtn.textContent = cfg.orderLabel || '点我下单 ♡';

    copyBtn.addEventListener('click', copyWx);
    orderBtn.addEventListener('click', openSheet);
  }

  function initSheet() {
    var cfg = (typeof SHEET_CONFIG !== 'undefined' && SHEET_CONFIG) || {};

    $('sheetTitle').textContent = cfg.title || '';
    $('sheetDesc').textContent = cfg.desc || '';

    var qr = $('sheetQr');
    clear(qr);
    if (cfg.qrImage) {
      /* eager=true：这个弹层是 display:none 的，里面的图**永远不会**进入视口，
         交给 IntersectionObserver 就会一直不加载 —— 访客点开弹层才会看到二维码
         空白一下（弱网下更明显）。二维码只有几十 KB，直接下。 */
      qr.appendChild(img(cfg.qrImage, null, '客服二维码', true));
    } else {
      qr.textContent = cfg.qrText || '';
    }

    $('sheetWx').textContent = cfg.wechat || '';
    $('sheetCopy').textContent = cfg.copyLabel || '复制微信号';
    /* 没填微信号就不显示「复制微信号」按钮，免得访客点了毫无反应 */
    $('sheetCopy').style.display = cfg.wechat ? '' : 'none';
    $('sheetClose').textContent = cfg.closeLabel || '关闭';

    $('sheetCopy').addEventListener('click', copyWx);
    $('sheetClose').addEventListener('click', closeSheet);

    var mask = $('mask');
    mask.addEventListener('click', function (e) { if (e.target === mask) closeSheet(); });
  }

  /* ==========================================================================
   * 6. 图片放大预览
   * ======================================================================== */

  function openLightbox(src, alt) {
    var lb = $('lightbox');
    if (!lb || !src) return;
    $('lightboxImg').src = src;
    $('lightboxImg').alt = alt || '';
    lb.style.display = 'flex';
  }

  function closeLightbox() {
    var lb = $('lightbox');
    if (!lb) return;
    lb.style.display = 'none';
    $('lightboxImg').src = BLANK_IMG;
  }

  function initLightbox() {
    $('lightboxClose').addEventListener('click', closeLightbox);
    $('lightbox').addEventListener('click', function (e) {
      if (e.target === this) closeLightbox();
    });
  }

  /* ==========================================================================
   * 6.5 实时内容同步 —— 让「发布 → 访客看到」从 663 秒降到 1 秒级
   * ========================================================================
   *  问题：GitHub Pages 给所有静态文件固定返回 cache-control: max-age=600，
   *        已经访问过网站的人，浏览器会把 index.html / data.js / config.js
   *        缓存整整 10 分钟。所以后台点「发布」之后，老访客最坏要
   *        63 秒（重建）+ 600 秒（缓存）= 663 秒 才看得到新内容。
   *
   *  做法：① 先用本地静态内容秒开（这块完全不受影响；云端挂了也照常显示）
   *        ② 再异步向云端问一句「有没有更新」，有就把内容换掉重新渲染
   *        ③ 页面开着时每 10 秒问一次，切回前台时立刻问一次
   *           这一步只问轻量的 /api/public-rev（几十字节），
   *           只有 rev 变了才去拉 /api/public-content（6.6KB 完整内容）。
   *           后端没有这个端点时自动退回老路径，实时性不退化。
   *
   *  所以这条链路不依赖单一方案：云端不通 → 静默跳过 → 退化成原来的静态站。
   * ======================================================================== */

  /* 后台地址。测试时可覆盖：window.CX_LIVE_API = 'http://127.0.0.1:8888'
     传空字符串就等于关掉实时同步。 */
  var LIVE_API = (typeof window.CX_LIVE_API === 'string')
    ? window.CX_LIVE_API
    : 'https://chenxing-admin.pages.dev';

  var liveRev = null;      /* 已经应用过的云端版本号 */
  var liveBusy = false;

  /* 键名排序后再比较：避免键顺序不同被误判成「内容变了」而白重绘一次 */
  function stableJson(v) {
    if (v === null || v === undefined || typeof v !== 'object') return JSON.stringify(v);
    if (Object.prototype.toString.call(v) === '[object Array]') {
      return '[' + v.map(stableJson).join(',') + ']';
    }
    return '{' + Object.keys(v).sort().map(function (k) {
      return JSON.stringify(k) + ':' + stableJson(v[k]);
    }).join(',') + '}';
  }

  function configSnapshot() {
    return [SITE_CONFIG, HERO_CONFIG, NAV_CONFIG, CTA_CONFIG,
            SHEET_CONFIG, CONTENT_CONFIG, NOTICE_CONFIG, FOOTER_CONFIG, UI_TEXT];
  }

  /* 把云端内容换进来。内容其实没变就返回 false，不重绘 —— 也就不会闪一下 */
  function applyRemoteContent(j) {
    var cfg = j.config || {};
    var before = stableJson([SERVICE_CATEGORIES, configSnapshot()]);

    if (j.data) window.SERVICE_CATEGORIES = j.data;
    if (cfg.SITE) window.SITE_CONFIG = cfg.SITE;
    if (cfg.HERO) window.HERO_CONFIG = cfg.HERO;
    if (cfg.NAV) window.NAV_CONFIG = cfg.NAV;
    if (cfg.CTA) window.CTA_CONFIG = cfg.CTA;
    if (cfg.SHEET) window.SHEET_CONFIG = cfg.SHEET;
    if (cfg.CONTENT) window.CONTENT_CONFIG = cfg.CONTENT;
    if (cfg.NOTICE) window.NOTICE_CONFIG = cfg.NOTICE;
    if (cfg.FOOTER) window.FOOTER_CONFIG = cfg.FOOTER;
    if (cfg.UI_TEXT) window.UI_TEXT = cfg.UI_TEXT;

    var after = stableJson([SERVICE_CATEGORIES, configSnapshot()]);
    if (before === after) return false;   /* 内容没变就不重绘，避免闪一下、也避免白下一遍图 */

    /* 真的变了才重绘。各渲染函数都是「先清空再重建」，可以安全重复调用。
       没换过的图地址不变，浏览器直接吃缓存，所以重绘不会重新下载它们。
       2026-12-08：整段包进 keepScrollAround，定时轮询命中更新时不会把滚动位置夹走。 */
    keepScrollAround(function () {
      applySiteConfig();
      renderHero();
      renderTabs();
      renderContent();
      renderSiteParts();
    });
    return true;
  }

  /* 拉完整内容（老路径）。首屏、以及「rev 真的变了」时才走这里。 */
  function fetchFull() {
    return fetch(LIVE_API + '/api/public-content?t=' + Date.now(), { cache: 'no-store', mode: 'cors' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || !j.ok || !j.data || !j.config) return;
        liveRev = j.rev;
        applyRemoteContent(j);
      });
  }

  /* 每 10 秒只问「rev 变了没」—— 响应体几十字节。
     变了才去拉 6.6KB 的完整内容；没变时正文一个字节都不多下。 */
  function pollRev() {
    return fetch(LIVE_API + '/api/public-rev?t=' + Date.now(), { cache: 'no-store', mode: 'cors' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        /* 轻量接口不可用（后端还是老版本 / 网络抖动）→ 退回老路径直接拉完整内容，
           让「≤10 秒生效」这条硬指标在任何情况下都不退化。 */
        if (!j || !j.ok) return fetchFull();
        if (liveRev !== null && String(j.rev) === String(liveRev)) return;   /* 没更新就不动 */
        return fetchFull();
      });
  }

  function syncLive() {
    if (!LIVE_API || !window.fetch || liveBusy) return;
    liveBusy = true;
    /* 首屏（还没应用过任何云端内容）直接拉完整内容：
       保证「打开页面就是最新」，不依赖任何版本号比较。 */
    var job = (liveRev === null) ? fetchFull() : pollRev();
    job.catch(function () {
      /* 云端不通 → 静默跳过，页面继续显示静态内容 */
    }).then(function () { liveBusy = false; });
  }

  function startLivePolling() {
    /* 本地双击打开（file://）时不做同步：
       本地预览就该看本地文件，不该跑去打线上接口 */
    if (window.location.protocol === 'file:') return;
    if (!LIVE_API || !window.fetch) return;
    syncLive();
    /* 页面开着的时候每 10 秒问一次 —— 这就是「用户感知 ≤10 秒」的保证 */
    window.setInterval(function () {
      if (document.visibilityState === 'hidden') return;
      syncLive();
    }, 10000);
    /* 从别的标签页切回来时立刻查一次，不用干等一个轮询周期 */
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') syncLive();
    });
  }

  /* ==========================================================================
   * 7. 启动
   * ======================================================================== */

  /* 按地址栏里的 #cat=..&item=.. 切到对应玩法。
     init 时跑一次；地址栏之后再变（浏览器前进/后退、或点开分享链接）也会再跑。 */
  function applyHash() {
    /* 支持「分享出去的具体玩法链接」：#cat=<分类id>&item=<条目id>
       也支持直接分享「全部」视图：#cat=all */
    var hasHash = !!(window.location.hash || '').replace(/^#/, '');
    var q = parseHash();
    var catId = q.cat || ALL;
    if (catId !== ALL && !findCat(catId)) catId = ALL;

    state.cat = catId;
    state.item = null;

    if (catId !== ALL && q.item) {
      var cat = findCat(catId);
      var items = (cat && cat.items) || [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].id === q.item) state.item = q.item;
      }
    }

    /* 第一次打开（地址栏还没有锚点）时停在第一个分类，
       免得首屏只有一堆分类卡片显得空；带 #cat=all 进来则忠实显示「全部」 */
    if (catId === ALL && !hasHash) {
      var list = categories();
      if (list.length) state.cat = list[0].id;
    }

    /* 2026-12-08：hashchange（后退/前进、点别人发的分享链接）也是「不是用户点的
       重绘」，同样要保住滚动位置；真的换了分类时 go() 那条路径才回顶。 */
    keepScrollAround(function () {
      renderTabs();
      renderContent();
    });
  }

  /* ============================================================
     回顶护栏（2026-12-08）
     背景：iOS 微信 WKWebView 里，只要页面在滚动过程中被「任何东西」把滚动位置
     挪到 0（吸顶重排、内容重建、布局被夹），用户看到的就是「一滑就回顶」。
     上面的 CSS/JS 已经把已知的几条原因都堵了，这里再补一道运行时兜底：
     只要检测到「不是用户点出来的、从深处突然跳到最顶上」，立刻原地拉回。
     ============================================================ */
  var cxJumpUntil = 0;   /* 用户点击触发的合法回顶，时间窗内不拦 */
  var cxLastY = 0;
  var cxReverts = 0;
  var cxDown = false;    /* 手指是否按在网页上（网页内 touchstart 才算） */
  var cxTouchEnd = 0;    /* 最近一次抬手时间 */

  function cxMarkJump() { cxJumpUntil = Date.now() + 1000; }

  function cxGuard() {
    var de = document.documentElement;
    var y = window.pageYOffset || de.scrollTop || 0;
    var now = Date.now();

    /* 只拦「手势过程中、一步从深处跳到最顶」这一种，其余一律放行：
       · 手指按在网页上（或刚抬手 250ms 内）= 正在滑 → 中途被拽回顶部就是 bug
       · 一步跨过 360px 以上 → 排除正常甩动（甩动会一路经过 900/700/500…）
       · 不在点击时间窗内 → 排除「点分类/点胶囊」这种合法回顶
       点状态栏回到顶部时网页收不到 touchstart，cxDown=false → 放行。 */
    var gesture = cxDown || (now - cxTouchEnd < 250);
    if (y < 40 && cxLastY >= 360 && now > cxJumpUntil && gesture) {
      var prev = de.style.scrollBehavior;
      de.style.scrollBehavior = 'auto';
      window.scrollTo(0, cxLastY);
      de.style.scrollBehavior = prev;
      cxReverts++;
      cxDiag();
      return;
    }
    cxLastY = y;
    cxDiag();
  }

  function cxDiag() {
    if (!/(?:^|[?&])diag=1/.test(location.search)) return;
    var box = $('cxDiag');
    if (!box) {
      box = document.createElement('div');
      box.id = 'cxDiag';
      box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:9999;background:rgba(17,24,39,.86);color:#fff;' +
        'font:11px/1.5 ui-monospace,Menlo,monospace;padding:6px 8px;border-radius:8px;pointer-events:none;white-space:pre';
      document.body.appendChild(box);
    }
    var subs = document.querySelector('.subtabs');
    box.textContent = 'y=' + Math.round(window.pageYOffset) +
      '\ndocH=' + document.documentElement.scrollHeight +
      '\nsubsH=' + (subs ? Math.round(subs.getBoundingClientRect().height) : '-') +
      '\nstuck=' + (subs ? subs.classList.contains('is-stuck') : '-') +
      '\nreverts=' + cxReverts;
  }

  function initScrollGuard() {
    cxLastY = window.pageYOffset || 0;
    window.addEventListener('scroll', cxGuard, { passive: true });
    window.addEventListener('touchstart', function () { cxDown = true; }, { passive: true, capture: true });
    window.addEventListener('touchend', function () { cxDown = false; cxTouchEnd = Date.now(); }, { passive: true, capture: true });
    window.addEventListener('touchcancel', function () { cxDown = false; cxTouchEnd = Date.now(); }, { passive: true, capture: true });
    cxDiag();
    /* 测试钩子：外部可读护栏拦了几次、当前基准位 */
    window.CX_SCROLL_GUARD = {
      reverts: function () { return cxReverts; },
      lastY: function () { return cxLastY; },
      markJump: cxMarkJump
    };
  }

  function init() {
    applySiteConfig();

    renderHero();
    initCta();
    initSheet();
    initLightbox();
    renderSiteParts();

    /* 顶栏箭头 */
    $('heroPrev').setAttribute('aria-label', txt('heroPrev', '上一张'));
    $('heroNext').setAttribute('aria-label', txt('heroNext', '下一张'));
    $('heroPrev').addEventListener('click', function () { showHero(heroIdx - 1, true); });
    $('heroNext').addEventListener('click', function () { showHero(heroIdx + 1, true); });

    /* Esc：先关图片预览，再关下单弹层 */
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if ($('lightbox').style.display === 'flex') { closeLightbox(); return; }
      closeSheet();
    });

    applyHash();
    initScrollGuard();   /* 2026-12-08：兜底护栏，任何来路不明的「突然回顶」都拉回原处 */

    /* 地址栏锚点变了就跟着切过去。
       以前没有这个监听，导致两个真实问题：
         · 用浏览器「后退 / 前进」时，地址栏变了但页面内容不变
         · 已经打开着网站时，点别人发的分享链接（#cat=..&item=..）页面不切换 */
    window.addEventListener('hashchange', function () {
      var q = parseHash();
      var catId = q.cat || ALL;
      if (catId !== ALL && !findCat(catId)) catId = ALL;

      var item = null;
      if (catId !== ALL && q.item) {
        var cat = findCat(catId);
        var items = (cat && cat.items) || [];
        for (var i = 0; i < items.length; i++) {
          if (items[i].id === q.item) item = q.item;
        }
      }

      /* 和当前显示的完全一样就不用重画（go() 改地址栏也会触发这个事件，
         不拦一下会白重绘一次，还会把滚动位置顶回顶部） */
      if (catId === state.cat && item === state.item) return;
      applyHash();
    });

    syncUrl();

    /* 测试钩子（和 window.CX_LIVE_API 一样是「给测试用的覆盖入口」）：
       本文件是 IIFE，外面改 window.SERVICE_CATEGORIES 不会触发重绘，
       所以留一个显式重绘口，验证脚本才能用「构造好的内容」测取图优先级。 */
    window.CX_RERENDER = function () {
      /* 2026-11-03：先重算站点级变量（主题色等），否则用构造内容测主题色测不到 */
      /* 2026-12-08：测试钩子也走 keepScrollAround，行为与线上轮询重绘保持一致 */
      keepScrollAround(function () {
        applySiteConfig();
        renderTabs();
        renderContent();
      });
      return true;
    };

    /* 本地静态内容已经在上面渲染完了，现在再异步去云端要最新的 */
    startLivePolling();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
