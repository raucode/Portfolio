const LOCALES = { es: "es-ES", pt: "pt-BR", en: "en-US" };

// "2025-07" -> "jul. 2025" / "Jul 2025". Anything else is shown as written,
// so a value still waiting to be filled in stays visible instead of vanishing.
function formatMonth(value, language) {
  const match = /^(\d{4})-(\d{2})$/.exec(value || "");
  if (!match) return value || "";
  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  return new Intl.DateTimeFormat(LOCALES[language] || LOCALES.es, { month: "short", year: "numeric" }).format(date);
}

export function formatPeriod(period, language, presentLabel = "Present") {
  if (!period) return "";
  if (typeof period === "string") return period;
  const start = formatMonth(period.start, language);
  const end = period.current ? presentLabel : formatMonth(period.end, language);
  return [start, end].filter(Boolean).join(" – ");
}
