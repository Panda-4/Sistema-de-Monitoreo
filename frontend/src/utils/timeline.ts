import { HistoryItem, TimelineEvent } from '../types';

export const mapHistoryToEvents = (records: HistoryItem[]): TimelineEvent[] =>
  records.map((item) => ({
    id: `h-${item.id}`,
    title: item.etapa,
    badge: item.status_tag || item.etapa,
    timestamp: item.fecha,
    user: item.user_name,
    description: item.descripcion
  }));
