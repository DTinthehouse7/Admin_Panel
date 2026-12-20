/* 单号记录卡：统一模板、字段结构化和产品档案链接。
   只负责展示，不接管选择、查询、审核等业务交互。 */
(function (global) {
  "use strict";

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function qtyOf(order) {
    return (order.rows || []).reduce(function (sum, row) {
      return sum + (Number(row.qty) || 0);
    }, 0);
  }

  function tone(status) {
    if (global.UiStandard && typeof global.UiStandard.tone === "function") {
      return global.UiStandard.tone(status);
    }
    if (status === "已审核" || status === "已完成" || status === "已派发") return "green";
    if (status === "不通过") return "red";
    return status === "待审核" ? "blue" : "orange";
  }

  function fieldHtml(field) {
    var label = field.label || "";
    var value = field.value;
    var title = field.title === false ? "" : (field.title == null ? label + value : field.title);
    return '<span class="ci-f"' + (title ? ' title="' + esc(title) + '"' : "") + ">" +
      '<span class="ci-label">' + esc(label) + "</span>" +
      '<b class="ci-value">' + esc(value) + "</b></span>";
  }

  function cardHtml(options) {
    var fields = (options.fields || []).map(fieldHtml).join("");
    var headNo = options.label
      ? '<div class="ci-no-wrap"><span class="ci-no-label">' + esc(options.label) + '</span>' +
        '<span class="ci-no">' + esc(options.no) + "</span></div>"
      : '<span class="ci-no">' + esc(options.no) + "</span>";
    return (options.checkbox ? '<input type="checkbox" class="ck">' : "") +
      '<div class="ci-head">' +
      headNo +
      (options.status ? '<span class="chip ' + esc(options.tone || tone(options.status)) + '">' +
        esc(options.status) + "</span>" : "") +
      "</div>" +
      '<div class="ci-grid">' + fields + "</div>" +
      (options.warning ? '<span class="warn" aria-hidden="true">▲</span>' : "");
  }

  function enhanceField(el) {
    if (el.getAttribute("data-card-field-ready") === "1" || el.children.length) return;
    var match = (el.textContent || "").trim().match(/^([^：:]{1,12})([：:]\s*)([\s\S]*)$/);
    if (!match) return;
    el.setAttribute("data-card-field-ready", "1");
    el.innerHTML = '<span class="ci-label">' + esc(match[1] + match[2]) + "</span>" +
      '<b class="ci-value">' + esc(match[3] || "—") + "</b>";
  }

  function productArchiveUrl(code) {
    var params = new URLSearchParams();
    try {
      if (global.parent && global.parent !== global && global.parent.location) {
        params = new URL(global.parent.location.href).searchParams;
      }
    } catch (e) { /* 跨域时使用当前页面地址 */ }
    params.set("p", "product-archive-proto");
    params.set("productCode", code);
    return global.location.pathname.replace(/\/pages\/[^/]*$/, "/") + "?" + params.toString();
  }

  function enhanceProductCode(no) {
    if (document.documentElement.getAttribute("data-page") !== "product-archive") return;
    if (!no || no.querySelector(".record-product-link")) return;
    var code = (no.textContent || "").trim();
    if (!code) return;
    no.textContent = "";
    var link = document.createElement("button");
    link.type = "button";
    link.className = "record-product-link";
    link.setAttribute("data-card-product-code", code);
    link.setAttribute("aria-label", "在新页签打开产品档案：" + code);
    link.title = "在新页签打开产品档案";
    link.textContent = code;
    no.appendChild(link);
  }

  function enhance(root) {
    if (!root || typeof root.querySelectorAll !== "function") return;
    if (root.nodeType === 1 && root.matches(".ci-grid .ci-f")) enhanceField(root);
    Array.prototype.forEach.call(root.querySelectorAll(".ci-grid .ci-f"), enhanceField);
    if (document.documentElement.getAttribute("data-page") === "product-archive") {
      if (root.nodeType === 1 && root.matches(".ci-no")) enhanceProductCode(root);
      Array.prototype.forEach.call(root.querySelectorAll(".ci-no"), enhanceProductCode);
    }
  }

  function observeLists() {
    if (!("MutationObserver" in global)) return;
    var observer = new MutationObserver(function (records) {
      records.forEach(function (record) {
        Array.prototype.forEach.call(record.addedNodes || [], enhance);
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll(".cards, .po-card-list"), function (list) {
      observer.observe(list, { childList: true, subtree: true });
    });
  }

  document.addEventListener("click", function (event) {
    var link = event.target.closest("[data-card-product-code]");
    if (!link) return;
    event.preventDefault();
    event.stopPropagation();
    var code = link.getAttribute("data-card-product-code");
    if (code) global.open(productArchiveUrl(code), "_blank", "noopener");
  }, true);

  function init() {
    enhance(document);
    observeLists();
  }

  /* 产品图片：与 card-detail.js 的 productThumb 等价（图片映射 + 同一基址 + onerror 占位） */
  var ORDER_IMAGE_BASE = "/images/%E6%A1%A3%E6%A1%88-%E4%BA%A7%E5%93%81%E6%A1%A3%E6%A1%88/";
  var ORDER_IMAGES = {
    PJ30001: "u814-0.png", PJ30002: "u814-0.png", PJ30003: "t04-2_u244-0.png",
    PJ30004: "t08_u247.png", PJ30005: "t07_u246.png", PJ30006: "t02_u241-0.png",
    PJ30007: "u206-0.png", PJ30008: "u225.png",
    "160128": "t08_u247.png", "160129": "u225.png", "120069": "t04-2_u244-0.png",
    "120066": "t07_u246.png", "20261200526": "t02_u241-0.png", "120042": "u206-0.png"
  };

  function productImage(code, name) {
    if (!code || code === "-") {
      return '<span class="order-thumb order-thumb-missing" data-image-label="暂无图片"></span>';
    }
    var file = ORDER_IMAGES[code] || "u814-0.png";
    return '<span class="order-thumb" title="产品示意图，待替换为对应实拍图">' +
      '<img src="' + ORDER_IMAGE_BASE + file + '" alt="' + esc(name) + '示意图" loading="lazy" ' +
      'onerror="this.style.display=\'none\';this.parentNode.classList.add(\'order-thumb-missing\');this.parentNode.setAttribute(\'data-image-label\',\'暂无图片\')">' +
      "</span>";
  }

  /* 统一产品卡（车间排产基准）：图片 + 产品编号/名称 + 单号 + 四项任务数字 + 状态进度 + 三项信息 + 底部行 */
  function metric(label, value, received) {
    return '<div class="pd-task-number' + (received ? " pd-task-received" : "") + '"><span>' + esc(label) + "</span><b>" + esc(value) + "</b></div>";
  }

  function productCard(options) {
    options = options || {};
    var nums = options.numbers || [];
    var meta = options.meta || [];
    var tone = options.progressTone || options.tone || "blue";
    var code = options.code || "—";
    var status = options.status
      ? '<span class="pd-status pd-status-' + esc(options.tone || "blue") + '">' + esc(options.status) + "</span>"
      : "";
    var codeHtml = options.codeLink === false
      ? '<span class="pd-code" title="' + esc(code) + '">' + esc(code) + "</span>"
      : '<a class="pd-product-link pd-code" target="_blank" rel="noopener" href="../?p=product-archive-proto&productCode=' +
        encodeURIComponent(code) + '" title="在新页签打开产品档案">' + esc(code) + "</a>";
    var image = options.image
      ? '<span class="pd-product-thumb pc-thumb-wrap">' + options.image + "</span>"
      : '<span class="pd-product-thumb pd-image-missing" data-image-label="暂无图片"></span>';
    var noLine = options.no
      ? '<div class="pc-record-no"><span class="pd-label">' + esc(options.noLabel || "单号: ") + "</span>" +
        (options.noHref
          ? '<a class="co-sysno" href="' + esc(options.noHref) + '" target="_blank" rel="noopener">' + esc(options.no) + "</a>"
          : '<span class="pd-value">' + esc(options.no) + "</span>") + "</div>"
      : "";
    if (!nums.length && options.no) {
      noLine = '<div class="pc-record-no pc-record-no-first"><span class="pd-label">' + esc(options.noLabel || "单号: ") + "</span>" +
        '<span class="pd-value">' + esc(options.no) + "</span></div>";
    }
    var metaHtml = meta.slice(0, 3).map(function (f) {
      return '<div class="pd-field"><span class="pd-label">' + esc(f[0]) + ": </span>" +
        '<b class="pd-value">' + esc(f[1]) + "</b></div>";
    }).join("");
    var task = nums.length
      ? '<div class="pd-task-panel pd-task-' + esc(tone) + '">' +
          '<div class="pd-task-numbers">' + nums.map(function (n) { return metric(n[0], n[1], n[2]); }).join("") + "</div>" +
          '<div class="pd-task-progress-row"><span class="pd-task-state">' + esc(options.state || "—") + "</span>" +
            '<div class="pd-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
              (Number(options.rate) || 0) + '" aria-label="' + esc(options.state || "进度") + '"><i style="width:' +
              Math.max(0, Math.min(100, Number(options.rate) || 0)) + '%"></i></div></div>' +
        "</div>"
      : "";
    return (options.checkbox === false ? "" : '<input type="checkbox" class="ck">') +
      image +
      '<div class="pd-card-head"><div class="pd-code-line"><span class="pd-label">' + esc(options.codeLabel || "产品编号: ") + "</span>" +
        codeHtml + "</div>" + status + "</div>" +
      '<div class="pd-name-line"><span class="pd-label">产品名称: </span><b class="pd-value" title="' + esc(options.name || "") + '">' +
        esc(options.name || "—") + "</b></div>" +
      noLine + task +
      (metaHtml ? '<div class="pd-info-grid pd-meta-grid">' + metaHtml + "</div>" : "") +
      (options.footer ? '<div class="pd-batch-nos">' + options.footer + "</div>" : "");
  }

  global.RecordCard = {
    esc: esc,
    qtyOf: qtyOf,
    tone: tone,
    cardHtml: cardHtml,
    productCard: productCard,
    productImage: productImage,
    enhance: enhance
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})(window);
