// Somente exceções de negócio da transação de venda indicam uma recusa confirmada.
export function saleRejection(error: unknown): string | undefined {
  if (!error || typeof error !== "object" || !("code" in error) || error.code !== "P0001" ||
      !("message" in error) || typeof error.message !== "string") return;

  if (error.message.startsWith("Estoque insuficiente para ")) {
    const product = error.message.slice("Estoque insuficiente para ".length).slice(0, 160);
    return `Estoque insuficiente para ${product}. Revise a quantidade.`;
  }
  switch (error.message) {
    case "Cliente indisponivel": return "O cliente está indisponível. Selecione outro cliente.";
    case "Produto indisponivel": return "Um produto está indisponível. Revise os itens da venda.";
    case "Servico indisponivel": return "Um serviço está indisponível. Revise os itens da venda.";
    case "Quantidade ou preco invalido": return "Revise as quantidades e os preços informados.";
    default: return undefined;
  }
}
