import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { toArtifactFormFields, buildArtifactStructuredFields } from "./artifact-form-model.mjs";

(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const config = window.NOVA_NEXT_ADMIN_CONFIG || null;
  const state = {
    supabase: null,
    api: window.NOVA_NEXT_DATA || null,
    permissions: {},
    members: [],
    ranks: [],
    artifacts: [],
    artifactNextCursor: 0,
    artifactHasMore: false,
    artifactPageLoading: false,
    categories: [],
    contributions: [],
    selectedMember: null,
    selectedArtifact: null,
    activeView: "dashboard"
  };

  const viewTitles = {
    dashboard: "Огляд системи",
    members: "Учасники та досьє",
    artifacts: "Каталог артефактів",
    contributions: "Внески учасників",
    events: "Події та експедиції",
    imports: "Імпорт старої NOVA",
    access: "Доступ і заступники"
  };

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function message(target, text, kind = "") {
    const node = $(target);
    if (!node) return;
    node.textContent = text || "";
    node.className = "message" + (kind ? " " + kind : "");
  }

  function payload(result) {
    return result && Object.prototype.hasOwnProperty.call(result, "data")
      ? result.data
      : result;
  }

  function currentNickname(member) {
    const list = member?.nova_member_nicknames || member?.nicknames || [];
    return list.find((item) => item.is_current)?.nickname || list[0]?.nickname || "Без нікнейму";
  }

  function currentRank(member) {
    const list = member?.nova_member_rank_history || member?.rank_history || [];
    const row = list.find((item) => item.is_current) || list[0];
    if (!row) return "Без рангу";
    const known = state.ranks.find((rank) => rank.rank_code === row.rank_code);
    return known?.rank_name || row.rank_code || "Без рангу";
  }

  function showGlobal(text, kind = "") {
    message("globalMessage", text, kind);
  }

  function setBusy(button, busy, label = "Обробка…") {
    if (!button) return;
    if (busy) {
      button.dataset.oldLabel = button.textContent;
      button.disabled = true;
      button.textContent = label;
    } else {
      button.disabled = false;
      if (button.dataset.oldLabel) button.textContent = button.dataset.oldLabel;
      delete button.dataset.oldLabel;
    }
  }

  function configureApi() {
    if (!state.api) throw new Error("Клієнт NOVA NEXT не завантажився.");
    state.api.configure({
      apiBaseUrl: config.apiBaseUrl,
      publicApiKey: config.publicApiKey,
      getAccessToken: async () => {
        const { data, error } = await state.supabase.auth.getSession();
        if (error) throw error;
        return data.session?.access_token || null;
      }
    });
  }

  async function call(operation) {
    try {
      return await operation();
    } catch (error) {
      const status = error?.status ? " (HTTP " + error.status + ")" : "";
      throw new Error((error?.message || "Невідома помилка") + status);
    }
  }

  function setView(name) {
    state.activeView = name;
    document.querySelectorAll(".nav-item[data-view]").forEach((button) => {
      button.classList.toggle("active", button.dataset.view === name);
    });
    document.querySelectorAll(".view-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === "view-" + name);
    });
    $("viewTitle").textContent = viewTitles[name] || "NOVA ADMIN";
    showGlobal("");
    if (name === "members") loadMembers().catch((error) => showGlobal(error.message, "error"));
    if (name === "artifacts") loadArtifacts().catch((error) => showGlobal(error.message, "error"));
    if (name === "contributions") loadContributions().catch((error) => showGlobal(error.message, "error"));
  }

  function permissionForView(name) {
    if (name === "dashboard") return true;
    if (name === "members") return !!state.permissions.members;
    if (name === "artifacts") return !!state.permissions.artifacts;
    if (name === "contributions") return !!state.permissions.contributions;
    return false;
  }

  function applyPermissions() {
    const mapping = {
      members: "members",
      artifacts: "artifacts",
      contributions: "contributions"
    };
    for (const [view, permission] of Object.entries(mapping)) {
      const button = document.querySelector('.nav-item[data-view="' + view + '"]');
      if (button) {
        button.hidden = !state.permissions[permission];
        button.disabled = !state.permissions[permission];
      }
    }
    const available = Object.entries(state.permissions).filter(([, value]) => value).map(([key]) => key);
    $("permissionBadge").textContent = available.length ? "Права: " + available.length + " мод." : "Лише базовий доступ";
  }

  async function loadDashboard() {
    const data = payload(await call(() => state.api.admin.getDashboard()));
    const counts = data?.counts || {};
    state.permissions = data?.permissions || {};
    applyPermissions();

    const cards = [
      ["УЧАСНИКИ", counts.members, state.permissions.members, "Профілі NOVA"],
      ["АРТЕФАКТИ", counts.artifacts, state.permissions.artifacts, "Каталог і призначення"],
      ["ВНЕСКИ", counts.contributions, state.permissions.contributions, "Записи допомоги"],
      ["ПОДІЇ", counts.events, state.permissions.events, "Події та експедиції"]
    ];
    $("dashboardCards").innerHTML = cards.map(([label, value, allowed, note]) =>
      '<article class="stat-card"><div class="stat-label">' + esc(label) +
      '</div><div class="stat-value">' + (allowed && value !== null ? esc(value) : "—") +
      '</div><div class="stat-note">' + esc(allowed ? note : "Немає дозволу або модуль не відкритий") +
      '</div></article>'
    ).join("");
  }

  async function loadRanks() {
    if (!state.permissions.ranks) return;
    state.ranks = payload(await call(() => state.api.admin.getRanks())) || [];
  }

  async function loadMembers() {
    if (!state.permissions.members) return;
    const status = $("memberStatusFilter").value;
    const data = payload(await call(() => state.api.admin.getMembers(status ? { status } : {})));
    state.members = Array.isArray(data) ? data : [];
    renderMembers();
  }

  function filteredMembers() {
    const query = $("memberSearch").value.trim().toLocaleLowerCase("uk");
    return state.members.filter((member) => {
      if (!query) return true;
      return [member.member_code, currentNickname(member), member.public_bio]
        .some((value) => String(value || "").toLocaleLowerCase("uk").includes(query));
    });
  }

  function renderMembers() {
    const rows = filteredMembers();
    $("memberCount").textContent = String(rows.length);
    if (!rows.length) {
      $("memberList").innerHTML = '<div class="empty">Учасників за цими умовами не знайдено.</div>';
      return;
    }
    $("memberList").innerHTML = rows.map((member) => {
      const isSelected = state.selectedMember?.member_id === member.member_id;
      return '<button class="record-item' + (isSelected ? " selected" : "") +
        '" data-action="select-member" data-id="' + esc(member.member_id) + '" type="button">' +
        '<span><strong>' + esc(currentNickname(member)) + '</strong><small>' +
        esc(member.member_code || member.member_id) + ' · ' + esc(member.status) + '</small></span>' +
        '<span class="record-code">' + esc(currentRank(member)) + '</span></button>';
    }).join("");
  }

  async function selectMember(memberId) {
    const data = payload(await call(() => state.api.admin.getMember(memberId)));
    state.selectedMember = data;
    renderMembers();
    renderMemberDetail();
  }

  function renderMemberDetail() {
    const m = state.selectedMember;
    if (!m) {
      $("memberDetail").innerHTML = '<div class="empty large">Оберіть учасника зі списку.</div>';
      return;
    }
    const nickname = currentNickname(m);
    const rankCode = (m.nova_member_rank_history || []).find((x) => x.is_current)?.rank_code || "";
    const rankOptions = state.ranks.map((r) =>
      '<option value="' + esc(r.rank_code) + '"' + (r.rank_code === rankCode ? " selected" : "") + '>' +
      esc(r.rank_name) + '</option>'
    ).join("");
    const rankEditor = state.permissions.ranks
      ? '<div class="divider"></div><form id="rankForm"><div class="panel-title">Поточний ранг</div><div class="form-grid">' +
        '<div class="form-field"><label for="memberRank">Призначити ранг</label><select id="memberRank">' +
        '<option value="">Оберіть ранг</option>' + rankOptions + '</select></div>' +
        field("Причина рішення", "rankReason", "", "text", false, "Обов'язково для історії") +
        '</div><div class="form-actions"><button class="button" type="submit">Підтвердити ранг</button></div></form>'
      : '<div class="divider"></div><div class="muted">Немає окремого дозволу на керування рангами.</div>';
    $("memberDetail").innerHTML =
      '<div class="detail-head"><div><div class="eyebrow">' + esc(m.member_code) +
      '</div><h2>' + esc(nickname) + '</h2><small>Постійний ID: ' + esc(m.member_id) + '</small></div>' +
      '<span class="pill">' + esc(m.status) + '</span></div>' +
      '<form id="memberEditForm"><div class="form-grid">' +
      field("Нікнейм зараз", "memberCurrentNick", nickname, "text", true) +
      field("Дата вступу", "memberJoinedAt", (m.joined_at || "").slice(0, 10), "date") +
      '<div class="form-field"><label for="memberStatus">Статус</label><select id="memberStatus">' +
      option("active", "Активний", m.status) + option("temporarily_inactive", "Тимчасово неактивний", m.status) +
      option("archived", "Архівований", m.status) + '</select></div>' +
      '<div class="form-field"><label for="memberPublic">Публічний профіль</label><select id="memberPublic">' +
      option("true", "Так", String(m.is_public)) + option("false", "Ні", String(m.is_public)) + '</select></div>' +
      textareaField("Публічний опис", "memberBio", m.public_bio || "") +
      textareaField("Приватні примітки адміністратора", "memberPrivateNotes", m.private_notes || "") +
      field("Причина зміни", "memberReason", "", "text", false, "Обов'язково для журналу аудиту") +
      '</div><div class="form-actions"><button class="button primary" type="submit">Зберегти профіль</button></div></form>' +
      '<div class="divider"></div><form id="nicknameForm"><div class="panel-title">Зміна нікнейму</div><div class="form-grid">' +
      field("Новий нік", "newNickname", "", "text", false, "Старий нік залишиться в історії") +
      field("Причина", "nicknameReason", "", "text", false, "Обов'язково") +
      '</div><div class="form-actions"><button class="button" type="submit">Зберегти новий нік</button></div></form>' +
      rankEditor +
      '<div class="divider"></div><div class="panel-title">Історія нікнеймів</div><div class="record-list">' +
      (m.nova_member_nicknames || []).map((n) =>
        '<div class="record-item"><span><strong>' + esc(n.nickname) + '</strong><small>' +
        esc((n.valid_from || "").slice(0, 10)) + (n.valid_until ? " — " + esc(n.valid_until.slice(0, 10)) : " — тепер") +
        '</small></span><span class="record-code">' + (n.is_current ? "ПОТОЧНИЙ" : "АРХІВ") + '</span></div>'
      ).join("") + '</div>';

    $("memberEditForm").addEventListener("submit", saveMember);
    $("nicknameForm").addEventListener("submit", saveNickname);
    if ($("rankForm")) $("rankForm").addEventListener("submit", saveRank);
  }

  function field(label, id, value = "", type = "text", disabled = false, placeholder = "") {
    return '<div class="form-field"><label for="' + esc(id) + '">' + esc(label) + '</label>' +
      '<input id="' + esc(id) + '" type="' + esc(type) + '" value="' + esc(value) +
      '" placeholder="' + esc(placeholder) + '"' + (disabled ? " disabled" : "") + '></div>';
  }

  function textareaField(label, id, value = "") {
    return '<div class="form-field full"><label for="' + esc(id) + '">' + esc(label) +
      '</label><textarea id="' + esc(id) + '">' + esc(value) + '</textarea></div>';
  }

  function option(value, label, current) {
    return '<option value="' + esc(value) + '"' + (String(current) === String(value) ? " selected" : "") +
      '>' + esc(label) + '</option>';
  }

  async function saveMember(event) {
    event.preventDefault();
    const m = state.selectedMember;
    const reason = $("memberReason").value.trim();
    if (!reason) return showGlobal("Вкажіть причину зміни профілю.", "error");
    const patch = {
      status: $("memberStatus").value,
      joined_at: $("memberJoinedAt").value || null,
      public_bio: $("memberBio").value,
      private_notes: $("memberPrivateNotes").value,
      is_public: $("memberPublic").value === "true"
    };
    try {
      await call(() => state.api.admin.updateMember(m.member_id, { ...patch, reason }));
      showGlobal("Профіль збережено. Історію зміни зафіксовано.", "success");
      await loadMembers();
      await selectMember(m.member_id);
    } catch (error) { showGlobal(error.message, "error"); }
  }

  async function saveNickname(event) {
    event.preventDefault();
    const m = state.selectedMember;
    const nickname = $("newNickname").value.trim();
    const reason = $("nicknameReason").value.trim();
    if (!nickname || !reason) return showGlobal("Заповніть новий нік і причину.", "error");
    try {
      await call(() => state.api.admin.changeNickname(m.member_id, { nickname, reason }));
      showGlobal("Нікнейм змінено. Попереднє ім'я збережене в історії.", "success");
      await loadMembers();
      await selectMember(m.member_id);
    } catch (error) { showGlobal(error.message, "error"); }
  }

  async function saveRank(event) {
    event.preventDefault();
    const m = state.selectedMember;
    const rankCode = $("memberRank").value;
    const reason = $("rankReason").value.trim();
    if (!rankCode || !reason) return showGlobal("Оберіть ранг і вкажіть причину.", "error");
    try {
      await call(() => state.api.admin.assignRank(m.member_id, { rankCode, reason }));
      showGlobal("Ранг призначено. Попередній ранг залишився в історії.", "success");
      await loadMembers();
      await selectMember(m.member_id);
    } catch (error) { showGlobal(error.message, "error"); }
  }

  function showNewMemberForm() {
    state.selectedMember = null;
    renderMembers();
    $("memberDetail").innerHTML =
      '<div class="detail-head"><div><div class="eyebrow">НОВИЙ ПРОФІЛЬ</div><h2>Додати учасника</h2></div></div>' +
      '<form id="newMemberForm"><div class="form-grid">' +
      field("Поточний нікнейм", "createMemberNick", "", "text", false, "Унікальний поточний нік") +
      field("Дата вступу", "createMemberJoined", "", "date") +
      textareaField("Публічний опис", "createMemberBio", "") +
      '</div><label class="check-line"><input id="createMemberPublic" type="checkbox" checked> Публічний профіль</label>' +
      '<div class="form-actions"><button class="button primary" type="submit">Створити профіль</button><button class="button ghost" data-action="cancel-new-member" type="button">Скасувати</button></div></form>';
    $("newMemberForm").addEventListener("submit", createMember);
  }

  async function createMember(event) {
    event.preventDefault();
    const nickname = $("createMemberNick").value.trim();
    if (!nickname) return showGlobal("Потрібно вказати нікнейм.", "error");
    try {
      const result = payload(await call(() => state.api.admin.createMember({
        nickname,
        joinedAt: $("createMemberJoined").value || null,
        publicBio: $("createMemberBio").value,
        isPublic: $("createMemberPublic").checked
      })));
      showGlobal("Профіль створено: " + (result?.member_code || "успішно") + ".", "success");
      await loadMembers();
      if (result?.member_id) await selectMember(result.member_id);
    } catch (error) { showGlobal(error.message, "error"); }
  }

  async function loadArtifacts(options = {}) {
    if (!state.permissions.artifacts) return;
    const reset = options.reset !== false;
    if (state.artifactPageLoading) return;
    if (!reset && !state.artifactHasMore) return;
    if (reset) {
      state.artifacts = [];
      state.artifactNextCursor = 0;
      state.artifactHasMore = false;
    }
    const lifecycleState = $("artifactStateFilter").value;
    const filters = {
      lifecycleState: lifecycleState || undefined,
      query: $("artifactSearch").value.trim() || undefined,
      limit: 60,
      cursor: reset ? 0 : state.artifactNextCursor
    };
    state.artifactPageLoading = true;
    renderArtifacts();
    try {
      const result = await call(() => state.api.admin.getArtifactsPage(filters));
      const rows = Array.isArray(result?.data) ? result.data : [];
      state.artifacts = reset ? rows : state.artifacts.concat(rows);
      state.artifactNextCursor = result?.page?.nextCursor ?? null;
      state.artifactHasMore = !!result?.page?.hasMore;
    } finally {
      state.artifactPageLoading = false;
      renderArtifacts();
    }
  }

  function renderArtifacts() {
    const query = $("artifactSearch").value.trim().toLocaleLowerCase("uk");
    const rows = state.artifacts.filter((item) =>
      !query || (item.artifact_id + " " + item.name).toLocaleLowerCase("uk").includes(query)
    );
    $("artifactCount").textContent = String(rows.length);
    const cards = rows.length ? rows.map((item) =>
      '<button class="record-item' + (state.selectedArtifact?.artifact_id === item.artifact_id ? " selected" : "") +
      '" data-action="select-artifact" data-id="' + esc(item.artifact_id) + '" type="button">' +
      '<span><strong>' + esc(item.name) + '</strong><small>' + esc(item.artifact_type || "Тип не визначено") +
      '</small></span><span class="record-code">' + esc(item.artifact_id) + '</span></button>'
    ).join("") : '<div class="empty">Артефактів за цими умовами не знайдено.</div>';
    const more = state.artifactHasMore
      ? '<button class="button ghost wide" data-action="load-more-artifacts" type="button">' +
        (state.artifactPageLoading ? "Завантаження…" : "Завантажити ще артефакти") + '</button>'
      : '';
    $("artifactList").innerHTML = cards + more;
  }

  async function selectArtifact(artifactId) {
    if (state.permissions.members && !state.members.length) {
      try { state.members = payload(await state.api.admin.getMembers({})) || []; } catch { /* member picker remains unavailable */ }
    }
    state.selectedArtifact = payload(await call(() => state.api.admin.getArtifact(artifactId)));
    renderArtifacts();
    renderArtifactDetail();
  }

  function jsonText(value) {
    return JSON.stringify(value ?? {}, null, 2);
  }

  function renderArtifactDetail() {
    const a = state.selectedArtifact;
    if (!a) {
      $("artifactDetail").innerHTML = '<div class="empty large">Оберіть артефакт або створіть чернетку.</div>';
      return;
    }
    const assignmentForm = state.permissions.members
      ? '<div class="divider"></div><div class="panel-title">Призначити учаснику</div>' +
        '<form id="artifactAssignForm"><div class="form-grid">' +
        '<div class="form-field"><label for="artifactAssignMember">Учасник</label><select id="artifactAssignMember">' +
        state.members.map((m) => '<option value="' + esc(m.member_id) + '">' + esc(currentNickname(m)) + ' · ' + esc(m.member_code) + '</option>').join("") +
        '</select></div><div class="form-field"><label for="artifactAssignPath">Шлях призначення</label><select id="artifactAssignPath">' +
        '<option value="individual">Індивідуальний</option><option value="shared">Спільний</option><option value="special">Особливе рішення</option></select></div>' +
        field("Підстава призначення", "artifactAssignReason", "", "text", false, "Умова або рішення адміністратора") +
        '</div><div class="form-actions"><button class="button" type="submit">Призначити артефакт</button></div></form>'
      : '<div class="divider"></div><div class="muted">Для призначення також потрібен дозвіл на перегляд учасників.</div>';
    $("artifactDetail").innerHTML =
      '<div class="detail-head"><div><div class="eyebrow">' + esc(a.artifact_id) +
      '</div><h2>' + esc(a.name) + '</h2><small>' + esc(a.lifecycle_state) + '</small></div>' +
      '<span class="pill">' + (a.is_public ? "ПУБЛІЧНИЙ" : "ПРИХОВАНИЙ") + '</span></div>' +
      artifactFormMarkup(a, false) +
      '<div class="divider"></div><div class="panel-title">Призначення</div>' +
      '<div class="muted">Історія призначень зберігається окремо від опису артефакту.</div>' +
      '<div class="record-list">' + (a.nova_artifact_assignments || []).map((x) =>
        '<div class="record-item"><span><strong>' + esc(x.legacy_nickname_snapshot || x.member_id) +
        '</strong><small>' + esc(x.assignment_path) + ' · ' + esc(x.assignment_status) + '</small></span>' +
        '<span class="record-code">' + esc((x.assigned_at || "").slice(0, 10)) + '</span></div>'
      ).join("") + '</div>' +
      '<div class="divider"></div><div class="panel-title">Версії</div>' +
      '<div class="record-list">' + (a.nova_artifact_versions || []).map((x) =>
        '<div class="record-item"><span><strong>Версія ' + esc(x.version_number) +
        '</strong><small>' + esc(x.change_reason || "Без пояснення") + '</small></span>' +
        '<span class="record-code">' + esc((x.changed_at || "").slice(0, 10)) + '</span></div>'
      ).join("") + '</div>';
    $("artifactDetail").insertAdjacentHTML("beforeend", assignmentForm);
    $("artifactEditForm").addEventListener("submit", saveArtifact);
    if ($("artifactAssignForm")) $("artifactAssignForm").addEventListener("submit", assignSelectedArtifact);
  }

  async function assignSelectedArtifact(event) {
    event.preventDefault();
    const artifact = state.selectedArtifact;
    const memberId = $("artifactAssignMember").value;
    const reason = $("artifactAssignReason").value.trim();
    if (!memberId || !reason) return showGlobal("Оберіть учасника та вкажіть підставу.", "error");
    const member = state.members.find((item) => item.member_id === memberId);
    try {
      await call(() => state.api.admin.assignArtifact(artifact.artifact_id, {
        memberId,
        assignmentPath: $("artifactAssignPath").value,
        reason,
        legacyNicknameSnapshot: member ? currentNickname(member) : null
      }));
      showGlobal("Артефакт призначено. Запис додано до історії.", "success");
      await selectArtifact(artifact.artifact_id);
    } catch (error) { showGlobal(error.message, "error"); }
  }

  function artifactFormMarkup(a, create) {
    const values = toArtifactFormFields(a);
    const idField = create
      ? field("Постійний ID", "artifactId", "", "text", false, "Наприклад AR-037")
      : field("Постійний ID", "artifactId", a.artifact_id, "text", true);
    const rarityNote = '<p class="form-help">Рідкісність поки не визначаємо. Це поле залишиться порожнім до окремого рішення.</p>';
    const preservationNote = '<p class="form-help">Додаткові структуровані дані, яких немає в цих полях, система збереже без змін.</p>';

    return '<form id="artifactEditForm"><div class="form-grid">' +
      idField + field("Назва", "artifactName", a.name || "") +
      field("Тип", "artifactType", a.artifact_type || "") +
      '<div class="form-field full">' + rarityNote + '</div>' +
      '<div class="form-field"><label for="artifactState">Стан каталогу</label><select id="artifactState">' +
      option("draft", "Чернетка", a.lifecycle_state || "draft") +
      option("published", "Опублікований", a.lifecycle_state || "draft") +
      option("archived", "Архів", a.lifecycle_state || "draft") + '</select></div>' +
      '<div class="form-field"><label for="artifactPublic">Публічність</label><select id="artifactPublic">' +
      option("false", "Прихований", String(!!a.is_public)) +
      option("true", "Публічний", String(!!a.is_public)) + '</select></div>' +
      textareaField("Походження", "artifactOrigin", a.origin_text || "") +
      textareaField("Коротка історія", "artifactStory", a.short_story || "") +
      textareaField("Повна легенда", "artifactLegend", a.legend || "") +
      '<div class="form-field full"><div class="panel-title">Властивості та поведінка</div></div>' +
      textareaField("Що робить цей артефакт або що він уособлює", "artifactPropertiesText", values.propertiesDescription) +
      '<div class="form-field full"><div class="panel-title">Зовнішність і символіка</div></div>' +
      textareaField("Основна форма та силует", "artifactVisualSilhouette", values.visualSilhouette) +
      textareaField("Кольори та палітра", "artifactVisualPalette", values.visualPalette) +
      textareaField("Символіка та сенс деталей", "artifactVisualSymbolism", values.visualSymbolism) +
      textareaField("Композиція та особливі елементи", "artifactVisualComposition", values.visualComposition) +
      '<div class="form-field full"><div class="panel-title">Анімація для різних пристроїв</div></div>' +
      textareaField("Головний характерний рух", "artifactAnimationSignature", values.animationSignature) +
      textareaField("Комп’ютер — повна версія", "artifactAnimationDesktop", values.animationDesktop) +
      textareaField("Планшет — збалансована версія", "artifactAnimationTablet", values.animationTablet) +
      textareaField("Телефон — полегшена, але впізнавана версія", "artifactAnimationMobile", values.animationMobile) +
      '<div class="form-field full"><div class="panel-title">Отримання та призначення</div></div>' +
      textareaField("Умови отримання", "artifactAcquisitionText", values.acquisitionDescription) +
      textareaField("Кому та як можна призначати", "artifactAssignmentText", values.assignmentDescription) +
      '<div class="form-field full"><div class="panel-title">Невідоме та відкриті питання</div></div>' +
      textareaField("Кожне питання або гіпотеза — з нового рядка", "artifactUnknownsText", values.unknownsText) +
      '<div class="form-field full">' + preservationNote + '</div>' +
      field("Причина зміни", "artifactReason", "", "text", false, create ? "Створення артефакту" : "Для журналу історії") +
      '</div><div class="form-actions"><button class="button primary" type="submit">' +
      (create ? "Створити чернетку" : "Зберегти нову версію") +
      '</button>' + (create ? '<button class="button ghost" data-action="cancel-new-artifact" type="button">Скасувати</button>' : '') +
      '</div></form>';
  }

  function artifactFormData() {
    const name = $("artifactName").value.trim();
    if (!name) throw new Error("Вкажіть назву артефакту.");
    const existing = state.selectedArtifact || {};
    const structured = buildArtifactStructuredFields(existing, {
      propertiesDescription: $("artifactPropertiesText").value,
      visualSilhouette: $("artifactVisualSilhouette").value,
      visualPalette: $("artifactVisualPalette").value,
      visualSymbolism: $("artifactVisualSymbolism").value,
      visualComposition: $("artifactVisualComposition").value,
      animationSignature: $("artifactAnimationSignature").value,
      animationDesktop: $("artifactAnimationDesktop").value,
      animationTablet: $("artifactAnimationTablet").value,
      animationMobile: $("artifactAnimationMobile").value,
      acquisitionDescription: $("artifactAcquisitionText").value,
      assignmentDescription: $("artifactAssignmentText").value,
      unknownsText: $("artifactUnknownsText").value
    });
    return {
      name,
      artifact_type: $("artifactType").value.trim(),
      lifecycle_state: $("artifactState").value,
      is_public: $("artifactPublic").value === "true",
      origin_text: $("artifactOrigin").value,
      short_story: $("artifactStory").value,
      legend: $("artifactLegend").value,
      ...structured
    };
  }

  async function saveArtifact(event) {
    event.preventDefault();
    try {
      const data = artifactFormData();
      const reason = $("artifactReason").value.trim() || "Оновлення паспорта артефакту";
      await call(() => state.api.admin.updateArtifact(state.selectedArtifact.artifact_id, { ...data, reason }));
      showGlobal("Артефакт збережено як нову версію.", "success");
      await loadArtifacts();
      await selectArtifact(state.selectedArtifact.artifact_id);
    } catch (error) { showGlobal(error.message, "error"); }
  }

  function showNewArtifactForm() {
    state.selectedArtifact = null;
    renderArtifacts();
    $("artifactDetail").innerHTML =
      '<div class="detail-head"><div><div class="eyebrow">НОВИЙ ЗАПИС</div><h2>Створення артефакту</h2></div></div>' +
      artifactFormMarkup({
        name:"",artifact_type:"",rarity:"",lifecycle_state:"draft",is_public:false,
        properties:{},visual_design:{},animation_profile:{},acquisition_rules:{},assignment_rules:{},unknowns:[]
      }, true);
    $("artifactEditForm").addEventListener("submit", createArtifact);
  }

  async function createArtifact(event) {
    event.preventDefault();
    try {
      const data = artifactFormData();
      const artifactId = $("artifactId").value.trim();
      if (!artifactId) throw new Error("Вкажіть постійний ID артефакту.");
      data.artifact_id = artifactId;
      const result = payload(await call(() => state.api.admin.createArtifact(data)));
      showGlobal("Артефакт створено: " + (result?.artifact_id || artifactId) + ".", "success");
      await loadArtifacts();
      await selectArtifact(result?.artifact_id || artifactId);
    } catch (error) { showGlobal(error.message, "error"); }
  }

  async function loadContributions() {
    if (!state.permissions.contributions) return;
    const [categories, contributions] = await Promise.all([
      call(() => state.api.admin.getContributionCategories()),
      call(() => state.api.admin.getContributions({
        status: $("contributionStatusFilter").value,
        categoryKey: $("contributionCategoryFilter").value
      }))
    ]);
    state.categories = payload(categories) || [];
    state.contributions = payload(contributions) || [];
    renderContributionFilters();
    renderContributions();
  }

  function renderContributionFilters() {
    const current = $("contributionCategoryFilter").value;
    $("contributionCategoryFilter").innerHTML = '<option value="">Усі категорії</option>' +
      state.categories.map((c) => '<option value="' + esc(c.category_key) + '">' + esc(c.label) + '</option>').join("");
    $("contributionCategoryFilter").value = current;
  }

  function renderContributions() {
    $("contributionCount").textContent = String(state.contributions.length);
    if (!state.contributions.length) {
      $("contributionList").innerHTML = '<div class="empty">Записів за цими умовами немає.</div>';
      return;
    }
    $("contributionList").innerHTML =
      '<table><thead><tr><th>Дата</th><th>Категорія</th><th>Учасник</th><th>Напрям</th><th>Кількість / сума</th><th>Статус</th><th>Дії</th></tr></thead><tbody>' +
      state.contributions.map((c) => {
        const statusLabel = c.status === "confirmed" ? "Підтверджено" : c.status === "cancelled" ? "Скасовано" : "Очікує";
        const statusClass = c.status === "confirmed" ? "" : c.status === "cancelled" ? "cancelled" : "pending";
        const measure = c.amount !== null && c.amount !== undefined
          ? Number(c.amount).toLocaleString("uk-UA") + " " + esc(c.currency_code || "")
          : (c.quantity !== null && c.quantity !== undefined ? esc(c.quantity) + " " + esc(c.unit_label || "") : "—");
        const participant = c.legacy_nickname_snapshot || c.member_id || "Не зіставлено";
        const destination = c.destination === "nova_budget" ? "Бюджет NOVA" :
          c.destination === "direct_to_player" ? "Гравцю" :
          c.destination === "not_financial" ? "Немонетарний" : "Не визначено";
        const actions = c.status === "pending"
          ? '<div class="inline-actions"><button class="button" data-action="confirm-contribution" data-id="' + esc(c.contribution_id) + '" type="button">Підтвердити</button><button class="button danger" data-action="cancel-contribution" data-id="' + esc(c.contribution_id) + '" type="button">Скасувати</button></div>'
          : '<span class="muted">—</span>';
        return '<tr><td>' + esc((c.occurred_at || "").slice(0, 10)) + '</td><td>' + esc(c.category_label_snapshot) +
          '</td><td>' + esc(participant) + '</td><td>' + esc(destination) + '</td><td>' + measure +
          '</td><td><span class="pill ' + statusClass + '">' + statusLabel + '</span></td><td>' + actions + '</td></tr>';
      }).join("") + '</tbody></table>';
  }

  async function showNewContributionForm() {
    if (!state.categories.length) await loadContributions();
    let memberOptions = '<option value="">Не зіставлено / історичний запис</option>';
    if (state.permissions.members && !state.members.length) {
      try { state.members = payload(await state.api.admin.getMembers({})) || []; } catch { /* member selection stays optional */ }
    }
    if (state.members.length) {
      memberOptions += state.members.map((m) => '<option value="' + esc(m.member_id) + '">' +
        esc(currentNickname(m)) + ' · ' + esc(m.member_code) + '</option>').join("");
    }
    $("contributionEditor").classList.remove("hidden");
    $("contributionEditor").innerHTML =
      '<div class="panel-title">Новий запис внеску</div>' +
      '<form id="contributionForm"><div class="form-grid">' +
      '<div class="form-field"><label for="contributorMember">Хто зробив внесок</label><select id="contributorMember">' + memberOptions + '</select></div>' +
      '<div class="form-field"><label for="contributionCategory">Категорія</label><select id="contributionCategory">' +
      state.categories.map((c) => '<option value="' + esc(c.category_key) + '">' + esc(c.label) + '</option>').join("") +
      '</select></div>' +
      '<div class="form-field"><label for="contributionDestination">Напрям допомоги</label><select id="contributionDestination">' +
      option("not_financial", "Немонетарна допомога", "not_financial") +
      option("nova_budget", "До бюджету NOVA", "not_financial") +
      option("direct_to_player", "Безпосередньо гравцю", "not_financial") +
      option("unknown", "Не визначено", "not_financial") + '</select></div>' +
      '<div class="form-field"><label for="contributionRecipient">Одержувач (для прямої допомоги)</label><select id="contributionRecipient">' +
      '<option value="">Оберіть одержувача</option>' +
      state.members.map((m) => '<option value="' + esc(m.member_id) + '">' + esc(currentNickname(m)) + ' · ' + esc(m.member_code) + '</option>').join("") +
      '</select></div>' +
      field("Сума (лише для фінансової допомоги)", "contributionAmount", "", "number", false, "0") +
      field("Валюта", "contributionCurrency", "", "text", false, "Наприклад UAH або внутрішня одиниця") +
      field("Кількість", "contributionQuantity", "", "number", false, "Не грошове значення") +
      field("Одиниця", "contributionUnit", "", "text", false, "шт., години, люди, ігри…") +
      field("Дата", "contributionDate", new Date().toISOString().slice(0, 10), "date") +
      textareaField("Опис", "contributionDescription", "") +
      '</div><div class="form-actions"><button class="button primary" type="submit">Зберегти як очікує підтвердження</button><button class="button ghost" data-action="close-contribution-editor" type="button">Закрити</button></div></form>';
    $("contributionForm").addEventListener("submit", createContribution);
  }

  async function createContribution(event) {
    event.preventDefault();
    const category = state.categories.find((c) => c.category_key === $("contributionCategory").value);
    const destination = $("contributionDestination").value;
    const amountValue = $("contributionAmount").value;
    const recipient = $("contributionRecipient").value;
    if (destination === "direct_to_player" && !recipient) {
      return showGlobal("Для прямої допомоги потрібно вибрати одержувача.", "error");
    }
    if ((destination === "direct_to_player" || destination === "nova_budget") && (!amountValue || !$("contributionCurrency").value.trim())) {
      return showGlobal("Для фінансової допомоги потрібно вказати суму та валюту.", "error");
    }
    const data = {
      member_id: $("contributorMember").value || null,
      category_key: category?.category_key || null,
      category_label_snapshot: category?.label || "Особливий внесок",
      destination,
      recipient_member_id: recipient || null,
      amount: amountValue ? Number(amountValue) : null,
      currency_code: $("contributionCurrency").value.trim() || null,
      quantity: $("contributionQuantity").value ? Number($("contributionQuantity").value) : null,
      unit_label: $("contributionUnit").value.trim() || null,
      occurred_at: $("contributionDate").value || null,
      description: $("contributionDescription").value,
      status: "pending"
    };
    try {
      await call(() => state.api.admin.createContribution(data));
      showGlobal("Внесок додано в очікувані. Після перевірки його можна підтвердити.", "success");
      $("contributionEditor").classList.add("hidden");
      await loadContributions();
    } catch (error) { showGlobal(error.message, "error"); }
  }

  async function changeContributionStatus(id, status) {
    const reason = window.prompt(status === "confirmed" ? "Причина підтвердження:" : "Причина скасування:");
    if (reason === null) return;
    if (!reason.trim()) return showGlobal("Для зміни статусу потрібна причина.", "error");
    try {
      await call(() => state.api.admin.updateContributionStatus(id, { status, reason }));
      showGlobal("Статус внеску змінено.", "success");
      await loadContributions();
    } catch (error) { showGlobal(error.message, "error"); }
  }

  function showApp(email) {
    $("loginView").classList.add("hidden");
    $("adminView").classList.remove("hidden");
    $("signOutButton").classList.remove("hidden");
    $("sessionLabel").textContent = email || "Сеанс активний";
  }

  async function startSession(session) {
    configureApi();
    showApp(session?.user?.email || "Адміністратор");
    try {
      await loadDashboard();
      if (state.permissions.ranks) {
        await loadRanks();
      }
    } catch (error) {
      showGlobal("Вхід виконано, але цей обліковий запис не має доступу до адміністративного огляду: " + error.message, "error");
      $("permissionBadge").textContent = "Доступ обмежено";
    }
  }

  async function login(event) {
    event.preventDefault();
    if (!state.supabase) return message("loginMessage", "Налаштування Supabase ще не додані.", "error");
    const button = $("loginButton");
    setBusy(button, true, "Перевірка…");
    message("loginMessage", "");
    try {
      const { data, error } = await state.supabase.auth.signInWithPassword({
        email: $("emailInput").value.trim(),
        password: $("passwordInput").value
      });
      if (error) throw error;
      await startSession(data.session);
    } catch (error) {
      message("loginMessage", error.message || "Не вдалося увійти.", "error");
    } finally {
      setBusy(button, false);
    }
  }

  async function signOut() {
    try {
      if (state.supabase) await state.supabase.auth.signOut();
    } finally {
      $("adminView").classList.add("hidden");
      $("loginView").classList.remove("hidden");
      $("signOutButton").classList.add("hidden");
      $("sessionLabel").textContent = "Сеанс не активний";
      state.permissions = {};
      state.members = [];
      state.artifacts = [];
      state.contributions = [];
      state.selectedMember = null;
      state.selectedArtifact = null;
      $("passwordInput").value = "";
      message("loginMessage", "Сеанс завершено.", "success");
    }
  }

  async function refreshCurrentView() {
    try {
      if (state.activeView === "dashboard") await loadDashboard();
      if (state.activeView === "members") await loadMembers();
      if (state.activeView === "artifacts") await loadArtifacts();
      if (state.activeView === "contributions") await loadContributions();
      showGlobal("Дані оновлено.", "success");
    } catch (error) { showGlobal(error.message, "error"); }
  }

  function bindEvents() {
    $("loginForm").addEventListener("submit", login);
    $("signOutButton").addEventListener("click", signOut);
    $("refreshButton").addEventListener("click", refreshCurrentView);
    $("memberSearch").addEventListener("input", renderMembers);
    $("memberStatusFilter").addEventListener("change", () => loadMembers().catch((e) => showGlobal(e.message, "error")));
    $("artifactSearch").addEventListener("input", renderArtifacts);
    $("artifactSearch").addEventListener("keydown", (event) => {
      if (event.key === "Enter") loadArtifacts({ reset: true }).catch((e) => showGlobal(e.message, "error"));
    });
    $("artifactSearch").addEventListener("change", () => loadArtifacts({ reset: true }).catch((e) => showGlobal(e.message, "error")));
    $("artifactStateFilter").addEventListener("change", () => loadArtifacts({ reset: true }).catch((e) => showGlobal(e.message, "error")));
    $("contributionStatusFilter").addEventListener("change", () => loadContributions().catch((e) => showGlobal(e.message, "error")));
    $("contributionCategoryFilter").addEventListener("change", () => loadContributions().catch((e) => showGlobal(e.message, "error")));
    $("newMemberButton").addEventListener("click", showNewMemberForm);
    $("newArtifactButton").addEventListener("click", showNewArtifactForm);
    $("newContributionButton").addEventListener("click", () => showNewContributionForm().catch((e) => showGlobal(e.message, "error")));

    document.querySelectorAll(".nav-item[data-view]").forEach((button) => {
      button.addEventListener("click", () => {
        const name = button.dataset.view;
        if (!permissionForView(name)) {
          setView(name);
          return;
        }
        setView(name);
      });
    });

    document.body.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-action]");
      if (!button) return;
      const action = button.dataset.action;
      const id = button.dataset.id;
      try {
        if (action === "select-member") await selectMember(id);
        if (action === "select-artifact") await selectArtifact(id);
        if (action === "load-more-artifacts") await loadArtifacts({ reset: false });
        if (action === "cancel-new-member") {
          state.selectedMember = null;
          $("memberDetail").innerHTML = '<div class="empty large">Оберіть учасника зі списку.</div>';
        }
        if (action === "cancel-new-artifact") {
          state.selectedArtifact = null;
          $("artifactDetail").innerHTML = '<div class="empty large">Оберіть артефакт зі списку.</div>';
        }
        if (action === "close-contribution-editor") $("contributionEditor").classList.add("hidden");
        if (action === "confirm-contribution") await changeContributionStatus(id, "confirmed");
        if (action === "cancel-contribution") await changeContributionStatus(id, "cancelled");
      } catch (error) { showGlobal(error.message, "error"); }
    });
  }

  async function init() {
    bindEvents();

    if (!config || !config.supabaseUrl || !config.publicApiKey || !config.apiBaseUrl) {
      $("setupNotice").classList.remove("hidden");
      $("loginButton").disabled = true;
      message("loginMessage", "Додайте локальну конфігурацію тестового проєкту, щоб увімкнути вхід.", "error");
      return;
    }

    try {
      state.supabase = createClient(config.supabaseUrl, config.publicApiKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storage: window.sessionStorage
        }
      });
      configureApi();
      const { data, error } = await state.supabase.auth.getSession();
      if (error) throw error;
      if (data.session) await startSession(data.session);
    } catch (error) {
      $("setupNotice").classList.remove("hidden");
      message("loginMessage", "Помилка ініціалізації: " + (error.message || error), "error");
    }
  }

  init();
})();