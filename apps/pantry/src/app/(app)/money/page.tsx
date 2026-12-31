import { entriesFromPlanRows, summarizeMoneyMonth } from "@avraverse/pantry";
import { getTranslate } from "@/i18n/server";
import { formatAmount } from "@/lib/currency";

// Scrubbed sample only — real spreadsheet data is imported on-device and
// labels are reduced to generic categories before anything is stored.
const SAMPLE = entriesFromPlanRows([
  { label: "Salary", months: { "2027-01": [3000, 3000] } },
  { label: "Rent", months: { "2027-01": [1000, 1000] } },
  { label: "Supermarket", months: { "2027-01": [485, 62.98] } },
  { label: "Card", months: { "2027-01": [110, 60] } },
  { label: "Account balance", months: { "2027-01": [null, 1251.61] } },
]);

export default async function MoneyPage() {
  const t = await getTranslate();
  const s = summarizeMoneyMonth(SAMPLE, "2027-01", 6298);
  const eur = (cents: number | null) =>
    cents == null ? "—" : formatAmount(Math.round(cents / 100), "EUR");
  const rows: Array<[string, string]> = [
    [t("Ingresos recibidos"), eur(s.incomePaidCents)],
    [t("Gastos planificados"), eur(s.expensePlanCents)],
    [t("Gastos pagados"), eur(s.expensePaidCents)],
    [t("Falta pagar"), eur(s.stillToPayCents)],
    [t("Saldo en cuenta"), eur(s.accountBalanceCents)],
    [t("Queda libre"), eur(s.freeCents)],
  ];
  return (
    <main className="pb-24">
      <h2 className="text-2xl font-extrabold">{t("Dinero de casa")}</h2>
      <p className="mt-1 text-sm opacity-70">
        {t("Entradas y salidas del hogar, sin nombres ni cuentas: solo categorías genéricas.")}
      </p>
      <section className="mt-4 grid grid-cols-2 gap-3">
        {rows.map(([label, value]) => (
          <div key={label} className="rounded-xl border p-3">
            <p className="text-xs opacity-70">{label}</p>
            <p className="text-lg font-bold">{value}</p>
          </div>
        ))}
      </section>
      <p className="mt-4 text-sm opacity-70">
        {t("Vista previa con datos de ejemplo. La importación real se revisa antes de guardar y no duplica al reimportar.")}
      </p>
    </main>
  );
}
