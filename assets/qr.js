(function () {
  const config = window.SITE_CONFIG || {};
  const image = document.getElementById("qrImage");
  const fallback = document.getElementById("qrFallback");
  const urlNode = document.getElementById("qrUrl");
  const toast = document.getElementById("qrToast");
  const copy = document.getElementById("copyLink");
  const print = document.getElementById("printQr");
  let target = "";

  document.querySelectorAll("[data-site-name]").forEach((node) => {
    node.textContent = config.brand || "G&L";
  });
  if (config.title) document.title = "入口二维码 · " + config.title;

  fetch("assets/qr-code.json", { cache: "no-store" })
    .then((response) => (response.ok ? response.json() : null))
    .then((data) => {
      target = (data && data.url) || new URL("./", window.location.href).href;
      if (urlNode) urlNode.textContent = target;
    })
    .catch(() => {
      target = new URL("./", window.location.href).href;
      if (urlNode) urlNode.textContent = target;
    });

  if (image) {
    const fail = () => {
      image.hidden = true;
      if (fallback) fallback.style.display = "grid";
    };
    image.addEventListener("error", fail);
    if (image.complete && image.naturalWidth === 0) fail();
  }

  copy?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(target);
      if (toast) toast.textContent = "链接已复制。";
    } catch {
      if (toast) toast.textContent = "复制失败，请手动选择链接。";
    }
  });
  print?.addEventListener("click", () => window.print());
})();
