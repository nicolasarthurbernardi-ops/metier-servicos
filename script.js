(() => {
  "use strict";

  document.documentElement.classList.add("js");

  const DEFAULT_MESSAGE = "Olá! Vim pelo site da METIER e quero conversar sobre um projeto.";
  const DEFAULT_SELLER = "rafael";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const digits = (value) => value.replace(/\D/g, "").slice(0, 11);

  /* ---------- vendedores ---------- */
  /* Mantenha estes dados iguais às opções de #vendedor no index.html. */

  const SELLERS = {
    rafael: { name: "Rafael", phone: "(46) 99140-2020", number: "5546991402020" },
    jose: { name: "José", phone: "(46) 8812-8819", number: "554688128819" },
    kevin: { name: "Kevin", phone: "(46) 9984-8385", number: "554699848385" },
    lucas: { name: "Lucas", phone: "(46) 9137-4988", number: "554691374988" },
    malaquias: { name: "Malaquias", phone: "(46) 9123-1486", number: "554691231486" },
  };

  const sellerSelect = $("#vendedor");
  let seller = SELLERS[DEFAULT_SELLER];
  let refreshMaintenanceCta = null;

  const sellerFromSelect = () => SELLERS[sellerSelect?.value] || SELLERS[DEFAULT_SELLER];
  const whatsappUrl = (message, who = seller) =>
    `https://wa.me/${who.number}?text=${encodeURIComponent(message)}`;

  const applySeller = (nextSeller) => {
    seller = nextSeller;

    $$("[data-seller-name]").forEach((element) => {
      element.textContent = seller.name;
    });
    $$("[data-seller-phone]").forEach((element) => {
      element.textContent = seller.phone;
    });
    $$("[data-seller-cta]").forEach((element) => {
      element.textContent = `Chamar ${seller.name} no WhatsApp`;
    });
    $$("[data-seller-float-label]").forEach((element) => {
      element.textContent = `Fale com ${seller.name}`;
    });

    const direct = $("[data-seller-whatsapp]");
    if (direct) {
      direct.href = whatsappUrl(
        `Olá, ${seller.name}! Vim pelo site da METIER e quero conversar sobre um projeto.`
      );
      direct.setAttribute("aria-label", `Chamar ${seller.name} no WhatsApp`);
    }

    $$("[data-whatsapp]").forEach((link) => {
      link.href = whatsappUrl(DEFAULT_MESSAGE);
      link.target = "_blank";
      link.rel = "noopener";
    });

    const float = $(".whatsapp-float");
    if (float) float.setAttribute("aria-label", `Falar com ${seller.name} no WhatsApp`);

    if (typeof refreshMaintenanceCta === "function") refreshMaintenanceCta();
  };

  if (sellerSelect) {
    sellerSelect.value = DEFAULT_SELLER;
    sellerSelect.addEventListener("change", () => applySeller(sellerFromSelect()));
  }

  applySeller(seller);

  /* ---------- ano no rodapé ---------- */

  const year = $("#ano");
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- header ao rolar ---------- */

  const header = $(".site-header");
  const onScroll = () => {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 24);
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- menu mobile ---------- */

  const toggle = $(".menu-toggle");
  const nav = $("#nav");

  const closeNav = (restoreFocus = true) => {
    if (!nav || !toggle) return;
    const wasOpen = nav.classList.contains("is-open");
    nav.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Abrir menu");
    document.body.classList.remove("nav-open");
    if (wasOpen && restoreFocus) toggle.focus();
  };

  const openNav = () => {
    if (!nav || !toggle) return;
    nav.classList.add("is-open");
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Fechar menu");
    document.body.classList.add("nav-open");
    requestAnimationFrame(() => {
      requestAnimationFrame(() => $("a", nav)?.focus());
    });
  };

  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const isOpen = toggle.getAttribute("aria-expanded") === "true";
      if (isOpen) closeNav();
      else openNav();
    });

    $$("a", nav).forEach((link) => link.addEventListener("click", () => closeNav()));

    $(".site-header .brand")?.addEventListener("click", () => closeNav());

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeNav();
    });

    document.addEventListener("click", (event) => {
      if (!nav.classList.contains("is-open")) return;
      if (nav.contains(event.target) || toggle.contains(event.target)) return;
      closeNav();
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 860) closeNav();
    });
  }

  /* ---------- abas de preço ---------- */

  const tabs = $$(".tab");
  const panels = $$(".tab-panel");

  const activateTab = (id, focus = false) => {
    const targetTab = tabs.find((tab) => tab.dataset.tab === id);
    const targetPanel = panels.find((panel) => panel.dataset.panel === id);
    if (!targetTab || !targetPanel) return;

    tabs.forEach((tab) => {
      const active = tab === targetTab;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
    });

    panels.forEach((panel) => {
      const active = panel === targetPanel;
      panel.classList.toggle("is-active", active);
      panel.hidden = !active;
    });

    if (focus) targetTab.focus();
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activateTab(tab.dataset.tab));

    tab.addEventListener("keydown", (event) => {
      const keys = ["ArrowRight", "ArrowLeft", "Home", "End"];
      if (!keys.includes(event.key)) return;
      event.preventDefault();

      let nextIndex = index;
      if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
      if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
      if (event.key === "Home") nextIndex = 0;
      if (event.key === "End") nextIndex = tabs.length - 1;

      const nextTab = tabs[nextIndex];
      activateTab(nextTab.dataset.tab, true);
    });
  });

  /* ---------- atalhos: serviços -> aba de preço ---------- */

  $$("[data-tab-target]").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      activateTab(link.dataset.tabTarget);

      const pricing = $("#precos");
      if (!pricing) return;
      const top = pricing.getBoundingClientRect().top + window.scrollY - 84;
      window.scrollTo({ top, behavior: "smooth" });
    });
  });

  /* ---------- planos -> pré-seleciona o serviço ---------- */

  const serviceSelect = $("#servico");

  $$("[data-service]").forEach((link) => {
    link.addEventListener("click", () => {
      if (!serviceSelect) return;
      const value = link.dataset.service;
      const option = Array.from(serviceSelect.options).find(
        (item) => item.value === value || item.textContent.trim() === value
      );
      if (option) serviceSelect.value = option.value;
    });
  });

  /* ---------- manutenção por quantidade ---------- */

  const qtyInput = $("#maintenance-qty");

  if (qtyInput) {
    const UNIT_PRICE = 30;
    const MIN_QTY = 3;
    const MAX_QTY = 20;
    const totalEl = $("#maintenance-total");
    const summaryEl = $("#maintenance-summary");
    const cta = $("#maintenance-cta");
    const ctaLabel = $("#maintenance-cta-label");
    const presets = $$("[data-qty]");
    const steps = $$("[data-qty-step]");
    const price = new Intl.NumberFormat("pt-BR");

    const clampQty = (value) => Math.min(MAX_QTY, Math.max(MIN_QTY, Math.round(value)));

    const render = (value, syncInput = false) => {
      const qty = clampQty(value);
      const total = qty * UNIT_PRICE;

      if (syncInput) qtyInput.value = String(qty);
      totalEl.textContent = price.format(total);
      summaryEl.textContent = `${qty} manutenções · R$ ${UNIT_PRICE} por manutenção`;
      ctaLabel.textContent = `Contratar ${qty} manutenções`;

      presets.forEach((button) => {
        button.classList.toggle("is-active", Number(button.dataset.qty) === qty);
      });

      steps.forEach((button) => {
        const step = Number(button.dataset.qtyStep);
        button.disabled = step < 0 ? qty <= MIN_QTY : qty >= MAX_QTY;
      });

      if (cta) {
        const message = `Olá, ${seller.name}! Quero contratar o plano de ${qty} manutenções por mês (R$ ${price.format(total)}/mês). Pode me explicar os próximos passos?`;
        cta.href = whatsappUrl(message);
        cta.target = "_blank";
        cta.rel = "noopener";
      }
    };

    const currentQty = () => {
      const value = Number.parseInt(qtyInput.value, 10);
      return Number.isFinite(value) ? value : MIN_QTY;
    };

    qtyInput.addEventListener("input", () => {
      const value = Number.parseInt(qtyInput.value, 10);
      if (!Number.isFinite(value)) return;
      if (value < MIN_QTY || value > MAX_QTY) return;
      render(value);
    });

    qtyInput.addEventListener("change", () => render(currentQty(), true));
    qtyInput.addEventListener("blur", () => render(currentQty(), true));

    steps.forEach((button) => {
      button.addEventListener("click", () => {
        render(currentQty() + Number(button.dataset.qtyStep), true);
      });
    });

    presets.forEach((button) => {
      button.addEventListener("click", () => {
        render(Number(button.dataset.qty), true);
      });
    });

    refreshMaintenanceCta = () => render(currentQty());
    render(currentQty(), true);
  }

  /* ---------- máscara de WhatsApp ---------- */

  const phone = $("#whatsapp");

  const formatPhone = (value) => {
    const d = digits(value);
    if (!d.length) return "";
    if (d.length <= 2) return `(${d}`;
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  };

  if (phone) {
    phone.addEventListener("input", () => {
      const start = phone.selectionStart;
      const before = phone.value.length;
      phone.value = formatPhone(phone.value);
      const after = phone.value.length;
      if (typeof start === "number") {
        const position = Math.max(0, start + (after - before));
        phone.setSelectionRange(position, position);
      }
    });
  }

  /* ---------- formulário -> WhatsApp ---------- */

  const form = $("#briefing-form");
  const status = $("#form-status");

  const setStatus = (message, type) => {
    if (!status) return;
    status.classList.remove("is-error", "is-success");
    status.textContent = message;
    if (type) status.classList.add(type);
  };

  if (form) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      setStatus("", "");

      const name = $("#nome")?.value.trim() ?? "";
      const phoneValue = $("#whatsapp")?.value.trim() ?? "";
      const service = $("#servico")?.value ?? "";
      const budget = $("#orcamento")?.value ?? "";
      const message = $("#mensagem")?.value.trim() ?? "";
      const selectedSeller = seller;

      if (!name) {
        setStatus("Me conta seu nome para eu saber com quem estou falando.", "is-error");
        $("#nome")?.focus();
        return;
      }

      if (digits(phoneValue).length < 10) {
        setStatus("Preciso de um WhatsApp válido com DDD para te responder.", "is-error");
        $("#whatsapp")?.focus();
        return;
      }

      if (!service) {
        setStatus("Escolha o tipo de projeto para eu direcionar melhor o orçamento.", "is-error");
        $("#servico")?.focus();
        return;
      }

      const lines = [
        `Olá, ${selectedSeller.name}! Meu nome é ${name}.`,
        `Vendedor escolhido: ${selectedSeller.name}`,
        `Serviço: ${service}`,
        budget ? `Orçamento previsto: ${budget}` : "",
        message ? `Sobre o projeto: ${message}` : "",
        `WhatsApp: ${phoneValue}`,
      ].filter(Boolean);

      const url = whatsappUrl(lines.join("\n"), selectedSeller);
      const win = window.open(url, "_blank");

      if (win) {
        win.opener = null;
        setStatus("Mensagem pronta! Se o WhatsApp não abriu, libere pop-ups e tente de novo.", "is-success");
      } else {
        status.innerHTML = `Não consegui abrir o WhatsApp automaticamente. <a href="${url}" target="_blank" rel="noopener">Clique aqui para enviar.</a>`;
        status.classList.add("is-error");
      }
    });
  }

  /* ---------- revelar ao rolar ---------- */

  const revealItems = $$(".reveal");

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );

    revealItems.forEach((item) => observer.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  }
})();
