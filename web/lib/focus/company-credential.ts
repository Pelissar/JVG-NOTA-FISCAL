/** A identificação vem exclusivamente do vínculo autenticado obtido no servidor. */
export function companyCredential(companyId: string, read: (name: string) => string) {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(companyId)) return null;
  const key = "JVG_FOCUS_HOMOLOG_" + companyId.replace(/-/g, "").toUpperCase();
  const configured = read(key);
  if (configured) {
    try {
      const entry = JSON.parse(configured);
      if (!entry || typeof entry.token !== "string" || !entry.token.trim() ||
          typeof entry.cnpj !== "string" || !/^[A-Z0-9]{12}\d{2}$/.test(entry.cnpj)) return null;
      return { token: entry.token.trim(), cnpj: entry.cnpj };
    } catch { return null; }
  }
  if (companyId !== read("JVG_FOCUS_PILOT_COMPANY_ID")) return null;
  const token = read("JVG_FOCUS_HOMOLOGACAO_TOKEN");
  return token ? { token, cnpj: null } : null;
}
