// A transação de venda arredonda cada linha antes de somar os valores.
export function saleLineCents(quantity, price) {
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 999999 ||
      !Number.isFinite(price) || price < 0 || price > 999999999) return 0n;
  const thousandths = BigInt(Math.round(quantity * 1000));
  const unitCents = BigInt(Math.round(price * 100));
  return (thousandths * unitCents + 500n) / 1000n;
}

export function decimalAmount(cents) {
  return (cents / 100n).toString() + '.' + (cents % 100n).toString().padStart(2, '0');
}
