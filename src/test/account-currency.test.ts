import { beforeEach, describe, expect, it, vi } from "vitest";
import { accountBalance, accountCurrency, budgetSpent, canChangeAccountCurrency, canRecordAccount, euroFinanceData, monthSummary } from "@/lib/finance";
import { demo, demoData, endDemo } from "@/lib/demo";
import { assertCurrencyChange, assertEuroAccounts } from "@/lib/account-currency.server";
import * as sheets from "@/lib/sheets.server";

vi.mock("@/lib/sheets.server", () => ({ readTable: vi.fn(), SheetsError: class extends Error {} }));
beforeEach(() => { vi.clearAllMocks(); endDemo(); });

describe("metadata-only account currencies", () => {
  it("defaults legacy blank codes to EUR and rejects missing/inactive/foreign accounts for recording", () => {
    expect(accountCurrency({ Currency: "" })).toBe("EUR");
    expect(canRecordAccount({ Currency: "", Active: "TRUE" })).toBe(true);
    expect(canRecordAccount({ Currency: "EUR", Active: false })).toBe(false);
    expect(canRecordAccount({ Currency: "BRL", Active: true })).toBe(false);
    expect(canRecordAccount()).toBe(false);
  });
  it("never combines BRL balances, settled amounts or pending amounts with EUR totals or budgets", () => {
    const d = demoData();
    const euro = d.accounts[0]!;
    const foreign = { ...euro, AccountId: "nubank", Currency: "BRL", OpeningBalance: 10000 };
    const expense = { ...d.transactions.find((t) => t.Type === "Despesa")!, Amount: 50, TransactionDate: "2026-12-06", AccountId: euro.AccountId };
    const data = { ...d, accounts: [euro, foreign], transactions: [expense,
      { ...expense, AccountId: "nubank", Amount: 900, Status: "Pago" as const },
      { ...expense, AccountId: "nubank", Amount: 600, Status: "Pendente" as const },
      { ...expense, AccountId: "unknown", Amount: 700 }] };
    const scoped = euroFinanceData(data);
    expect(scoped.accounts).toEqual([euro]);
    expect(scoped.transactions).toEqual([expense]);
    expect(monthSummary(scoped.transactions, "2026-12")).toMatchObject({ expense: 50, pendingExpense: 0, result: -50 });
    expect(scoped.accounts.reduce((sum, a) => sum + accountBalance(a, scoped.transactions), 0)).toBe(euro.OpeningBalance - 50);
    expect(budgetSpent({ ...d.budgets[0]!, YearMonth: "2026-12", CategoryId: expense.CategoryId }, scoped.transactions)).toBe(50);
    expect(scoped.hasOtherCurrencies).toBe(true);
    expect(data.transactions).toHaveLength(4);
  });
  it("allows currency change only before the account has movements, without blocking ordinary edits", () => {
    const acc = { AccountId: "revolut", Currency: "EUR" };
    expect(canChangeAccountCurrency(acc, "BRL", [])).toBe(true);
    expect(canChangeAccountCurrency(acc, "BRL", [{ AccountId: "revolut" }])).toBe(false);
    expect(canChangeAccountCurrency(acc, "EUR", [{ AccountId: "revolut" }])).toBe(true);
  });
  it("rechecks both transfer accounts on the server", async () => {
    vi.mocked(sheets.readTable).mockResolvedValue({ rows: [{ obj: { AccountId: "eur", Currency: "EUR", Active: "TRUE" } }, { obj: { AccountId: "brl", Currency: "BRL", Active: "TRUE" } }] } as never);
    await expect(assertEuroAccounts("sheet", ["eur"])).resolves.toBeUndefined();
    await expect(assertEuroAccounts("sheet", ["eur", "brl"])).rejects.toThrow("Escolha uma conta EUR ativa");
    await expect(assertEuroAccounts("sheet", ["brl", "eur"])).rejects.toThrow("Escolha uma conta EUR ativa");
    await expect(assertEuroAccounts("sheet", ["missing"])).rejects.toThrow("Escolha uma conta EUR ativa");
  });
  it("rejects server currency changes when transactions already exist", async () => {
    vi.mocked(sheets.readTable).mockResolvedValueOnce({ rows: [{ obj: { AccountId: "eur", Currency: "EUR" } }] } as never)
      .mockResolvedValueOnce({ rows: [{ obj: { AccountId: "eur" } }] } as never);
    await expect(assertCurrencyChange("sheet", "eur", "BRL")).rejects.toThrow("Esta conta já tem movimentações");
  });
  it("applies the same rules to demonstration saves", async () => {
    const d = demoData();
    const acc = d.accounts[0]!;
    expect((await demo.saveAccount({ data: { ...acc, Currency: "BRL" } })).ok).toBe(false);
    const foreign = { ...acc, AccountId: "demo-brl", Currency: "BRL" };
    expect((await demo.saveAccount({ data: foreign })).ok).toBe(true);
    expect((await demo.saveTransaction({ data: { ...d.transactions[0], AccountId: "demo-brl" } })).ok).toBe(false);
    expect((await demo.saveTransfer({ data: { FromAccountId: acc.AccountId, ToAccountId: "demo-brl" } })).ok).toBe(false);
    expect(demoData().accounts.find((a) => a.AccountId === "demo-brl")?.Currency).toBe("BRL");
  });
});