import express from 'express';
import cors from 'cors';
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs";
import multer from "multer";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { createServer } from "http";
import { dbService, REQUEST_TYPES, OPINION_ESTADOS, DICTAMEN_TECNICO_ESTADOS, DICTAMEN_STATUS, CAPITULOS_DICTAMEN } from "./server/db.ts";
import { DocumentItem } from "./src/types.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express(); // Solo creamos la app AQUÍ dentro
  const server = createServer(app);
  const wss = new WebSocketServer({ server });
  const PORT = 3000;
  const uploadsRoot = path.join(__dirname, "uploads");
  const notasDir = path.join(uploadsRoot, "nota-informativa");
  fs.mkdirSync(notasDir, { recursive: true });

  const notaStorage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, notasDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname);
      const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
      cb(null, unique);
    }
  });

  const allowedNotaMimes = new Set(["application/pdf"]);
  const notaUploader = multer({
    storage: notaStorage,
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (allowedNotaMimes.has(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error("Solo se permiten archivos PDF para la Nota Informativa"));
      }
    }
  });

  // 1. CONFIGURACIÓN DE PERMISOS (CORS y JSON)
  // Esto debe ir antes que cualquier ruta para que funcione
  app.use(cors()); 
  app.use(express.json());
  app.use('/uploads', express.static(uploadsRoot));

  const uploadMiddleware = notaUploader.fields([
    { name: 'nota_informativa', maxCount: 1 },
    { name: 'nota_dictamen_tecnico', maxCount: 1 },
    { name: 'oficio_respuesta', maxCount: 1 },
    { name: 'postflow_documento', maxCount: 1 }
  ]);

  type UploadedFilesMap = {
    notaInicial?: Express.Multer.File;
    notaDictamen?: Express.Multer.File;
    oficio?: Express.Multer.File;
    postFlow?: Express.Multer.File;
  };

  type ExistingDocFlags = {
    notaInicial: boolean;
    notaDictamen: boolean;
    oficio: boolean;
    postFlow: boolean;
  };

  const DOCUMENT_TYPE_META = {
    notaInicial: {
      nombre: "Nota Informativa suscrita por el Director General de Recursos Materiales",
      tipo: "Nota Informativa"
    },
    notaDictamen: {
      nombre: "Nota Informativa dictamen técnico",
      tipo: "Nota Dictamen Técnico"
    },
    oficio: {
      nombre: "Oficio de respuesta a la unidad solicitante",
      tipo: "Oficio respuesta unidad"
    },
    postFlow: {
      nombre: "Documento de soporte post flujo",
      tipo: "Documento post flujo"
    }
  } as const;
  const DOCUMENT_TYPE_KEYS = {
    notaInicial: DOCUMENT_TYPE_META.notaInicial.tipo,
    notaDictamen: DOCUMENT_TYPE_META.notaDictamen.tipo,
    oficio: DOCUMENT_TYPE_META.oficio.tipo,
    postFlow: DOCUMENT_TYPE_META.postFlow.tipo
  } as const;

  const mapUploadedFiles = (filesMap?: Record<string, Express.Multer.File[]>): UploadedFilesMap => ({
    notaInicial: filesMap?.nota_informativa?.[0],
    notaDictamen: filesMap?.nota_dictamen_tecnico?.[0],
    oficio: filesMap?.oficio_respuesta?.[0],
    postFlow: filesMap?.postflow_documento?.[0]
  });

  const cleanupUploadedFiles = (files: UploadedFilesMap) => {
    Object.values(files).forEach((file) => {
      if (file?.path) {
        fs.unlink(file.path, () => {});
      }
    });
  };

  const deleteDocumentAsset = (doc: DocumentItem | undefined) => {
    if (!doc) return;
    if (doc.url && doc.url.startsWith('/uploads/')) {
      const relative = doc.url.replace(/^\/uploads\//, '').split('/').join(path.sep);
      const absolute = path.join(uploadsRoot, relative);
      fs.unlink(absolute, () => {});
    }
    dbService.deleteDocumentByType(doc.request_id, doc.tipo);
  };

  const parseMoneyField = (value: any, label: string) => {
    const num = typeof value === "number" ? value : Number(value ?? "");
    if (!Number.isFinite(num) || num < 0) {
      throw new Error(`${label} es obligatorio y debe ser mayor o igual a 0`);
    }
    return num;
  };

  const parseRequiredText = (value: any, label: string, max = 100) => {
    const text = typeof value === "string" ? value.trim() : "";
    if (!text) {
      throw new Error(`${label} es obligatorio`);
    }
    if (text.length > max) {
      throw new Error(`${label} debe tener máximo ${max} caracteres`);
    }
    return text;
  };

  const parseDateField = (value: any, label: string) => {
    const text = typeof value === "string" ? value : "";
    if (!text) {
      throw new Error(`${label} es obligatorio`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      throw new Error(`${label} debe tener formato YYYY-MM-DD`);
    }
    return text;
  };

  const normalizeRequestSubmission = (
    body: any,
    files: UploadedFilesMap,
    existingDocs: ExistingDocFlags
  ) => {
    const dependencia = typeof body.dependencia === "string" ? body.dependencia.trim() : "";
    if (!dependencia) {
      throw new Error("La dependencia es obligatoria");
    }
    if (dependencia.length > 100) {
      throw new Error("La dependencia debe tener máximo 100 caracteres");
    }

    const monto = typeof body.monto === "number" ? body.monto : Number(body.monto);
    if (!Number.isFinite(monto)) {
      throw new Error("El monto es obligatorio");
    }

    const fechaSolicitud = typeof body.fecha_solicitud === "string" ? body.fecha_solicitud : "";
    if (!fechaSolicitud) {
      throw new Error("La fecha de solicitud es obligatoria");
    }

    const tipoSolicitud = typeof body.tipo_solicitud === "string" ? body.tipo_solicitud.trim() : "";
    if (!tipoSolicitud || !REQUEST_TYPES.includes(tipoSolicitud as typeof REQUEST_TYPES[number])) {
      throw new Error("Tipo de solicitud no válido");
    }

    const montoPresupuestado = parseMoneyField(body.monto_presupuestado, "Monto presupuestado");
    const montoEstudio = parseMoneyField(body.monto_estudio, "Monto del estudio de Mercado/Cotización");
    const solicitudDictamen = parseRequiredText(body.solicitud_dictamen, "Solicitud de Dictamen Técnico/Opinión", 150);
    const numeroSolicitudOrigen = parseRequiredText(body.numero_solicitud_origen, "Número de solicitud origen", 80);
    const numeroReferencia = parseRequiredText(body.numero_referencia, "Número de referencia", 80);
    const fechaRecepcionDgrm = parseDateField(body.fecha_recepcion_dgrm, "Fecha de recepción en la DGRM");
    const fechaRecepcionDictaminacion = parseDateField(body.fecha_recepcion_dictaminacion, "Fecha de recepción en el Departamento de Dictaminación");
    const postflowObservacionesRaw = typeof body.postflow_observaciones === "string" ? body.postflow_observaciones.trim() : "";
    const postflowObservaciones = postflowObservacionesRaw ? postflowObservacionesRaw.slice(0, 500) : null;

    const notaInicialFile = files.notaInicial;
    const notaDictamenFile = files.notaDictamen;
    const oficioRespuestaFile = files.oficio;
    const postFlowDocFile = files.postFlow;

    const isDictamenPrevio = tipoSolicitud === "Dictamen Previo";
    const isDictamenTecnico = tipoSolicitud === "Dictamen Técnico";
    const usesOpinionFlow = tipoSolicitud === "Opinión Técnica" || isDictamenPrevio || isDictamenTecnico;

    let opinionEstado: string | undefined;
    let capitulosSerialized: string | null = null;
    let esVehiculos = false;
    let dictamenAutorizado: boolean | undefined;
    let numeroDictamen: string | undefined;
    let dictamenTecnicoEstado: string | undefined;
    let dictamenStatus: string | undefined;

    if (isDictamenPrevio) {
      let capitulosList: string[] = [];
      const input = body.capitulos;
      if (Array.isArray(input)) {
        capitulosList = input;
      } else if (typeof input === "string") {
        const trimmed = input.trim();
        if (trimmed) {
          try {
            const parsed = JSON.parse(trimmed);
            if (Array.isArray(parsed)) {
              capitulosList = parsed;
            } else {
              capitulosList = trimmed.split(",");
            }
          } catch {
            capitulosList = trimmed.includes("[") ? [] : trimmed.split(",");
          }
        }
      }
      capitulosList = capitulosList
        .map((cap) => typeof cap === "string" ? cap.trim() : "")
        .filter((cap) => cap.length > 0);
      const uniqueCaps = Array.from(new Set(capitulosList));
      if (!uniqueCaps.length) {
        throw new Error("Seleccione al menos un capítulo");
      }
      uniqueCaps.forEach((cap) => {
        if (!CAPITULOS_DICTAMEN.includes(cap as typeof CAPITULOS_DICTAMEN[number])) {
          throw new Error("Capítulo seleccionado no es válido");
        }
      });
      capitulosSerialized = JSON.stringify(uniqueCaps);
    }

    if (usesOpinionFlow) {
      const estado = typeof body.opinion_estado === "string" ? body.opinion_estado.trim() : "";
      if (!estado || !OPINION_ESTADOS.includes(estado as typeof OPINION_ESTADOS[number])) {
        throw new Error("Debe seleccionar el estado de Opinión Técnica");
      }
      opinionEstado = estado;

      if (!notaInicialFile && !existingDocs.notaInicial) {
        throw new Error("Debe adjuntar la Nota Informativa");
      }

      esVehiculos = parseBooleanField(body.es_vehiculos);

      if (esVehiculos) {
        if (body.dictamen_autorizado === undefined) {
          throw new Error("Debe indicar si cuenta con dictamen previo y autorización de la OM");
        }
        dictamenAutorizado = parseBooleanField(body.dictamen_autorizado);
        if (dictamenAutorizado) {
          const numero = typeof body.numero_dictamen === "string" ? body.numero_dictamen.trim() : "";
          if (!numero) {
            throw new Error("Debe capturar el número de dictamen previo y autorización de la OM");
          }
          if (numero.length > 30) {
            throw new Error("El número de dictamen debe tener máximo 30 caracteres");
          }
          numeroDictamen = numero;

          const dictamenTecnico = typeof body.dictamen_tecnico_estado === "string" ? body.dictamen_tecnico_estado.trim() : "";
          if (!DICTAMEN_TECNICO_ESTADOS.includes(dictamenTecnico as typeof DICTAMEN_TECNICO_ESTADOS[number])) {
            throw new Error("Seleccione un estado válido para dictamen técnico");
          }
          dictamenTecnicoEstado = dictamenTecnico;

          const status = typeof body.dictamen_status === "string" ? body.dictamen_status.trim() : "";
          if (!DICTAMEN_STATUS.includes(status as typeof DICTAMEN_STATUS[number])) {
            throw new Error("Seleccione un estatus válido");
          }
          dictamenStatus = status;

          if (!notaDictamenFile && !existingDocs.notaDictamen) {
            throw new Error("Adjunte la Nota Informativa del dictamen técnico");
          }
          if (!oficioRespuestaFile && !existingDocs.oficio) {
            throw new Error("Adjunte el oficio de respuesta a la unidad solicitante");
          }
        }
      } else {
        if (body.dictamen_autorizado === undefined) {
          throw new Error("Indique si la solicitud es procedente");
        }
        dictamenAutorizado = parseBooleanField(body.dictamen_autorizado);

        const status = typeof body.dictamen_status === "string" ? body.dictamen_status.trim() : "";
        if (!DICTAMEN_STATUS.includes(status as typeof DICTAMEN_STATUS[number])) {
          throw new Error("Seleccione un estatus válido");
        }
        dictamenStatus = status;
        dictamenTecnicoEstado = undefined;
        numeroDictamen = undefined;

        if (!oficioRespuestaFile && !existingDocs.oficio) {
          throw new Error("Adjunte el oficio de respuesta a la unidad solicitante");
        }
      }
    } else {
      if (notaInicialFile || notaDictamenFile || oficioRespuestaFile) {
        throw new Error("Solo las solicitudes de Opinión Técnica permiten adjuntar Nota Informativa");
      }
      opinionEstado = undefined;
    }

    if (!postFlowDocFile && !existingDocs.postFlow) {
      throw new Error("Debe adjuntar el documento de soporte final");
    }

    const payload = {
      dependencia,
      tipo_solicitud: tipoSolicitud,
      opinion_estado: opinionEstado ?? null,
      capitulos: capitulosSerialized,
      es_vehiculos: esVehiculos ? 1 : 0,
      dictamen_autorizado: dictamenAutorizado === undefined ? null : (dictamenAutorizado ? 1 : 0),
      numero_dictamen: numeroDictamen ?? null,
      dictamen_tecnico_estado: dictamenTecnicoEstado ?? null,
      dictamen_status: dictamenStatus ?? null,
      monto_presupuestado: montoPresupuestado,
      monto_estudio: montoEstudio,
      solicitud_dictamen: solicitudDictamen,
      numero_solicitud_origen: numeroSolicitudOrigen,
      numero_referencia: numeroReferencia,
      fecha_recepcion_dgrm: fechaRecepcionDgrm,
      fecha_recepcion_dictaminacion: fechaRecepcionDictaminacion,
      postflow_observaciones: postflowObservaciones,
      fecha_solicitud: fechaSolicitud,
      monto
    };

    return {
      payload,
      filesToPersist: {
        notaInicial: notaInicialFile,
        notaDictamen: notaDictamenFile,
        oficio: oficioRespuestaFile,
        postFlow: postFlowDocFile
      }
    };
  };

  const persistDocument = (
    file: Express.Multer.File | undefined,
    requestId: number,
    metaKey: keyof typeof DOCUMENT_TYPE_META,
    uploadedBy: number
  ) => {
    if (!file) return;
    const meta = DOCUMENT_TYPE_META[metaKey];
    const relativePath = path.relative(uploadsRoot, file.path).split(path.sep).join("/");
    const publicUrl = `/uploads/${relativePath}`;
    dbService.addDocument({
      request_id: requestId,
      nombre: meta.nombre,
      tipo: meta.tipo,
      url: publicUrl,
      uploaded_by: uploadedBy
    });
  };

  const handleCreateRequest = (req: express.Request, res: express.Response, uploadError?: Error | null) => {
    const files = mapUploadedFiles((req as any).files as Record<string, Express.Multer.File[]> | undefined);
    if (uploadError) {
      cleanupUploadedFiles(files);
      return res.status(400).json({ error: uploadError.message });
    }

    try {
      const body = req.body ?? {};
      const createdBy = typeof body.created_by === "number" ? body.created_by : Number(body.created_by);
      if (!Number.isInteger(createdBy)) {
        cleanupUploadedFiles(files);
        return res.status(400).json({ error: "Usuario creador inválido" });
      }

      const { payload, filesToPersist } = normalizeRequestSubmission(body, files, {
        notaInicial: false,
        notaDictamen: false,
        oficio: false,
        postFlow: false
      });

      const result = dbService.createRequest({ ...payload, created_by: createdBy });
      const requestId = Number(result.lastInsertRowid);

      persistDocument(filesToPersist.notaInicial, requestId, 'notaInicial', createdBy);
      persistDocument(filesToPersist.notaDictamen, requestId, 'notaDictamen', createdBy);
      persistDocument(filesToPersist.oficio, requestId, 'oficio', createdBy);
      persistDocument(filesToPersist.postFlow, requestId, 'postFlow', createdBy);

      dbService.addHistory(
        requestId,
        "Solicitud creada",
        createdBy,
        "Registro inicial del expediente",
        "Pendiente"
      );

      const readyMessage = `Solicitud #${requestId} (${payload.tipo_solicitud}) lista para autorización`;
      broadcast({ type: "NEW_REQUEST", message: `Nueva solicitud (${payload.tipo_solicitud}) de ${payload.dependencia} por $${payload.monto.toLocaleString()}` });
      broadcast({ type: "READY_FOR_AUTH", message: readyMessage, data: { id: requestId, tipo: payload.tipo_solicitud, dependencia: payload.dependencia } });
      res.json({ id: requestId });
    } catch (error) {
      cleanupUploadedFiles(files);
      const message = error instanceof Error ? error.message : "Error al crear la solicitud";
      res.status(400).json({ error: message });
    }
  };

  const handleUpdateRequest = (req: express.Request, res: express.Response, uploadError?: Error | null) => {
    const files = mapUploadedFiles((req as any).files as Record<string, Express.Multer.File[]> | undefined);
    if (uploadError) {
      cleanupUploadedFiles(files);
      return res.status(400).json({ error: uploadError.message });
    }

    try {
      const body = req.body ?? {};
      const requestId = Number(req.params?.id ?? body.id);
      if (!Number.isInteger(requestId)) {
        cleanupUploadedFiles(files);
        return res.status(400).json({ error: "ID de solicitud inválido" });
      }

      const detail = dbService.getRequestDetail(String(requestId));
      if (!detail) {
        cleanupUploadedFiles(files);
        return res.status(404).json({ error: "Solicitud no encontrada" });
      }

      const updaterRole = typeof body.updated_by_role === "string" ? body.updated_by_role : "";
      if (updaterRole !== "Administrador") {
        cleanupUploadedFiles(files);
        return res.status(403).json({ error: "Solo el administrador puede editar solicitudes" });
      }

      const updatedBy = typeof body.updated_by === "number" ? body.updated_by : Number(body.updated_by);
      if (!Number.isInteger(updatedBy)) {
        cleanupUploadedFiles(files);
        return res.status(400).json({ error: "Usuario editor inválido" });
      }

      const docMap = {
        notaInicial: detail.documents.find((doc) => doc.tipo === DOCUMENT_TYPE_KEYS.notaInicial),
        notaDictamen: detail.documents.find((doc) => doc.tipo === DOCUMENT_TYPE_KEYS.notaDictamen),
        oficio: detail.documents.find((doc) => doc.tipo === DOCUMENT_TYPE_KEYS.oficio),
        postFlow: detail.documents.find((doc) => doc.tipo === DOCUMENT_TYPE_KEYS.postFlow)
      } as Record<keyof typeof DOCUMENT_TYPE_META, DocumentItem | undefined>;

      const existingFlags: ExistingDocFlags = {
        notaInicial: Boolean(docMap.notaInicial),
        notaDictamen: Boolean(docMap.notaDictamen),
        oficio: Boolean(docMap.oficio),
        postFlow: Boolean(docMap.postFlow)
      };

      const { payload, filesToPersist } = normalizeRequestSubmission(body, files, existingFlags);

      dbService.updateRequestData(requestId, payload);

      const maybeReplaceDocument = (
        key: keyof typeof DOCUMENT_TYPE_META,
        shouldKeep: boolean
      ) => {
        const newFile = filesToPersist[key];
        if (newFile) {
          deleteDocumentAsset(docMap[key]);
          persistDocument(newFile, requestId, key, updatedBy);
        } else if (!shouldKeep && docMap[key]) {
          deleteDocumentAsset(docMap[key]);
        }
      };

      const esVehiculosFlag = payload.es_vehiculos === 1;
      const dictamenAutFlag = payload.dictamen_autorizado === 1;
      const keepNotaDictamen = esVehiculosFlag && dictamenAutFlag;
      const keepOficio = !esVehiculosFlag || dictamenAutFlag;

      maybeReplaceDocument('notaInicial', true);
      maybeReplaceDocument('notaDictamen', keepNotaDictamen);
      maybeReplaceDocument('oficio', keepOficio);
      maybeReplaceDocument('postFlow', true);

      dbService.addHistory(
        requestId,
        "Solicitud actualizada",
        updatedBy,
        body.observaciones_actualizacion ?? "Actualización de datos",
        "Actualizada"
      );

      const updatedDetail = dbService.getRequestDetail(String(requestId));
      res.json(updatedDetail);
    } catch (error) {
      cleanupUploadedFiles(files);
      const message = error instanceof Error ? error.message : "Error al actualizar la solicitud";
      res.status(400).json({ error: message });
    }
  };

  // WebSocket broadcast helper
  const broadcast = (data: any) => {
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify(data));
      }
    });
  };

  // --- RUTAS DE LA API ---
  
  // Auth Routes
  app.post("/api/login", (req, res) => {
    const { username, password } = req.body;
    const user = dbService.getUserByCredentials(username, password);
    if (user) {
      res.json(user);
    } else {
      res.status(401).json({ error: "Credenciales inválidas" });
    }
  });

  // User Management
  app.get("/api/users", (req, res) => {
    res.json(dbService.getAllUsers());
  });

  app.post("/api/users", (req, res) => {
    try {
      const result = dbService.createUser(req.body);
      res.json({ id: result.lastInsertRowid });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  // Request Routes
  app.get("/api/requests", (req, res) => {
    res.json(dbService.getAllRequests());
  });

  app.post("/api/requests", (req, res) => {
    if (req.is("multipart/form-data")) {
      uploadMiddleware(req, res, (uploadError) => handleCreateRequest(req, res, uploadError));
    } else {
      handleCreateRequest(req, res, null);
    }
  });

  app.get("/api/requests/:id", (req, res) => {
    const detail = dbService.getRequestDetail(req.params.id);
    if (!detail) {
      return res.status(404).json({ error: "Solicitud no encontrada" });
    }
    res.json(detail);
  });

  app.put("/api/requests/:id/edit", (req, res) => {
    if (req.is("multipart/form-data")) {
      uploadMiddleware(req, res, (uploadError) => handleUpdateRequest(req, res, uploadError));
    } else {
      handleUpdateRequest(req, res, null);
    }
  });

  app.put("/api/requests/:id", (req, res) => {
    const { id } = req.params;
    const { estatus, observaciones, updated_by } = req.body;
    dbService.updateRequestStatus(id, estatus, observaciones);
    dbService.addHistory(
      id,
      `Estatus actualizado a ${estatus}`,
      updated_by,
      observaciones,
      estatus
    );
    res.json({ success: true });
  });

  app.delete("/api/requests/:id", (req, res) => {
    dbService.deleteRequest(req.params.id);
    res.json({ success: true });
  });

  app.get("/api/requests/:id/history", (req, res) => {
    res.json(dbService.getRequestHistory(req.params.id));
  });

  // Stats
  app.get("/api/stats", (req, res) => {
    res.json(dbService.getStats());
  });

  // API 404 Handler
  app.all(/^\/api\/.*$/, (req, res) => {
    res.status(404).json({ error: `Route ${req.method} ${req.url} not found` });
  });

  // --- CONFIGURACIÓN DE VITE / FRONTEND ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`🚀 Servidor listo en http://localhost:${PORT}`);
    console.log(`🔓 CORS habilitado para peticiones externas`);
  });
}

startServer();

function parseBooleanField(value: any): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return normalized === "true" || normalized === "1" || normalized === "si" || normalized === "sí";
  }
  return false;
}
