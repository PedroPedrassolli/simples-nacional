export function descricao(id: string, dica: unknown, erro: unknown) {
  const ids = [dica ? `${id}-dica` : "", erro ? `${id}-erro` : ""].filter(Boolean);
  return ids.join(" ") || undefined;
}
