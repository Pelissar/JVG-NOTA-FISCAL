const providerStatuses = {
  autorizado: "authorized",
  processando_autorizacao: "processing",
  erro_autorizacao: "rejected",
  cancelado: "cancelled",
  denegado: "denied",
} as const;

export function focusStatus(httpStatus: number, status: unknown, isSubmission: boolean) {
  if (httpStatus >= 200 && httpStatus < 300 && typeof status === "string" && Object.hasOwn(providerStatuses, status)) {
    return providerStatuses[status as keyof typeof providerStatuses];
  }
  // Uma rejeição de validação no envio é definitiva para aquela tentativa.
  if (isSubmission && (httpStatus === 400 || httpStatus === 422)) return "rejected";
  return null;
}

export function confirmedCancellation(httpStatus: number, status: unknown) {
  return httpStatus >= 200 && httpStatus < 300 && status === "cancelado";
}
