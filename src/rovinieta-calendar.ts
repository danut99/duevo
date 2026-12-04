import { calendarFile, dateOnly, saveFile } from './reminder-utils';

const romanianDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit',
});
const dayCount = new Intl.NumberFormat('ro-RO', { style: 'unit', unit: 'day', unitDisplay: 'long' });

export function mountRovinietaCalendar(form: HTMLFormElement) {
  const expiry = form.querySelector<HTMLInputElement>('#rovinieta-expiry');
  const result = form.querySelector<HTMLOutputElement>('output');
  const download = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (!expiry || !result || !download) return;

  const id = 'rovinieta-' + crypto.randomUUID();

  const update = () => {
    const date = expiry.value;
    const today = romanianDate.format(new Date());
    const days = dateOnly(date)
      ? (Date.parse(date) - Date.parse(today)) / 86_400_000
      : null;
    download.disabled = days === null || days < 0;
    if (days === null) {
      result.value = '';
    } else if (days < 0) {
      result.value = 'Data introdusă a trecut. Verifică valabilitatea pe TollRo.';
    } else if (days === 0) {
      result.value = 'Astăzi este ultima zi din perioada introdusă.';
    } else {
      result.value = `Ultima zi din perioada introdusă este peste ${dayCount.format(days)}.`;
    }
    return days;
  };

  expiry.addEventListener('input', update);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const days = update();
    if (days === null || days < 0) return;
    const lead = days >= 7 ? 7 : days >= 1 ? 1 : 0;
    const calendar = calendarFile([{ id: `${id}-${expiry.value}`, name: 'Rovinietă', expires: expiry.value, days: lead }]);
    saveFile(calendar, 'expirare-rovinieta.ics', 'text/calendar;charset=utf-8');
  });
  update();
  form.hidden = false;
}
