import { describe, expect, it } from "vitest";
import { movePaymentMethod, paymentMethods } from "@/lib/schema";
import { demo, demoData, endDemo } from "@/lib/demo";

describe("payment method ordering", () => {
  it("can put Multibanco first and persists the exact order through Settings", () => {
    const original = ["Cartão", "MB Way", "Multibanco"];
    const moved = movePaymentMethod(movePaymentMethod(original, 2, -1), 1, -1);
    expect(paymentMethods({ PaymentMethods: moved.join("\n") })).toEqual(["Multibanco", "Cartão", "MB Way"]);
    expect(original).toEqual(["Cartão", "MB Way", "Multibanco"]);
  });
  it("moves down and leaves the list unchanged at either boundary", () => {
    const list = ["Multibanco", "Cartão"];
    expect(movePaymentMethod(list, 0, 1)).toEqual(["Cartão", "Multibanco"]);
    expect(movePaymentMethod(list, 0, -1)).toEqual(list);
    expect(movePaymentMethod(list, 1, 1)).toEqual(list);
  });
  it("preserves an explicitly empty list", () => {
    expect(paymentMethods({ PaymentMethods: "" })).toEqual([]);
  });
  it("saving reordered methods leaves existing transaction selections intact", async () => {
    endDemo();
    const before = demoData();
    const selected = before.transactions[0]!;
    const next = movePaymentMethod([selected.PaymentMethod, "Multibanco"], 1, -1);
    await demo.saveSetting({ data: { SettingKey: "PaymentMethods", SettingValue: next.join("\n") } });
    const after = demoData();
    expect(paymentMethods(after.settings)[0]).toBe("Multibanco");
    expect(after.transactions.find((t) => t.TransactionId === selected.TransactionId)?.PaymentMethod).toBe(selected.PaymentMethod);
    endDemo();
  });
});