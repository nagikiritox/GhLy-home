(function () {
  "use strict";

  const config = window.SITE_CONFIG || {};
  const $ = (selector, scope) => (scope || document).querySelector(selector);
  const $$ = (selector, scope) => Array.from((scope || document).querySelectorAll(selector));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function setText(selector, value) {
    if (!value) return;
    $$(selector).forEach((node) => {
      node.textContent = value;
    });
  }

  function applyConfig() {
    setText("[data-site-name]", config.name);
    setText("[data-location]", config.location);
    setText("[data-email]", config.email);
    setText("[data-year]", String(new Date().getFullYear()));

    if (config.email) {
      $$("[data-email-link]").forEach((link) => {
        link.href = "mailto:" + config.email;
      });
    }

    const socials = $("[data-socials]");
    if (socials) {
      const links = Array.isArray(config.socials)
        ? config.socials.filter((item) => item && item.label && item.href)
        : [];

      socials.replaceChildren(
        ...links.map((item) => {
          const link = document.createElement("a");
          link.href = item.href;
          link.textContent = item.label;
          if (/^https?:\/\//.test(item.href)) {
            link.target = "_blank";
            link.rel = "noreferrer";
          }
          return link;
        })
      );
    }

    if (config.name) {
      document.title = config.name + " · 一个仍在生长的数字空间";
    }
  }

  function startClock() {
    const nodes = $$("[data-clock]");
    if (!nodes.length) return;

    const formatter = new Intl.DateTimeFormat("zh-CN", {
      timeZone: "Asia/Shanghai",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

    const tick = () => {
      const value = formatter.format(new Date());
      nodes.forEach((node) => {
        node.textContent = value;
      });
    };

    tick();
    window.setInterval(tick, 20000);
  }

  function setupReveal() {
    const items = $$(".reveal");
    if (!items.length) return;

    if (reduceMotion || !("IntersectionObserver" in window)) {
      items.forEach((item) => item.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );

    items.forEach((item) => observer.observe(item));

    // Make sure content above the fold is never left hidden.
    window.setTimeout(() => {
      items.forEach((item) => {
        const rect = item.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.9) {
          item.classList.add("is-visible");
          observer.unobserve(item);
        }
      });
    }, 120);
  }

  function setupParallax() {
    const visual = $("[data-parallax]");
    if (!visual || reduceMotion || !window.matchMedia("(pointer: fine)").matches) return;

    const layers = $$("[data-parallax-layer]", visual);
    if (!layers.length) return;

    let frame = 0;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let active = false;

    const render = () => {
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;

      layers.forEach((layer) => {
        const depth = Number(layer.dataset.parallaxLayer) || 1;
        layer.style.translate = currentX * depth + "px " + currentY * depth + "px";
      });

      if (Math.abs(targetX - currentX) > 0.05 || Math.abs(targetY - currentY) > 0.05) {
        frame = requestAnimationFrame(render);
      } else {
        frame = 0;
      }
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };

    visual.addEventListener("pointermove", (event) => {
      active = true;
      const rect = visual.getBoundingClientRect();
      targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 22;
      targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 22;
      schedule();
    });

    visual.addEventListener("pointerleave", () => {
      if (!active) return;
      active = false;
      targetX = 0;
      targetY = 0;
      schedule();
    });
  }

  function normalizeSiteUrl(value) {
    if (!value) return "";
    try {
      const url = new URL(value, window.location.href);
      if (!/^https?:$/.test(url.protocol)) return "";
      url.hash = "";
      url.search = "";
      if (url.pathname.endsWith("/index.html")) {
        url.pathname = url.pathname.slice(0, -"index.html".length);
      }
      return url.href;
    } catch (error) {
      return "";
    }
  }

  async function resolveQrUrl(configuredUrl) {
    const configured = normalizeSiteUrl(configuredUrl);
    if (configured) return { url: configured, source: "config" };

    try {
      const response = await fetch("assets/qr-code.json", { cache: "no-store" });
      if (response.ok) {
        const metadata = await response.json();
        const generated = normalizeSiteUrl(metadata && metadata.url);
        if (generated) return { url: generated, source: "generated" };
      }
    } catch (error) {
      // No generated metadata yet; fall back to the current address.
    }

    return {
      url: normalizeSiteUrl(new URL("./", window.location.href).href),
      source: "current",
    };
  }

  async function setupQrPage() {
    const root = $(".qr-main");
    if (!root) return;

    const { url: siteUrl, source } = await resolveQrUrl(config.siteUrl);
    const urlNodes = $$("[data-qr-url]");
    const image = $("#qrImage");
    const fallback = $("#qrFallback");
    const copyButton = $("#copyLink");
    const printButton = $("#printQr");
    const toast = $("#qrToast");

    urlNodes.forEach((node) => {
      node.textContent = siteUrl || "尚未配置站点地址";
    });

    if (image) {
      const showFallback = () => {
        image.hidden = true;
        if (fallback) fallback.style.display = "grid";
      };

      image.addEventListener("error", showFallback);
      if (image.complete && image.naturalWidth === 0) showFallback();
    }

    const isLocal =
      /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname) ||
      window.location.protocol === "file:";

    if (isLocal && toast) {
      toast.textContent =
        source === "generated"
          ? "本地预览：地址读取自已生成的二维码文件。"
          : "当前是本地预览地址；部署后二维码会自动指向正式网址。";
    }

    if (copyButton) {
      copyButton.addEventListener("click", async () => {
        if (!siteUrl) return;
        try {
          await navigator.clipboard.writeText(siteUrl);
          if (toast) toast.textContent = "链接已复制。";
        } catch (error) {
          if (toast) toast.textContent = "复制失败，请手动选择上方链接。";
        }
      });
    }

    if (printButton) {
      printButton.addEventListener("click", () => window.print());
    }
  }

  applyConfig();
  startClock();
  setupReveal();
  setupParallax();
  setupQrPage().catch(() => {
    // The download page still works with its static content.
  });
})();
