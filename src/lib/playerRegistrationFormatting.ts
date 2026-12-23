export function capitalisePlayerName(value: string): string {
  return value.replace(/(^|\s|[-'])\p{L}/gu, letter => letter.toUpperCase());
}

export function formatBirthDate(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join("/");
}

export function birthDateOptions(value: string): string[] {
  const parts = /^(\d{2})\/(\d{2})\/(\d{2}|\d{4})$/.exec(value);
  if (!parts) return [];

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
  const earliest = `${now.getFullYear()-120}${today.slice(4)}`;

  let year = Number(parts[3]);

  if (parts[3].length === 2) {
    year += Math.floor(now.getFullYear()/100)*100;

    if (`${year}-${parts[2]}-${parts[1]}` > today) {
      year -= 100;
    }
  }

  const iso = `${year}-${parts[2]}-${parts[1]}`;
  const date = new Date(iso + "T00:00:00Z");

  if (
    iso < earliest ||
    iso > today ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0,10) !== iso
  ) return [];

  return [iso];
}
