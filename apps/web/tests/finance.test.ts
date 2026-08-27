import assert from "node:assert/strict";
import { calculateInvoiceTotal, calculateOfferTotals, openAmount } from "../lib/domain/finance.ts";

const offer = calculateOfferTotals([
  { quantity: 2, unitCost: 250, unitPrice: 400 },
  { quantity: 1, unitCost: 200, unitPrice: 200 },
], 10, 21);
assert.equal(offer.subtotal, 1000);
assert.equal(offer.cost, 700);
assert.equal(offer.discount, 100);
assert.equal(offer.netSales, 900);
assert.equal(offer.vat, 189);
assert.equal(offer.total, 1089);
assert.equal(offer.margin, 200);
assert.ok(Math.abs(offer.marginPercent - 22.2222222222) < 0.0001);
assert.equal(calculateInvoiceTotal(1000, 21), 1210);
assert.equal(openAmount(1210, 210), 1000);
assert.equal(openAmount(100, 150), 0);
console.log("finance.test.ts: OK");
