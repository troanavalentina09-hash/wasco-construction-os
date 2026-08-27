export type FinancialLine = { quantity: number; unitCost: number; unitPrice: number };

export function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateOfferTotals(lines: FinancialLine[], discountPercent = 0, vatPercent = 0) {
  const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
  const cost = lines.reduce((sum, line) => sum + line.quantity * line.unitCost, 0);
  const discount = subtotal * (discountPercent / 100);
  const netSales = subtotal - discount;
  const vat = netSales * (vatPercent / 100);
  const total = netSales + vat;
  const margin = netSales - cost;
  const marginPercent = netSales > 0 ? (margin / netSales) * 100 : 0;
  return {
    subtotal: roundMoney(subtotal),
    cost: roundMoney(cost),
    discount: roundMoney(discount),
    netSales: roundMoney(netSales),
    vat: roundMoney(vat),
    total: roundMoney(total),
    margin: roundMoney(margin),
    marginPercent,
  };
}

export function calculateInvoiceTotal(subtotal: number, vatRate: number) {
  return roundMoney(subtotal * (1 + vatRate / 100));
}

export function openAmount(total: number, paidAmount: number) {
  return roundMoney(Math.max(0, total - paidAmount));
}
