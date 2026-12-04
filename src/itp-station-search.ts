import { guides, mapSearchTerm } from './renewal-guides';

export function mountItpStationSearch(form: HTMLFormElement) {
  const city = form.querySelector<HTMLInputElement>('#itp-station-city');
  const query = form.querySelector<HTMLInputElement>('input[name="query"]');
  const fallback = document.getElementById('itp-nearby-link');
  const stationQuery = guides.ITP.mapQuery;
  if (!city || !query || !fallback || !stationQuery) return;

  form.addEventListener('submit', () => {
    query.value = mapSearchTerm(stationQuery, city.value, 'în apropiere');
  });
  form.hidden = false;
  fallback.hidden = true;
}
