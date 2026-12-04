type Movement = {
  id: string;
  product_id: string;
  quantity_delta: number;
  created_at: string;
  reason: string | null;
};

export async function readInventory(read: (query: string) => Promise<Movement[]>) {
  const quantities = new Map<string, number>();
  const movements: Movement[] = [];
  let cursor = "";
  for (;;) {
    const page = await read("select=id,product_id,quantity_delta,reason,created_at&order=created_at.desc,id.desc&limit=1000" + cursor);
    if (!page.length) break;
    for (const movement of page) {
      const quantity = Math.round(Number(movement.quantity_delta) * 10000);
      quantities.set(movement.product_id, (quantities.get(movement.product_id) ?? 0) + quantity);
      if (movements.length < 10000) movements.push(movement);
    }
    const last = page[page.length - 1];
    const at = encodeURIComponent(last.created_at);
    cursor = `&or=(created_at.lt.${at},and(created_at.eq.${at},id.lt.${encodeURIComponent(last.id)}))`;
  }
  return { movements, quantities };
}
