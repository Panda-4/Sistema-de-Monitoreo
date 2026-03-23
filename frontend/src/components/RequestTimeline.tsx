import React from 'react';
import { TimelineEvent } from '../types';
import { StatusStyle } from '../constants/statusStyles';

interface RequestTimelineProps {
  events: TimelineEvent[];
  loading: boolean;
  statusStyles: Record<string, StatusStyle>;
  fallbackStyle: StatusStyle;
}

const formatDateTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible';
  return date.toLocaleString('es-MX', {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
};

const RequestTimeline: React.FC<RequestTimelineProps> = ({
  events,
  loading,
  statusStyles,
  fallbackStyle
}) => {
  if (loading) {
    return (
      <div className="py-8 text-center text-stone-500">
        <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-stone-200 border-t-[#691c32]" />
        Cargando historial...
      </div>
    );
  }

  if (!events.length) {
    return (
      <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50 px-6 py-10 text-center text-stone-400">
        Sin registros de auditoría para esta solicitud.
      </div>
    );
  }

  const orderedEvents = [...events].sort((a, b) =>
    new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  const firstEntry = orderedEvents[0];
  const lastEntry = orderedEvents[orderedEvents.length - 1];

  const resolveStyle = (status: string) => statusStyles[status] ?? fallbackStyle;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
          <p className="text-xs font-bold uppercase tracking-widest text-stone-400">
            Inicio del trámite
          </p>
          <p className="mt-1 text-sm font-medium text-stone-700">
            {firstEntry ? formatDateTime(firstEntry.timestamp) : '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-widest text-stone-400">
            Último movimiento
          </p>
          <p className="mt-1 text-sm font-semibold text-stone-800">
            {lastEntry?.title ?? '—'}
          </p>
          <p className="text-xs text-stone-500">
            {lastEntry ? formatDateTime(lastEntry.timestamp) : '—'}
          </p>
        </div>
      </div>

      <div className="relative space-y-6 pl-8 before:absolute before:left-[11px] before:top-0 before:bottom-0 before:w-0.5 before:bg-stone-100">
        {orderedEvents.map((item, idx) => {
          const style = resolveStyle(item.badge);
          const isLast = idx === orderedEvents.length - 1;

          return (
            <div key={item.id} className="relative">
              <div
                className="absolute -left-1 top-1 h-5 w-5 rounded-full border-4 border-white shadow-sm"
                style={{ backgroundColor: style.accent }}
              />
              <div className="rounded-2xl border border-stone-100 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-stone-800">{item.title}</p>
                  <span className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide border rounded-full ${style.chip}`}>
                    {item.badge}
                  </span>
                </div>
                {item.user && (
                  <p className="text-xs text-stone-500 mt-1">{item.user}</p>
                )}
                {item.description && (
                  <p className="mt-2 text-sm text-stone-600">{item.description}</p>
                )}
                <p className="mt-2 text-xs text-stone-500">
                  {formatDateTime(item.timestamp)}
                </p>
                {isLast && (
                  <div className="mt-3 inline-flex items-center rounded-full bg-[#691c32]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#691c32]">
                    Estado actual
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default RequestTimeline;
