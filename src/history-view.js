const $ = (id) => document.getElementById(id);

export function initHistoryView() {
  const dialog = $("history-dialog");
  const codeInput = $("history-code");
  const status = $("history-status");
  const body = $("history-body");

  async function load() {
    const code = codeInput.value.trim();
    if (!code) { status.textContent = "Введите личный код."; codeInput.focus(); return; }
    status.textContent = "Загружаю журнал…";
    try {
      const configResponse = await fetch(new URL("data/collaboration-config.json", document.baseURI), { cache: "no-store" });
      const config = configResponse.ok ? await configResponse.json() : {};
      const api = /^https:\/\//u.test(config.collabApi ?? "") ? config.collabApi.replace(/\/$/u, "") : "";
      if (!api) throw new Error("Журнал недоступен.");
      const response = await fetch(`${api}/v1/history`, { headers: { Authorization: `Bearer ${code}` }, cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Ошибка ${response.status}`);
      body.replaceChildren();
      for (const entry of data.entries ?? []) {
        const row = document.createElement("tr");
        const kind = { glossary: "Словарь", gmt: "GMT", rules: "Языковые правила" }[entry.kind] ?? entry.kind;
        const change = entry.count ? `${entry.action}: ${entry.count} правок` :
          [entry.before, entry.after].filter(Boolean).join(" → ") || entry.action;
        for (const value of [new Date(entry.changedAt).toLocaleString("ru-RU"), entry.actor, kind, entry.subject, change]) {
          const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
        }
        body.append(row);
      }
      status.textContent = `Показано ${data.entries?.length ?? 0} изменений.`;
    } catch (error) { status.textContent = error.message; }
  }

  $("history-open").addEventListener("click", () => {
    try { codeInput.value = localStorage.getItem("checkform-member-code-v1") ?? ""; } catch { codeInput.value = ""; }
    dialog.showModal();
    if (codeInput.value) void load(); else codeInput.focus();
  });
  $("history-refresh").addEventListener("click", () => void load());
  $("history-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
}
