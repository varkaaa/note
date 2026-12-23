export const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const fromKey = (s: string) => new Date(`${s}T00:00:00`);
export function addDays(d: Date, n: number) { const result = new Date(d); result.setDate(result.getDate()+n); return result; }
export function monday(d: Date) { return addDays(d, -((d.getDay()+6)%7)); }
export function minutes(s: string) { const [h,m] = s.split(':').map(Number); return h*60+m; }
export function timeString(m: number) { return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`; }
export const fmt = (d: Date, options: Intl.DateTimeFormatOptions) => d.toLocaleDateString('ru-RU', options);
