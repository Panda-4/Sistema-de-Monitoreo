/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useNavigate, useParams } from 'react-router-dom';
import { 
  LayoutDashboard, 
  FileText, 
  List, 
  CheckCircle, 
  BarChart3, 
  Settings, 
  LogOut, 
  Plus, 
  Trash2, 
  Edit, 
  History,
  Download,
  UserPlus,
  Users,
  Bell,
  Eye,
  Moon,
  Sun
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell 
} from 'recharts';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { User, RequestItem, HistoryItem, Role, TimelineEvent, DocumentItem } from './types';
import { mapHistoryToEvents } from './utils/timeline';
import { API_BASE_URL } from './config';
import RequestTimeline from './components/RequestTimeline';
import RequestDetailPage from './pages/RequestDetail';
import { STATUS_STYLES, DEFAULT_STATUS_STYLE } from './constants/statusStyles';
import { REQUEST_TYPES, type RequestType } from './constants/requestTypes';
import { OPINION_ESTADOS, type OpinionEstado, DICTAMEN_TECNICO_ESTADOS, type DictamenTecnicoEstado, DICTAMEN_STATUS, type DictamenStatus } from './constants/opinionFlow';
// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Colors Edomex
const COLORS = {
  primary: '#691c32', // Ginda
  secondary: '#d4c19c', // Dorado/Beige
  accent: '#98989a', // Gris
  success: '#2e7d32',
  warning: '#ed6c02',
  danger: '#d32f2f',
  info: '#0288d1'
};

const CHART_COLORS = ['#691c32', '#d4c19c', '#98989a', '#2e7d32', '#ed6c02', '#d32f2f'];

const DOCUMENT_TYPE_LABELS = {
  notaInicial: 'Nota Informativa',
  notaDictamen: 'Nota Dictamen Técnico',
  oficio: 'Oficio respuesta unidad',
  postFlow: 'Documento post flujo'
} as const;

const DICTAMEN_PREVIO_CHAPTERS = [
  '1000 Servicios Personales',
  '2000 Materiales y Suministros',
  '3000 Servicios Generales',
  '4000 Transferencias asignaciones subsidios y otras ayudas',
  '5000 Bienes muebles inmuebles e intangibles',
  '6000 Inversión Pública',
  '7000 Inversiones Financieras y Otras Provisiones',
  '8000 Participaciones y Aportaciones'
] as const;

type RequestFormMode = 'create' | 'edit';

interface RequestFormProps {
  user: User;
  mode?: RequestFormMode;
  requestId?: number;
  initialRequest?: RequestItem;
  initialDocuments?: DocumentItem[];
}

const getStatusChipClasses = (status: string) =>
  (STATUS_STYLES[status]?.chip ?? DEFAULT_STATUS_STYLE.chip);


// --- Components ---

const Navbar = ({ user, onLogout, notifications, clearNotifications, theme, toggleTheme }: { 
  user: User; 
  onLogout: () => void; 
  notifications: string[];
  clearNotifications: () => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}) => (
  <nav
    className={cn(
      "h-16 flex items-center justify-between px-6 shadow-md fixed top-0 left-0 right-0 z-50 transition-colors",
      theme === 'dark'
        ? 'bg-[#050505] text-[#f7ebc6] border-b border-[#d4c19c]/30'
        : 'bg-[#691c32] text-white'
    )}
  >
    <div className="flex items-center gap-4">
      <div className="bg-white p-1 rounded">
        <img src="data:image/jpeg;base64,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" alt="Logo Edomex" className="h-8 w-8 object-contain" referrerPolicy="no-referrer" />
      </div>
      <div>
        <h1 className="font-bold text-lg leading-tight">GOBIERNO DEL ESTADO DE MÉXICO</h1>
        <p className="text-xs opacity-80 uppercase tracking-wider">Oficialía Mayor</p>
      </div>
    </div>
    <div className="flex items-center gap-4">
      {(user.role === 'AreaA' || user.role === 'Administrador') && (
        <div className="relative">
          <button 
            onClick={clearNotifications}
            className="p-2 hover:bg-white/10 rounded-full transition-colors relative"
            title="Notificaciones"
          >
            <Bell size={20} />
            {notifications.length > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-[#691c32]">
                {notifications.length}
              </span>
            )}
          </button>
          
          <AnimatePresence>
            {notifications.length > 0 && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-stone-200 overflow-hidden z-[100]"
              >
                <div className="p-3 bg-stone-50 border-b border-stone-200 flex justify-between items-center">
                  <span className="text-xs font-bold text-stone-500 uppercase">Notificaciones</span>
                  <button onClick={clearNotifications} className="text-[10px] text-[#691c32] font-bold hover:underline">Limpiar</button>
                </div>
                <div className="max-h-48 overflow-y-auto">
                  {notifications.map((n, i) => (
                    <div key={i} className="p-3 text-xs text-stone-600 border-b border-stone-50 last:border-0 hover:bg-stone-50">
                      {n}
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
      <button
        onClick={toggleTheme}
        className={cn(
          "p-2 rounded-full transition-colors border",
          theme === 'dark'
            ? 'border-[#d4c19c]/40 text-[#f7ebc6] hover:bg-[#d4c19c]/10'
            : 'border-white/20 text-white hover:bg-white/10'
        )}
        title="Cambiar tema"
      >
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </button>
      <div className="text-right hidden sm:block">
        <p className="text-sm font-medium">{user.name}</p>
        <p className="text-xs opacity-70">{user.role}</p>
      </div>
      <button 
        onClick={onLogout}
        className="p-2 hover:bg-white/10 rounded-full transition-colors"
        title="Cerrar Sesión"
      >
        <LogOut size={20} />
      </button>
    </div>
  </nav>
);

const Sidebar = ({ role, theme }: { role: Role; theme: 'light' | 'dark' }) => {
  const links = [
    { to: "/dashboard", icon: LayoutDashboard, label: "Inicio", roles: ['UsuarioG', 'AreaA', 'Administrador'] },
    { to: "/registro", icon: Plus, label: "Nueva Solicitud", roles: ['UsuarioG', 'Administrador'] },
    { to: "/solicitudes", icon: List, label: "Solicitudes", roles: ['UsuarioG', 'AreaA', 'Administrador'] },
    { to: "/autorizaciones", icon: CheckCircle, label: "Autorizaciones", roles: ['AreaA', 'Administrador'] },
    { to: "/reportes", icon: BarChart3, label: "Estadísticas", roles: ['AreaA', 'Administrador'] },
    { to: "/admin", icon: Settings, label: "Administración", roles: ['Administrador'] },
  ];

  return (
    <aside
      className={cn(
        "w-64 h-screen fixed left-0 top-16 pt-4 hidden md:block border-r transition-colors",
        theme === 'dark' ? 'bg-[#0f0f0f] border-[#d4c19c]/30 text-[#f6ead0]' : 'bg-stone-50 border-stone-200'
      )}
    >
      <div className="px-4 py-2">
        <p className={cn("text-[10px] font-bold uppercase tracking-widest mb-4", theme === 'dark' ? 'text-[#d4c19c]' : 'text-stone-400')}>Menú Principal</p>
        <div className="space-y-1">
          {links.filter(link => link.roles.includes(role)).map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all group",
                theme === 'dark'
                  ? 'text-[#e8ddc2] hover:bg-[#d4c19c]/10 hover:text-[#d4c19c]'
                  : 'text-stone-600 hover:bg-[#691c32]/5 hover:text-[#691c32]'
              )}
            >
              <link.icon size={18} className="group-hover:scale-110 transition-transform" />
              <span className="text-sm font-medium">{link.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </aside>
  );
};

// --- Pages ---

const LoginPage = ({ onLogin }: { onLogin: (user: User) => void }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
  const res = await fetch('http://localhost:3000/api/login', { // <-- Dirección completa aquí
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
      if (res.ok) {
        const user = await res.json();
        onLogin(user);
      } else {
        setError('Usuario o contraseña incorrectos');
      }
    } catch (err) {
      setError('Error de conexión con el servidor');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-100 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Institutional Background */}
      <div className="absolute inset-0 z-0 opacity-10">
        <img 
          src="https://picsum.photos/seed/edomex-pattern/1920/1080?grayscale" 
          alt="Pattern" 
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
      </div>
      
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white rounded-2xl shadow-2xl overflow-hidden border border-stone-200 relative z-10"
      >
        <div className="bg-[#691c32] p-10 text-center text-white">
          <div className="bg-white w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6 shadow-xl border-4 border-[#d4c19c]">
            <img src="data:image/jpeg;base64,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" alt="Logo Oficial" className="h-16 w-16 object-contain" referrerPolicy="no-referrer" />
          </div>
          <h2 className="text-3xl font-bold tracking-tight">Oficialía Mayor</h2>
          <p className="text-[#d4c19c] text-sm font-medium mt-2 uppercase tracking-widest">Estado de México</p>
        </div>
        
        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm border border-red-100 flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-red-600" />
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-stone-500 uppercase tracking-wider mb-2">Identificador de Usuario</label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] focus:border-transparent outline-none transition-all bg-stone-50"
              placeholder="Nombre de usuario"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-500 uppercase tracking-wider mb-2">Contraseña</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] focus:border-transparent outline-none transition-all bg-stone-50"
              placeholder="••••••••"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#691c32] text-white py-4 rounded-xl font-bold hover:bg-[#5a182b] transition-all shadow-lg shadow-[#691c32]/20 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Validando...
              </>
            ) : 'Acceder al Sistema'}
          </button>
          
          <div className="text-center pt-4">
            <p className="text-stone-400 text-[10px] uppercase tracking-widest">Gobierno del Estado de México</p>
            <p className="text-stone-300 text-[9px] mt-1">Secretaría de Finanzas - Oficialía Mayor</p>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

const RequestForm = ({ user, mode = 'create', requestId, initialRequest, initialDocuments }: RequestFormProps) => {
  const [dependencia, setDependencia] = useState('');
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);
  const [monto, setMonto] = useState('');
  const [tipoSolicitud, setTipoSolicitud] = useState<RequestType>(REQUEST_TYPES[0]);
  const [opinionEstado, setOpinionEstado] = useState<OpinionEstado>(OPINION_ESTADOS[0]);
  const [notaInformativa, setNotaInformativa] = useState<File | null>(null);
  const [esVehiculos, setEsVehiculos] = useState(false);
  const [dictamenAutorizado, setDictamenAutorizado] = useState<boolean | null>(null);
  const [numeroDictamen, setNumeroDictamen] = useState('');
  const [dictamenTecnicoEstado, setDictamenTecnicoEstado] = useState<DictamenTecnicoEstado>(DICTAMEN_TECNICO_ESTADOS[0]);
  const [dictamenStatus, setDictamenStatus] = useState<DictamenStatus>(DICTAMEN_STATUS[0]);
  const [notaDictamenTecnico, setNotaDictamenTecnico] = useState<File | null>(null);
  const [oficioRespuesta, setOficioRespuesta] = useState<File | null>(null);
  const [capitulos, setCapitulos] = useState<string[]>([]);
  const [montoPresupuestado, setMontoPresupuestado] = useState('');
  const [montoEstudio, setMontoEstudio] = useState('');
  const [solicitudDictamen, setSolicitudDictamen] = useState('');
  const [numeroSolicitudOrigen, setNumeroSolicitudOrigen] = useState('');
  const [numeroReferencia, setNumeroReferencia] = useState('');
  const [fechaRecepcionDgrm, setFechaRecepcionDgrm] = useState(new Date().toISOString().split('T')[0]);
  const [fechaRecepcionDictaminacion, setFechaRecepcionDictaminacion] = useState(new Date().toISOString().split('T')[0]);
  const [postFlowObservaciones, setPostFlowObservaciones] = useState('');
  const [postFlowDocumento, setPostFlowDocumento] = useState<File | null>(null);
  const [existingDocFlags, setExistingDocFlags] = useState({ notaInicial: false, notaDictamen: false, oficio: false, postFlow: false });
  const [existingDocLinks, setExistingDocLinks] = useState({ notaInicial: '', notaDictamen: '', oficio: '', postFlow: '' });
  const [loading, setLoading] = useState(false);
  const [formInitialized, setFormInitialized] = useState(mode === 'create');
  const navigate = useNavigate();
  const isDictamenPrevio = tipoSolicitud === 'Dictamen Previo';
  const isDictamenTecnico = tipoSolicitud === 'Dictamen Técnico';
  const usesOpinionFlow = tipoSolicitud === 'Opinión Técnica' || isDictamenPrevio || isDictamenTecnico;
  const isEditMode = mode === 'edit';

  const docMapFromArray = (docs?: DocumentItem[]) => ({
    notaInicial: docs?.find((doc) => doc.tipo === DOCUMENT_TYPE_LABELS.notaInicial),
    notaDictamen: docs?.find((doc) => doc.tipo === DOCUMENT_TYPE_LABELS.notaDictamen),
    oficio: docs?.find((doc) => doc.tipo === DOCUMENT_TYPE_LABELS.oficio),
    postFlow: docs?.find((doc) => doc.tipo === DOCUMENT_TYPE_LABELS.postFlow)
  });

  const toggleCapitulo = (cap: string) => {
    setCapitulos((prev) =>
      prev.includes(cap) ? prev.filter((item) => item !== cap) : [...prev, cap]
    );
  };

  useEffect(() => {
    if (mode === 'edit' && initialRequest) {
      setDependencia(initialRequest.dependencia);
      setFecha(initialRequest.fecha_solicitud);
      setMonto(String(initialRequest.monto));
      setTipoSolicitud(initialRequest.tipo_solicitud as RequestType);
      setOpinionEstado((initialRequest.opinion_estado as OpinionEstado) ?? OPINION_ESTADOS[0]);
      setCapitulos(initialRequest.capitulos ?? []);
      const vehFlag = initialRequest.es_vehiculos === 1;
      setEsVehiculos(vehFlag);
      const dictamenFlag = initialRequest.dictamen_autorizado === null ? null : initialRequest.dictamen_autorizado === 1;
      setDictamenAutorizado(dictamenFlag);
      setNumeroDictamen(initialRequest.numero_dictamen ?? '');
      setDictamenTecnicoEstado((initialRequest.dictamen_tecnico_estado as DictamenTecnicoEstado) ?? DICTAMEN_TECNICO_ESTADOS[0]);
      setDictamenStatus((initialRequest.dictamen_status as DictamenStatus) ?? DICTAMEN_STATUS[0]);
      setMontoPresupuestado(initialRequest.monto_presupuestado != null ? String(initialRequest.monto_presupuestado) : '');
      setMontoEstudio(initialRequest.monto_estudio != null ? String(initialRequest.monto_estudio) : '');
      setSolicitudDictamen(initialRequest.solicitud_dictamen ?? '');
      setNumeroSolicitudOrigen(initialRequest.numero_solicitud_origen ?? '');
      setNumeroReferencia(initialRequest.numero_referencia ?? '');
      setFechaRecepcionDgrm(initialRequest.fecha_recepcion_dgrm ?? new Date().toISOString().split('T')[0]);
      setFechaRecepcionDictaminacion(initialRequest.fecha_recepcion_dictaminacion ?? new Date().toISOString().split('T')[0]);
      setPostFlowObservaciones(initialRequest.postflow_observaciones ?? '');

      const docMap = docMapFromArray(initialDocuments);
      setExistingDocFlags({
        notaInicial: Boolean(docMap.notaInicial),
        notaDictamen: Boolean(docMap.notaDictamen),
        oficio: Boolean(docMap.oficio),
        postFlow: Boolean(docMap.postFlow)
      });
      setExistingDocLinks({
        notaInicial: docMap.notaInicial?.url ?? '',
        notaDictamen: docMap.notaDictamen?.url ?? '',
        oficio: docMap.oficio?.url ?? '',
        postFlow: docMap.postFlow?.url ?? ''
      });

      setFormInitialized(true);
    }
  }, [mode, initialRequest, initialDocuments]);

  useEffect(() => {
    if (!formInitialized) return;
    if (!usesOpinionFlow) {
      setNotaInformativa(null);
      setEsVehiculos(false);
      setDictamenAutorizado(null);
      setNumeroDictamen('');
      setDictamenTecnicoEstado(DICTAMEN_TECNICO_ESTADOS[0]);
      setDictamenStatus(DICTAMEN_STATUS[0]);
      setNotaDictamenTecnico(null);
      setOficioRespuesta(null);
    }
  }, [usesOpinionFlow, formInitialized]);

  useEffect(() => {
    if (!formInitialized) return;
    if (!esVehiculos) {
      setDictamenAutorizado(null);
      setNumeroDictamen('');
      setDictamenTecnicoEstado(DICTAMEN_TECNICO_ESTADOS[0]);
      setDictamenStatus(DICTAMEN_STATUS[0]);
      setNotaDictamenTecnico(null);
      setOficioRespuesta(null);
    }
  }, [esVehiculos, formInitialized]);

  useEffect(() => {
    if (!formInitialized) return;
    if (!dictamenAutorizado) {
      setDictamenTecnicoEstado(DICTAMEN_TECNICO_ESTADOS[0]);
      setDictamenStatus(DICTAMEN_STATUS[0]);
      setNotaDictamenTecnico(null);
    }
  }, [dictamenAutorizado, formInitialized]);

  useEffect(() => {
    if (!formInitialized) return;
    if (!isDictamenPrevio) {
      setCapitulos([]);
    }
  }, [isDictamenPrevio, formInitialized]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const dependenciaNormalizada = dependencia.trim();
    if (!dependenciaNormalizada) {
      alert('La dependencia es obligatoria');
      setLoading(false);
      return;
    }
    const hasNotaInformativa = Boolean(notaInformativa || existingDocFlags.notaInicial);
    const hasNotaDictamen = Boolean(notaDictamenTecnico || existingDocFlags.notaDictamen);
    const hasOficio = Boolean(oficioRespuesta || existingDocFlags.oficio);
    const hasPostFlowDoc = Boolean(postFlowDocumento || existingDocFlags.postFlow);
    const montoPresValue = Number(montoPresupuestado);
    const montoEstudioValue = Number(montoEstudio);
    const solicitudDictamenText = solicitudDictamen.trim();
    const numeroSolicitudOrigenText = numeroSolicitudOrigen.trim();
    const numeroReferenciaText = numeroReferencia.trim();
    const postFlowObservacionesText = postFlowObservaciones.trim();

    if (isDictamenPrevio && capitulos.length === 0) {
      alert('Seleccione al menos un capítulo');
      setLoading(false);
      return;
    }

    if (usesOpinionFlow) {
      if (!hasNotaInformativa) {
        alert('Adjunte la Nota Informativa obligatoria para Opinión Técnica');
        setLoading(false);
        return;
      }
      if (esVehiculos) {
        if (dictamenAutorizado === null) {
          alert('Indique si cuenta con dictamen previo y autorización de la OM');
          setLoading(false);
          return;
        }
        if (dictamenAutorizado) {
          const numero = numeroDictamen.trim();
          if (!numero) {
            alert('Capture el número de dictamen previo y autorización de la OM');
            setLoading(false);
            return;
          }
          if (numero.length > 30) {
            alert('El número de dictamen debe tener máximo 30 caracteres');
            setLoading(false);
            return;
          }
          if (!dictamenTecnicoEstado) {
            alert('Seleccione el estado para dictamen técnico');
            setLoading(false);
            return;
          }
          if (!dictamenStatus) {
            alert('Seleccione el estatus del dictamen');
            setLoading(false);
            return;
          }
          if (!hasNotaDictamen) {
            alert('Adjunte la Nota Informativa del dictamen técnico');
            setLoading(false);
            return;
          }
          if (!hasOficio) {
            alert('Adjunte el oficio de respuesta a la unidad solicitante');
            setLoading(false);
            return;
          }
        }
      } else {
        if (dictamenAutorizado === null) {
          alert('Indique si la solicitud es procedente');
          setLoading(false);
          return;
        }
        if (!dictamenStatus) {
          alert('Seleccione el estatus del dictamen');
          setLoading(false);
          return;
        }
        if (!hasOficio) {
          alert('Adjunte el oficio de respuesta a la unidad solicitante');
          setLoading(false);
          return;
        }
      }
    }

    if (montoPresupuestado === '' || !Number.isFinite(montoPresValue) || montoPresValue < 0) {
      alert('Capture el monto presupuestado de la solicitud');
      setLoading(false);
      return;
    }
    if (montoEstudio === '' || !Number.isFinite(montoEstudioValue) || montoEstudioValue < 0) {
      alert('Capture el monto del estudio de mercado/cotización');
      setLoading(false);
      return;
    }
    if (!solicitudDictamenText) {
      alert('Capture la solicitud de Dictamen Técnico u Opinión');
      setLoading(false);
      return;
    }
    if (!numeroSolicitudOrigenText) {
      alert('Capture el número de solicitud origen');
      setLoading(false);
      return;
    }
    if (!numeroReferenciaText) {
      alert('Capture el número de referencia');
      setLoading(false);
      return;
    }
    if (!fechaRecepcionDgrm) {
      alert('Seleccione la fecha de recepción en la DGRM');
      setLoading(false);
      return;
    }
    if (!fechaRecepcionDictaminacion) {
      alert('Seleccione la fecha de recepción en el Departamento de Dictaminación');
      setLoading(false);
      return;
    }
    if (!hasPostFlowDoc) {
      alert('Adjunte el documento final del flujo');
      setLoading(false);
      return;
    }

    if (isEditMode && !requestId) {
      alert('Solicitud inválida para edición');
      setLoading(false);
      return;
    }

    try {
      const formData = new FormData();
      formData.append('dependencia', dependenciaNormalizada);
      formData.append('tipo_solicitud', tipoSolicitud);
      formData.append('fecha_solicitud', fecha);
      formData.append('monto', monto);
      if (isDictamenPrevio) {
        formData.append('capitulos', JSON.stringify(capitulos));
      }

      if (isEditMode) {
        formData.append('updated_by', String(user.id));
        formData.append('updated_by_role', user.role);
      } else {
        formData.append('created_by', String(user.id));
      }

      if (usesOpinionFlow) {
        formData.append('opinion_estado', opinionEstado);
        formData.append('es_vehiculos', esVehiculos ? 'true' : 'false');
        if (dictamenAutorizado !== null) {
          formData.append('dictamen_autorizado', dictamenAutorizado ? 'true' : 'false');
        }
        if (esVehiculos && dictamenAutorizado && numeroDictamen.trim()) {
          formData.append('numero_dictamen', numeroDictamen.trim());
          formData.append('dictamen_tecnico_estado', dictamenTecnicoEstado);
          formData.append('dictamen_status', dictamenStatus);
        } else if (!esVehiculos && dictamenStatus) {
          formData.append('dictamen_status', dictamenStatus);
        }
        if (notaInformativa) {
          formData.append('nota_informativa', notaInformativa);
        }
        if (esVehiculos && dictamenAutorizado && notaDictamenTecnico) {
          formData.append('nota_dictamen_tecnico', notaDictamenTecnico);
        }
        if (oficioRespuesta) {
          formData.append('oficio_respuesta', oficioRespuesta);
        }
      }

      formData.append('monto_presupuestado', montoPresValue.toString());
      formData.append('monto_estudio', montoEstudioValue.toString());
      formData.append('solicitud_dictamen', solicitudDictamenText);
      formData.append('numero_solicitud_origen', numeroSolicitudOrigenText);
      formData.append('numero_referencia', numeroReferenciaText);
      formData.append('fecha_recepcion_dgrm', fechaRecepcionDgrm);
      formData.append('fecha_recepcion_dictaminacion', fechaRecepcionDictaminacion);
      formData.append('postflow_observaciones', postFlowObservacionesText);
      if (postFlowDocumento) {
        formData.append('postflow_documento', postFlowDocumento);
      }

      const endpoint = isEditMode ? `${API_BASE_URL}/requests/${requestId}/edit` : `${API_BASE_URL}/requests`;
      const method = isEditMode ? 'PUT' : 'POST';

      const res = await fetch(endpoint,{
        method,
        body: formData
      });
      if (res.ok) {
        alert(isEditMode ? 'Solicitud actualizada exitosamente' : 'Solicitud registrada exitosamente');
        setNotaInformativa(null);
        setPostFlowDocumento(null);
        if (isEditMode && requestId) {
          navigate(`/solicitudes/${requestId}`);
        } else {
          navigate('/solicitudes');
        }
      }
    } catch (err) {
      alert(isEditMode ? 'Error al actualizar solicitud' : 'Error al registrar solicitud');
    } finally {
      setLoading(false);
    }
  };

  const formTitle = isEditMode ? `Editar Solicitud${requestId ? ` #${requestId}` : ''}` : 'Registro de Nueva Solicitud';
  const formDescription = isEditMode ? 'Actualice los datos del expediente seleccionado.' : 'Complete los campos para ingresar una nueva petición al sistema.';

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-stone-800">{formTitle}</h2>
        <p className="text-stone-500">{formDescription}</p>
      </div>

      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white p-8 rounded-2xl shadow-sm border border-stone-200"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-bold text-stone-700 mb-2">Dependencia Solicitante</label>
            <input
              type="text"
              required
              value={dependencia}
              maxLength={100}
              onChange={(e) => setDependencia(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
              placeholder="Ingrese el nombre de la dependencia"
            />
            <p className="text-xs text-stone-500 mt-1">{dependencia.trim().length}/100 caracteres</p>
            </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-bold text-stone-700 mb-2">Tipo de Solicitud</label>
              <select
                value={tipoSolicitud}
                onChange={(e) => setTipoSolicitud(e.target.value as RequestType)}
                className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
              >
                {REQUEST_TYPES.map((tipo) => (
                  <option key={tipo} value={tipo}>{tipo}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-stone-700 mb-2">Fecha de Solicitud</label>
              <input
                type="date"
                required
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-stone-700 mb-2">Monto Solicitado ($)</label>
              <input
                type="number"
                required
                min="0"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
                placeholder="0.00"
              />
            </div>
          </div>

          {isDictamenPrevio && (
            <fieldset className="space-y-3">
              <legend className="block text-sm font-bold text-stone-700 mb-2">Capítulo (seleccione uno o varios)</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {DICTAMEN_PREVIO_CHAPTERS.map((cap) => {
                  const active = capitulos.includes(cap);
                  return (
                    <label
                      key={cap}
                      className={cn(
                        'flex items-start gap-3 rounded-2xl border px-4 py-3 cursor-pointer transition-all',
                        active
                          ? 'border-[#691c32] bg-[#691c32]/10 text-[#691c32] font-semibold'
                          : 'border-stone-200 text-stone-600'
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => toggleCapitulo(cap)}
                        className="mt-1 h-4 w-4 rounded border-stone-300 text-[#691c32] focus:ring-2 focus:ring-[#691c32]"
                      />
                      <span className="text-sm leading-snug">{cap}</span>
                    </label>
                  );
                })}
              </div>
              <p className="text-xs text-stone-500">
                {capitulos.length
                  ? `${capitulos.length} capítulo${capitulos.length > 1 ? 's' : ''} seleccionado${capitulos.length > 1 ? 's' : ''}`
                  : 'Seleccione al menos un capítulo'}
              </p>
              {isEditMode && capitulos.length === 0 && initialRequest?.capitulos?.length && (
                <p className="text-xs text-stone-500">Seleccionado anteriormente: {initialRequest.capitulos.join(', ')}</p>
              )}
            </fieldset>
          )}

          {usesOpinionFlow && (
            <div className="space-y-6 bg-stone-50 border border-dashed border-stone-200 rounded-2xl p-6">
              <div>
                <label className="block text-sm font-bold text-stone-700 mb-2">Procedente para Opinión Técnica</label>
                <select
                  value={opinionEstado}
                  onChange={(e) => setOpinionEstado(e.target.value as OpinionEstado)}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
                  required
                >
                  {OPINION_ESTADOS.map((estado) => (
                    <option key={estado} value={estado}>{estado}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-stone-700 mb-2">Nota Informativa suscrita</label>
                <div className="flex flex-col gap-3 md:flex-row md:items-center">
                  <label className="flex-1 cursor-pointer">
                    <span className="sr-only">Adjuntar Nota Informativa</span>
                    <input
                      type="file"
                      accept="application/pdf"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        setNotaInformativa(file ?? null);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                    <div className="w-full px-4 py-3 rounded-xl border border-stone-200 bg-white hover:border-[#691c32] transition-colors text-sm text-stone-600">
                      {notaInformativa ? notaInformativa.name : 'Seleccionar archivo PDF (máx. 10 MB)'}
                    </div>
                  </label>
                  {notaInformativa && (
                    <button
                      type="button"
                      onClick={() => setNotaInformativa(null)}
                      className="text-xs font-bold uppercase tracking-widest text-red-500"
                    >
                      Quitar
                    </button>
                  )}
                </div>
                <p className="text-xs text-stone-500 mt-2">Formato requerido: PDF firmado por la Dirección General de Recursos Materiales.</p>
                {isEditMode && existingDocFlags.notaInicial && !notaInformativa && existingDocLinks.notaInicial && (
                  <p className="text-xs text-stone-500 mt-2">Documento actual: <a className="text-[#691c32] underline" href={existingDocLinks.notaInicial} target="_blank" rel="noreferrer">Descargar</a></p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-bold text-stone-700 mb-2">¿Es de vehículos?</label>
                  <div className="flex gap-3">
                    {['No', 'Sí'].map((option) => (
                      <label key={option} className={cn('flex-1 rounded-xl border px-4 py-3 text-center cursor-pointer transition', esVehiculos === (option === 'Sí') ? 'border-[#691c32] text-[#691c32] font-semibold' : 'border-stone-200 text-stone-500')}>
                        <input
                          type="radio"
                          name="esVehiculos"
                          value={option}
                          className="sr-only"
                          checked={esVehiculos === (option === 'Sí')}
                          onChange={() => setEsVehiculos(option === 'Sí')}
                        />
                        {option}
                      </label>
                    ))}
                  </div>
                </div>

                {esVehiculos && (
                  <div>
                    <label className="block text-sm font-bold text-stone-700 mb-2">¿Cuenta con dictamen previo y autorización de la OM?</label>
                    <div className="flex gap-3">
                      {['No', 'Sí'].map((option) => (
                        <label key={option} className={cn('flex-1 rounded-xl border px-4 py-3 text-center cursor-pointer transition', dictamenAutorizado === (option === 'Sí') ? 'border-[#691c32] text-[#691c32] font-semibold' : 'border-stone-200 text-stone-500')}>
                          <input
                            type="radio"
                            name="dictamenAutorizado"
                            value={option}
                            className="sr-only"
                            checked={dictamenAutorizado === (option === 'Sí')}
                            onChange={() => setDictamenAutorizado(option === 'Sí')}
                          />
                          {option}
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {!esVehiculos && (
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-bold text-stone-700 mb-2">¿La solicitud es procedente?</label>
                    <div className="flex gap-3">
                      {['No', 'Sí'].map((option) => (
                        <label key={option} className={cn('flex-1 rounded-xl border px-4 py-3 text-center cursor-pointer transition', dictamenAutorizado === (option === 'Sí') ? 'border-[#691c32] text-[#691c32] font-semibold' : 'border-stone-200 text-stone-500')}>
                          <input
                            type="radio"
                            name="procedenciaGeneral"
                            value={option}
                            className="sr-only"
                            checked={dictamenAutorizado === (option === 'Sí')}
                            onChange={() => setDictamenAutorizado(option === 'Sí')}
                          />
                          {option}
                        </label>
                      ))}
                    </div>
                  </div>

                  {dictamenAutorizado !== null && (
                    <>
                      <div>
                        <label className="block text-sm font-bold text-stone-700 mb-2">Estatus</label>
                        <select
                          value={dictamenStatus}
                          onChange={(e) => setDictamenStatus(e.target.value as DictamenStatus)}
                          className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
                        >
                          {DICTAMEN_STATUS.map((estado) => (
                            <option key={estado} value={estado}>{estado}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-bold text-stone-700 mb-2">Anexar oficio de respuesta a la unidad solicitante</label>
                        <div className="flex flex-col gap-3 md:flex-row md:items-center">
                          <label className="flex-1 cursor-pointer">
                            <span className="sr-only">Adjuntar oficio respuesta</span>
                            <input
                              type="file"
                              accept="application/pdf"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                setOficioRespuesta(file ?? null);
                                e.target.value = '';
                              }}
                              className="hidden"
                            />
                            <div className="w-full px-4 py-3 rounded-xl border border-stone-200 bg-white hover:border-[#691c32] transition-colors text-sm text-stone-600">
                              {oficioRespuesta ? oficioRespuesta.name : 'Seleccionar oficio PDF (máx. 10 MB)'}
                            </div>
                          </label>
                          {oficioRespuesta && (
                            <button
                              type="button"
                              onClick={() => setOficioRespuesta(null)}
                              className="text-xs font-bold uppercase tracking-widest text-red-500"
                            >
                              Quitar
                            </button>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {esVehiculos && dictamenAutorizado && (
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-bold text-stone-700 mb-2">Número de dictamen previo y autorización (máx. 30 caracteres)</label>
                    <input
                      type="text"
                      value={numeroDictamen}
                      maxLength={30}
                      onChange={(e) => setNumeroDictamen(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
                      placeholder="Ej. DGA-123-2024"
                    />
                    <p className="text-xs text-stone-500 mt-1">{numeroDictamen.trim().length}/30 caracteres</p>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-stone-700 mb-2">Procedente para dictamen técnico</label>
                    <select
                      value={dictamenTecnicoEstado}
                      onChange={(e) => setDictamenTecnicoEstado(e.target.value as DictamenTecnicoEstado)}
                      className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
                    >
                      {DICTAMEN_TECNICO_ESTADOS.map((estado) => (
                        <option key={estado} value={estado}>{estado}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-stone-700 mb-2">Nota Informativa dictamen técnico</label>
                    <div className="flex flex-col gap-3 md:flex-row md:items-center">
                      <label className="flex-1 cursor-pointer">
                        <span className="sr-only">Adjuntar Nota Dictamen Técnico</span>
                        <input
                          type="file"
                          accept="application/pdf"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            setNotaDictamenTecnico(file ?? null);
                            e.target.value = '';
                          }}
                          className="hidden"
                        />
                        <div className="w-full px-4 py-3 rounded-xl border border-stone-200 bg-white hover:border-[#691c32] transition-colors text-sm text-stone-600">
                          {notaDictamenTecnico ? notaDictamenTecnico.name : 'Seleccionar archivo PDF (máx. 10 MB)'}
                        </div>
                      </label>
                      {notaDictamenTecnico && (
                        <button
                          type="button"
                          onClick={() => setNotaDictamenTecnico(null)}
                          className="text-xs font-bold uppercase tracking-widest text-red-500"
                        >
                          Quitar
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-stone-500 mt-2">Documento firmado por la Dirección General de Recursos Materiales.</p>
                    {isEditMode && existingDocFlags.notaDictamen && !notaDictamenTecnico && existingDocLinks.notaDictamen && (
                      <p className="text-xs text-stone-500 mt-2">Documento actual: <a className="text-[#691c32] underline" href={existingDocLinks.notaDictamen} target="_blank" rel="noreferrer">Descargar</a></p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-stone-700 mb-2">Estatus</label>
                    <select
                      value={dictamenStatus}
                      onChange={(e) => setDictamenStatus(e.target.value as DictamenStatus)}
                      className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
                    >
                      {DICTAMEN_STATUS.map((estado) => (
                        <option key={estado} value={estado}>{estado}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-stone-700 mb-2">Anexar oficio de respuesta a la unidad solicitante</label>
                    <div className="flex flex-col gap-3 md:flex-row md:items-center">
                      <label className="flex-1 cursor-pointer">
                        <span className="sr-only">Adjuntar oficio</span>
                        <input
                          type="file"
                          accept="application/pdf"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            setOficioRespuesta(file ?? null);
                            e.target.value = '';
                          }}
                          className="hidden"
                        />
                        <div className="w-full px-4 py-3 rounded-xl border border-stone-200 bg-white hover:border-[#691c32] transition-colors text-sm text-stone-600">
                          {oficioRespuesta ? oficioRespuesta.name : 'Seleccionar oficio PDF (máx. 10 MB)'}
                        </div>
                      </label>
                      {oficioRespuesta && (
                        <button
                          type="button"
                          onClick={() => setOficioRespuesta(null)}
                          className="text-xs font-bold uppercase tracking-widest text-red-500"
                        >
                          Quitar
                        </button>
                      )}
                    </div>
                    {isEditMode && existingDocFlags.oficio && !oficioRespuesta && existingDocLinks.oficio && (
                      <p className="text-xs text-stone-500 mt-2">Documento actual: <a className="text-[#691c32] underline" href={existingDocLinks.oficio} target="_blank" rel="noreferrer">Descargar</a></p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="space-y-6 rounded-2xl border border-amber-200 bg-amber-50/60 p-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-amber-800">Seguimiento presupuestal y recepción final</p>
              <p className="text-sm text-amber-900/70">Completa esta sección para notificar al Área Autorizadora que el expediente está listo para dictaminación final.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-bold text-stone-700 mb-2">Monto presupuestado ($)</label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={montoPresupuestado}
                  onChange={(e) => setMontoPresupuestado(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-stone-700 mb-2">Monto del estudio de mercado/cotización ($)</label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={montoEstudio}
                  onChange={(e) => setMontoEstudio(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
                  placeholder="0.00"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-bold text-stone-700 mb-2">Solicitud de Dictamen Técnico/Opinión</label>
              <textarea
                required
                maxLength={150}
                value={solicitudDictamen}
                onChange={(e) => setSolicitudDictamen(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none min-h-[88px]"
                placeholder="Describa brevemente la solicitud"
              />
              <p className="text-xs text-stone-500 mt-1">{solicitudDictamen.length}/150 caracteres</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-bold text-stone-700 mb-2">Número de solicitud origen</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={numeroSolicitudOrigen}
                  onChange={(e) => setNumeroSolicitudOrigen(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
                  placeholder="Ej. SOL-2024-051"
                />
                <p className="text-xs text-stone-500 mt-1">{numeroSolicitudOrigen.length}/80 caracteres</p>
              </div>
              <div>
                <label className="block text-sm font-bold text-stone-700 mb-2">Número de referencia</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={numeroReferencia}
                  onChange={(e) => setNumeroReferencia(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
                  placeholder="Ej. REF-045-24"
                />
                <p className="text-xs text-stone-500 mt-1">{numeroReferencia.length}/80 caracteres</p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-bold text-stone-700 mb-2">Fecha de recepción en la DGRM</label>
                <input
                  type="date"
                  required
                  value={fechaRecepcionDgrm}
                  onChange={(e) => setFechaRecepcionDgrm(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-stone-700 mb-2">Fecha recepción en Dictaminación</label>
                <input
                  type="date"
                  required
                  value={fechaRecepcionDictaminacion}
                  onChange={(e) => setFechaRecepcionDictaminacion(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-bold text-stone-700 mb-2">Documento final del flujo (PDF)</label>
              <div className="flex flex-col gap-3 md:flex-row md:items-center">
                <label className="flex-1 cursor-pointer">
                  <span className="sr-only">Adjuntar documento final</span>
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      setPostFlowDocumento(file ?? null);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <div className="w-full px-4 py-3 rounded-xl border border-stone-200 bg-white hover:border-[#691c32] transition-colors text-sm text-stone-600">
                    {postFlowDocumento ? postFlowDocumento.name : 'Seleccionar soporte PDF (máx. 10 MB)'}
                  </div>
                </label>
                {postFlowDocumento && (
                  <button
                    type="button"
                    onClick={() => setPostFlowDocumento(null)}
                    className="text-xs font-bold uppercase tracking-widest text-red-500"
                  >
                    Quitar
                  </button>
                )}
              </div>
              {isEditMode && existingDocFlags.postFlow && !postFlowDocumento && existingDocLinks.postFlow && (
                <p className="text-xs text-stone-500 mt-2">Documento actual: <a className="text-[#691c32] underline" href={existingDocLinks.postFlow} target="_blank" rel="noreferrer">Descargar</a></p>
              )}
              <p className="text-xs text-stone-500 mt-1">El archivo sustituirá cualquier versión previa y detona la notificación al Área Autorizadora.</p>
            </div>
            <div>
              <label className="block text-sm font-bold text-stone-700 mb-2">Observaciones complementarias (opcional)</label>
              <textarea
                maxLength={500}
                value={postFlowObservaciones}
                onChange={(e) => setPostFlowObservaciones(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none min-h-[96px]"
                placeholder="Notas internas o referencias adicionales"
              />
              <p className="text-xs text-stone-500 mt-1">{postFlowObservaciones.length}/500 caracteres</p>
            </div>
          </div>

          <div className="pt-4">
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#691c32] text-white py-3 rounded-xl font-bold hover:bg-[#5a182b] transition-all shadow-lg shadow-[#691c32]/20 disabled:opacity-50"
            >
              {loading ? 'Guardando...' : isEditMode ? 'Actualizar Solicitud' : 'Registrar Solicitud'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

const EditRequestPage = ({ user }: { user: User }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<{ request: RequestItem; documents: DocumentItem[] } | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(true);

  useEffect(() => {
    const fetchDetail = async () => {
      if (!id) {
        setDetail(null);
        setLoadingDetail(false);
        return;
      }
      try {
        setLoadingDetail(true);
        const res = await fetch(`${API_BASE_URL}/requests/${id}`);
        if (!res.ok) {
          throw new Error('No se pudo cargar la solicitud');
        }
        const data = await res.json();
        setDetail(data);
      } catch (error) {
        alert('No se pudo cargar la solicitud para edición');
        navigate('/solicitudes');
      } finally {
        setLoadingDetail(false);
      }
    };

    fetchDetail();
  }, [id, navigate]);

  if (!id) {
    return <p className="text-center text-sm text-red-500">Solicitud inválida</p>;
  }

  if (loadingDetail) {
    return <p className="text-center text-sm text-stone-500">Cargando información...</p>;
  }

  if (!detail) {
    return <p className="text-center text-sm text-red-500">No se encontró la solicitud</p>;
  }

  return (
    <RequestForm
      user={user}
      mode="edit"
      requestId={Number(id)}
      initialRequest={detail.request}
      initialDocuments={detail.documents}
    />
  );
};

const RequestList = ({ user }: { user: User }) => {
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRequest, setSelectedRequest] = useState<RequestItem | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const fetchRequests = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/requests`); 
      const data = await res.json();
      setRequests(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchHistory = async (id: number) => {
    setHistoryLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/requests/${id}/history`);
      const data = await res.json();
      setHistory(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const openHistoryModal = (req: RequestItem) => {
    setSelectedRequest(req);
    setHistory([]);
    fetchHistory(req.id);
  };

  const closeHistoryModal = () => {
    setSelectedRequest(null);
    setHistory([]);
    setHistoryLoading(false);
  };

  const historyEvents = mapHistoryToEvents(history);

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleDelete = async (id: number) => {
    if (!confirm('¿Está seguro de eliminar esta solicitud?')) return;
    try {
      const res = await fetch(`${API_BASE_URL}/requests/${id}`, { method: 'DELETE' });
      fetchRequests();
    } catch (err) {
      alert('Error al eliminar');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-stone-800">Listado General de Solicitudes</h2>
          <p className="text-stone-500">Consulta el estado actual de todas las peticiones registradas.</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-stone-50 border-bottom border-stone-200">
                <th className="px-6 py-4 text-xs font-bold text-stone-500 uppercase tracking-wider">ID</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-500 uppercase tracking-wider">Dependencia</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-500 uppercase tracking-wider">Tipo</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-500 uppercase tracking-wider">Fecha</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-500 uppercase tracking-wider">Monto</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-500 uppercase tracking-wider">Estatus</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-500 uppercase tracking-wider">Usuario</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-500 uppercase tracking-wider">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr><td colSpan={7} className="px-6 py-10 text-center text-stone-400">Cargando datos...</td></tr>
              ) : requests.length === 0 ? (
                <tr><td colSpan={7} className="px-6 py-10 text-center text-stone-400">No hay solicitudes registradas.</td></tr>
              ) : (
                requests.map((req) => (
                  <tr key={req.id} className="hover:bg-stone-50 transition-colors">
                    <td className="px-6 py-4 font-mono text-xs text-stone-400">#{req.id}</td>
                    <td className="px-6 py-4 font-medium text-stone-800">{req.dependencia}</td>
                    <td className="px-6 py-4 text-xs font-semibold text-[#691c32]">
                      <div className="flex flex-col">
                        <span>{req.tipo_solicitud}</span>
                        {(req.tipo_solicitud === 'Opinión Técnica' || req.tipo_solicitud === 'Dictamen Previo' || req.tipo_solicitud === 'Dictamen Técnico') && (
                          <span className="text-[10px] uppercase tracking-wide text-stone-400">
                            {req.opinion_estado ? `${req.opinion_estado} · ` : ''}
                            Vehículos: {req.es_vehiculos ? 'Sí' : 'No'} · Procedencia: {req.dictamen_autorizado ? 'Sí' : 'No'}
                            {req.es_vehiculos && req.dictamen_autorizado
                              ? ` · Dictamen Técnico: ${req.dictamen_tecnico_estado ?? '—'} · Estatus: ${req.dictamen_status ?? '—'}`
                              : ` · Estatus: ${req.dictamen_status ?? '—'}`}
                          </span>
                        )}
                        {req.tipo_solicitud === 'Dictamen Previo' && (
                          <span className="text-[10px] uppercase tracking-wide text-stone-400">
                            Capítulos: {req.capitulos?.length ? req.capitulos.join(', ') : '—'}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-stone-600">{req.fecha_solicitud}</td>
                    <td className="px-6 py-4 text-sm font-bold text-stone-800">${req.monto.toLocaleString()}</td>
                    <td className="px-6 py-4">
                      <span className={cn("px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border", getStatusChipClasses(req.estatus))}>
                        {req.estatus}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-stone-500">{req.user_name}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <Link 
                          to={`/solicitudes/${req.id}`}
                          className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded transition-all"
                          title="Ver Detalle"
                        >
                          <Eye size={16} />
                        </Link>
                        {user.role === 'Administrador' && (
                          <Link
                            to={`/solicitudes/${req.id}/editar`}
                            className="p-1.5 text-stone-400 hover:text-amber-600 hover:bg-amber-50 rounded transition-all"
                            title="Editar"
                          >
                            <Edit size={16} />
                          </Link>
                        )}
                        <button 
                          onClick={() => openHistoryModal(req)}
                          className="p-1.5 text-stone-400 hover:text-[#691c32] hover:bg-[#691c32]/5 rounded transition-all"
                          title="Ver Historial"
                        >
                          <History size={16} />
                        </button>
                        {user.role === 'Administrador' && (
                          <button 
                            onClick={() => handleDelete(req.id)}
                            className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded transition-all"
                            title="Eliminar"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* History Modal */}
      <AnimatePresence>
        {selectedRequest && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="bg-[#691c32] p-6 text-white flex justify-between items-center">
                <div>
                  <h3 className="text-xl font-bold">Historial de Solicitud #{selectedRequest.id}</h3>
                  <p className="text-white/70 text-xs uppercase tracking-widest">{selectedRequest.dependencia}</p>
                </div>
                <button onClick={closeHistoryModal} className="p-2 hover:bg-white/10 rounded-full">
                  <LogOut size={20} className="rotate-180" />
                </button>
              </div>
              <div className="p-6 max-h-[60vh] space-y-6 overflow-y-auto">
                <RequestTimeline 
                  events={historyEvents}
                  loading={historyLoading}
                  statusStyles={STATUS_STYLES}
                  fallbackStyle={DEFAULT_STATUS_STYLE}
                />
                {selectedRequest.observaciones && (
                  <div className="p-4 bg-stone-50 rounded-xl border border-stone-200">
                    <p className="text-xs font-bold text-stone-400 uppercase mb-2">Observaciones</p>
                    <p className="text-sm text-stone-600 italic">"{selectedRequest.observaciones}"</p>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const AuthorizationPage = ({ user }: { user: User }) => {
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<RequestItem | null>(null);
  const [newStatus, setNewStatus] = useState('');
  const [obs, setObs] = useState('');

  const fetchRequests = async () => {
    try {
      // ✅ CORRECCIÓN: Usar comillas invertidas ` ` en lugar de ' '
      const res = await fetch(`${API_BASE_URL}/requests`);
      const data = await res.json();
      
      // Filtramos para que el administrador solo vea lo que no está terminado o rechazado
      // Asegúrate de que en tu DB la columna sea 'estatus'
      const pendientes = data.filter((r: any) => 
        r.estatus !== 'Concluido' && r.estatus !== 'Rechazado'
      );
      
      setRequests(pendientes);
    } catch (err) {
      console.error("Error al obtener solicitudes:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleUpdate = async () => {
    if (!selected || !newStatus) return;
    try {
      // ✅ Aquí ya tenías bien las comillas invertidas, ¡bien hecho!
      const res = await fetch(`${API_BASE_URL}/requests/${selected.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          estatus: newStatus, 
          observaciones: obs,
          updated_by: user.id // Es buena práctica saber quién autorizó
        })
      });

      if (res.ok) {
        alert('Estado actualizado correctamente');
        setSelected(null);
        setNewStatus('');
        setObs('');
        fetchRequests(); // Recargamos la lista para que desaparezca la que ya se procesó
      }
    } catch (err) {
      alert('Error al conectar con el servidor');
    }
  };

  return (
    <div className="space-y-6">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-stone-800">Panel de Autorizaciones</h2>
        <p className="text-stone-500">Gestione y dictamine las solicitudes pendientes de revisión.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {loading ? (
            <div className="p-10 text-center text-stone-400">Cargando...</div>
          ) : requests.length === 0 ? (
            <div className="p-10 text-center text-stone-400 bg-white rounded-2xl border border-dashed border-stone-200">No hay solicitudes pendientes de autorización.</div>
          ) : (
            requests.map(req => (
              <motion.div 
                key={req.id}
                layoutId={`req-${req.id}`}
                onClick={() => setSelected(req)}
                className={cn(
                  "bg-white p-6 rounded-2xl shadow-sm border transition-all cursor-pointer hover:shadow-md",
                  selected?.id === req.id ? "border-[#691c32] ring-1 ring-[#691c32]" : "border-stone-200"
                )}
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">#{req.id}</p>
                    <h3 className="font-bold text-stone-800 text-lg">{req.dependencia}</h3>
                    <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#691c32]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-[#691c32]">
                      <FileText size={12} />
                      <span>{req.tipo_solicitud}</span>
                    </div>
                    {(req.tipo_solicitud === 'Opinión Técnica' || req.tipo_solicitud === 'Dictamen Previo' || req.tipo_solicitud === 'Dictamen Técnico') && req.opinion_estado && (
                      <p className="text-[10px] font-semibold text-stone-500 mt-1">{req.opinion_estado}</p>
                    )}
                    {(req.tipo_solicitud === 'Opinión Técnica' || req.tipo_solicitud === 'Dictamen Previo' || req.tipo_solicitud === 'Dictamen Técnico') && (
                      <div className="text-[10px] text-stone-500 mt-1 space-y-0.5">
                        <p>
                          Vehículos: {req.es_vehiculos ? 'Sí' : 'No'}
                          {req.es_vehiculos ? ` · Dictamen OM: ${req.dictamen_autorizado ? 'Sí' : 'No'}` : ''}
                        </p>
                        {req.dictamen_autorizado ? (
                          <p>
                            Dictamen Técnico: {req.dictamen_tecnico_estado ?? '—'} · Estatus: {req.dictamen_status ?? '—'}
                          </p>
                        ) : null}
                      </div>
                    )}
                  </div>
                  <span className="text-lg font-bold text-[#691c32]">${req.monto.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between text-sm text-stone-500">
                  <div className="flex items-center gap-2">
                    <FileText size={14} />
                    <span>{req.fecha_solicitud}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle size={14} className="text-amber-500" />
                    <span className="font-medium text-amber-600">{req.estatus}</span>
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </div>

        <div className="lg:col-span-1">
          <AnimatePresence mode="wait">
            {selected ? (
              <motion.div 
                key="detail"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="bg-white p-8 rounded-2xl shadow-lg border border-stone-200 sticky top-24"
              >
                <h3 className="text-xl font-bold text-stone-800 mb-6">Dictaminar Solicitud</h3>
                <div className="space-y-6">
                  <div>
                    <label className="block text-xs font-bold text-stone-500 uppercase tracking-wider mb-2">Nuevo Estatus</label>
                    <select 
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
                    >
                      <option value="">Seleccione acción...</option>
                      <option value="En proceso">En proceso</option>
                      <option value="Rechazado">Rechazado</option>
                      <option value="Concluido">Concluido</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-500 uppercase tracking-wider mb-2">Observaciones</label>
                    <textarea 
                      rows={4}
                      value={obs}
                      onChange={(e) => setObs(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none resize-none"
                      placeholder="Escriba aquí los motivos o comentarios..."
                    />
                  </div>
                  <div className="flex gap-3 pt-4">
                    <button 
                      onClick={() => setSelected(null)}
                      className="flex-1 py-3 rounded-xl font-bold text-stone-500 bg-stone-100 hover:bg-stone-200 transition-all"
                    >
                      Cancelar
                    </button>
                    <button 
                      onClick={handleUpdate}
                      className="flex-1 py-3 rounded-xl font-bold text-white bg-[#691c32] hover:bg-[#5a182b] transition-all shadow-lg shadow-[#691c32]/20"
                    >
                      Actualizar
                    </button>
                  </div>
                </div>
              </motion.div>
            ) : (
              <div className="bg-stone-50 p-8 rounded-2xl border border-dashed border-stone-200 text-center text-stone-400 h-64 flex flex-col items-center justify-center">
                <CheckCircle size={48} className="mb-4 opacity-20" />
                <p>Seleccione una solicitud para ver detalles y dictaminar.</p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

const StatsPage = () => {
  const [stats, setStats] = useState<any>(null);
  const [requests, setRequests] = useState<RequestItem[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      const [resStats, resRequests] = await Promise.all([
        fetch(`${API_BASE_URL}/stats`),
        fetch(`${API_BASE_URL}/requests`)
      ]);
      setStats(await resStats.json());
      setRequests(await resRequests.json());
    };
    fetchData();
  }, []);

  const generatePDF = () => {
    const doc = new jsPDF();
    
    // Header
    doc.setFillColor(105, 28, 50); // #691c32
    doc.rect(0, 0, 210, 40, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.text('REPORTE GLOBAL DE SOLICITUDES', 105, 20, { align: 'center' });
    doc.setFontSize(10);
    doc.text('OFICIALÍA MAYOR - GOBIERNO DEL ESTADO DE MÉXICO', 105, 30, { align: 'center' });
    
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(12);
    doc.text(`Fecha de generación: ${new Date().toLocaleString()}`, 15, 50);

    const tableData = requests.map(r => [
      r.id,
      r.dependencia,
      r.tipo_solicitud,
      r.capitulos?.join(', ') ?? '—',
      r.fecha_solicitud,
      `$${r.monto.toLocaleString()}`,
      r.estatus,
      r.user_name
    ]);

    autoTable(doc, {
      startY: 60,
      head: [['ID', 'Dependencia', 'Tipo', 'Capítulos', 'Fecha', 'Monto', 'Estatus', 'Solicitante']],
      body: tableData,
      headStyles: { fillColor: [105, 28, 50] },
      alternateRowStyles: { fillColor: [245, 245, 245] }
    });

    doc.save('reporte-edomex-om.pdf');
  };

  if (!stats) return <div className="p-10 text-center">Cargando estadísticas...</div>;

  const pieData = stats.stats.map((s: any) => ({ name: s.estatus, value: s.count }));
  const barData = stats.byDependencia.map((d: any) => ({ name: d.dependencia, total: d.total }));

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-stone-800">Estadísticas y Reportes</h2>
          <p className="text-stone-500">Visualización de datos y generación de informes oficiales.</p>
        </div>
        <button 
          onClick={generatePDF}
          className="flex items-center gap-2 bg-[#691c32] text-white px-6 py-3 rounded-xl font-bold hover:bg-[#5a182b] transition-all shadow-lg shadow-[#691c32]/20"
        >
          <Download size={20} />
          Generar Reporte PDF
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-stone-200">
          <h3 className="text-lg font-bold text-stone-800 mb-6">Distribución por Estatus</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {pieData.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-8 rounded-2xl shadow-sm border border-stone-200">
          <h3 className="text-lg font-bold text-stone-800 mb-6">Monto Total por Dependencia</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                <Tooltip cursor={{ fill: '#f5f5f5' }} />
                <Bar dataKey="total" fill="#691c32" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

const AdminPage = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [newUser, setNewUser] = useState({ username: '', password: '', role: 'UsuarioG', name: '' });

  const fetchUsers = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/users`);
      setUsers(await res.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE_URL}/users`,{
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newUser)
      });
      if (res.ok) {
        alert('Usuario creado');
        setShowAdd(false);
        setNewUser({ username: '', password: '', role: 'UsuarioG', name: '' });
        fetchUsers();
      }
    } catch (err) {
      alert('Error al crear usuario');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-stone-800">Administración del Sistema</h2>
          <p className="text-stone-500">Gestión de usuarios y configuración global.</p>
        </div>
        <button 
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 bg-[#691c32] text-white px-6 py-3 rounded-xl font-bold hover:bg-[#5a182b] transition-all shadow-lg shadow-[#691c32]/20"
        >
          <UserPlus size={20} />
          Nuevo Usuario
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden">
        <div className="p-6 border-b border-stone-100 flex items-center gap-2">
          <Users size={20} className="text-[#691c32]" />
          <h3 className="font-bold text-stone-800">Usuarios Registrados</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-stone-50">
                <th className="px-6 py-4 text-xs font-bold text-stone-500 uppercase tracking-wider">Nombre</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-500 uppercase tracking-wider">Usuario</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-500 uppercase tracking-wider">Rol</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-500 uppercase tracking-wider">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {users.map(u => (
                <tr key={u.id} className="hover:bg-stone-50 transition-colors">
                  <td className="px-6 py-4 font-medium text-stone-800">{u.name}</td>
                  <td className="px-6 py-4 text-sm text-stone-500">{u.username}</td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border",
                      u.role === 'Administrador' ? "bg-purple-50 text-purple-600 border-purple-200" :
                      u.role === 'AreaA' ? "bg-blue-50 text-blue-600 border-blue-200" :
                      "bg-stone-50 text-stone-600 border-stone-200"
                    )}>
                      {u.role}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <button className="text-stone-400 hover:text-[#691c32] p-1 transition-colors">
                      <Edit size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add User Modal */}
      <AnimatePresence>
        {showAdd && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="bg-[#691c32] p-6 text-white flex justify-between items-center">
                <h3 className="text-xl font-bold">Crear Nuevo Usuario</h3>
                <button onClick={() => setShowAdd(false)} className="p-2 hover:bg-white/10 rounded-full">
                  <LogOut size={20} className="rotate-180" />
                </button>
              </div>
              <form onSubmit={handleAddUser} className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Nombre Completo</label>
                  <input 
                    type="text" required
                    value={newUser.name}
                    onChange={e => setNewUser({...newUser, name: e.target.value})}
                    className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Usuario</label>
                  <input 
                    type="text" required
                    value={newUser.username}
                    onChange={e => setNewUser({...newUser, username: e.target.value})}
                    className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Contraseña</label>
                  <input 
                    type="password" required
                    value={newUser.password}
                    onChange={e => setNewUser({...newUser, password: e.target.value})}
                    className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-500 uppercase mb-2">Rol</label>
                  <select 
                    value={newUser.role}
                    onChange={e => setNewUser({...newUser, role: e.target.value as Role})}
                    className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-[#691c32] outline-none"
                  >
                    <option value="UsuarioG">Usuario General (UsuarioG)</option>
                    <option value="AreaA">Responsable de Área (AreaA)</option>
                    <option value="Administrador">Administrador</option>
                  </select>
                </div>
                <button 
                  type="submit"
                  className="w-full bg-[#691c32] text-white py-3 rounded-xl font-bold hover:bg-[#5a182b] transition-all shadow-lg shadow-[#691c32]/20 mt-4"
                >
                  Guardar Usuario
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const Dashboard = ({ user }: { user: User }) => {
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    fetch(`${API_BASE_URL}/stats`).then(res => res.json()).then(setStats);
  }, []);

  const cards = [
    { label: 'Pendientes', value: stats?.stats.find((s: any) => s.estatus === 'Pendiente')?.count || 0, color: 'text-amber-600', bg: 'bg-amber-50' },
    { label: 'En Proceso', value: stats?.stats.find((s: any) => s.estatus === 'En proceso')?.count || 0, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Concluidos', value: stats?.stats.find((s: any) => s.estatus === 'Concluido')?.count || 0, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Rechazados', value: stats?.stats.find((s: any) => s.estatus === 'Rechazado')?.count || 0, color: 'text-red-600', bg: 'bg-red-50' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-stone-800">Bienvenido, {user.name}</h2>
        <p className="text-stone-500">Resumen general del sistema de gestión.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {cards.map((card, idx) => (
          <motion.div 
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className={cn("p-6 rounded-2xl border border-stone-200 shadow-sm", card.bg)}
          >
            <p className="text-xs font-bold text-stone-400 uppercase tracking-widest mb-1">{card.label}</p>
            <p className={cn("text-3xl font-bold", card.color)}>{card.value}</p>
          </motion.div>
        ))}
      </div>

      <div className="bg-white p-8 rounded-2xl border border-stone-200 shadow-sm">
        <h3 className="text-lg font-bold text-stone-800 mb-6">Acciones Rápidas</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {user.role !== 'AreaA' && (
            <Link to="/registro" className="flex items-center gap-4 p-4 rounded-xl border border-stone-100 hover:border-[#691c32] hover:bg-[#691c32]/5 transition-all group">
              <div className="bg-[#691c32] text-white p-3 rounded-lg group-hover:scale-110 transition-transform">
                <Plus size={24} />
              </div>
              <div>
                <p className="font-bold text-stone-800">Nueva Solicitud</p>
                <p className="text-xs text-stone-400">Registrar una petición</p>
              </div>
            </Link>
          )}
          <Link to="/solicitudes" className="flex items-center gap-4 p-4 rounded-xl border border-stone-100 hover:border-[#691c32] hover:bg-[#691c32]/5 transition-all group">
            <div className="bg-stone-800 text-white p-3 rounded-lg group-hover:scale-110 transition-transform">
              <List size={24} />
            </div>
            <div>
              <p className="font-bold text-stone-800">Ver Listado</p>
              <p className="text-xs text-stone-400">Consultar todas las solicitudes</p>
            </div>
          </Link>
          {(user.role === 'AreaA' || user.role === 'Administrador') && (
            <Link to="/reportes" className="flex items-center gap-4 p-4 rounded-xl border border-stone-100 hover:border-[#691c32] hover:bg-[#691c32]/5 transition-all group">
              <div className="bg-amber-600 text-white p-3 rounded-lg group-hover:scale-110 transition-transform">
                <BarChart3 size={24} />
              </div>
              <div>
                <p className="font-bold text-stone-800">Estadísticas</p>
                <p className="text-xs text-stone-400">Ver gráficas y reportes</p>
              </div>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<string[]>([]);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    return (localStorage.getItem('edomex_theme') as 'light' | 'dark') ?? 'light';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('theme-dark', theme === 'dark');
    localStorage.setItem('edomex_theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme(prev => (prev === 'light' ? 'dark' : 'light'));

  useEffect(() => {
    const savedUser = localStorage.getItem('edomex_user');
    if (savedUser) setUser(JSON.parse(savedUser));
    setLoading(false);
  }, []);

  useEffect(() => {
    if (user && (user.role === 'AreaA' || user.role === 'Administrador')) {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}`);
      
      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'NEW_REQUEST') {
          setNotifications(prev => [data.message, ...prev]);
          // Simple browser notification if supported
          if ("Notification" in window && Notification.permission === "granted") {
            new Notification("Nueva Solicitud Edomex", { body: data.message });
          }
        } else if (data.type === 'READY_FOR_AUTH') {
          setNotifications(prev => [data.message, ...prev]);
          if ("Notification" in window && Notification.permission === "granted") {
            new Notification("Solicitud lista para autorización", { body: data.message });
          }
        }
      };

      return () => ws.close();
    }
  }, [user]);

  const handleLogin = (userData: User) => {
    setUser(userData);
    localStorage.setItem('edomex_user', JSON.stringify(userData));
    if ("Notification" in window) {
      Notification.requestPermission();
    }
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('edomex_user');
  };

  if (loading) return null;

  if (!user) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <Router>
      <div className={cn(
        "min-h-screen transition-colors",
        theme === 'dark' ? 'bg-[#050505] text-[#f6edd3]' : 'bg-stone-100'
      )}>
        <Navbar 
          user={user} 
          onLogout={handleLogout} 
          notifications={notifications}
          clearNotifications={() => setNotifications([])}
          theme={theme}
          toggleTheme={toggleTheme}
        />
        <Sidebar role={user.role} theme={theme} />
        
        <main className={cn("md:ml-64 pt-24 pb-12 px-6 lg:px-10 transition-colors", theme === 'dark' ? 'text-[#f6edd3]' : '')}>
          <AnimatePresence mode="wait">
            <Routes>
              <Route path="/dashboard" element={<Dashboard user={user} />} />
              <Route path="/registro" element={
                user.role === 'UsuarioG' || user.role === 'Administrador' 
                  ? <RequestForm user={user} /> 
                  : <Navigate to="/dashboard" />
              } />
              <Route path="/solicitudes" element={<RequestList user={user} />} />
              <Route path="/solicitudes/:id/editar" element={
                user.role === 'Administrador'
                  ? <EditRequestPage user={user} />
                  : <Navigate to="/dashboard" />
              } />
              <Route path="/solicitudes/:id" element={<RequestDetailPage user={user} />} />
              <Route path="/autorizaciones" element={
                user.role === 'AreaA' || user.role === 'Administrador' 
                  ? <AuthorizationPage user={user} /> 
                  : <Navigate to="/dashboard" />
              } />
              <Route path="/reportes" element={
                user.role === 'AreaA' || user.role === 'Administrador' 
                  ? <StatsPage /> 
                  : <Navigate to="/dashboard" />
              } />
              <Route path="/admin" element={
                user.role === 'Administrador' 
                  ? <AdminPage /> 
                  : <Navigate to="/dashboard" />
              } />
              <Route path="*" element={<Navigate to="/dashboard" />} />
            </Routes>
          </AnimatePresence>
        </main>
      </div>
    </Router>
  );
}
