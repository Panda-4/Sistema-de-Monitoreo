import Database from "better-sqlite3";
import { User, RequestItem, HistoryItem, DocumentItem } from "../src/types.ts";

export const REQUEST_TYPES = ["Opinión Técnica", "Dictamen Previo", "Dictamen Técnico"] as const;
export const OPINION_ESTADOS = [
  "En Opinión Técnica de Subdirección de Fianzas y Seguros",
  "En proceso de elaboración",
  "En Firma de Dirección General",
  "En autorización de la OM"
] as const;
export const CAPITULOS_DICTAMEN = [
  "1000 Servicios Personales",
  "2000 Materiales y Suministros",
  "3000 Servicios Generales",
  "4000 Transferencias asignaciones subsidios y otras ayudas",
  "5000 Bienes muebles inmuebles e intangibles",
  "6000 Inversión Pública",
  "7000 Inversiones Financieras y Otras Provisiones",
  "8000 Participaciones y Aportaciones"
] as const;
export const DICTAMEN_TECNICO_ESTADOS = [
  "En proceso de elaboración",
  "En Firma de Dirección General",
  "En autorización de la OM"
] as const;
export const DICTAMEN_STATUS = [
  "En proceso de elaboración",
  "En Firma de Dirección General"
] as const;
const REQUEST_TYPE_SET = new Set(REQUEST_TYPES);
const DEFAULT_REQUEST_TYPE = REQUEST_TYPES[0];
const OPINION_ESTADOS_SET = new Set(OPINION_ESTADOS);
const CAPITULOS_SET = new Set(CAPITULOS_DICTAMEN);
const DICTAMEN_TECNICO_SET = new Set(DICTAMEN_TECNICO_ESTADOS);
const DICTAMEN_STATUS_SET = new Set(DICTAMEN_STATUS);

// En el futuro, aquí podrías cambiar better-sqlite3 por Sequelize, TypeORM o Prisma
// para conectarte a PostgreSQL, MySQL, etc.
const db = new Database("edomex_gestion.db");


// --- Inicialización de la Base de Datos ---
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL,
    name TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dependencia TEXT NOT NULL CHECK(length(dependencia) <= 100),
    tipo_solicitud TEXT NOT NULL DEFAULT 'Opinión Técnica',
    fecha_solicitud TEXT NOT NULL,
    monto REAL NOT NULL,
    estatus TEXT DEFAULT 'Pendiente',
    observaciones TEXT,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    docs_validated INTEGER DEFAULT 0,
    budget_validated INTEGER DEFAULT 0,
    signature_validated INTEGER DEFAULT 0,
    FOREIGN KEY(created_by) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id INTEGER,
    etapa TEXT NOT NULL,
    descripcion TEXT,
    user_id INTEGER,
    status_tag TEXT,
    fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(request_id) REFERENCES requests(id),
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id INTEGER NOT NULL,
    nombre TEXT NOT NULL,
    tipo TEXT NOT NULL,
    url TEXT,
    uploaded_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(request_id) REFERENCES requests(id),
    FOREIGN KEY(uploaded_by) REFERENCES users(id)
  );
`);

const ensureColumn = (table: string, column: string, definition: string) => {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!columns.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  }
};

ensureColumn('requests', 'tipo_solicitud', `TEXT NOT NULL DEFAULT '${DEFAULT_REQUEST_TYPE}'`);
ensureColumn('requests', 'opinion_estado', 'TEXT');
ensureColumn('requests', 'capitulos', 'TEXT');
ensureColumn('requests', 'es_vehiculos', 'INTEGER DEFAULT 0');
ensureColumn('requests', 'dictamen_autorizado', 'INTEGER DEFAULT 0');
ensureColumn('requests', 'numero_dictamen', 'TEXT');
ensureColumn('requests', 'dictamen_tecnico_estado', 'TEXT');
ensureColumn('requests', 'dictamen_status', 'TEXT');
ensureColumn('requests', 'monto_presupuestado', 'REAL DEFAULT 0');
ensureColumn('requests', 'monto_estudio', 'REAL DEFAULT 0');
ensureColumn('requests', 'solicitud_dictamen', 'TEXT');
ensureColumn('requests', 'numero_solicitud_origen', 'TEXT');
ensureColumn('requests', 'numero_referencia', 'TEXT');
ensureColumn('requests', 'fecha_recepcion_dgrm', 'TEXT');
ensureColumn('requests', 'fecha_recepcion_dictaminacion', 'TEXT');
ensureColumn('requests', 'postflow_observaciones', 'TEXT');
ensureColumn('requests', 'docs_validated', 'INTEGER DEFAULT 0');
ensureColumn('requests', 'budget_validated', 'INTEGER DEFAULT 0');
ensureColumn('requests', 'signature_validated', 'INTEGER DEFAULT 0');
ensureColumn('history', 'descripcion', 'TEXT');
ensureColumn('history', 'user_id', 'INTEGER REFERENCES users(id)');
ensureColumn('history', 'status_tag', 'TEXT');

// Opcional: Crear un usuario administrador por defecto si no hay ninguno
const row = db.prepare("SELECT count(*) as count FROM users").get() as { count: number };
if (row.count === 0) {
  db.prepare("INSERT INTO users (username, password, role, name) VALUES (?, ?, ?, ?)")
    .run("admin", "admin123", "Administrador", "Admin Sistema");
  console.log("👤 Usuario administrador inicial creado: admin / admin123");
}

export const dbService = {
  // --- Usuarios ---
  getUserByCredentials: (username: string, password: string): User | undefined => {
    return db.prepare("SELECT id, username, role, name FROM users WHERE username = ? AND password = ?").get(username, password) as User;
  },

  getAllUsers: (): User[] => {
    return db.prepare("SELECT id, username, role, name FROM users").all() as User[];
  },

  createUser: (user: any) => {
    return db.prepare("INSERT INTO users (username, password, role, name) VALUES (?, ?, ?, ?)").run(user.username, user.password, user.role, user.name);
  },

  // --- Solicitudes ---
  getAllRequests: (): RequestItem[] => {
    const rows = db.prepare(`
      SELECT r.*, u.name as user_name 
      FROM requests r 
      JOIN users u ON r.created_by = u.id
      ORDER BY r.created_at DESC
    `).all() as any[];
    return rows.map((row) => ({
      ...row,
      capitulos: parseCapitulosValue(row.capitulos)
    })) as RequestItem[];
  },

  createRequest: (req: any) => {
    const dependencia = typeof req.dependencia === "string" ? req.dependencia.trim() : "";
    if (!dependencia) {
      throw new Error("La dependencia es obligatoria");
    }
    if (dependencia.length > 100) {
      throw new Error("La dependencia debe tener máximo 100 caracteres");
    }
    const tipo = typeof req.tipo_solicitud === "string" && req.tipo_solicitud.trim()
      ? req.tipo_solicitud.trim()
      : DEFAULT_REQUEST_TYPE;
    if (!REQUEST_TYPE_SET.has(tipo as typeof REQUEST_TYPES[number])) {
      throw new Error("Tipo de solicitud no válido");
    }
    let opinionEstado: string | null = null;
    let capitulosValue: string | null = null;
    let esVehiculos = 0;
    let dictamenAutorizado = 0;
    let numeroDictamen: string | null = null;
    let dictamenTecnicoEstado: string | null = null;
    let dictamenStatus: string | null = null;
    const montoPresupuestado = typeof req.monto_presupuestado === "number" ? req.monto_presupuestado : Number(req.monto_presupuestado ?? 0);
    const montoEstudio = typeof req.monto_estudio === "number" ? req.monto_estudio : Number(req.monto_estudio ?? 0);
    const solicitudDictamen = typeof req.solicitud_dictamen === "string" ? req.solicitud_dictamen.trim() : null;
    const numeroSolicitudOrigen = typeof req.numero_solicitud_origen === "string" ? req.numero_solicitud_origen.trim() : null;
    const numeroReferencia = typeof req.numero_referencia === "string" ? req.numero_referencia.trim() : null;
    const fechaRecepcionDgrm = typeof req.fecha_recepcion_dgrm === "string" ? req.fecha_recepcion_dgrm : null;
    const fechaRecepcionDictaminacion = typeof req.fecha_recepcion_dictaminacion === "string" ? req.fecha_recepcion_dictaminacion : null;
    const postflowObservaciones = typeof req.postflow_observaciones === "string" ? req.postflow_observaciones : null;

    if (tipo === "Dictamen Previo") {
      let capitulosArr: string[] = [];
      if (Array.isArray(req.capitulos)) {
        capitulosArr = req.capitulos as string[];
      } else if (typeof req.capitulos === "string") {
        try {
          const parsed = JSON.parse(req.capitulos);
          if (Array.isArray(parsed)) {
            capitulosArr = parsed as string[];
          }
        } catch {
          capitulosArr = req.capitulos.split(',').map((cap: string) => cap.trim()).filter(Boolean);
        }
      }
      capitulosArr = capitulosArr.filter((cap) => CAPITULOS_SET.has(cap as typeof CAPITULOS_DICTAMEN[number]));
      if (!capitulosArr.length) {
        throw new Error("Debe seleccionar al menos un capítulo válido");
      }
      capitulosValue = JSON.stringify(capitulosArr);
    }

    if (tipo === "Opinión Técnica" || tipo === "Dictamen Previo") {
      const estado = typeof req.opinion_estado === "string" ? req.opinion_estado.trim() : "";
      if (!OPINION_ESTADOS_SET.has(estado as typeof OPINION_ESTADOS[number])) {
        throw new Error("Procedencia de Opinión Técnica no válida");
      }
      opinionEstado = estado;

      esVehiculos = parseBooleanFlag(req.es_vehiculos) ? 1 : 0;
      if (esVehiculos) {
        const dictamenFlagProvided = req.dictamen_autorizado !== undefined && req.dictamen_autorizado !== null;
        if (!dictamenFlagProvided) {
          throw new Error("Debe indicar si cuenta con dictamen previo y autorización de la OM");
        }
        dictamenAutorizado = parseBooleanFlag(req.dictamen_autorizado) ? 1 : 0;
        if (dictamenAutorizado) {
          const numero = typeof req.numero_dictamen === "string" ? req.numero_dictamen.trim() : "";
          if (!numero) {
            throw new Error("Debe capturar el número de dictamen previo y autorización de la OM");
          }
          if (numero.length > 30) {
            throw new Error("El número de dictamen debe tener máximo 30 caracteres");
          }
          numeroDictamen = numero;

          const dictamenTecnico = typeof req.dictamen_tecnico_estado === "string" ? req.dictamen_tecnico_estado.trim() : "";
          if (!DICTAMEN_TECNICO_SET.has(dictamenTecnico as typeof DICTAMEN_TECNICO_ESTADOS[number])) {
            throw new Error("Debe seleccionar un estado válido para el dictamen técnico");
          }
          dictamenTecnicoEstado = dictamenTecnico;

          const dictamenSt = typeof req.dictamen_status === "string" ? req.dictamen_status.trim() : "";
          if (!DICTAMEN_STATUS_SET.has(dictamenSt as typeof DICTAMEN_STATUS[number])) {
            throw new Error("Debe seleccionar un estatus válido del dictamen");
          }
          dictamenStatus = dictamenSt;
        } else {
          numeroDictamen = null;
          dictamenTecnicoEstado = null;
          dictamenStatus = null;
        }
      } else {
        dictamenTecnicoEstado = null;
        dictamenStatus = null;
      }
    }

    const capitulosToStore = capitulosValue ?? (typeof req.capitulos === "string" ? req.capitulos : null);

    return db.prepare("INSERT INTO requests (dependencia, tipo_solicitud, opinion_estado, capitulos, es_vehiculos, dictamen_autorizado, numero_dictamen, dictamen_tecnico_estado, dictamen_status, monto_presupuestado, monto_estudio, solicitud_dictamen, numero_solicitud_origen, numero_referencia, fecha_recepcion_dgrm, fecha_recepcion_dictaminacion, postflow_observaciones, fecha_solicitud, monto, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run(
        dependencia,
        tipo,
        opinionEstado,
        capitulosToStore,
        esVehiculos,
        dictamenAutorizado,
        numeroDictamen,
        dictamenTecnicoEstado,
        dictamenStatus,
        montoPresupuestado,
        montoEstudio,
        solicitudDictamen,
        numeroSolicitudOrigen,
        numeroReferencia,
        fechaRecepcionDgrm,
        fechaRecepcionDictaminacion,
        postflowObservaciones,
        req.fecha_solicitud,
        req.monto,
        req.created_by
      );
  },

  updateRequestData: (id: number | string, req: any) => {
    return db.prepare(`
      UPDATE requests SET
        dependencia = ?,
        tipo_solicitud = ?,
        opinion_estado = ?,
        capitulos = ?,
        es_vehiculos = ?,
        dictamen_autorizado = ?,
        numero_dictamen = ?,
        dictamen_tecnico_estado = ?,
        dictamen_status = ?,
        monto_presupuestado = ?,
        monto_estudio = ?,
        solicitud_dictamen = ?,
        numero_solicitud_origen = ?,
        numero_referencia = ?,
        fecha_recepcion_dgrm = ?,
        fecha_recepcion_dictaminacion = ?,
        postflow_observaciones = ?,
        fecha_solicitud = ?,
        monto = ?
      WHERE id = ?
    `).run(
      req.dependencia,
      req.tipo_solicitud,
      req.opinion_estado ?? null,
      typeof req.capitulos === "string" ? req.capitulos : req.capitulos ? JSON.stringify(req.capitulos) : null,
      req.es_vehiculos ?? 0,
      req.dictamen_autorizado ?? 0,
      req.numero_dictamen ?? null,
      req.dictamen_tecnico_estado ?? null,
      req.dictamen_status ?? null,
      req.monto_presupuestado ?? 0,
      req.monto_estudio ?? 0,
      req.solicitud_dictamen ?? null,
      req.numero_solicitud_origen ?? null,
      req.numero_referencia ?? null,
      req.fecha_recepcion_dgrm ?? null,
      req.fecha_recepcion_dictaminacion ?? null,
      req.postflow_observaciones ?? null,
      req.fecha_solicitud,
      req.monto,
      id
    );
  },

  updateRequestStatus: (id: string, estatus: string, observaciones: string) => {
    return db.prepare("UPDATE requests SET estatus = ?, observaciones = ? WHERE id = ?").run(estatus, observaciones, id);
  },

  deleteRequest: (id: string) => {
    db.prepare("DELETE FROM history WHERE request_id = ?").run(id);
    db.prepare("DELETE FROM documents WHERE request_id = ?").run(id);
    return db.prepare("DELETE FROM requests WHERE id = ?").run(id);
  },

  // --- Historial ---
  addHistory: (requestId: number | string, etapa: string, userId?: number, descripcion?: string, statusTag?: string) => {
    return db.prepare("INSERT INTO history (request_id, etapa, user_id, descripcion, status_tag) VALUES (?, ?, ?, ?, ?)").run(requestId, etapa, userId ?? null, descripcion ?? null, statusTag ?? etapa);
  },

  getRequestHistory: (id: string): HistoryItem[] => {
    return db.prepare(`
      SELECT h.*, u.name as user_name
      FROM history h
      LEFT JOIN users u ON h.user_id = u.id
      WHERE h.request_id = ?
      ORDER BY datetime(h.fecha) ASC
    `).all(id) as HistoryItem[];
  },

  getRequestDocuments: (id: string): DocumentItem[] => {
    return db.prepare(`
      SELECT d.*, u.name as uploaded_by_name
      FROM documents d
      LEFT JOIN users u ON d.uploaded_by = u.id
      WHERE d.request_id = ?
      ORDER BY datetime(d.created_at) ASC
    `).all(id) as DocumentItem[];
  },

  getRequestDetail: (id: string) => {
    const request = db.prepare(`
      SELECT r.*, u.name as user_name
      FROM requests r
      JOIN users u ON r.created_by = u.id
      WHERE r.id = ?
    `).get(id) as RequestItem | undefined;

    if (!request) return null;

    const documents = dbService.getRequestDocuments(id);
    const history = dbService.getRequestHistory(id);

    return { request: { ...request, capitulos: parseCapitulosValue((request as any).capitulos) }, documents, history };
  },

  addDocument: (payload: { request_id: number; nombre: string; tipo: string; url?: string; uploaded_by?: number }) => {
    return db.prepare("INSERT INTO documents (request_id, nombre, tipo, url, uploaded_by) VALUES (?, ?, ?, ?, ?)")
      .run(payload.request_id, payload.nombre, payload.tipo, payload.url ?? null, payload.uploaded_by ?? null);
  },

  deleteDocumentByType: (requestId: number | string, tipo: string) => {
    return db.prepare("DELETE FROM documents WHERE request_id = ? AND tipo = ?").run(requestId, tipo);
  },

  // --- Estadísticas ---
  getStats: () => {
    const stats = db.prepare("SELECT estatus, COUNT(*) as count FROM requests GROUP BY estatus").all();
    const byDependencia = db.prepare("SELECT dependencia, SUM(monto) as total FROM requests GROUP BY dependencia").all();
    return { stats, byDependencia };
  }
};

const parseCapitulosValue = (value: any): string[] | null => {
  if (!value) return null;
  if (Array.isArray(value)) {
    return value.filter((cap): cap is string => typeof cap === "string");
  }
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.filter((cap): cap is string => typeof cap === "string");
      }
    } catch {
      return value.split(',').map((cap) => cap.trim()).filter(Boolean);
    }
  }
  return null;
};

const parseBooleanFlag = (value: any): boolean => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return normalized === "true" || normalized === "1" || normalized === "si" || normalized === "sí";
  }
  return false;
};
