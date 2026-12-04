const saleIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validSaleItem(item) {
  return Number.isFinite(item.quantity) && item.quantity > 0 && item.quantity <= 999999 &&
    Number(item.quantity.toFixed(3)) === item.quantity &&
    Number.isFinite(item.unitPrice) && item.unitPrice >= 0 && item.unitPrice <= 999999999 &&
    Number(item.unitPrice.toFixed(2)) === item.unitPrice;
}

export async function submitSale(payload, send = fetch) {
  try {
    const response = await send('/api/sales', {
      method: 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload), signal: AbortSignal.timeout(25000),
    });
    if (response.status === 401) return { state: 'signed-out' };
    const data = await response.json();
    if (response.status === 201 && data?.ok === true && typeof data.saleId === 'string' && saleIdPattern.test(data.saleId)) {
      return { state: 'confirmed', saleId: data.saleId };
    }
    if ([400, 422].includes(response.status) && data?.outcome === 'not_recorded' && typeof data.error === 'string') {
      return { state: 'editing', message: data.error };
    }
    if (response.status === 403) return { state: 'unavailable', message: data?.error || 'Sem permissão para confirmar esta venda.' };
  } catch {
    // O banco pode ter confirmado a venda antes da interrupção.
  }
  return { state: 'uncertain', message: 'A confirmação não chegou. Confira os itens e o cliente no histórico antes de recarregar a página para iniciar outra venda.' };
}
