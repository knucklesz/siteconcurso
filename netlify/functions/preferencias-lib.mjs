export const padrao = {modo:"fixo", horarios:[8,18], inicio:5, fim:22, intervalo:1, ativa:true};
export function validar(p) {
  const hora = h => Number.isInteger(h) && h >= 5 && h <= 22;
  if (!p || typeof p.ativa !== "boolean" || !["fixo","intervalo"].includes(p.modo) || !Array.isArray(p.horarios) || p.horarios.length < 1 || p.horarios.length > 3 || !p.horarios.every(hora) || new Set(p.horarios).size !== p.horarios.length || !hora(p.inicio) || !hora(p.fim) || p.inicio > p.fim || ![1,2].includes(p.intervalo)) throw new Error("Preferências inválidas.");
  return {modo:p.modo, horarios:[...p.horarios].sort((a,b)=>a-b), inicio:p.inicio, fim:p.fim, intervalo:p.intervalo, ativa:p.ativa};
}
export function slot(data) {
  const partes = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",hourCycle:"h23"}).formatToParts(data).map(x=>[x.type,x.value]));
  return `${partes.year}-${partes.month}-${partes.day}T${partes.hour}`;
}
export function devido(p, agora, ultimo) {
  p = p ?? padrao;
  const atual = slot(agora), h = Number(atual.slice(-2));
  return p.ativa && (!ultimo || slot(new Date(ultimo)) !== atual) && (p.modo === "fixo" ? p.horarios.includes(h) : h >= p.inicio && h <= p.fim && (h-p.inicio)%p.intervalo===0);
}
