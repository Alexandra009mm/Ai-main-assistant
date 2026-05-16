import "./style.css";

/* =============================================
   DATOS / CONSTANTES
   ============================================= */
const TONES = [
  { id: "formal",      label: "Formal",      icon: "🎩", desc: "Serio y protocolar" },
  { id: "profesional", label: "Profesional",  icon: "💼", desc: "Estándar corporativo" },
  { id: "amigable",    label: "Amigable",     icon: "🤝", desc: "Cálido y cercano" },
  { id: "persuasivo",  label: "Persuasivo",   icon: "🎯", desc: "Orientado a convencer" },
  { id: "ejecutivo",   label: "Ejecutivo",    icon: "⚡", desc: "Directo y conciso" },
  { id: "académico",   label: "Académico",    icon: "🎓", desc: "Riguroso y formal" },
  { id: "comercial",   label: "Comercial",    icon: "📈", desc: "Ventas y marketing" },
  { id: "urgente",     label: "Urgente",      icon: "🔴", desc: "Atención inmediata" },
];

const TEMPLATES = [
  { id: 1, name: "Propuesta Comercial",    icon: "📊", tema: "Propuesta de servicios profesionales", objetivo: "Presentar nuestra oferta y generar interés en una reunión", tono: "comercial" },
  { id: 2, name: "Solicitud de Empleo",    icon: "👔", tema: "Aplicación a vacante de trabajo",      objetivo: "Destacar mi perfil y obtener una entrevista",             tono: "profesional" },
  { id: 3, name: "Seguimiento de Cliente", icon: "🔄", tema: "Seguimiento post-reunión",              objetivo: "Recordar acuerdos y mantener el contacto activo",         tono: "amigable" },
  { id: 4, name: "Convocatoria a Reunión", icon: "📅", tema: "Reunión de equipo semanal",             objetivo: "Coordinar horarios y establecer la agenda",               tono: "ejecutivo" },
  { id: 5, name: "Cotización de Servicios",icon: "💰", tema: "Envío de presupuesto al cliente",      objetivo: "Presentar precios y condiciones de forma clara",          tono: "formal" },
  { id: 6, name: "Queja o Reclamo",        icon: "⚠️", tema: "Problema con servicio recibido",       objetivo: "Exponer el inconveniente y solicitar solución",           tono: "formal" },
];

const OLLAMA_URL  = "http://localhost:11434/api/generate";
const OLLAMA_MODEL = "phi3"; // Cambia a "mistral", "llama3", etc. según tu instalación

/* =============================================
   ESTADO DE LA APLICACIÓN
   ============================================= */
const state = {
  view:          "generator",
  tono:          "profesional",
  history:       [],
  chatMessages:  [],
  currentEmail:  "",
  loading:       false,
  chatLoading:   false,
  chatOpen:      false,
  ollamaStatus:  "checking", // "checking" | "online" | "offline"
};

/* =============================================
   OLLAMA — LLAMADA A LA API LOCAL
   ============================================= */
async function callOllama(prompt) {
  const response = await fetch(OLLAMA_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      prompt,
      stream: false,
    }),
  });

  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  return data.response || "Sin respuesta del modelo.";
}

/* =============================================
   VERIFICAR ESTADO DE OLLAMA
   ============================================= */
async function checkOllamaStatus() {
  try {
    const res = await fetch("http://localhost:11434/api/tags", { signal: AbortSignal.timeout(3000) });
    state.ollamaStatus = res.ok ? "online" : "offline";
  } catch {
    state.ollamaStatus = "offline";
  }
  renderSidebarFooter();
}

/* =============================================
   RENDER — ESTRUCTURA BASE
   ============================================= */
function renderApp() {
  document.getElementById("app").innerHTML = `
    ${renderSidebar()}
    ${renderMain()}
    ${renderChatPanel()}
  `;
  bindEvents();
  checkOllamaStatus();
}

/* =============================================
   RENDER — SIDEBAR
   ============================================= */
function renderSidebar() {
  return `
    <aside class="sidebar">
      <div class="sidebar__logo">
        <div class="sidebar__logo-title">✦ MailForge AI</div>
        <div class="sidebar__logo-sub">Comunicación inteligente</div>
      </div>

      <nav class="sidebar__nav">
        ${renderNavItem("generator", "✉️", "Generar Correo")}
        ${renderNavItem("templates", "📋", "Plantillas")}
        ${renderNavItem("history",   "🕐", "Historial")}
      </nav>

      <div class="sidebar__footer" id="sidebar-footer">
        ${renderSidebarFooterContent()}
      </div>
    </aside>
  `;
}

function renderNavItem(id, icon, label) {
  const badge = id === "history" && state.history.length > 0
    ? `<span class="nav-item__badge">${state.history.length}</span>`
    : "";
  return `
    <button class="nav-item ${state.view === id ? "active" : ""}" data-view="${id}">
      <span class="nav-item__icon">${icon}</span>
      ${label}
      ${badge}
    </button>
  `;
}

function renderSidebarFooterContent() {
  const statusMap = {
    checking: { cls: "checking", label: "Verificando Ollama..." },
    online:   { cls: "online",   label: `Ollama · ${OLLAMA_MODEL}` },
    offline:  { cls: "offline",  label: "Ollama desconectado" },
  };
  const s = statusMap[state.ollamaStatus];
  return `
    <strong>MVP v1.0</strong>
    IA local via Ollama<br>
    <span class="status-badge ${s.cls}">
      <span class="status-dot"></span>${s.label}
    </span>
  `;
}

function renderSidebarFooter() {
  const el = document.getElementById("sidebar-footer");
  if (el) el.innerHTML = renderSidebarFooterContent();
}

/* =============================================
   RENDER — MAIN
   ============================================= */
function renderMain() {
  return `
    <div class="main">
      ${renderTopbar()}
      <div class="content" id="content">
        ${renderViewGenerator()}
        ${renderViewTemplates()}
        ${renderViewHistory()}
      </div>
    </div>
  `;
}

/* =============================================
   RENDER — TOPBAR
   ============================================= */
const TOPBAR_DATA = {
  generator: { title: "Generar Correo",  sub: "Redacta correos profesionales en segundos" },
  templates: { title: "Plantillas",      sub: "Empieza rápido con plantillas predefinidas" },
  history:   { title: "Historial",       sub: "" }, // sub se actualiza dinámicamente
};

function renderTopbar() {
  const d = TOPBAR_DATA[state.view];
  const sub = state.view === "history"
    ? `${state.history.length} correo${state.history.length !== 1 ? "s" : ""} generado${state.history.length !== 1 ? "s" : ""}`
    : d.sub;
  const chatCount = state.chatMessages.filter(m => m.role === "assistant").length;
  return `
    <div class="topbar">
      <div>
        <div class="topbar__title">${d.title}</div>
        <div class="topbar__sub">${sub}</div>
      </div>
      <button class="chat-toggle-btn" id="chat-toggle-btn">
        💬 Asistente IA${chatCount > 0 ? ` (${chatCount})` : ""}
      </button>
    </div>
  `;
}

/* =============================================
   RENDER — GENERATOR VIEW
   ============================================= */
function renderViewGenerator() {
  return `
    <div id="view-generator" class="view ${state.view === "generator" ? "active" : ""}">
      <div class="generator-grid ${state.currentEmail ? "has-result" : ""}" id="generator-grid">

        <!-- FORMULARIO -->
        <div class="card">
          <div class="field">
            <label class="field-label" for="input-tema">Tema del correo *</label>
            <input id="input-tema" class="field-input" type="text"
              placeholder="Ej: Propuesta de servicios de diseño" />
          </div>
          <div class="field">
            <label class="field-label" for="input-objetivo">Objetivo del correo</label>
            <input id="input-objetivo" class="field-input" type="text"
              placeholder="Ej: Conseguir una reunión para presentar nuestra oferta" />
          </div>
          <div class="field">
            <label class="field-label" for="input-contexto">Contexto adicional</label>
            <textarea id="input-contexto" class="field-input"
              placeholder="Ej: Cliente del sector retail, ya tuvimos una llamada previa..."></textarea>
          </div>
          <div class="field">
            <label class="field-label">Tono del correo</label>
            <div class="tone-grid">
              ${TONES.map(t => `
                <button class="tone-btn ${state.tono === t.id ? "active" : ""}"
                        data-tone="${t.id}" title="${t.desc}">
                  <span class="tone-btn__icon">${t.icon}</span>
                  <span class="tone-btn__label">${t.label}</span>
                </button>
              `).join("")}
            </div>
          </div>
          <button class="generate-btn" id="generate-btn"
            ${state.loading ? "disabled" : ""}>
            ${state.loading
              ? `<span class="spinner"></span> Generando correo...`
              : "✦ Generar Correo"}
          </button>
        </div>

        <!-- RESULTADO -->
        <div class="card result-card ${state.currentEmail ? "visible" : ""}" id="result-card">
          <div class="result-header">
            <div class="result-title">✉️ Correo Generado</div>
            <div class="action-btns">
              <button class="action-btn" id="regen-btn">↺ Regenerar</button>
              <button class="action-btn" id="copy-btn">⎘ Copiar</button>
            </div>
          </div>
          <div class="email-box">
            <p class="email-text" id="email-output">${state.currentEmail}</p>
          </div>
          <div class="result-tip">
            💡 ¿Quieres ajustar algo? Usa el <strong>Asistente IA</strong> para refinar el tono o agregar detalles.
          </div>
        </div>

      </div>
    </div>
  `;
}

/* =============================================
   RENDER — TEMPLATES VIEW
   ============================================= */
function renderViewTemplates() {
  return `
    <div id="view-templates" class="view ${state.view === "templates" ? "active" : ""}">
      <p class="templates-intro">
        Haz clic en una plantilla para cargarla en el generador y personalizarla.
      </p>
      <div class="templates-grid">
        ${TEMPLATES.map(tpl => `
          <div class="tpl-card" data-tpl-id="${tpl.id}">
            <div class="tpl-card__icon">${tpl.icon}</div>
            <div class="tpl-card__name">${tpl.name}</div>
            <div class="tpl-card__tone">Tono: ${TONES.find(t => t.id === tpl.tono)?.label}</div>
            <div class="tpl-card__cta">Usar plantilla →</div>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

/* =============================================
   RENDER — HISTORY VIEW
   ============================================= */
function renderViewHistory() {
  const items = state.history.length > 0
    ? state.history.map(item => `
        <div class="history-item" data-history-id="${item.id}">
          <div class="history-item__tema">${item.tema}</div>
          <div class="history-item__meta">
            ${TONES.find(t => t.id === item.tono)?.label} · ${item.fecha}
          </div>
          <div class="history-item__preview">${item.resultado.slice(0, 90)}...</div>
        </div>
      `).join("")
    : `<div class="empty-state">
        <div class="empty-state__icon">📭</div>
        <div class="empty-state__text">
          Aún no has generado correos.<br>Ve al generador para empezar.
        </div>
      </div>`;

  return `
    <div id="view-history" class="view ${state.view === "history" ? "active" : ""}">
      <div class="card">${items}</div>
    </div>
  `;
}

/* =============================================
   RENDER — CHAT PANEL
   ============================================= */
function renderChatPanel() {
  return `
    <div class="chat-panel ${state.chatOpen ? "open" : ""}" id="chat-panel">
      <div class="chat-panel__header">
        <div>
          <div class="chat-panel__title">💬 Asistente IA</div>
          <div class="chat-panel__sub">Mejora, refina o genera ideas</div>
        </div>
        <button class="chat-panel__close" id="chat-close-btn">×</button>
      </div>

      <div class="chat-messages" id="chat-messages">
        ${renderChatMessages()}
      </div>

      <div class="chat-panel__input-row">
        <input
          class="chat-input"
          id="chat-input"
          type="text"
          placeholder="Escribe tu consulta..."
        />
        <button class="chat-send-btn" id="chat-send-btn"
          ${state.chatLoading ? "disabled" : ""}>→</button>
      </div>
    </div>
  `;
}

function renderChatMessages() {
  if (state.chatMessages.length === 0) {
    const suggestions = [
      "¿Cómo hacer más persuasivo mi correo?",
      "Genera una línea de asunto atractiva",
      "¿Cómo dar seguimiento sin sonar insistente?",
    ];
    return `
      <div class="chat-welcome">
        <span class="chat-welcome__icon">✦</span>
        <p class="chat-welcome__text">
          Hola, soy tu asistente de comunicación.<br>
          Puedo ayudarte a mejorar correos, generar ideas o reformular textos.
        </p>
        ${suggestions.map(q => `
          <button class="chat-suggestion" data-suggestion="${q}">${q}</button>
        `).join("")}
      </div>
    `;
  }

  return state.chatMessages.map(m => `
    <div class="chat-msg chat-msg--${m.role}">${m.content}</div>
  `).join("") + (state.chatLoading
    ? `<div class="chat-msg chat-msg--loading"><span class="spinner" style="border-color:rgba(0,0,0,.15);border-top-color:#9CA3AF"></span></div>`
    : "");
}

/* =============================================
   BIND EVENTS — enlazar todos los listeners
   ============================================= */
function bindEvents() {
  /* Nav */
  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  /* Tone selector */
  document.querySelectorAll(".tone-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      state.tono = btn.dataset.tone;
      document.querySelectorAll(".tone-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
    });
  });

  /* Generate button */
  const generateBtn = document.getElementById("generate-btn");
  if (generateBtn) generateBtn.addEventListener("click", generateEmail);

  /* Enter en input-tema también genera */
  const inputTema = document.getElementById("input-tema");
  if (inputTema) inputTema.addEventListener("keydown", e => {
    if (e.key === "Enter") generateEmail();
  });

  /* Regenerar */
  const regenBtn = document.getElementById("regen-btn");
  if (regenBtn) regenBtn.addEventListener("click", generateEmail);

  /* Copiar */
  const copyBtn = document.getElementById("copy-btn");
  if (copyBtn) copyBtn.addEventListener("click", copyEmail);

  /* Templates */
  document.querySelectorAll(".tpl-card").forEach(card => {
    card.addEventListener("click", () => {
      const tpl = TEMPLATES.find(t => t.id === Number(card.dataset.tplId));
      if (tpl) loadTemplate(tpl);
    });
  });

  /* History items */
  document.querySelectorAll(".history-item").forEach(item => {
    item.addEventListener("click", () => {
      const entry = state.history.find(h => h.id === Number(item.dataset.historyId));
      if (!entry) return;
      state.currentEmail = entry.resultado;
      state.tono = entry.tono;
      switchView("generator");
      // Rellena el campo tema
      const temaEl = document.getElementById("input-tema");
      if (temaEl) temaEl.value = entry.tema;
    });
  });

  /* Chat toggle */
  const chatToggle = document.getElementById("chat-toggle-btn");
  if (chatToggle) chatToggle.addEventListener("click", () => toggleChat());

  /* Chat close */
  const chatClose = document.getElementById("chat-close-btn");
  if (chatClose) chatClose.addEventListener("click", () => toggleChat(false));

  /* Chat send */
  const chatSendBtn = document.getElementById("chat-send-btn");
  const chatInputEl = document.getElementById("chat-input");
  if (chatSendBtn) chatSendBtn.addEventListener("click", sendChat);
  if (chatInputEl) chatInputEl.addEventListener("keydown", e => {
    if (e.key === "Enter") sendChat();
  });

  /* Chat suggestions */
  document.querySelectorAll(".chat-suggestion").forEach(btn => {
    btn.addEventListener("click", () => {
      const input = document.getElementById("chat-input");
      if (input) { input.value = btn.dataset.suggestion; input.focus(); }
    });
  });
}

/* =============================================
   ACCIONES — Cambiar vista
   ============================================= */
function switchView(newView) {
  state.view = newView;
  // Actualiza clases activas en nav
  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.view === newView);
  });
  // Muestra/oculta vistas
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  const target = document.getElementById(`view-${newView}`);
  if (target) target.classList.add("active");
  // Actualiza topbar
  const topbar = document.querySelector(".topbar");
  if (topbar) topbar.outerHTML = renderTopbar();
  // Re-bind topbar
  const chatToggle = document.getElementById("chat-toggle-btn");
  if (chatToggle) chatToggle.addEventListener("click", () => toggleChat());
  // Actualiza badge historial en nav
  const histBadges = document.querySelectorAll('.nav-item[data-view="history"] .nav-item__badge');
  histBadges.forEach(b => b.textContent = state.history.length);
}

/* =============================================
   ACCIONES — Generar correo
   ============================================= */
async function generateEmail() {
  const temaEl     = document.getElementById("input-tema");
  const objetivoEl = document.getElementById("input-objetivo");
  const contextoEl = document.getElementById("input-contexto");

  const tema     = temaEl?.value.trim() || "";
  const objetivo = objetivoEl?.value.trim() || "";
  const contexto = contextoEl?.value.trim() || "";

  if (!tema) { temaEl?.focus(); return; }
  if (state.loading) return;

  state.loading = true;
  updateGenerateBtn(true);

  const tonoObj = TONES.find(t => t.id === state.tono);

  const prompt = `Actúa como un experto redactor de correos profesionales en español.
Genera ÚNICAMENTE el correo completo (Asunto, saludo, cuerpo y despedida) con tono ${tonoObj?.label} (${tonoObj?.desc}).
No expliques nada ni agregues comentarios. Solo el correo listo para copiar y enviar.

Tema: ${tema}
Objetivo: ${objetivo || "No especificado"}
Contexto adicional: ${contexto || "Ninguno"}`;

  try {
    const result = await callOllama(prompt);
    state.currentEmail = result;

    // Guarda en historial
    state.history.unshift({
      id:        Date.now(),
      tema,
      tono:      state.tono,
      resultado: result,
      fecha:     new Date().toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" }),
    });
    if (state.history.length > 20) state.history.pop();

    // Actualiza UI del resultado
    showResult(result);
    updateHistoryBadge();
  } catch (err) {
    console.error(err);
    const isOffline = state.ollamaStatus === "offline";
    state.currentEmail = isOffline
      ? "❌ Ollama no está corriendo. Inicia Ollama con:\n\n  ollama serve\n\nLuego asegúrate de tener el modelo:\n\n  ollama pull phi3"
      : "❌ Error al conectar con Ollama. Revisa la consola.";
    showResult(state.currentEmail);
  }

  state.loading = false;
  updateGenerateBtn(false);
  await checkOllamaStatus();
}

function updateGenerateBtn(loading) {
  const btn = document.getElementById("generate-btn");
  if (!btn) return;
  btn.disabled = loading;
  btn.innerHTML = loading
    ? `<span class="spinner"></span> Generando correo...`
    : "✦ Generar Correo";
}

function showResult(text) {
  const grid      = document.getElementById("generator-grid");
  const resultCard = document.getElementById("result-card");
  const emailOut  = document.getElementById("email-output");

  if (grid)       grid.classList.add("has-result");
  if (resultCard) resultCard.classList.add("visible");
  if (emailOut)   emailOut.textContent = text;
}

/* =============================================
   ACCIONES — Copiar correo
   ============================================= */
function copyEmail() {
  if (!state.currentEmail) return;
  navigator.clipboard.writeText(state.currentEmail).then(() => {
    const btn = document.getElementById("copy-btn");
    if (!btn) return;
    btn.textContent = "✓ Copiado";
    btn.classList.add("copied");
    setTimeout(() => {
      btn.textContent = "⎘ Copiar";
      btn.classList.remove("copied");
    }, 2000);
  });
}

/* =============================================
   ACCIONES — Cargar plantilla
   ============================================= */
function loadTemplate(tpl) {
  state.tono = tpl.tono;
  state.currentEmail = "";
  switchView("generator");

  // Rellena los campos (pequeño delay para que el DOM esté listo)
  setTimeout(() => {
    const temaEl     = document.getElementById("input-tema");
    const objetivoEl = document.getElementById("input-objetivo");
    const contextoEl = document.getElementById("input-contexto");
    if (temaEl)     temaEl.value     = tpl.tema;
    if (objetivoEl) objetivoEl.value = tpl.objetivo;
    if (contextoEl) contextoEl.value = "";

    // Actualiza tono seleccionado visualmente
    document.querySelectorAll(".tone-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.tone === tpl.tono);
    });

    // Oculta resultado anterior
    const grid      = document.getElementById("generator-grid");
    const resultCard = document.getElementById("result-card");
    if (grid)       grid.classList.remove("has-result");
    if (resultCard) resultCard.classList.remove("visible");
  }, 50);
}

/* =============================================
   ACCIONES — Toggle chat
   ============================================= */
function toggleChat(forceOpen) {
  state.chatOpen = forceOpen !== undefined ? forceOpen : !state.chatOpen;
  const panel = document.getElementById("chat-panel");
  if (panel) panel.classList.toggle("open", state.chatOpen);
}

/* =============================================
   ACCIONES — Enviar mensaje al chat
   ============================================= */
async function sendChat() {
  const input = document.getElementById("chat-input");
  const text  = input?.value.trim();
  if (!text || state.chatLoading) return;

  input.value = "";
  state.chatMessages.push({ role: "user", content: text });
  state.chatLoading = true;
  refreshChatMessages();

  // Construye el prompt incluyendo el correo actual si existe
  const context = state.currentEmail
    ? `\n\nCorreo actual del usuario:\n${state.currentEmail}`
    : "";

  const prompt = `Eres un asistente experto en comunicación empresarial y redacción profesional en español.
Ayudas a mejorar correos, generar ideas, reformular textos y optimizar mensajes.${context}

Usuario pregunta: ${text}`;

  try {
    const result = await callOllama(prompt);
    state.chatMessages.push({ role: "assistant", content: result });
  } catch {
    state.chatMessages.push({ role: "assistant", content: "Error al conectar con Ollama. ¿Está corriendo?" });
  }

  state.chatLoading = false;
  refreshChatMessages();
  scrollChatToBottom();
}

function refreshChatMessages() {
  const container = document.getElementById("chat-messages");
  if (container) {
    container.innerHTML = renderChatMessages();
    bindChatSuggestions();
  }
  const sendBtn = document.getElementById("chat-send-btn");
  if (sendBtn) sendBtn.disabled = state.chatLoading;
}

function bindChatSuggestions() {
  document.querySelectorAll(".chat-suggestion").forEach(btn => {
    btn.addEventListener("click", () => {
      const input = document.getElementById("chat-input");
      if (input) { input.value = btn.dataset.suggestion; input.focus(); }
    });
  });
}

function scrollChatToBottom() {
  const container = document.getElementById("chat-messages");
  if (container) container.scrollTop = container.scrollHeight;
}

/* =============================================
   UTILS — Badge de historial en sidebar
   ============================================= */
function updateHistoryBadge() {
  document.querySelectorAll('.nav-item[data-view="history"]').forEach(btn => {
    let badge = btn.querySelector(".nav-item__badge");
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "nav-item__badge";
      btn.appendChild(badge);
    }
    badge.textContent = state.history.length;
  });
}

/* =============================================
   INICIO
   ============================================= */
renderApp();