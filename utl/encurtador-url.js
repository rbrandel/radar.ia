(() => {
  "use strict";

  async function shortenWithProvider(domain, url, alias) {
    const endpoint = new URL(`https://${domain}/create.php`);
    endpoint.search = new URLSearchParams({ format: "json", url });
    if (alias) endpoint.searchParams.set("shorturl", alias);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(endpoint, {
        credentials: "omit",
        redirect: "error",
        signal: controller.signal
      });
      const data = await response.json();
      if (response.ok && typeof data?.shorturl === "string") {
        const shortened = new URL(data.shorturl);
        if (shortened.origin === endpoint.origin && !shortened.username && !shortened.password &&
            !shortened.search && !shortened.hash && /^\/[A-Za-z0-9_]{1,30}$/.test(shortened.pathname)) {
          return shortened.href;
        }
      }
      if (data?.errorcode === 2 && alias) throw new Error(`O apelido "${alias}" já está em uso. Tente outro.`);
      if (data?.errorcode === 3) throw new Error("Limite temporário atingido. Aguarde alguns segundos.");
      throw new Error(data?.errormessage || "Resposta inesperada do encurtador.");
    } finally {
      clearTimeout(timeout);
    }
  }

  window.encurtadorRadar = async (url, provider = "isgd", alias = "") => {
    if (provider === "vgd") return shortenWithProvider("v.gd", url, alias);
    try {
      return await shortenWithProvider("is.gd", url, alias);
    } catch (error) {
      if (alias) throw error;
      return shortenWithProvider("v.gd", url, "");
    }
  };
})();
