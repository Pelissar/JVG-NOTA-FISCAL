export async function fiscalRequest(path, options) {
  let response;
  try {
    response = await fetch(path, {
      credentials: 'same-origin', cache: 'no-store', ...options, signal: AbortSignal.timeout(15000),
    });
    if (response.status === 401) window.location.replace('/login');
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error || 'O servidor recusou a solicitação.');
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
    return data;
  } catch (cause) {
    const message = cause.name === 'TimeoutError' ? 'O servidor demorou a responder.' :
      response && !response.ok && cause.message && !(cause instanceof SyntaxError) ? cause.message :
        'Não foi possível obter uma resposta válida do servidor.';
    const error = new Error(message, { cause });
    error.status = response?.status;
    throw error;
  }
}
