/* METIER — feedback público
   Lê e publica feedbacks no Supabase usando a chave anon (pública por design).
   A tabela, o RLS e os grants estão em ../metier-supabase-feedbacks.sql. */

(() => {
  "use strict";

  const form = document.getElementById("feedback-form");
  const list = document.getElementById("feedback-list");
  if (!form || !list) return;

  const SUPABASE_URL =
    window.METIER_SUPABASE_URL || "https://vgwpggbtiimreynjfwsz.supabase.co";
  const SUPABASE_ANON_KEY =
    window.METIER_SUPABASE_ANON_KEY ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZnd3BnZ2J0aWltcmV5bmpmd3N6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxNjEyNDIsImV4cCI6MjExMTczNzI0Mn0.lmI6k03BcRDKuHieqIEhu92JqdMgexM0Kkj38IXPmEM";
  const TABLE = "metier_feedbacks";
  const LIMIT = 100;
  const PAGE_SIZE = 6;
  const COOLDOWN_MS = 30 * 1000;
  const STORAGE_KEY = "metier:feedback:last";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) =>
    Array.from(root.querySelectorAll(selector));

  const nameInput = $("#feedback-name");
  const serviceInput = $("#feedback-service");
  const messageInput = $("#feedback-message");
  const consentInput = $("#feedback-consent");
  const websiteInput = $("#feedback-website");
  const ratingInputs = $$('input[name="rating"]', form);
  const ratingValue = $("#rating-value");
  const chars = $("#feedback-chars");
  const counter = $("#feedback-counter");
  const status = $("#feedback-status");
  const submitButton = $('button[type="submit"]', form);
  const submitLabel = $("[data-feedback-submit-label]", form);
  const summary = $("#feedback-summary");
  const average = $("#feedback-average");
  const averageLabel = $("#feedback-average-label");
  const count = $("#feedback-count");
  const moreButton = $("#feedback-more");

  if (
    !nameInput ||
    !serviceInput ||
    !messageInput ||
    !consentInput ||
    !websiteInput ||
    !ratingValue ||
    !chars ||
    !counter ||
    !status ||
    !submitButton ||
    !submitLabel ||
    !summary ||
    !average ||
    !averageLabel ||
    !count ||
    !moreButton
  ) {
    return;
  }

  let feedbacks = [];
  let visibleCount = PAGE_SIZE;
  let submitting = false;

  const scrollBehavior = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";

  const setStatus = (message, type) => {
    status.classList.remove("is-error", "is-success");
    status.textContent = message;
    if (type) status.classList.add(type);
  };

  const setStatusWithLink = (message, linkText, href) => {
    status.classList.remove("is-success");
    status.classList.add("is-error");
    status.textContent = message;
    const link = document.createElement("a");
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = linkText;
    status.append(link);
  };

  const whatsappFallback = () => {
    const direct = document.querySelector("[data-seller-whatsapp]");
    const base = direct?.href?.split("?")[0] || "https://wa.me/5546991402020";
    return `${base}?text=${encodeURIComponent(
      "Olá! Tentei publicar um feedback no site da METIER e não consegui. Pode me ajudar?"
    )}`;
  };

  const normalize = (row) => ({
    id: String(row.id),
    created_at: String(row.created_at),
    name: String(row.name).trim(),
    service: String(row.service).trim(),
    rating: Number(row.rating),
    message: String(row.message).trim(),
  });

  const isValid = (row) => {
    if (!row || typeof row !== "object") return false;
    const rating = Number(row.rating);
    return (
      typeof row.id === "string" &&
      typeof row.created_at === "string" &&
      !Number.isNaN(Date.parse(row.created_at)) &&
      typeof row.name === "string" &&
      row.name.trim().length >= 2 &&
      typeof row.service === "string" &&
      row.service.trim().length >= 2 &&
      Number.isInteger(rating) &&
      rating >= 1 &&
      rating <= 5 &&
      typeof row.message === "string" &&
      row.message.trim().length >= 10
    );
  };

  const request = (path, options = {}) =>
    fetch(`${SUPABASE_URL}/rest/v1/${TABLE}${path}`, {
      ...options,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        ...options.headers,
      },
    });

  const formatDate = (iso) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    const startOfDay = (value) =>
      new Date(value.getFullYear(), value.getMonth(), value.getDate());
    const days = Math.round(
      (startOfDay(new Date()) - startOfDay(date)) / 86400000
    );
    if (days <= 0) return "hoje";
    if (days === 1) return "ontem";
    if (days < 30) return `há ${days} dias`;
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(date);
  };

  const initials = (name) => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "?";
    return parts
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
  };

  const star = (filled) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute(
      "class",
      `icon feedback-card__star${filled ? " is-filled" : ""}`
    );
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", "#i-star");
    svg.append(use);
    return svg;
  };

  const createCard = (feedback) => {
    const article = document.createElement("article");
    article.className = "feedback-card";
    article.id = `feedback-${feedback.id}`;

    const top = document.createElement("div");
    top.className = "feedback-card__top";

    const stars = document.createElement("div");
    stars.className = "feedback-card__stars";
    stars.setAttribute("role", "img");
    stars.setAttribute("aria-label", `Nota ${feedback.rating} de 5`);
    for (let value = 1; value <= 5; value += 1) {
      stars.append(star(value <= feedback.rating));
    }

    const time = document.createElement("time");
    time.dateTime = feedback.created_at;
    time.textContent = formatDate(feedback.created_at);
    time.title = new Date(feedback.created_at).toLocaleString("pt-BR");

    top.append(stars, time);

    const quote = document.createElement("blockquote");
    quote.className = "feedback-card__quote";
    quote.textContent = feedback.message;

    const author = document.createElement("footer");
    author.className = "feedback-card__author";

    const avatar = document.createElement("span");
    avatar.className = "feedback-card__avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = initials(feedback.name);

    const meta = document.createElement("div");
    const strong = document.createElement("strong");
    strong.textContent = feedback.name;
    const service = document.createElement("span");
    service.textContent = feedback.service;
    meta.append(strong, service);

    author.append(avatar, meta);
    article.append(top, quote, author);
    return article;
  };

  const updateSummary = () => {
    if (!feedbacks.length) {
      summary.hidden = true;
      count.textContent = "Nenhum ainda";
      return;
    }

    const total = feedbacks.reduce((sum, feedback) => sum + feedback.rating, 0);
    const avg = total / feedbacks.length;
    average.textContent = avg.toFixed(1).replace(".", ",");
    averageLabel.textContent =
      feedbacks.length === 1
        ? "Média de 1 feedback"
        : `Média de ${feedbacks.length} feedbacks`;
    summary.hidden = false;
    count.textContent =
      feedbacks.length >= LIMIT
        ? `${LIMIT}+ publicados`
        : feedbacks.length === 1
          ? "1 publicado"
          : `${feedbacks.length} publicados`;
  };

  const renderList = () => {
    list.replaceChildren();

    if (!feedbacks.length) {
      const empty = document.createElement("div");
      empty.className = "feedback__state";
      const text = document.createElement("p");
      text.textContent =
        "Nenhum feedback publicado ainda. Se você já trabalhou com a METIER, sua opinião pode ser a primeira.";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn btn--ghost";
      button.textContent = "Deixar o primeiro feedback";
      button.addEventListener("click", () => {
        nameInput.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
        nameInput.focus({ preventScroll: true });
      });
      empty.append(text, button);
      list.append(empty);
      moreButton.hidden = true;
      return;
    }

    feedbacks.slice(0, visibleCount).forEach((feedback) => {
      list.append(createCard(feedback));
    });

    moreButton.hidden = feedbacks.length <= visibleCount;
  };

  const render = () => {
    updateSummary();
    renderList();
  };

  const showError = (message) => {
    list.replaceChildren();
    summary.hidden = true;
    count.textContent = "Indisponível";
    const error = document.createElement("div");
    error.className = "feedback__state feedback__state--error";
    const text = document.createElement("p");
    text.textContent = message;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn--ghost";
    button.textContent = "Tentar de novo";
    button.addEventListener("click", loadFeedbacks);
    error.append(text, button);
    list.append(error);
    moreButton.hidden = true;
    list.setAttribute("aria-busy", "false");
  };

  const loadFeedbacks = async () => {
    list.setAttribute("aria-busy", "true");
    list.replaceChildren();
    const loading = document.createElement("p");
    loading.className = "feedback__state";
    loading.textContent = "Carregando feedbacks...";
    list.append(loading);
    moreButton.hidden = true;

    try {
      const response = await request(
        `?select=id,created_at,name,service,rating,message&order=created_at.desc&limit=${LIMIT}`,
        { headers: { Accept: "application/json" } }
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const rows = await response.json();
      feedbacks = Array.isArray(rows)
        ? rows.filter(isValid).map(normalize)
        : [];
      render();
    } catch (error) {
      console.error("[feedback] não foi possível carregar:", error);
      showError(
        "Não foi possível carregar os feedbacks agora. Verifique sua conexão e tente de novo."
      );
    } finally {
      list.setAttribute("aria-busy", "false");
    }
  };

  const updateChars = () => {
    const length = messageInput.value.length;
    chars.textContent = String(length);
    counter.classList.toggle("is-near", length > 540);
  };

  const updateRating = () => {
    const checked = ratingInputs.find((input) => input.checked);
    ratingValue.textContent = checked
      ? `${checked.value} de 5 estrelas`
      : "Selecione uma nota";
  };

  const setSubmitting = (value) => {
    submitting = value;
    submitButton.disabled = value;
    submitLabel.textContent = value ? "Publicando..." : "Publicar feedback";
    form.setAttribute("aria-busy", String(value));
  };

  const resetForm = () => {
    form.reset();
    updateChars();
    updateRating();
  };

  const readCooldown = () => {
    try {
      return Number(window.localStorage.getItem(STORAGE_KEY)) || 0;
    } catch {
      return 0;
    }
  };

  const writeCooldown = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(Date.now()));
    } catch {
      /* modo privado pode bloquear o localStorage */
    }
  };

  const validate = () => {
    const name = nameInput.value.trim();
    const service = serviceInput.value.trim();
    const message = messageInput.value.trim();
    const checked = ratingInputs.find((input) => input.checked);

    if (name.length < 2) {
      setStatus("Me conta seu nome para o feedback aparecer com autor.", "is-error");
      nameInput.focus();
      return null;
    }

    if (!service) {
      setStatus("Escolha o serviço que você contratou.", "is-error");
      serviceInput.focus();
      return null;
    }

    if (!checked) {
      setStatus("Escolha uma nota de 1 a 5 estrelas.", "is-error");
      (checked || ratingInputs[0])?.focus();
      return null;
    }

    if (message.length < 10) {
      setStatus("Escreva pelo menos 10 caracteres no feedback.", "is-error");
      messageInput.focus();
      return null;
    }

    if (!consentInput.checked) {
      setStatus("Preciso da sua autorização para publicar o feedback.", "is-error");
      consentInput.focus();
      return null;
    }

    return {
      name,
      service,
      rating: Number(checked.value),
      message,
    };
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitting) return;
    setStatus("", "");

    if (websiteInput.value.trim()) {
      resetForm();
      return;
    }

    const payload = validate();
    if (!payload) return;

    const elapsed = Date.now() - readCooldown();
    if (elapsed < COOLDOWN_MS) {
      const seconds = Math.ceil((COOLDOWN_MS - elapsed) / 1000);
      setStatus(
        `Você acabou de enviar um feedback. Aguarde ${seconds}s para enviar outro.`,
        "is-error"
      );
      return;
    }

    setSubmitting(true);

    try {
      const response = await request(
        "?select=id,created_at,name,service,rating,message",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Prefer: "return=representation",
          },
          body: JSON.stringify(payload),
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      let rows = [];
      try {
        rows = await response.json();
      } catch {
        rows = [];
      }

      const created =
        Array.isArray(rows) && rows[0] && isValid(rows[0])
          ? normalize(rows[0])
          : {
              id: `local-${Date.now()}`,
              created_at: new Date().toISOString(),
              ...payload,
            };

      feedbacks.unshift(created);
      visibleCount = Math.max(visibleCount, PAGE_SIZE);
      render();
      resetForm();
      writeCooldown();

      const card = document.getElementById(`feedback-${created.id}`);
      card?.classList.add("is-new");

      status.classList.remove("is-error");
      status.classList.add("is-success");
      status.textContent = "Feedback publicado! Obrigado por compartilhar. ";
      const link = document.createElement("a");
      link.href = "#feedback-list";
      link.textContent = "Ver na lista";
      link.addEventListener("click", (clickEvent) => {
        clickEvent.preventDefault();
        card?.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
      });
      status.append(link);
    } catch (error) {
      console.error("[feedback] não foi possível publicar:", error);
      setStatusWithLink(
        "Não foi possível publicar agora. ",
        "Fale com a gente no WhatsApp.",
        whatsappFallback()
      );
    } finally {
      setSubmitting(false);
    }
  });

  ratingInputs.forEach((input) =>
    input.addEventListener("change", updateRating)
  );
  messageInput.addEventListener("input", updateChars);
  moreButton.addEventListener("click", () => {
    visibleCount += PAGE_SIZE;
    renderList();
  });

  updateChars();
  updateRating();
  loadFeedbacks();
})();
