(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.NOVA_NEXT_PUBLIC_DOSSIER_CLIENT = api;
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  function createClient({ dataClient, dossierModel, rosterProvider }) {
    if (!dataClient || !dataClient.public ||
        typeof dataClient.public.getMemberDossier !== "function") {
      throw new Error("Бракує публічного клієнта досьє NOVA NEXT.");
    }
    if (!dossierModel || typeof dossierModel.normalizePublicMemberDossier !== "function") {
      throw new Error("Бракує моделі публічного досьє NOVA NEXT.");
    }
    if (!rosterProvider || typeof rosterProvider.getMemberCode !== "function") {
      throw new Error("Бракує постачальника постійних кодів учасників.");
    }

    const pending = new Map();

    async function getByMemberCode(memberCode) {
      const code = String(memberCode || "").trim();
      if (!code) throw new Error("Не вказано постійний код учасника.");
      if (!pending.has(code)) {
        const promise = dataClient.public.getMemberDossier(code)
          .then((result) => dossierModel.normalizePublicMemberDossier(result))
          .catch((error) => {
            pending.delete(code);
            throw error;
          });
        pending.set(code, promise);
      }
      return await pending.get(code);
    }

    async function getByCurrentNickname(nickname) {
      const nick = String(nickname || "").trim();
      if (!nick) throw new Error("Не вказано поточний нікнейм.");
      const code = await rosterProvider.getMemberCode(nick);
      if (!code) {
        throw new Error("Учасника з поточним ніком «" + nick + "» не знайдено в публічному складі.");
      }
      const dossier = await getByMemberCode(code);
      if (dossier.member.nickname !== nick) {
        throw new Error("Нікнейм змінився під час завантаження досьє. Оновіть список учасників.");
      }
      return dossier;
    }

    function clear(memberCode) {
      if (memberCode) pending.delete(String(memberCode).trim());
      else pending.clear();
    }

    return Object.freeze({ getByMemberCode, getByCurrentNickname, clear });
  }


  if (root && root.NOVA_NEXT_DATA && root.NOVA_NEXT_MEMBER_DOSSIER && root.NOVA_NEXT_ROSTER_ADAPTER) {
    try {
      const config = root.NOVA_NEXT_PUBLIC_CONFIG || {};
      const provider = root.NOVA_NEXT_ROSTER_ADAPTER.createProvider({
        ...config,
        mode: config.dossierMode || "legacy"
      }, root.NOVA_NEXT_DATA);
      root.NOVA_NEXT_PUBLIC_DOSSIER_PROVIDER = provider;
      root.NOVA_NEXT_PUBLIC_DOSSIERS = api.createClient({
        dataClient: root.NOVA_NEXT_DATA,
        dossierModel: root.NOVA_NEXT_MEMBER_DOSSIER,
        rosterProvider: provider
      });
      root.NOVA_NEXT_PUBLIC_DOSSIER_ERROR = null;
    } catch (error) {
      root.NOVA_NEXT_PUBLIC_DOSSIER_ERROR = String(error && error.message || error);
      if (root.console && typeof root.console.error === "function") {
        root.console.error("NOVA NEXT dossier bootstrap:", error);
      }
    }
  }

  return Object.freeze({ createClient });
});
