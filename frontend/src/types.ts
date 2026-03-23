export type Role = 'UsuarioG' | 'AreaA' | 'Administrador';

export interface User {
  id: number;
  username: string;
  role: Role;
  name: string;
}

export interface RequestItem {
  id: number;
  dependencia: string;
  tipo_solicitud: string;
  opinion_estado?: string;
  capitulos?: string[] | null;
  es_vehiculos?: number;
  dictamen_autorizado?: number;
  numero_dictamen?: string;
  dictamen_tecnico_estado?: string;
  dictamen_status?: string;
  monto_presupuestado?: number;
  monto_estudio?: number;
  solicitud_dictamen?: string;
  numero_solicitud_origen?: string;
  numero_referencia?: string;
  fecha_recepcion_dgrm?: string;
  fecha_recepcion_dictaminacion?: string;
  postflow_observaciones?: string;
  fecha_solicitud: string;
  monto: number;
  estatus: string;
  observaciones?: string;
  created_by: number;
  user_name: string;
  created_at: string;
  docs_validated?: number;
  budget_validated?: number;
  signature_validated?: number;
}

export interface HistoryItem {
  id: number;
  request_id: number;
  etapa: string;
  fecha: string;
  descripcion?: string;
  user_id?: number;
  user_name?: string;
  status_tag?: string;
}

export interface DocumentItem {
  id: number;
  request_id: number;
  nombre: string;
  tipo: string;
  url?: string;
  uploaded_by?: number;
  uploaded_by_name?: string;
  created_at: string;
}

export interface TimelineEvent {
  id: string | number;
  title: string;
  badge: string;
  timestamp: string;
  user?: string;
  description?: string;
}
