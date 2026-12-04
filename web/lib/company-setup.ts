export const regimes: Record<string, string> = {
  a_confirmar: "A confirmar com o contador", mei: "MEI (SIMEI)", simples_nacional: "Simples Nacional (CRT 1)",
  simples_excesso: "Simples Nacional com excesso de sublimite (CRT 2)",
  lucro_presumido: "Lucro Presumido", lucro_real: "Lucro Real", outro: "Outro enquadramento",
};

export const documentModels: Record<string, string> = {
  nfe: "NF-e • mercadorias", nfce: "NFC-e • varejo", nfse: "NFS-e • serviços",
  cte: "CT-e • transporte", mdfe: "MDF-e • manifesto de carga", outro: "Outro documento setorial",
};

export function supportsNfe(company: Record<string, unknown> | null) {
  return company?.tax_regime === "simples_nacional" &&
    Array.isArray(company.fiscal_documents) && company.fiscal_documents.includes("nfe");
}

export function validDocuments(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= Object.keys(documentModels).length &&
    value.every(code => typeof code === "string" && Object.hasOwn(documentModels, code)) &&
    new Set(value).size === value.length;
}

export function setupSteps(company: Record<string, unknown>) {
  const documents = Array.isArray(company.fiscal_documents) ? company.fiscal_documents : [];
  const steps: string[] = [];
  if (company.tax_regime === "a_confirmar") steps.push("Peça ao escritório o regime vigente e a data de início.");
  if (!documents.length) steps.push("Confirme com o contador quais documentos este estabelecimento utiliza.");
  if (documents.includes("nfe")) steps.push(supportsNfe(company)
    ? "NF-e de mercadorias em teste. Confira CFOP, tributação, série e credencial de homologação deste estabelecimento."
    : "NF-e solicitada. O emissor atual de teste utiliza o Simples Nacional com CRT 1. Este enquadramento precisa de integração fiscal específica.");
  if (documents.includes("nfce")) steps.push("NFC-e em planejamento. Confirme com a SEFAZ da UF o credenciamento do varejo e os requisitos do QR Code.");
  if (documents.includes("nfse")) steps.push("NFS-e em planejamento. Peça ao contador o município de emissão, o emissor aplicável e os códigos de serviço.");
  if (documents.includes("cte") || documents.includes("mdfe")) steps.push("Transporte em planejamento. Confirme os documentos necessários, modal, percurso e registros aplicáveis.");
  if (documents.includes("outro")) steps.push("Documento setorial em análise. Informe ao suporte o nome do modelo, a atividade e o órgão autorizador.");
  return steps;
}
