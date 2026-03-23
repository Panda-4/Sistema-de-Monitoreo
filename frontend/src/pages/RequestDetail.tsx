import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Download, CheckCircle2, Clock3, FileText, History, Info, ShieldCheck, XCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { User, RequestItem, DocumentItem, HistoryItem } from '../types';
import { API_BASE_URL } from '../config';
import RequestTimeline from '../components/RequestTimeline';
import { mapHistoryToEvents } from '../utils/timeline';
import { STATUS_STYLES, DEFAULT_STATUS_STYLE } from '../constants/statusStyles';

interface RequestDetailPayload {
  request: RequestItem;
  documents: DocumentItem[];
  history: HistoryItem[];
}

type TabKey = 'info' | 'docs' | 'history';

const RequestDetailPage = ({ user }: { user: User }) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<RequestDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<TabKey>('info');
  const [decisionLoading, setDecisionLoading] = useState(false);

  useEffect(() => {
    const fetchDetail = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE_URL}/requests/${id}`);
        if (!res.ok) {
          throw new Error('No se pudo cargar la solicitud');
        }
        const payload = await res.json();
        setDetail(payload);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error desconocido');
      } finally {
        setLoading(false);
      }
    };
    if (id) {
      fetchDetail();
    }
  }, [id]);

  const request = detail?.request;
  const documents = detail?.documents ?? [];
  const historyEvents = mapHistoryToEvents(detail?.history ?? []);
  const documentEvents = documents.map((doc) => ({
    id: `doc-${doc.id}`,
    title: `Documento agregado: ${doc.nombre}`,
    badge: 'Documentos',
    timestamp: doc.created_at,
    user: doc.uploaded_by_name,
    description: doc.tipo
  }));
  const timelineEvents = [...historyEvents, ...documentEvents];
  const formatCurrency = (value?: number) =>
    typeof value === 'number' ? `$${value.toLocaleString('es-MX')}` : '—';

  const validations = useMemo(() => ({
    docs: Boolean(request?.docs_validated),
    budget: Boolean(request?.budget_validated),
    signature: Boolean(request?.signature_validated)
  }), [request]);

  const handleDecision = async (estatus: 'Concluido' | 'Rechazado') => {
    if (!request || decisionLoading) return;
    if (!confirm(`¿Desea marcar esta solicitud como ${estatus}?`)) return;
    setDecisionLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/requests/${request.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estatus, observaciones: request.observaciones, updated_by: user.id })
      });
      if (res.ok) {
        const updated = await res.json();
        // Re-fetch detail to show latest info
        const fresh = await fetch(`${API_BASE_URL}/requests/${request.id}`);
        if (fresh.ok) {
          const payload = await fresh.json();
          setDetail(payload);
        }
        alert('Estatus actualizado');
      }
    } catch (err) {
      alert('No se pudo actualizar el estatus');
    } finally {
      setDecisionLoading(false);
    }
  };

  const handleDownload = () => {
    if (!request) return;
    const doc = new jsPDF();

    doc.setFillColor(105, 28, 50);
    doc.rect(0, 0, 210, 40, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.text('Expediente de Solicitud', 105, 18, { align: 'center' });
    doc.setFontSize(11);
    doc.text('Oficialía Mayor · Gobierno del Estado de México', 105, 30, { align: 'center' });

    doc.setTextColor(0, 0, 0);
    doc.setFontSize(12);
    let cursorY = 50;
    const infoLines = [
      `Folio interno: #${request.id}`,
      `Dependencia solicitante: ${request.dependencia}`,
      `Tipo de solicitud: ${request.tipo_solicitud}`,
      `Monto solicitado: $${request.monto.toLocaleString('es-MX')}`,
      `Fecha de solicitud: ${request.fecha_solicitud}`,
      `Estatus actual: ${request.estatus}`,
      `Responsable: ${request.user_name}`
    ];

    if (request.tipo_solicitud === 'Dictamen Previo' && request.capitulos?.length) {
      infoLines.splice(3, 0, `Capítulos dictamen: ${request.capitulos.join(', ')}`);
    }

    if ((request.tipo_solicitud === 'Opinión Técnica' || request.tipo_solicitud === 'Dictamen Previo' || request.tipo_solicitud === 'Dictamen Técnico') && request.opinion_estado) {
      infoLines.splice(3, 0, `Procedente de Opinión Técnica: ${request.opinion_estado}`);
    }

    if (request.tipo_solicitud === 'Opinión Técnica') {
      const esVehiculos = Boolean(request.es_vehiculos);
      infoLines.push(`¿Es de vehículos?: ${esVehiculos ? 'Sí' : 'No'}`);
      if (esVehiculos) {
        const dictamen = Boolean(request.dictamen_autorizado);
        infoLines.push(`Dictamen previo y autorización OM: ${dictamen ? 'Sí' : 'No'}`);
        if (request.dictamen_tecnico_estado) {
          infoLines.push(`Procedente para dictamen técnico: ${request.dictamen_tecnico_estado}`);
        }
        if (request.dictamen_status) {
          infoLines.push(`Estatus del dictamen: ${request.dictamen_status}`);
        }
        if (dictamen && request.numero_dictamen) {
          infoLines.push(`Número de dictamen/Autorización: ${request.numero_dictamen}`);
        }
      } else {
        infoLines.push(`Procedencia: ${request.dictamen_autorizado ? 'Sí' : 'No'}`);
        if (request.dictamen_status) {
          infoLines.push(`Estatus del dictamen: ${request.dictamen_status}`);
        }
      }
    }

    infoLines.push(`Monto presupuestado: ${formatCurrency(request.monto_presupuestado)}`);
    infoLines.push(`Monto estudio/cotización: ${formatCurrency(request.monto_estudio)}`);
    infoLines.push(`Solicitud dictamen/opinión: ${request.solicitud_dictamen ?? '—'}`);
    infoLines.push(`Número solicitud origen: ${request.numero_solicitud_origen ?? '—'}`);
    infoLines.push(`Número de referencia: ${request.numero_referencia ?? '—'}`);
    infoLines.push(`Recepción DGRM: ${request.fecha_recepcion_dgrm ?? '—'}`);
    infoLines.push(`Recepción Dictaminación: ${request.fecha_recepcion_dictaminacion ?? '—'}`);

    infoLines.forEach((line) => {
      doc.text(line, 15, cursorY);
      cursorY += 8;
    });

    if (request.observaciones) {
      doc.setFontSize(11);
      doc.text('Observaciones:', 15, cursorY + 4);
      doc.setFontSize(10);
      const splitted = doc.splitTextToSize(request.observaciones, 180);
      doc.text(splitted, 15, cursorY + 10);
      cursorY += 10 + splitted.length * 6;
    }

    if (request.postflow_observaciones) {
      doc.setFontSize(11);
      doc.text('Observaciones post flujo:', 15, cursorY + 4);
      doc.setFontSize(10);
      const postSplit = doc.splitTextToSize(request.postflow_observaciones, 180);
      doc.text(postSplit, 15, cursorY + 10);
      cursorY += 10 + postSplit.length * 6;
    }

    const historyRows = (detail?.history ?? []).map((item) => [
      new Date(item.fecha).toLocaleString('es-MX'),
      item.etapa,
      item.descripcion || '—',
      item.user_name || '—'
    ]);

    if (historyRows.length) {
      autoTable(doc, {
        startY: Math.max(cursorY, 80),
        head: [['Fecha', 'Evento', 'Descripción', 'Usuario']],
        body: historyRows,
        headStyles: { fillColor: [105, 28, 50] },
        styles: { fontSize: 9 }
      });
      cursorY = (doc as any).lastAutoTable?.finalY + 10 || cursorY + 10;
    }

    const documentRows = documents.map((docItem) => [
      docItem.nombre,
      docItem.tipo,
      docItem.uploaded_by_name || '—',
      new Date(docItem.created_at).toLocaleDateString('es-MX')
    ]);

    if (documentRows.length) {
      autoTable(doc, {
        startY: cursorY,
        head: [['Documento', 'Tipo', 'Registrado por', 'Fecha']],
        body: documentRows,
        headStyles: { fillColor: [152, 152, 154] },
        styles: { fontSize: 9 }
      });
    }

    doc.save(`expediente-${request.id}.pdf`);
  };

  if (loading) {
    return <div className="p-10 text-center text-stone-500">Cargando detalle...</div>;
  }

  if (error || !request) {
    return (
      <div className="p-10 text-center text-red-600">
        {error || 'Solicitud no encontrada'}
      </div>
    );
  }

  const statusStyle = STATUS_STYLES[request.estatus] || DEFAULT_STATUS_STYLE;

  const tabs: { key: TabKey; label: string; icon: React.ElementType }[] = [
    { key: 'info', label: 'Información', icon: Info },
    { key: 'docs', label: 'Documentos', icon: FileText },
    { key: 'history', label: 'Historial', icon: History }
  ];

  const lastEvent = timelineEvents.length ? timelineEvents[timelineEvents.length - 1] : undefined;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/solicitudes')}
            className="inline-flex items-center gap-2 rounded-full border border-stone-200 px-4 py-2 text-sm font-semibold text-stone-600 hover:border-[#691c32] hover:text-[#691c32]"
          >
            <ArrowLeft size={16} />
            Regresar
          </button>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Expediente #{request.id}</p>
            <h1 className="text-2xl font-bold text-stone-900">{request.dependencia}</h1>
            <div className="mt-2 inline-flex items-center gap-2">
              <span className={`px-3 py-1 text-[11px] font-bold uppercase tracking-wider border rounded-full ${statusStyle.chip}`}>
                {request.estatus}
              </span>
              <span className="text-xs text-stone-500">Actualizado {new Date(request.created_at).toLocaleDateString('es-MX')}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleDownload}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-stone-600 hover:border-[#691c32]"
          >
            <Download size={16} />
            Descargar Reporte
          </button>
          {(user.role === 'AreaA' || user.role === 'Administrador') && (
            <>
              <button
                onClick={() => handleDecision('Concluido')}
                disabled={decisionLoading}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <CheckCircle2 size={16} /> Aprobar
              </button>
              <button
                onClick={() => handleDecision('Rechazado')}
                disabled={decisionLoading}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                <XCircle size={16} /> Rechazar
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <motion.div layout className="space-y-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="flex flex-wrap gap-3 border-b border-stone-100 pb-4">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
                  activeTab === tab.key ? 'bg-[#691c32] text-white' : 'bg-stone-100 text-stone-500'
                }`}
              >
                <tab.icon size={16} />
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'info' && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Dependencia</p>
                <p className="mt-1 text-lg font-semibold text-stone-800">{request.dependencia}</p>
              </div>
              <div className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Tipo de Solicitud</p>
                <p className="mt-1 text-sm font-semibold text-[#691c32]">{request.tipo_solicitud}</p>
              </div>
              {request.tipo_solicitud === 'Dictamen Previo' && request.capitulos?.length ? (
                <div className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Capítulos</p>
                  <p className="mt-1 text-sm font-semibold text-stone-800">{request.capitulos.join(', ')}</p>
                </div>
              ) : null}
              {(request.tipo_solicitud === 'Opinión Técnica' || request.tipo_solicitud === 'Dictamen Previo' || request.tipo_solicitud === 'Dictamen Técnico') && (
                <>
                  {request.opinion_estado && (
                    <div className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
                      <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Procedente para Opinión Técnica</p>
                      <p className="mt-1 text-sm font-semibold text-stone-800">{request.opinion_estado}</p>
                    </div>
                  )}
                  <div className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-widest text-stone-400">¿Es de vehículos?</p>
                    <p className="mt-1 text-sm font-semibold text-stone-800">{request.es_vehiculos ? 'Sí' : 'No'}</p>
                  </div>
                  {request.es_vehiculos ? (
                    <>
                      <div className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
                        <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Dictamen previo y autorización OM</p>
                        <p className="mt-1 text-sm font-semibold text-stone-800">{request.dictamen_autorizado ? 'Sí' : 'No'}</p>
                      </div>
                      {request.dictamen_tecnico_estado && (
                        <div className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
                          <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Procedente para dictamen técnico</p>
                          <p className="mt-1 text-sm font-semibold text-stone-800">{request.dictamen_tecnico_estado}</p>
                        </div>
                      )}
                      {request.dictamen_status && (
                        <div className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
                          <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Estatus dictamen</p>
                          <p className="mt-1 text-sm font-semibold text-stone-800">{request.dictamen_status}</p>
                        </div>
                      )}
                      {request.dictamen_autorizado && request.numero_dictamen && (
                        <div className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
                          <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Número de dictamen/Autorización</p>
                          <p className="mt-1 text-sm font-semibold text-stone-800">{request.numero_dictamen}</p>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
                        <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Procedencia</p>
                        <p className="mt-1 text-sm font-semibold text-stone-800">{request.dictamen_autorizado ? 'Sí' : 'No'}</p>
                      </div>
                      {request.dictamen_status && (
                        <div className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
                          <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Estatus</p>
                          <p className="mt-1 text-sm font-semibold text-stone-800">{request.dictamen_status}</p>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
              <div className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Monto</p>
                <p className="mt-1 text-lg font-semibold text-stone-800">${request.monto.toLocaleString()}</p>
              </div>
              <div className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Fecha de Solicitud</p>
                <p className="mt-1 text-sm text-stone-700">{request.fecha_solicitud}</p>
              </div>
              <div className="rounded-2xl border border-stone-100 bg-stone-50 p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Solicitante</p>
                <p className="mt-1 text-sm text-stone-700">{request.user_name}</p>
              </div>
              <div className="md:col-span-2 rounded-2xl border border-amber-200 bg-amber-50/90 p-4">
                <p className="text-xs font-bold uppercase tracking-widest text-amber-800">Resumen post flujo</p>
                <div className="mt-3 grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-amber-100 bg-white/80 p-3">
                    <p className="text-[11px] uppercase tracking-wider text-amber-600 font-semibold">Monto presupuestado</p>
                    <p className="mt-1 text-sm font-semibold text-stone-800">{formatCurrency(request.monto_presupuestado)}</p>
                  </div>
                  <div className="rounded-xl border border-amber-100 bg-white/80 p-3">
                    <p className="text-[11px] uppercase tracking-wider text-amber-600 font-semibold">Monto estudio/cotización</p>
                    <p className="mt-1 text-sm font-semibold text-stone-800">{formatCurrency(request.monto_estudio)}</p>
                  </div>
                  <div className="rounded-xl border border-amber-100 bg-white/80 p-3">
                    <p className="text-[11px] uppercase tracking-wider text-amber-600 font-semibold">Solicitud de dictamen/opinión</p>
                    <p className="mt-1 text-sm text-stone-800">{request.solicitud_dictamen || '—'}</p>
                  </div>
                  <div className="rounded-xl border border-amber-100 bg-white/80 p-3">
                    <p className="text-[11px] uppercase tracking-wider text-amber-600 font-semibold">Número solicitud origen</p>
                    <p className="mt-1 text-sm text-stone-800">{request.numero_solicitud_origen || '—'}</p>
                  </div>
                  <div className="rounded-xl border border-amber-100 bg-white/80 p-3">
                    <p className="text-[11px] uppercase tracking-wider text-amber-600 font-semibold">Número de referencia</p>
                    <p className="mt-1 text-sm text-stone-800">{request.numero_referencia || '—'}</p>
                  </div>
                  <div className="rounded-xl border border-amber-100 bg-white/80 p-3">
                    <p className="text-[11px] uppercase tracking-wider text-amber-600 font-semibold">Recepción DGRM / Dictaminación</p>
                    <p className="mt-1 text-sm text-stone-800">{request.fecha_recepcion_dgrm || '—'} · {request.fecha_recepcion_dictaminacion || '—'}</p>
                  </div>
                </div>
                {request.postflow_observaciones && (
                  <div className="mt-4 rounded-xl border border-amber-100 bg-white/90 p-3">
                    <p className="text-[11px] uppercase tracking-wider text-amber-600 font-semibold">Observaciones post flujo</p>
                    <p className="mt-1 text-sm text-stone-800">{request.postflow_observaciones}</p>
                  </div>
                )}
              </div>
              {request.observaciones && (
                <div className="md:col-span-2 rounded-2xl border border-stone-100 bg-white p-4">
                  <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Observaciones</p>
                  <p className="mt-1 text-sm text-stone-700">{request.observaciones}</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'docs' && (
            <div className="space-y-4">
              {documents.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-200 p-6 text-center text-stone-400">
                  No hay documentos adjuntos.
                </div>
              ) : (
                documents.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between rounded-2xl border border-stone-100 bg-stone-50 p-4">
                      <div>
                        <p className="text-sm font-semibold text-stone-800">{doc.nombre}</p>
                        <p className="text-xs text-stone-500">{doc.tipo}</p>
                      </div>
                      {doc.url ? (
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-semibold text-[#691c32] hover:underline"
                        >
                          Descargar
                        </a>
                      ) : (
                        <span className="text-xs text-stone-400">No disponible</span>
                      )}
                    </div>
                  ))
              )}
            </div>
          )}

          {activeTab === 'history' && (
            <RequestTimeline
              events={timelineEvents}
              loading={false}
              statusStyles={STATUS_STYLES}
              fallbackStyle={DEFAULT_STATUS_STYLE}
            />
          )}
        </motion.div>

        <div className="space-y-6">
          <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-3">
              <ShieldCheck className="text-emerald-600" size={24} />
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Estado de Validación</p>
                <p className="text-sm text-stone-600">Resumen de requisitos</p>
              </div>
            </div>
            <div className="space-y-3">
              {[{
                label: 'Validación de documentación',
                value: validations.docs
              }, {
                label: 'Validación de presupuesto/monto',
                value: validations.budget
              }, {
                label: 'Estatus de firma/autorización',
                value: validations.signature
              }].map((item) => (
                <div key={item.label} className="flex items-center gap-3 rounded-2xl border border-stone-100 bg-stone-50 px-4 py-3">
                  {item.value ? (
                    <CheckCircle2 className="text-emerald-600" size={20} />
                  ) : (
                    <Clock3 className="text-amber-500" size={20} />
                  )}
                  <div>
                    <p className="text-sm font-semibold text-stone-800">{item.label}</p>
                    <p className="text-xs text-stone-500">{item.value ? 'Completado' : 'Pendiente'}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-stone-200 bg-stone-50 p-6">
            <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Metadatos</p>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between border-b border-white/60 pb-2">
                <span className="text-stone-500">ID interno</span>
                <span className="font-semibold text-stone-800">#{request.id}</span>
              </div>
              <div className="flex items-center justify-between border-b border-white/60 pb-2">
                <span className="text-stone-500">Creado por</span>
                <span className="font-semibold text-stone-800">{request.user_name}</span>
              </div>
              <div className="flex items-center justify-between border-b border-white/60 pb-2">
                <span className="text-stone-500">Fecha de registro</span>
                <span className="font-semibold text-stone-800">{new Date(request.created_at).toLocaleString('es-MX')}</span>
              </div>
              <div className="flex items-center justify-between border-b border-white/60 pb-2">
                <span className="text-stone-500">Última actualización</span>
                <span className="font-semibold text-stone-800">{lastEvent ? new Date(lastEvent.timestamp).toLocaleString('es-MX') : '—'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RequestDetailPage;
