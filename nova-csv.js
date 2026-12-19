/* Shared, strict CSV parsing and NOVA data validation. */
(function (root) {
  "use strict";

  function parseCSV(input) {
    if (typeof input !== "string" || !input.trim()) throw new Error("CSV-файл порожній.");
    const text = input.replace(/^\uFEFF/, "");
    const rows = [];
    let row = [], field = "", quoted = false, afterQuote = false, fieldStart = true;
    let line = 1, column = 1;
    const pushField = () => { row.push(field); field = ""; afterQuote = false; fieldStart = true; };
    const pushRow = () => { pushField(); rows.push(row); row = []; };
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; column++; }
          else { quoted = false; afterQuote = true; }
        } else {
          field += c;
          if (c === "\n") { line++; column = 0; }
          else if (c === "\r" && text[i + 1] !== "\n") { line++; column = 0; }
        }
        column++;
        continue;
      }
      if (afterQuote) {
        if (c === ",") { pushField(); column++; continue; }
        if (c === "\n" || c === "\r") {
          pushRow();
          if (c === "\r" && text[i + 1] === "\n") i++;
          line++; column = 1; continue;
        }
        throw new Error("CSV: зайвий символ після закривальних лапок (рядок " + line + ", колонка " + column + ").");
      }
      if (c === '"') {
        if (!fieldStart) throw new Error("CSV: лапка всередині неекранованого поля (рядок " + line + ", колонка " + column + ").");
        quoted = true; fieldStart = false; column++; continue;
      }
      if (c === ",") { pushField(); column++; continue; }
      if (c === "\n" || c === "\r") {
        pushRow();
        if (c === "\r" && text[i + 1] === "\n") i++;
        line++; column = 1; continue;
      }
      field += c; fieldStart = false; column++;
    }
    if (quoted) throw new Error("CSV: незакриті лапки (рядок " + line + ").");
    if (afterQuote || field !== "" || row.length) { pushField(); rows.push(row); }
    return rows;
  }

  function isBlankRow(row) {
    return row.every(value => String(value == null ? "" : value).trim() === "");
  }
  function parseRank(value, line) {
    const raw = String(value == null ? "" : value).trim();
    const match = raw.match(/^(10|[1-9])(?:\.\s+[^\r\n]+)?$/);
    if (!match) throw new Error("Рядок " + line + ": ранг має бути цілим числом від 1 до 10.");
    const rank = Number(match[1]);
    if (rank < 1 || rank > 10) throw new Error("Рядок " + line + ": ранг має бути від 1 до 10.");
    return rank;
  }
  function validateRosterRows(rows, hasHeader) {
    if (!Array.isArray(rows)) throw new Error("Список учасників має бути масивом.");
    const source = hasHeader ? rows.slice(1) : rows;
    if (hasHeader) {
      if (!rows.length || rows[0].length < 2 ||
          !String(rows[0][0] == null ? "" : rows[0][0]).trim() ||
          !String(rows[0][1] == null ? "" : rows[0][1]).trim())
        throw new Error("Неправильний заголовок CSV: у перших двох колонках мають бути нік і поточний ранг.");
    }
    const clean = [];
    source.forEach((row, index) => {
      const line = index + (hasHeader ? 2 : 1);
      if (!Array.isArray(row)) throw new Error("Рядок " + line + ": неправильний формат учасника.");
      if (isBlankRow(row)) return;
      if (row.length < 2) throw new Error("Рядок " + line + ": потрібні щонайменше дві колонки — нік і поточний ранг.");
      const nick = String(row[0] == null ? "" : row[0]).trim();
      if (!nick) throw new Error("Рядок " + line + ": відсутній нік учасника.");
      clean.push({ nick, rank: parseRank(row[1], line) });
    });
    if (!clean.length) throw new Error("Список не містить жодного учасника.");
    return clean;
  }
  function parseRosterCSV(text) {
    const rows = parseCSV(text);
    if (!rows.length) throw new Error("CSV не містить заголовка.");
    return validateRosterRows(rows, true);
  }
  function parseDate(value, line) {
    const raw = String(value == null ? "" : value).trim();
    if (!raw) return 0;
    const match = raw.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
    if (!match) throw new Error("Рядок " + line + ": дата має бути у форматі ДД.ММ.РРРР.");
    const day = Number(match[1]), month = Number(match[2]), year = Number(match[3]);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day)
      throw new Error("Рядок " + line + ": дата не існує.");
    return year * 10000 + month * 100 + day;
  }
  function parseAmount(value, line) {
    const raw = String(value == null ? "" : value).replace(/\s/g, "").replace(",", ".").trim();
    if (!raw) return 0;
    if (!/^(?:\d+)(?:\.\d+)?$/.test(raw)) throw new Error("Рядок " + line + ": сума має бути невід’ємним числом.");
    const amount = Number(raw);
    if (!Number.isFinite(amount)) throw new Error("Рядок " + line + ": некоректна сума.");
    return amount;
  }
  function parseContributionCSV(text) {
    const rows = parseCSV(text);
    const header = rows[0] || [];
    const meaningfulHeader = header.slice(0, 6);
    const extraHeader = header.slice(6);
    if (meaningfulHeader.length !== 6 ||
        meaningfulHeader.some(v => !String(v == null ? "" : v).trim()) ||
        extraHeader.some(v => String(v == null ? "" : v).trim()))
      throw new Error("Неправильний заголовок CSV внесків: потрібні шість колонок; додаткові колонки мають бути порожніми.");
    const clean = [];
    rows.slice(1).forEach((row, index) => {
      const line = index + 2;
      if (isBlankRow(row)) return;
      if (row.length < 4 || row.slice(6).some(v => String(v == null ? "" : v).trim()))
        throw new Error("Рядок " + line + ": очікуються чотири обов’язкові та до двох необов’язкових колонок; додаткові колонки мають бути порожніми.");
      const nick = String(row[0] == null ? "" : row[0]).trim();
      if (!nick) throw new Error("Рядок " + line + ": відсутній нік учасника.");
      const rank = String(row[1] == null ? "" : row[1]).trim();
      if (rank) parseRank(rank, line);
      const dateRaw = String(row[2] == null ? "" : row[2]).trim();
      const key = parseDate(dateRaw, line);
      const amount = parseAmount(row[3], line);
      clean.push({ nick, rank, dateRaw, dateKey: key, amount, color: String(row[4] == null ? "" : row[4]).trim(), note: String(row[5] == null ? "" : row[5]).trim() });
    });
    if (!clean.length) throw new Error("CSV внесків не містить жодного запису.");
    return clean;
  }

  const api = { parseCSV, parseRosterCSV, validateRosterRows, parseContributionCSV };
  root.NOVA_CSV = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
