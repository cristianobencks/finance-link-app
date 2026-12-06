import { accountCurrency, canChangeAccountCurrency, canRecordAccount } from "./finance";
import * as s from "./sheets.server";

export const RECORD_ACCOUNT_ERROR = "Escolha uma conta EUR ativa. As outras moedas servem apenas para identificação nesta fase.";
export const CHANGE_CURRENCY_ERROR = "Esta conta já tem movimentações. Crie uma conta separada na moeda pretendida; mudar a moeda não converte valores.";

/** Recheck the sheet on every write, including old Telegram drafts. */
export async function assertEuroAccounts(sid: string, ids: string[]) {
  const table = await s.readTable(sid, "Accounts");
  for (const id of ids) {
    const account = table.rows.find((r) => r.obj.AccountId === id)?.obj;
    if (!canRecordAccount(account)) throw new s.SheetsError(RECORD_ACCOUNT_ERROR, 400);
  }
}

export async function assertCurrencyChange(sid: string, id: string, currency: string) {
  const accounts = await s.readTable(sid, "Accounts");
  const account = accounts.rows.find((r) => r.obj.AccountId === id)?.obj;
  if (!account || accountCurrency(account) === currency) return;
  const transactions = await s.readTable(sid, "Transactions");
  if (!canChangeAccountCurrency(account, currency, transactions.rows.map((r) => ({ AccountId: r.obj.AccountId ?? "" })))) {
    throw new s.SheetsError(CHANGE_CURRENCY_ERROR, 409);
  }
}