export type StatusStyle = {
  chip: string;
  accent: string;
};

export const DEFAULT_STATUS_STYLE: StatusStyle = {
  chip: 'bg-stone-100 text-stone-600 border-stone-200',
  accent: '#a8a29e'
};

export const STATUS_STYLES: Record<string, StatusStyle> = {
  Pendiente: DEFAULT_STATUS_STYLE,
  'En proceso': {
    chip: 'bg-amber-50 text-amber-600 border-amber-200',
    accent: '#f59e0b'
  },
  Rechazado: {
    chip: 'bg-red-50 text-red-600 border-red-200',
    accent: '#dc2626'
  },
  Concluido: {
    chip: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    accent: '#059669'
  },
  Creación: {
    chip: 'bg-sky-50 text-sky-700 border-sky-200',
    accent: '#0284c7'
  },
  Documentos: {
    chip: 'bg-slate-100 text-slate-600 border-slate-200',
    accent: '#475569'
  }
};
