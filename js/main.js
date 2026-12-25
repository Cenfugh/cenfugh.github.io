/* =========================================================
   褚峰 个人主页脚本
   语言切换 / 高空至地面视差滚动下降 / 时间轴推进 / 浮现动效 / 灯箱
   ========================================================= */
(function () {
  "use strict";

  var reducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 语言切换 / Language toggle ---------- */
  var html = document.documentElement;
  var langToggle = document.getElementById("lang-toggle");

  function setLang(lang) {
    html.lang = lang;
    try {
      localStorage.setItem("site-lang", lang);
    } catch (e) {
      /* ignore storage errors */
    }
    // 双语切换会改变文本高度，重新同步滚动视差目标位置
    requestWorldSync(true);
  }

  function initLang() {
    var saved = null;
    try {
      saved = localStorage.getItem("site-lang");
    } catch (e) {
      /* ignore */
    }
    if (saved === "zh" || saved === "en") {
      html.lang = saved;
    } else {
      html.lang = "zh";
    }
  }

  if (langToggle) {
    langToggle.addEventListener("click", function () {
      setLang(html.lang === "zh" ? "en" : "zh");
    });
  }

  /* ---------- 移动端导航 / Mobile nav ---------- */
  var menuToggle = document.getElementById("menu-toggle");
  var siteNav = document.getElementById("site-nav");

  function closeMenu() {
    if (menuToggle) menuToggle.setAttribute("aria-expanded", "false");
    if (siteNav) siteNav.classList.remove("open");
  }

  if (menuToggle && siteNav) {
    menuToggle.addEventListener("click", function () {
      var open = siteNav.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", String(open));
    });

    siteNav.addEventListener("click", function (e) {
      if (e.target.closest("a")) closeMenu();
    });
  }

  /* ---------- 首屏入场结束后释放 transform 以保证悬停交互灵敏 ---------- */
  document.querySelectorAll(".hero-enter").forEach(function (el) {
    el.addEventListener("animationend", function () {
      el.classList.remove("hero-enter");
      el.style.removeProperty("--delay");
    });
  });

  /* ---------- 滚动浮现动画 / Reveal on scroll ---------- */
  var revealEls = document.querySelectorAll(".reveal");

  if ("IntersectionObserver" in window) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    revealEls.forEach(function (el) {
      observer.observe(el);
    });
  } else {
    revealEls.forEach(function (el) {
      el.classList.add("visible");
    });
  }

  /* ---------- 导航高亮与时间轴进度动效 / Scrollspy & Timeline ---------- */
  var sections = document.querySelectorAll("main section[id]");
  var navLinks = document.querySelectorAll(".nav-link");
  var timelineEl = document.getElementById("timeline");
  var timelineProgress = document.getElementById("timeline-progress");
  var timelineItems = Array.prototype.slice.call(document.querySelectorAll(".timeline-item"));

  function updateForegroundScroll() {
    var scrollTop = window.scrollY || document.documentElement.scrollTop;

    // 1. 导航栏当前板块高亮
    if (sections.length && navLinks.length) {
      var scrollPos = scrollTop + 140;
      var current = "";
      sections.forEach(function (section) {
        if (section.offsetTop <= scrollPos) current = section.id;
      });
      if (window.innerHeight + scrollTop >= document.documentElement.scrollHeight - 12) {
        current = sections[sections.length - 1].id;
      }
      navLinks.forEach(function (link) {
        link.classList.toggle("active", link.getAttribute("href") === "#" + current);
      });
    }

    // 2. 工作履历时间轴推进线与节点逐个点亮
    if (timelineEl && timelineProgress) {
      var rect = timelineEl.getBoundingClientRect();
      var triggerY = window.innerHeight * 0.62;
      var maxH = Math.max(0, rect.height - 24);
      var rawH = triggerY - (rect.top + 12);
      var clampedH = Math.max(0, Math.min(maxH, rawH));
      timelineProgress.style.height = clampedH.toFixed(1) + "px";

      timelineItems.forEach(function (item) {
        var dot = item.querySelector(".timeline-dot");
        if (!dot) return;
        var dotCenter = dot.getBoundingClientRect().top + 7;
        item.classList.toggle("is-reached", dotCenter <= triggerY + 8);
      });
    }
  }

  /* ---------- 高空至地面多层次像素世界视差下降 / Sky-to-Ground Parallax ---------- */
  var worldEl = document.getElementById("pixel-world");
  var skyEl = document.getElementById("pw-sky");
  var gridEl = document.getElementById("pw-grid");
  var highCloudsEl = document.getElementById("pw-clouds-high");
  var midCloudsEl = document.getElementById("pw-clouds-mid");
  var farHorizonEl = document.getElementById("pw-far-horizon");
  var midHillsEl = document.getElementById("pw-mid-hills");
  var groundEl = document.getElementById("pw-ground");

  var targetProgress = 0;
  var currentProgress = 0;
  var worldRaf = 0;
  var lastFrameTime = 0;

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function getScrollRatio() {
    var scrollTop = window.scrollY || document.documentElement.scrollTop;
    var maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    return maxScroll > 0 ? clamp01(scrollTop / maxScroll) : 0;
  }

  function applyWorldTransforms(p) {
    if (!worldEl) return;

    var vh = window.innerHeight || 800;

    // 0. 连续垂直天空与像素点阵：镜头向下移动 200vh
    if (skyEl) {
      skyEl.style.transform = "translate3d(0, " + (-p * 2 * vh).toFixed(1) + "px, 0)";
    }
    if (gridEl) {
      gridEl.style.transform = "translate3d(0, " + (-p * 72).toFixed(1) + "px, 0)";
    }

    // 1. 高空云层与太阳飞鸟：随下降向上掠出屏幕
    if (highCloudsEl) {
      var highY = -p * 1.35 * vh;
      highCloudsEl.style.transform = "translate3d(0, " + highY.toFixed(1) + "px, 0)";
    }

    // 2. 中层云海：从下方(+78vh)升起穿过画面后继续向上(-105vh)退去
    if (midCloudsEl) {
      var midY = (0.78 - p * 1.83) * vh;
      midCloudsEl.style.transform = "translate3d(0, " + midY.toFixed(1) + "px, 0)";
    }

    // 3. 远山与海平线：p 从 0.16 到 1.0 缓速升起（远景低视差速度）
    if (farHorizonEl) {
      var tFar = clamp01((p - 0.16) / 0.84);
      var easeFar = 1 - Math.pow(1 - tFar, 1.55);
      var farY = (1 - easeFar) * 380;
      farHorizonEl.style.transform = "translate3d(0, " + farY.toFixed(1) + "px, 0)";
    }

    // 4. 中景青峦与像素松林：p 从 0.40 到 1.0 中速升起
    if (midHillsEl) {
      var tMid = clamp01((p - 0.40) / 0.60);
      var easeMid = 1 - Math.pow(1 - tMid, 1.35);
      var hillsY = (1 - easeMid) * 270;
      midHillsEl.style.transform = "translate3d(0, " + hillsY.toFixed(1) + "px, 0)";
    }

    // 5. 近景草甸野花与砂岩地面：p 从 0.68 到 1.0 快速迎面升起并在底部稳稳落地
    if (groundEl) {
      var tGround = clamp01((p - 0.68) / 0.32);
      var easeGround = 1 - Math.pow(1 - tGround, 1.15);
      var groundY = (1 - easeGround) * 125;
      groundEl.style.transform = "translate3d(0, " + groundY.toFixed(1) + "px, 0)";
    }
  }

  function tickWorld(now) {
    worldRaf = 0;
    if (!worldEl) return;

    var dt = lastFrameTime ? Math.min(0.05, (now - lastFrameTime) / 1000) : 0.016;
    lastFrameTime = now;

    // 指数阻尼插值：让鼠标滚轮离散滚动也呈现丝滑的镜头下降感，静止后自动休眠 0 CPU 占用
    var alpha = 1 - Math.exp(-14 * dt);
    currentProgress += (targetProgress - currentProgress) * alpha;

    if (Math.abs(targetProgress - currentProgress) < 0.00035) {
      currentProgress = targetProgress;
      applyWorldTransforms(currentProgress);
      lastFrameTime = 0;
      return;
    }

    applyWorldTransforms(currentProgress);
    worldRaf = requestAnimationFrame(tickWorld);
  }

  function requestWorldSync(immediate) {
    if (!worldEl) return;
    targetProgress = getScrollRatio();
    if (immediate || reducedMotion) {
      currentProgress = targetProgress;
      applyWorldTransforms(currentProgress);
      return;
    }
    if (!worldRaf) {
      worldRaf = requestAnimationFrame(tickWorld);
    }
  }

  window.addEventListener(
    "scroll",
    function () {
      updateForegroundScroll();
      requestWorldSync(false);
    },
    { passive: true }
  );

  window.addEventListener("resize", function () {
    updateForegroundScroll();
    requestWorldSync(true);
  });

  /* ---------- 一键复制邮箱 / Copy email ---------- */
  var copyBtn = document.getElementById("copy-email-btn");
  var copyTimer = null;

  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      var email = copyBtn.getAttribute("data-email") || "fun.c@outlook.com";
      var defEl = copyBtn.querySelector(".copy-default");
      var doneEl = copyBtn.querySelector(".copy-done");

      function showCopied() {
        if (!defEl || !doneEl) return;
        defEl.hidden = true;
        doneEl.hidden = false;
        if (copyTimer) clearTimeout(copyTimer);
        copyTimer = setTimeout(function () {
          defEl.hidden = false;
          doneEl.hidden = true;
        }, 2000);
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(showCopied).catch(function () {
          window.location.href = "mailto:" + email;
        });
      } else {
        window.location.href = "mailto:" + email;
      }
    });
  }

  /* ---------- 灯箱（支持左右翻页与帧计数） / Lightbox ---------- */
  var lightbox = document.getElementById("lightbox");
  var lightboxImg = document.getElementById("lightbox-img");
  var lightboxCaption = document.getElementById("lightbox-caption");
  var lightboxClose = document.getElementById("lightbox-close");
  var lightboxPrev = document.getElementById("lightbox-prev");
  var lightboxNext = document.getElementById("lightbox-next");
  var lightboxCounter = document.getElementById("lightbox-counter");
  var lightboxSpinner = document.getElementById("lightbox-spinner");
  var photoItems = Array.prototype.slice.call(document.querySelectorAll(".photo-item"));
  var currentPhotoIdx = -1;
  var activeLoadToken = 0;

  function showPhotoAt(index) {
    if (!lightbox || !photoItems.length) return;
    currentPhotoIdx = (index + photoItems.length) % photoItems.length;

    var item = photoItems[currentPhotoIdx];
    var img = item.querySelector("img");
    if (!img) return;

    var src = item.getAttribute("data-full") || img.src;
    var caption = item.getAttribute("data-caption") || "";

    lightboxImg.classList.add("is-loading");
    if (lightboxSpinner) lightboxSpinner.classList.add("active");
    if (lightboxCaption) lightboxCaption.textContent = caption;
    if (lightboxCounter) {
      lightboxCounter.textContent = (currentPhotoIdx + 1) + " / " + photoItems.length;
    }

    lightbox.classList.add("open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    var token = ++activeLoadToken;
    var preload = new Image();
    preload.onload = function () {
      if (token !== activeLoadToken) return;
      lightboxImg.src = src;
      lightboxImg.alt = caption || img.alt || "";
      requestAnimationFrame(function () {
        lightboxImg.classList.remove("is-loading");
        if (lightboxSpinner) lightboxSpinner.classList.remove("active");
      });
    };
    preload.onerror = function () {
      if (token !== activeLoadToken) return;
      lightboxImg.classList.remove("is-loading");
      if (lightboxSpinner) lightboxSpinner.classList.remove("active");
    };
    preload.src = src;
  }

  function closeLightbox() {
    if (!lightbox) return;
    activeLoadToken++;
    lightbox.classList.remove("open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  photoItems.forEach(function (item, idx) {
    item.addEventListener("click", function () {
      showPhotoAt(idx);
    });
  });

  if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
  if (lightboxPrev) {
    lightboxPrev.addEventListener("click", function (e) {
      e.stopPropagation();
      showPhotoAt(currentPhotoIdx - 1);
    });
  }
  if (lightboxNext) {
    lightboxNext.addEventListener("click", function (e) {
      e.stopPropagation();
      showPhotoAt(currentPhotoIdx + 1);
    });
  }
  if (lightbox) {
    lightbox.addEventListener("click", function (e) {
      if (e.target === lightbox) closeLightbox();
    });
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeLightbox();
      closeMenu();
    } else if (lightbox && lightbox.classList.contains("open")) {
      if (e.key === "ArrowLeft") showPhotoAt(currentPhotoIdx - 1);
      if (e.key === "ArrowRight") showPhotoAt(currentPhotoIdx + 1);
    }
  });

  /* ---------- 页脚年份 / Footer year ---------- */
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- 初始化 / Init ---------- */
  initLang();
  updateForegroundScroll();
  requestWorldSync(true);
})();
