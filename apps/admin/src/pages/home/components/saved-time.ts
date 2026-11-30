export function savedTime(item: {
  lastSavedDate?: string;
  createdDate?: string;
}): number {
  const date = item.lastSavedDate ?? item.createdDate;
  return date ? new Date(date).getTime() : 0;
}
