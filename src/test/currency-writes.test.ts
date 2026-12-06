import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveAccount, saveTransaction, saveTransfer } from "@/lib/finance.functions";
import { demoData } from "@/lib/demo";
import * as sheets from "@/lib/sheets.server";

// Exercise the authenticated handlers with a caller context and mocked Sheets, never real financial writes.
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let parse = (data: unknown): unknown => data;
  const builder = {
    middleware: () => builder,
    inputValidator: (validator: (data: unknown) => unknown) => { parse = validator; return builder; },
    handler: (fn: (args: { data: unknown; context: { userId: string; claims: { email: string } } }) => Promise<unknown>) =>
      async (args: { data: unknown }) => fn({ data: parse(args.data), context: { userId: "currency-test-user", claims: { email: "test@example.com" } } }),
  };
  return builder;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/calendar.server", () => ({ syncExpenseEvent: vi.fn() }));
vi.mock("@/lib/sheets.server", () => ({
  masterSpreadsheetId: () => "test-sheet", readTable: vi.fn(), upsert: vi.fn(),
  SheetsError: class extends Error { constructor(message: string, public status: number) { super(message); } },
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(sheets.readTable).mockImplementation(async (_sid, tab) => {
    if (tab === "Settings") return { rows: [{ obj: { SettingKey: "OwnerUserId", SettingValue: "currency-test-user" } }] } as never;
    if (tab === "Accounts") return { rows: [
      { obj: { AccountId: "acc-eur", Currency: "EUR", Active: "TRUE" } },
      { obj: { AccountId: "acc-brl", Currency: "BRL", Active: "TRUE" } },
    ] } as never;
    return { rows: [] } as never;
  });
});

describe("currency restrictions in web write handlers", () => {
  it("refuses a BRL expense before writing to Sheets", async () => {
    const transaction = { ...demoData().transactions[0]!, Type: "Despesa" as const, Status: "Pago" as const, AccountId: "acc-brl", confirmedDuplicateIds: [] };
    const result = await saveTransaction({ data: transaction });
    expect(result).toMatchObject({ ok: false, code: 400 });
    expect(sheets.upsert).not.toHaveBeenCalled();
  });
  it("continues saving eligible EUR expenses normally", async () => {
    const transaction = { ...demoData().transactions[0]!, Type: "Despesa" as const, Status: "Pago" as const, AccountId: "acc-eur", confirmedDuplicateIds: [] };
    expect(await saveTransaction({ data: transaction })).toMatchObject({ ok: true });
    expect(sheets.upsert).toHaveBeenCalledWith("test-sheet", "Transactions", expect.objectContaining({ AccountId: "acc-eur", Type: "Despesa", Amount: transaction.Amount }), undefined);
  });
  it("validates both transfer legs before either can be written", async () => {
    const transfer = { TransferGroupId: "tr-test-1", FromAccountId: "acc-eur", ToAccountId: "acc-brl", Amount: 50, TransactionDate: "2026-12-06", Description: "Transferência", Status: "Efetuada" as const, Notes: "" };
    expect(await saveTransfer({ data: transfer })).toMatchObject({ ok: false, code: 400 });
    expect(await saveTransfer({ data: { ...transfer, FromAccountId: "acc-brl", ToAccountId: "acc-eur" } })).toMatchObject({ ok: false, code: 400 });
    expect(sheets.upsert).not.toHaveBeenCalled();
  });
  it("persists a new BRL account as metadata", async () => {
    const account = { ...demoData().accounts[0]!, AccountId: "new-brl", AccountType: "Conta bancária" as const, Currency: "BRL" as const };
    expect(await saveAccount({ data: account })).toMatchObject({ ok: true });
    expect(sheets.upsert).toHaveBeenCalledWith("test-sheet", "Accounts", expect.objectContaining({ AccountId: "new-brl", Currency: "BRL" }));
  });
  it("refuses to reinterpret existing EUR transactions as BRL", async () => {
    vi.mocked(sheets.readTable).mockImplementation(async (_sid, tab) => {
      if (tab === "Settings") return { rows: [{ obj: { SettingKey: "OwnerUserId", SettingValue: "currency-test-user" } }] } as never;
      return (tab === "Accounts" ? { rows: [{ obj: { AccountId: "acc-eur", Currency: "EUR", Active: "TRUE" } }] }
        : { rows: [{ obj: { AccountId: "acc-eur" } }] }) as never;
    });
    const account = { ...demoData().accounts[0]!, AccountId: "acc-eur", AccountType: "Conta bancária" as const, Currency: "BRL" as const };
    expect(await saveAccount({ data: account })).toMatchObject({ ok: false, code: 409 });
    expect(sheets.upsert).not.toHaveBeenCalled();
  });
});