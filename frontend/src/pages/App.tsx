import { DraftWriter } from '../utils/draft-writer';
import { sessionWarningStage } from '../utils/session-warning';
import { VolatileDraft } from '../utils/volatile-draft';
import { CopyOnDoubleClick, directoryClipboardNumber } from '../components/CopyOnDoubleClick';
import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ShiftHandovers } from '../components/ShiftHandovers';
import { CurrencyFilter, currencyVisible } from '../components/CurrencyFilter';
import { AuditCaptureStatus } from '../components/AuditCaptureStatus';
import type { CurrencySelection } from '../components/CurrencyFilter';
import { HandoverIdentity } from '../components/HandoverIdentity';
import type { HandoverIdentityData } from '../components/HandoverIdentity';
import { nioCentCoins } from '../utils/nio-cent-coins';
import { createFinancialRequestId } from '../utils/financial-request-id';
import { DirectoryWriteIntent } from '../utils/directory-write-intent';
import { buildSafeExportTable, escapeExportHtml } from '../utils/export-html';
import { downloadExport, exportFilename } from '../utils/export-download';
import { createTemporaryPassword } from '../utils/temporary-password';
import { startVisiblePolling } from '../utils/visible-polling';
import { InFlightReads } from '../utils/in-flight-reads';
import { summarizeTransferNotifications } from '../utils/notification-summary';
import { removeLegacyOperationalCache, SessionCache } from '../utils/session-cache';
import type { ChangeEvent, ClipboardEvent, FormEvent, InputHTMLAttributes, KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowDown,
  ArrowUp,
  ArrowDownAZ,
  ArrowDownLeft,
  ArrowUpDown,
  ArrowUpRight,
  ArrowUpZA,
  ArrowRightLeft,
  Banknote,
  Ban,
  BookOpen,
  BookUser,
  Building2,
  Calculator,
  Camera,
  CalendarDays,
  Clock3,
  ClipboardCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Coins,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FileDown,
  FileSpreadsheet,
  FileText,
  GripHorizontal,
  Landmark,
  KeyRound,
  LockKeyhole,
  LogIn,
  LogOut,
  Menu,
  Plus,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Save,
  Scale,
  Search,
  ShieldCheck,
  UserRound,
  UserCog,
  Users,
  Trash2,
  X,
} from 'lucide-react';
import { AdminDashboard } from '../components/AdminDashboard';
import { MfaLogin } from '../components/MfaLogin';
import type { MfaChallenge } from '../components/MfaLogin';

type ScreenId =
  | 'login'
  | 'dashboard'
  | 'shifts'
  | 'transactions'
  | 'transfers'
  | 'dollar-purchases'
  | 'directory'
  | 'cash-count'
  | 'pending'
  | 'banks'
  | 'branches'
  | 'accounts'
  | 'catalogs'
  | 'commissions'
  | 'exchange-rate'
  | 'reports-hub'
  | 'reports'
  | 'commission-reports'
  | 'general-consolidation'
  | 'imports'
  | 'users'
  | 'role-permissions'
  | 'audit';

type InputKind = 'text' | 'select' | 'multiselect' | 'textarea' | 'password';
type SortDirection = 'asc' | 'desc' | null;
type StatusFilter = 'all' | 'active' | 'inactive';
type PeriodFilter = { startDate: string; endDate: string; startTime: string; endTime: string };
type CrudRow = Record<string, string>;
type CatalogApiRow = Record<string, string | number | null>;

type AuthUser = {
  id: string;
  fullName: string;
  username: string;
  roleId: string;
  roleCode: string;
  roleName: string;
  permissions: string[];
  mustChangePassword: boolean;
  sessionVersion: number;
  profilePhoto: string | null;
};

type LoginResponse = {
  token: string;
  expiresIn: number;
  user: AuthUser;
};

type NavItem = {
  id: ScreenId;
  label: string;
  route: string;
  icon: LucideIcon;
};

type NavGroup = {
  item: NavItem;
  children?: NavItem[];
};

type CrudColumn = {
  key: string;
  label: string;
  inputKind?: InputKind;
  options?: string[];
  hiddenInTable?: boolean;
  hiddenInForm?: boolean;
  readOnly?: boolean;
};

type TableColumn = CrudColumn & {
  valueGetter?: (row: CrudRow) => string;
};

type CrudConfig = {
  storageKey: string;
  title: string;
  description: string;
  idPrefix: string;
  columns: CrudColumn[];
  rows: CrudRow[];
};

type ScreenHeader = {
  eyebrow: string;
  title: string;
};

type ModalMode = 'create' | 'edit' | 'view';
type CashCurrency = 'NIO' | 'USD';

type ProcessField = {
  label: string;
  kind?: InputKind;
  placeholder?: string;
  options?: string[];
};

type CashDenomination = {
  id: string;
  value: number;
  label: string;
};

type CashPileDraft = {
  groups?: string;
  loose?: string;
};

type ShiftBankBalanceDraft = Record<string, string>;
type ConsolidationBalance = {
  initial?: string;
  system?: string;
  systemIncome?: string;
  systemExpense?: string;
};

type ExchangeRate = {
  buy: string;
  sell: string;
};

type ExchangeRateKind = 'Compra' | 'Venta';

type ShiftCashLine = { denomination: number; piles25: number; loose: number };
type ShiftCashCount = { total: number; lines: ShiftCashLine[] };
type ShiftDetail = {
  write_locked?: boolean;
  closure_requested?: boolean;
  closure_version?: string | null;
  handover?: HandoverIdentityData | null;
  database_id: string;
  id: string;
  fecha_apertura?: string;
  fecha_cierre?: string | null;
  id_sucursal: string;
  estado: string;
  sucursal: string;
  caja: string;
  cajero: string;
  efectivo_inicial_nio: string;
  efectivo_inicial_usd: string;
  efectivo_final_nio: string | null;
  efectivo_final_usd: string | null;
  cambio_nio: string;
  solicitud_estado: string | null;
  solicitud_observaciones?: string | null;
  observaciones_apertura?: string;
  observaciones_cierre?: string;
  cashCounts: Record<string, Partial<Record<CashCurrency, ShiftCashCount>>>;
  expectedCash: Record<CashCurrency, number>;
  expectedGeneral?: Record<CashCurrency, number>;
  expectedGeneralRate?: number;
  dollarPurchases?: { usd: number; differenceNio: number };
  pendingCash: Record<CashCurrency, number>;
  balances: Array<{
    account_id: string;
    account: string;
    entity: string;
    currency: CashCurrency;
    initial: string;
    income: string;
    expense: string;
    calculated: string;
    system: string | null;
    system_income: string | null;
    system_expense: string | null;
    difference: string | null;
  }>;
  availableAccounts: Array<{
    account_id: string;
    account: string;
    entity: string;
    currency: CashCurrency;
  }>;
  availableMovements: Array<{
    entity: string;
    code: string;
    name: string;
    direction: 'Ingreso' | 'Salida';
    accountDirection: 'Ingreso' | 'Salida' | null;
    affectsAccount: boolean;
    currencies: CashCurrency[];
  }>;
};

type BranchCatalogRow = {
  id: string;
  nombre: string;
  cajeros: string;
  estado: string;
};

type ShiftNotification = {
  handover_sender?: string;
  handover_receiver?: string;
  handover_destination?: string;
  handover_mode?: string;
  shift_state?: string;
  id: string;
  created_at: string;
  kind: 'CLOSE_REQUEST' | 'SHIFT_CLOSED' | 'PENDING_PAID' | 'TRANSFER_RECORDED' | 'SHIFT_HANDOVER';
  shift_id: string;
  shift_code: string;
  cashier: string;
  branch: string;
  register: string;
  observations: string;
  amount: string | null;
  currency: CashCurrency | null;
  transfer_type: 'EFECTIVO' | 'CUENTA_BANCARIA' | null;
  transfer_direction: 'ENTRA' | 'SALE' | null;
  transfer_entity: string | null;
  transfer_account: string | null;
};

type TransactionApiRow = {
  edit_version?:string;
  shift_id?: string;
  historicalCorrection?: boolean;
  closedShift?: boolean;
  digitalsettlement?: boolean;
  database_id: string;
  id: string;
  id_grupo_transacciones: string;
  codigo_operacion: string;
  orden_grupo: number;
  fecha_transaccion: string;
  monto: string;
  moneda: CashCurrency;
  direccion: 'ENTRA' | 'SALE';
  estado: 'REGISTRADA' | 'ANULADA' | 'CORREGIDA';
  entidad: string;
  codigo_movimiento: string;
  movimiento: string;
  cajero: string;
  sucursal: string;
  pendiente: string | null;
  pending_database_id: string | null;
  pending_type: 'POR_COBRAR' | 'POR_PAGAR' | null;
  pending_status: 'PENDIENTE' | 'ABONADO' | 'VENCIDO' | null;
  pending_balance: string | null;
  descripcion: string;
};

type TransactionCashCountApiLine = {
  denomination: number;
  piles25: number;
  loose: number;
};

type TransactionDetailApi = {
  editVersion?:string;
  transaction: TransactionApiRow;
  rates: { buy: number; sell: number };
  settlement: {
    shared?: boolean;
    primaryDirection?: 'ENTRA' | 'SALE';
    primaryRateKind: 'COMPRA' | 'VENTA';
    changeRateKind: 'COMPRA' | 'VENTA';
    expectedChange: Record<CashCurrency, number>;
    primaryCounts: Record<CashCurrency, TransactionCashCountApiLine[]>;
    changeCounts: Record<CashCurrency, TransactionCashCountApiLine[]>;
  };
};

type TransactionGroupDetailApi = {
  editVersion?:string;
  details: TransactionDetailApi[];
  compensations: Array<{ codigo_pendiente: string; monto: string; moneda: CashCurrency; contraparte?: string; observaciones?: string; id_transaccion?: string; id_abono?: string; pending_database_id?: string }>;
};

type ShiftAccessSummary = Pick<ShiftDetail, 'database_id' | 'estado' | 'sucursal' | 'caja'>;

type PendingPaymentDetailApi = Omit<TransactionGroupDetailApi, 'compensations'> & {
  compensations: Array<TransactionGroupDetailApi['compensations'][number] & { original_transaction_id: string; id_lote_liquidacion: string | null; fecha_abono: string; tasa_compra_usada: string; tasa_venta_usada: string }>;
  cash: Array<{ id_lote_liquidacion: string; tipo: string; moneda: CashCurrency; denomination: string; piles25: number; loose: number }>;
};

function touchRowDetail(open: () => void) {
  let start: { x: number; y: number; id: number } | null = null;
  return {
    onPointerDown: (event: ReactPointerEvent<HTMLTableRowElement>) => {
      start = event.pointerType === 'touch' && !(event.target as HTMLElement).closest('button,input,a,select,textarea,label')
        ? { x: event.clientX, y: event.clientY, id: event.pointerId } : null;
    },
    onPointerCancel: () => { start = null; },
    onPointerUp: (event: ReactPointerEvent<HTMLTableRowElement>) => {
      const tap = start;
      start = null;
      if (tap && tap.id === event.pointerId && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) < 10) open();
    },
  };
}

type PendingApiRow = {
  database_id: string;
  id: string;
  transaction_database_id: string;
  shift_database_id: string;
  transaction_id: string;
  tipo: 'POR_COBRAR' | 'POR_PAGAR';
  estado: 'PENDIENTE' | 'ABONADO' | 'PAGADO' | 'VENCIDO' | 'CANCELADO';
  monto_original: string;
  saldo_pendiente: string;
  fecha_creacion: string;
  fecha_modificacion: string;
  contraparte: string;
  moneda: CashCurrency;
  entidad: string;
  codigo_movimiento: string;
  movimiento: string;
  cajero: string;
  sucursal: string;
  estado_turno: string;
};

type CreatedTransactionBatch = {
  groupId: string;
  operationCode: number;
  createdAt: string;
  transactions: Array<{
    id: string;
    order: number;
    entityCode: string;
    movementCode: string;
    movement: string;
    currencyCode: CashCurrency;
    amount: number;
    direction: 'ENTRA' | 'SALE';
    pendingName: string;
    description: string;
  }>;
};

type TransferApiRow = {
  edit_version?: string;
  database_id: string; id: string; id_turno: string; fecha_transferencia: string;
  tipo: 'EFECTIVO' | 'CUENTA_BANCARIA'; direccion: 'ENTRA' | 'SALE'; moneda: CashCurrency;
  monto: string; descripcion: string; estado: 'ACTIVO' | 'INACTIVO'; id_cuenta: string | null; cuenta: string | null;
  entidad: string | null;
  cajero: string; sucursal: string; caja: string; cashLines?: TransactionCashCountApiLine[];
};
type TransferContext = {
  shifts: Array<{ id: string; branch_id: string; code: string; cashier: string; branch: string; register: string }>;
  accounts: Array<{ id: string; alias: string; currency: CashCurrency; entity: string; branch_id: string | null }>;
};

type DollarPurchaseApiRow = {
  database_id: string;
  id: string;
  fecha_transaccion: string;
  monto_comprado_usd: string;
  diferencia_nio: string;
  tasa_compra_usada: string;
  tasa_venta_usada: string;
  cajero: string;
  sucursal: string;
};

type DirectoryIdentifier = { institution: string; type: string; number: string; currency: CashCurrency | null };
type DirectoryIdentity = { number: string; holder: string };
type DirectoryEntry = {
  edit_version: string;
  database_id: string;
  id: string;
  name: string;
  observations: string;
  status: 'ACTIVO' | 'INACTIVO';
  identifiers: DirectoryIdentifier[];
  identities: DirectoryIdentity[];
  references: string[];
  sources: Array<{ sheet: string; row: number }>;
};

const configuredApiUrl = (
  import.meta as ImportMeta & { env?: Record<string, string | undefined> }
).env?.VITE_API_URL?.trim();
const apiBaseUrl =
  configuredApiUrl ||
  `${window.location.protocol}//${window.location.hostname}:4000/api`;

const authTokenStorageKey = 'temo:auth-token';
const operationalCache = new SessionCache(window.sessionStorage, () => window.sessionStorage.getItem(authTokenStorageKey));
removeLegacyOperationalCache(window.localStorage);
const authUserStorageKey = 'temo:auth-user';
const rememberedUsernameStorageKey = 'temo:remembered-username';
const inFlightReads = new InFlightReads();

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const token = window.sessionStorage.getItem(authTokenStorageKey);
  if (init?.method && !['GET', 'HEAD'].includes(init.method.toUpperCase())) inFlightReads.clear();
  // Share only identical default reads in progress; never cache completed data or retry writes.
  if (!init && token) {
    return inFlightReads.run(`${token}:${path}`, () => performApiRequest<T>(path, token));
  }
  return performApiRequest<T>(path, token, init);
}

class ApiRequestError extends Error {
  constructor(message:string,readonly code?:string,readonly status?:number){super(message);this.name='ApiRequestError';}
}

function requireEditVersion(version?:string) {
  if(!version||!/^(0|[1-9][0-9]{0,18})$/.test(version))throw new Error('No fue posible verificar la version del registro. Actualice la pantalla y vuelva a abrirlo antes de corregirlo.');
  return version;
}

async function performApiRequest<T>(path: string, token: string | null, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  }).catch(() => {
    const isRead = !init?.method || ['GET', 'HEAD'].includes(init.method.toUpperCase());
    throw new Error(isRead
      ? 'No se pudo conectar con el servidor. Compruebe su conexion y espere unos momentos. No cierre el formulario. Codigo: RED-CON-001.'
      : 'Se perdio la comunicacion con el servidor y no se pudo confirmar el resultado. No cierre el formulario. Antes de repetir el guardado, compruebe en otra ventana si la operacion ya aparece registrada para evitar duplicados. Codigo: RED-CON-002.');
  });
  const payload = (await response.json().catch(() => null)) as
    | { code?: string; message?: string | string[]; requestId?: string }
    | T
    | null;
  if (!response.ok) {
    const message =
      payload && typeof payload === 'object' && 'message' in payload
        ? payload.message
        : null;
    if (response.status === 401 && path !== '/auth/login' && path !== '/auth/mfa/verify'
      && token === window.sessionStorage.getItem(authTokenStorageKey)) {
      window.dispatchEvent(new Event('temo:session-expired'));
    }
    const readableMessage = Array.isArray(message)
      ? message.join(' ')
      : message || 'No fue posible completar la operación.';
    const reference = payload && typeof payload === 'object' && 'code' in payload && payload.code
      ? ` Código: ${payload.code}${payload.requestId ? ` · Ref: ${payload.requestId}` : ''}`
      : '';
    throw new ApiRequestError(`${readableMessage}${reference}`,payload&&typeof payload==='object'&&'code' in payload?payload.code:undefined,response.status);
  }
  if (token !== window.sessionStorage.getItem(authTokenStorageKey)) {
    throw new Error('La sesion cambio durante la operacion. Inicie sesion nuevamente; si estaba guardando, compruebe el registro antes de repetirlo.');
  }
  return payload as T;
}

// Reduce y recorta la fotografia antes de enviarla para mantener pequeno el perfil almacenado.
function prepareProfilePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      reject(new Error('Seleccione una imagen JPG, PNG o WEBP.'));
      return;
    }
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      const side = Math.min(image.naturalWidth, image.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const context = canvas.getContext('2d');
      if (!context) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('No fue posible procesar la fotografia.'));
        return;
      }
      context.drawImage(
        image,
        (image.naturalWidth - side) / 2,
        (image.naturalHeight - side) / 2,
        side,
        side,
        0,
        0,
        256,
        256,
      );
      URL.revokeObjectURL(objectUrl);
      resolve(canvas.toDataURL('image/jpeg', 0.78));
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No fue posible leer la fotografia seleccionada.'));
    };
    image.src = objectUrl;
  });
}

// El menu lateral se agrupa para que las pantallas hijas vivan bajo su proceso principal.
const navGroups: NavGroup[] = [
  { item: { id: 'dashboard', label: 'Panel General', route: '/dashboard', icon: ShieldCheck } },
  {
    item: { id: 'shifts', label: 'Turnos', route: '/turnos', icon: CalendarDays },
  },
  {
    item: { id: 'cash-count', label: 'Arqueo', route: '/arqueo', icon: Banknote },
  },
  {
    item: { id: 'transactions', label: 'Transacciones', route: '/transacciones', icon: ReceiptText },
  },
  {
    item: { id: 'pending', label: 'Pendientes', route: '/pendientes', icon: CheckCircle2 },
  },
  {
    item: { id: 'transfers', label: 'Transferencias', route: '/transferencias', icon: ArrowRightLeft },
  },
  {
    item: { id: 'dollar-purchases', label: 'Compra de Dólares', route: '/compra-dolares', icon: Coins },
  },
  {
    item: { id: 'directory', label: 'Directorio', route: '/directorio', icon: BookUser },
  },
  {
    item: { id: 'banks', label: 'Bancos', route: '/bancos', icon: Landmark },
    children: [
      { id: 'branches', label: 'Sucursales', route: '/sucursales', icon: Building2 },
      { id: 'accounts', label: 'Cuentas', route: '/cuentas', icon: Building2 },
      { id: 'catalogs', label: 'Movimientos', route: '/movimientos', icon: BookOpen },
      { id: 'commissions', label: 'Comisiones', route: '/comisiones', icon: Scale },
      { id: 'exchange-rate', label: 'Tasa de Cambio', route: '/tasa-cambio', icon: Coins },
    ],
  },
  {
    item: { id: 'reports-hub', label: 'Reportes', route: '/reportes', icon: FileDown },
    children: [
      { id: 'reports', label: 'Reportes operativos', route: '/reportes/operativos', icon: FileDown },
      { id: 'commission-reports', label: 'Reporte comisiones', route: '/reportes/comisiones', icon: Coins },
    ],
  },
  {
    item: { id: 'users', label: 'Gestion usuarios', route: '/usuarios', icon: Users },
    children: [{ id: 'role-permissions', label: 'Roles y permisos', route: '/roles-permisos', icon: UserCog }],
  },
  { item: { id: 'audit', label: 'Auditoria', route: '/auditoria', icon: UserCog } },
  { item: { id: 'imports', label: 'Importaciones', route: '/importaciones', icon: FileSpreadsheet } },
];

// Lista plana derivada del menu para resolver rutas, permisos y navegacion interna.
const navItems = navGroups.flatMap((group) => [group.item, ...(group.children ?? [])]);

// Los titulos cambian segun la pantalla activa para orientar al usuario.
const screenHeaders: Record<ScreenId, ScreenHeader> = {
  login: { eyebrow: 'Acceso', title: 'Inicio de sesion' },
  dashboard: { eyebrow: 'Panel', title: 'Panel General' },
  shifts: { eyebrow: 'Jornadas', title: 'Turnos registrados' },
  transactions: { eyebrow: 'Movimientos', title: 'Transacciones registradas' },
  transfers: { eyebrow: 'Movimientos internos', title: 'Transferencias' },
  'dollar-purchases': { eyebrow: 'Diferencial cambiario', title: 'Compra de Dólares' },
  directory: { eyebrow: 'Consulta frecuente', title: 'Directorio de destinatarios' },
  'cash-count': { eyebrow: 'Arqueo', title: 'Conteo fisico de caja' },
  banks: { eyebrow: 'Entidades', title: 'Bancos y servicios financieros' },
  branches: { eyebrow: 'Ubicaciones', title: 'Sucursales y tienda principal' },
  accounts: { eyebrow: 'Saldos', title: 'Cuentas financieras' },
  catalogs: { eyebrow: 'Configuracion', title: 'Movimientos por banco y moneda' },
  commissions: { eyebrow: 'Ganancias', title: 'Reglas de comision' },
  'exchange-rate': { eyebrow: 'Configuracion', title: 'Tasa de Cambio' },
  'reports-hub': { eyebrow: 'Consultas', title: 'Reportes' },
  reports: { eyebrow: 'Consultas', title: 'Reportes operativos' },
  'commission-reports': { eyebrow: 'Administrador', title: 'Reporte de comisiones' },
  'general-consolidation': { eyebrow: 'Conciliacion', title: 'Saldos' },
  pending: { eyebrow: 'Cobros y pagos', title: 'Pendientes' },
  imports: { eyebrow: 'Historicos', title: 'Importacion desde Excel' },
  users: { eyebrow: 'Seguridad', title: 'Gestion de usuarios' },
  'role-permissions': { eyebrow: 'Seguridad', title: 'Roles y permisos' },
  audit: { eyebrow: 'Control', title: 'Auditoria del sistema' },
};

// Los permisos iniciales incluyen funciones actuales y accesos por pantalla.
const basePermissions: CrudRow[] = [
  { id: 'PER-001', code: 'GESTIONAR_USUARIOS', name: 'Gestionar usuarios', description: 'Crear, editar e inactivar usuarios.', status: 'Activo' },
  { id: 'PER-002', code: 'GESTIONAR_ROLES', name: 'Gestionar roles', description: 'Crear, editar e inactivar roles.', status: 'Activo' },
  { id: 'PER-003', code: 'GESTIONAR_PERMISOS', name: 'Gestionar permisos', description: 'Asignar permisos por rol, funcion y pantalla.', status: 'Activo' },
  { id: 'PER-004', code: 'REGISTRAR_TRANSACCIONES', name: 'Registrar transacciones', description: 'Crear transacciones durante un turno abierto.', status: 'Activo' },
  { id: 'PER-005', code: 'ANULAR_TRANSACCIONES', name: 'Anular transacciones', description: 'Inactivar o anular registros con motivo.', status: 'Activo' },
  { id: 'PER-006', code: 'EXPORTAR_REPORTES', name: 'Exportar reportes', description: 'Exportar informacion a Excel o PDF.', status: 'Activo' },
  { id: 'PER-007', code: 'VER_COMISIONES', name: 'Ver comisiones', description: 'Consultar comisiones y ganancias.', status: 'Activo' },
  { id: 'PER-008', code: 'ADMINISTRAR_COMISIONES', name: 'Administrar comisiones', description: 'Crear y editar reglas de comision.', status: 'Activo' },
  ...navItems
    .filter((item) => item.id !== 'login')
    .map((item, index) => ({
      id: `PER-${String(index + 101).padStart(3, '0')}`,
      code: `VER_${item.id.toUpperCase().replace(/-/g, '_')}`,
      name: `Ver ${item.label}`,
      description: `Permite abrir la pantalla ${item.label}.`,
      status: 'Activo',
    })),
];

const roleCatalogConfig: CrudConfig = {
  storageKey: 'roles',
  title: 'Roles',
  description: 'Seleccione un rol para administrar sus permisos.',
  idPrefix: 'ROL',
  columns: [
    { key: 'id', label: 'IdRol', readOnly: true },
    { key: 'code', label: 'Detalle nombre clave' },
    { key: 'name', label: 'Nombre visible' },
    { key: 'description', label: 'Descripcion', inputKind: 'textarea' },
    { key: 'status', label: 'Estado', inputKind: 'select', options: ['Activo', 'Inactivo'] },
  ],
  rows: [
    { id: 'ROL-001', code: 'JEFA', name: 'Administrador', description: 'Acceso completo al sistema', status: 'Activo' },
    { id: 'ROL-002', code: 'CAJERO', name: 'Cajero', description: 'Operacion diaria sin comisiones', status: 'Activo' },
  ],
};

// Configuracion base de tablas. Cada pantalla reutiliza el mismo CRUD visual.
const crudConfigs: Record<ScreenId, CrudConfig[]> = {
  login: [],
  dashboard: [
    {
      storageKey: 'dashboard-alerts',
      title: 'Alertas del dia',
      description: 'Indicadores que la administrador debe revisar durante la jornada.',
      idPrefix: 'ALT',
      columns: [
        { key: 'id', label: 'Id', readOnly: true },
        { key: 'item', label: 'Indicador' },
        { key: 'value', label: 'Valor' },
        { key: 'status', label: 'Estado', inputKind: 'select', options: ['Activo', 'Inactivo', 'En operacion', 'Requiere revision'] },
      ],
      rows: [
        { id: 'ALT-001', item: 'Turnos abiertos', value: '2', status: 'Activo' },
        { id: 'ALT-002', item: 'Diferencias pendientes', value: '1', status: 'Requiere revision' },
        { id: 'ALT-003', item: 'Pendientes vencidos', value: '3', status: 'Activo' },
      ],
    },
  ],
  shifts: [
    {
      storageKey: 'shifts',
      title: 'Turnos',
      description: 'Aperturas y cierres de caja por sucursal.',
      idPrefix: 'TUR',
      columns: [
        { key: 'id', label: 'ID', readOnly: true },
        { key: 'branch', label: 'Sucursal', inputKind: 'select', options: ['Tienda principal', 'Sucursal 2'] },
        { key: 'register', label: 'Caja' },
        { key: 'cashier', label: 'Cajero' },
        { key: 'openedAt', label: 'Fecha y Hora Apertura' },
        { key: 'closedAt', label: 'Fecha y Hora Cierre' },
        { key: 'openingCash', label: 'Cantidad Apertura' },
        { key: 'closingCash', label: 'Cantidad Cierre' },
        { key: 'openingNio', label: 'Efectivo Inicial NIO', hiddenInTable: true },
        { key: 'openingUsd', label: 'Efectivo Inicial USD', hiddenInTable: true },
        { key: 'closingNio', label: 'Efectivo Final NIO', hiddenInTable: true },
        { key: 'closingUsd', label: 'Efectivo Final USD', hiddenInTable: true },
        { key: 'openingNotes', label: 'Observaciones apertura', inputKind: 'textarea', hiddenInTable: true },
        { key: 'closingNotes', label: 'Observaciones cierre', inputKind: 'textarea', hiddenInTable: true },
        { key: 'status', label: 'Estado', inputKind: 'select', options: ['Abierto', 'Cerrado'], hiddenInTable: true },
      ],
      rows: [
        {
          id: 'TUR-001',
          branch: 'Tienda principal',
          register: 'Caja 1',
          cashier: 'Administrador',
          openedAt: '16/06/2026\n06:30 am',
          closedAt: '16/06/2026\n08:00 am',
          openingNio: '12000.00',
          openingUsd: '300.00',
          closingNio: '13540.00',
          closingUsd: '285.00',
          openingCash: 'NIO C$ 12,000.00\nUSD $ 300.00',
          closingCash: 'NIO C$ 13,540.00\nUSD $ 285.00',
          openingNotes: 'Apertura inicial de caja',
          closingNotes: 'Cierre sin diferencia',
          status: 'Cerrado',
        },
        {
          id: 'TUR-002',
          branch: 'Tienda principal',
          register: 'Caja 1',
          cashier: 'Cajera 1',
          openedAt: '16/06/2026\n08:00 am',
          closedAt: '',
          openingNio: '13540.00',
          openingUsd: '285.00',
          closingNio: '',
          closingUsd: '',
          openingCash: 'NIO C$ 13,540.00\nUSD $ 285.00',
          closingCash: '',
          openingNotes: '',
          closingNotes: '',
          status: 'Abierto',
        },
        {
          id: 'TUR-003',
          branch: 'Sucursal 2',
          register: 'Caja 3',
          cashier: 'Cajero 3',
          openedAt: '16/06/2026\n08:00 am',
          closedAt: '',
          openingNio: '8500.00',
          openingUsd: '150.00',
          closingNio: '',
          closingUsd: '',
          openingCash: 'NIO C$ 8,500.00\nUSD $ 150.00',
          closingCash: '',
          openingNotes: 'Sucursal 2',
          closingNotes: '',
          status: 'Abierto',
        },
      ],
    },
  ],
  transactions: [
    {
      storageKey: 'transactions',
      title: 'Transacciones',
      description: 'Registro concentrado de movimientos economicos.',
      idPrefix: 'TRA',
      columns: [
        { key: 'id', label: 'ID', readOnly: true },
        { key: 'registeredAt', label: 'FECHA' },
        { key: 'entity', label: 'BANCO', inputKind: 'select', options: ['BAC', 'BANPRO', 'LAFISE', 'BDF', 'PEX', 'TELEDOLAR'] },
        { key: 'movementCode', label: 'CODIGO', hiddenInTable: true, hiddenInForm: true },
        { key: 'movement', label: 'MOVIMIENTO', inputKind: 'select', options: ['Deposito a cuenta', 'Retiro de efectivo', 'Pago de remesa', 'Envio de remesa'] },
        { key: 'amount', label: 'MONTO' },
        { key: 'pendingName', label: 'PENDIENTE' },
        { key: 'operatorBranch', label: 'CAJERO / SUCURSAL', hiddenInForm: true },
        { key: 'direction', label: 'Direccion', inputKind: 'select', options: ['Ingreso', 'Salida'], hiddenInTable: true },
        { key: 'currency', label: 'Moneda', inputKind: 'select', options: ['NIO', 'USD'], hiddenInTable: true },
        { key: 'amountValue', label: 'Monto', hiddenInTable: true },
        { key: 'description', label: 'Descripcion', inputKind: 'textarea', hiddenInTable: true },
        { key: 'cashCountNio', label: 'Arqueo NIO', hiddenInTable: true, hiddenInForm: true },
        { key: 'cashCountUsd', label: 'Arqueo USD', hiddenInTable: true, hiddenInForm: true },
        { key: 'changeCashCountNio', label: 'Vuelto NIO', hiddenInTable: true, hiddenInForm: true },
        { key: 'changeCashCountUsd', label: 'Vuelto USD', hiddenInTable: true, hiddenInForm: true },
        { key: 'exchangeRateType', label: 'Tasa aplicada', hiddenInTable: true, hiddenInForm: true },
        { key: 'exchangeRateValue', label: 'Valor tasa', hiddenInTable: true, hiddenInForm: true },
        { key: 'changeExchangeRateType', label: 'Tasa de vuelto', hiddenInTable: true, hiddenInForm: true },
        { key: 'changeExchangeRateValue', label: 'Valor tasa de vuelto', hiddenInTable: true, hiddenInForm: true },
        { key: 'transactionGroupId', label: 'Grupo de transacciones', hiddenInTable: true, hiddenInForm: true },
        { key: 'transactionGroupOrder', label: 'Orden en grupo', hiddenInTable: true, hiddenInForm: true },
        { key: 'status', label: 'Estado', inputKind: 'select', options: ['Registrada', 'Anulada'], hiddenInTable: true },
      ],
      rows: [
        {
          id: 'TRA-001',
          registeredAt: '10/07/2026 09:25',
          entity: 'BAC',
          movement: 'Deposito a cuenta',
          direction: 'Ingreso',
          currency: 'NIO',
          amountValue: '1500.00',
          amount: 'C$ 1,500.00',
          pendingName: '',
          paymentMethod: 'Efectivo',
          description: '',
          status: 'Registrada',
        },
        {
          id: 'TRA-002',
          registeredAt: '10/07/2026 10:15',
          entity: 'TELEDOLAR',
          movement: 'Pago de remesa',
          direction: 'Salida',
          currency: 'USD',
          amountValue: '120.00',
          amount: '$ 120.00',
          pendingName: 'Cliente frecuente',
          paymentMethod: 'Credito',
          description: 'Pendiente por cobrar',
          status: 'Registrada',
        },
        {
          id: 'TRA-003',
          registeredAt: '10/07/2026 11:40',
          entity: 'BANPRO',
          movement: 'Retiro de efectivo',
          direction: 'Salida',
          currency: 'NIO',
          amountValue: '900.00',
          amount: 'C$ 900.00',
          pendingName: '',
          paymentMethod: 'Efectivo',
          description: '',
          status: 'Anulada',
        },
      ],
    },
  ],
  transfers: [],
  'dollar-purchases': [],
  directory: [],
  'cash-count': [],
  'exchange-rate': [],
  banks: [
    {
      storageKey: 'banks',
      title: 'Bancos',
      description: 'Entidades bancarias y servicios que la administrador visualiza como bancos.',
      idPrefix: 'BAN',
      columns: [
        { key: 'id', label: 'ID', readOnly: true },
        { key: 'code', label: 'NOMBRE CORTO' },
        { key: 'name', label: 'NOMBRE LARGO' },
        { key: 'kind', label: 'TIPO', inputKind: 'select', options: ['Banco real', 'Servicio financiero', 'Servicio remesas', 'Otro'] },
        { key: 'status', label: 'ESTADO', inputKind: 'select', options: ['Activo', 'Inactivo'] },
      ],
      rows: [
        { id: 'BAN-001', code: 'BAC', name: 'Banco de America Central Credomatic S.A.', kind: 'Banco real', status: 'Activo' },
        { id: 'BAN-002', code: 'BANPRO', name: 'Banco de la Produccion S.A.', kind: 'Banco real', status: 'Activo' },
        { id: 'BAN-003', code: 'LAFISE', name: 'Banco Lafise Bancentro S.A.', kind: 'Banco real', status: 'Activo' },
        { id: 'BAN-004', code: 'BDF', name: 'Banco de Finanzas S.A.', kind: 'Banco real', status: 'Inactivo' },
        { id: 'BAN-005', code: 'PEX', name: 'PEX Servicios Financieros', kind: 'Servicio financiero', status: 'Activo' },
        { id: 'BAN-006', code: 'TELEDOLAR', name: 'Teledolar Servicios de Remesas', kind: 'Servicio remesas', status: 'Activo' },
      ],
    },
  ],
  branches: [
    {
      storageKey: 'branches',
      title: 'Sucursales',
      description: 'Tienda principal y sucursales operativas del negocio.',
      idPrefix: 'SUC',
      columns: [
        { key: 'id', label: 'ID', readOnly: true },
        { key: 'name', label: 'NOMBRE' },
        { key: 'cashiers', label: 'Cajeros asociados', inputKind: 'multiselect', options: ['Administrador', 'Cajera 1', 'Cajera 2', 'Cajero 3'], hiddenInTable: true },
        { key: 'accounts', label: 'Cuentas asociadas', inputKind: 'multiselect', options: ['BAC NIO 01', 'BAC USD 01', 'BANPRO NIO 01', 'BANPRO USD 01', 'LAFISE NIO 01', 'LAFISE USD 01', 'PEX NIO 01', 'TELEDOLAR USD 01'], hiddenInTable: true },
        { key: 'status', label: 'Estado', inputKind: 'select', options: ['Activo', 'Inactivo'], hiddenInTable: true },
      ],
      rows: [
        { id: 'SUC-001', name: 'MISCELÁNEA OLIVERA', cashiers: 'ROXANA OLIVERA, KIMBERLY MOLINA, CRISTINA', accounts: 'BAC NIO 01, BAC USD 01, BANPRO NIO 01, BANPRO USD 01', status: 'Activo' },
        { id: 'SUC-002', name: 'METROCENTRO', cashiers: 'DIEGO MAYORGA', accounts: 'LAFISE NIO 01, LAFISE USD 01, TELEDOLAR USD 01', status: 'Activo' },
      ],
    },
  ],
  accounts: [
    {
      storageKey: 'accounts',
      title: 'Cuentas financieras',
      description: 'Alias y saldos por entidad, moneda y alcance.',
      idPrefix: 'CTA',
      columns: [
        { key: 'id', label: 'ID', readOnly: true },
        { key: 'alias', label: 'ALIAS', readOnly: true },
        { key: 'entity', label: 'Entidad', inputKind: 'select', options: ['BAC', 'BANPRO', 'LAFISE', 'BDF', 'PEX', 'TELEDOLAR'], hiddenInTable: true },
        { key: 'currency', label: 'Moneda', inputKind: 'select', options: ['NIO', 'USD'], hiddenInTable: true },
        { key: 'scope', label: 'ALCANCE', inputKind: 'multiselect', options: ['Tienda principal', 'Sucursal 2'] },
        { key: 'accountNumber', label: 'N° CUENTA' },
        { key: 'status', label: 'Estado', inputKind: 'select', options: ['Activo', 'Inactivo'], hiddenInTable: true },
      ],
      rows: [
        { id: 'CTA-001', alias: 'BAC NIO 01', entity: 'BAC', currency: 'NIO', scope: 'Tienda principal', accountNumber: '', status: 'Activo' },
        { id: 'CTA-002', alias: 'BAC USD 01', entity: 'BAC', currency: 'USD', scope: 'Tienda principal', accountNumber: '', status: 'Activo' },
        { id: 'CTA-003', alias: 'BANPRO NIO 01', entity: 'BANPRO', currency: 'NIO', scope: 'Tienda principal', accountNumber: '', status: 'Activo' },
        { id: 'CTA-004', alias: 'BANPRO USD 01', entity: 'BANPRO', currency: 'USD', scope: 'Tienda principal', accountNumber: '', status: 'Activo' },
        { id: 'CTA-005', alias: 'PEX NIO 01', entity: 'PEX', currency: 'NIO', scope: 'Global', accountNumber: '', status: 'Activo' },
        { id: 'CTA-006', alias: 'PEX USD 01', entity: 'PEX', currency: 'USD', scope: 'Global', accountNumber: '', status: 'Activo' },
        { id: 'CTA-007', alias: 'LAFISE NIO 01', entity: 'LAFISE', currency: 'NIO', scope: 'Sucursal 2', accountNumber: '', status: 'Activo' },
        { id: 'CTA-008', alias: 'LAFISE USD 01', entity: 'LAFISE', currency: 'USD', scope: 'Sucursal 2', accountNumber: '', status: 'Activo' },
        { id: 'CTA-009', alias: 'BDF NIO 01', entity: 'BDF', currency: 'NIO', scope: 'Global', accountNumber: '', status: 'Inactivo' },
        { id: 'CTA-010', alias: 'BDF USD 01', entity: 'BDF', currency: 'USD', scope: 'Global', accountNumber: '', status: 'Inactivo' },
        { id: 'CTA-011', alias: 'TELEDOLAR NIO 01', entity: 'TELEDOLAR', currency: 'NIO', scope: 'Global', accountNumber: '', status: 'Activo' },
        { id: 'CTA-012', alias: 'TELEDOLAR USD 01', entity: 'TELEDOLAR', currency: 'USD', scope: 'Sucursal 2', accountNumber: '', status: 'Activo' },
      ],
    },
  ],
  catalogs: [
    {
      storageKey: 'movements',
      title: 'Movimientos',
      description: 'Movimientos asociados a una cuenta bancaria o saldo operativo.',
      idPrefix: 'MOV',
      columns: [
        { key: 'id', label: 'ID', readOnly: true },
        { key: 'code', label: 'CODIGO' },
        { key: 'name', label: 'NOMBRE' },
        { key: 'direction', label: 'DIRECCION', inputKind: 'select', options: ['Ingreso', 'Salida'] },
        { key: 'banks', label: 'BANCOS', inputKind: 'multiselect', options: ['BAC', 'BANPRO', 'LAFISE', 'BDF', 'PEX', 'TELEDOLAR'] },
        { key: 'currencies', label: 'MONEDAS', inputKind: 'multiselect', options: ['NIO', 'USD'] },
        { key: 'status', label: 'Estado', inputKind: 'select', options: ['Activo', 'Inactivo'], hiddenInTable: true },
      ],
      rows: [
        { id: 'MOV-001', code: 'A', name: 'Avon', direction: 'Ingreso', banks: 'BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-002', code: 'CV', name: 'Casa Vision', direction: 'Ingreso', banks: 'BAC', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-003', code: 'DA', name: 'Deposito Avanz', direction: 'Ingreso', banks: 'PEX', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-004', code: 'DBDF', name: 'Deposito BDF', direction: 'Ingreso', banks: 'BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-005', code: 'DBM', name: 'Deposito de billetera movil', direction: 'Ingreso', banks: 'BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-006', code: 'DF', name: 'Deposito Ficohsa', direction: 'Ingreso', banks: 'PEX', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-007', code: 'DMF', name: 'Deposito Mi Familia', direction: 'Ingreso', banks: 'BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-008', code: 'DC', name: 'Depositos a cuenta', direction: 'Ingreso', banks: 'BAC, BANPRO, LAFISE', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-009', code: 'E', name: 'Envio AGB', direction: 'Ingreso', banks: 'BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-010', code: 'ER', name: 'Envio Remesas', direction: 'Ingreso', banks: 'TELEDOLAR', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-011', code: 'EV', name: 'Envio Veloz', direction: 'Ingreso', banks: 'LAFISE', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-012', code: 'FDL', name: 'FDL', direction: 'Ingreso', banks: 'PEX', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-013', code: 'FF', name: 'Financiera Fama', direction: 'Ingreso', banks: 'BANPRO, PEX', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-014', code: 'FDL', name: 'Financiera FDL', direction: 'Ingreso', banks: 'BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-015', code: 'GMG', name: 'Gallo Mas Gallo', direction: 'Ingreso', banks: 'BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-016', code: 'IC', name: 'Insta Credit', direction: 'Ingreso', banks: 'BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-017', code: 'L', name: 'Loto Nicaragua', direction: 'Ingreso', banks: 'BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-018', code: 'DGI', name: 'Pago de impuestos', direction: 'Ingreso', banks: 'BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-019', code: 'PP', name: 'Pago de prestamos', direction: 'Ingreso', banks: 'BAC, BANPRO, LAFISE', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-020', code: 'PSB', name: 'Pago de servicios basicos', direction: 'Ingreso', banks: 'BAC, BANPRO, LAFISE, PEX', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-021', code: 'PTC', name: 'Pago de tarjetas de credito', direction: 'Ingreso', banks: 'BAC, BANPRO, LAFISE', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-022', code: 'PPA', name: 'Pago prestamo Avanz', direction: 'Ingreso', banks: 'PEX', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-023', code: 'PPBDF', name: 'Pago prestamo BDF', direction: 'Ingreso', banks: 'BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-024', code: 'PPF', name: 'Pago prestamo Ficohsa', direction: 'Ingreso', banks: 'PEX', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-025', code: 'PR', name: 'Pago Remesas', direction: 'Salida', banks: 'TELEDOLAR', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-026', code: 'PTBDF', name: 'Pago Tarjeta BDF', direction: 'Ingreso', banks: 'BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-027', code: 'PTA', name: 'Pago Tarjetas Avanz', direction: 'Ingreso', banks: 'PEX', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-028', code: 'PTF', name: 'Pago Tarjetas Ficohsa', direction: 'Ingreso', banks: 'PEX', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-029', code: 'PN', name: 'Policia Nacional', direction: 'Ingreso', banks: 'BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-030', code: 'PRE', name: 'Recarga de tarjeta prepago de Joven Visa', direction: 'Ingreso', banks: 'LAFISE', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-031', code: 'RI', name: 'Remesa internacional', direction: 'Salida', banks: 'BANPRO, LAFISE', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-032', code: 'R', name: 'Retiro AGB', direction: 'Salida', banks: 'BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-033', code: 'RBM', name: 'Retiro de billetera movil', direction: 'Salida', banks: 'BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-034', code: 'RE', name: 'Retiro efectivo', direction: 'Salida', banks: 'BAC, BANPRO, LAFISE, PEX', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-035', code: 'RC', name: 'Retiro con codigo', direction: 'Salida', banks: 'BAC', currencies: 'NIO', status: 'Activo' },
        { id: 'MOV-036', code: 'RD', name: 'Retiro digital', direction: 'Salida', banks: 'BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-037', code: 'RMF', name: 'Retiro Mi Familia', direction: 'Salida', banks: 'BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-038', code: 'RV', name: 'Retiro Veloz', direction: 'Salida', banks: 'LAFISE', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-039', code: 'SF', name: 'Seguro facultativo', direction: 'Ingreso', banks: 'BAC, BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-040', code: 'SO', name: 'Seguro obligatorio', direction: 'Ingreso', banks: 'LAFISE', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-041', code: 'TGR', name: 'TGR Reposicion Cedula', direction: 'Ingreso', banks: 'BANPRO', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-042', code: 'TH', name: 'Tigo Hogar', direction: 'Ingreso', banks: 'BAC', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-043', code: 'TM', name: 'Tigo Movil', direction: 'Ingreso', banks: 'BAC', currencies: 'NIO, USD', status: 'Activo' },
        { id: 'MOV-044', code: 'YC', name: 'Yota Cordobas', direction: 'Ingreso', banks: 'BAC', currencies: 'NIO, USD', status: 'Activo' },
      ],
    },
  ],
  commissions: [
    {
      storageKey: 'commissions',
      title: 'Reglas de comision',
      description: 'Reglas por entidad, movimiento, calculo y vigencia.',
      idPrefix: 'COM',
      columns: [
        { key: 'id', label: 'ID', readOnly: true },
        { key: 'entity', label: 'ENTIDAD BANCARIA', inputKind: 'select', options: ['BAC', 'BANPRO', 'LAFISE', 'BDF', 'PEX', 'TELEDOLAR'] },
        { key: 'currency', label: 'MONEDA', inputKind: 'select', options: ['NIO', 'USD'] },
        { key: 'movement', label: 'MOVIMIENTO', inputKind: 'select', options: [] },
        { key: 'calculation', label: 'TIPO DE CALCULO', inputKind: 'select', options: ['Porcentaje', 'Fijo', 'Rango', 'Manual'] },
        { key: 'percentage', label: 'PORCENTAJE' },
        { key: 'commissionCurrency', label: 'MONEDA COMISION', inputKind: 'select', options: ['NIO', 'USD'] },
        { key: 'fixed', label: 'FIJO' },
        { key: 'rangeStart', label: 'RANGO INICIO' },
        { key: 'rangeEnd', label: 'RANGO FIN' },
        { key: 'status', label: 'Estado', inputKind: 'select', options: ['Activo', 'Inactivo'], hiddenInTable: true },
      ],
      rows: [
        { id: 'COM-001', entity: 'BAC', currency: 'NIO', movement: 'Deposito a cuenta', calculation: 'Fijo', percentage: '', commissionCurrency: 'NIO', fixed: '5.00', rangeStart: '', rangeEnd: '', status: 'Activo' },
        { id: 'COM-002', entity: 'BAC', currency: 'USD', movement: 'Retiro de tarjeta', calculation: 'Porcentaje', percentage: '5%', commissionCurrency: '', fixed: '', rangeStart: '', rangeEnd: '', status: 'Activo' },
        { id: 'COM-003', entity: 'BANPRO', currency: 'NIO', movement: 'Retiro de efectivo', calculation: 'Porcentaje', percentage: '3%', commissionCurrency: '', fixed: '', rangeStart: '', rangeEnd: '', status: 'Activo' },
        { id: 'COM-004', entity: 'PEX', currency: 'NIO', movement: 'Retiro de efectivo', calculation: 'Fijo', percentage: '', commissionCurrency: 'NIO', fixed: '20.00', rangeStart: '', rangeEnd: '', status: 'Activo' },
        { id: 'COM-005', entity: 'LAFISE', currency: 'USD', movement: 'Retiro de efectivo', calculation: 'Fijo', percentage: '', commissionCurrency: 'NIO', fixed: '20.00', rangeStart: '', rangeEnd: '', status: 'Activo' },
        { id: 'COM-006', entity: 'LAFISE', currency: 'USD', movement: 'Deposito a cuenta', calculation: 'Rango', percentage: '5%', commissionCurrency: '', fixed: '', rangeStart: '1.00', rangeEnd: '100.00', status: 'Activo' },
        { id: 'COM-007', entity: 'LAFISE', currency: 'USD', movement: 'Deposito a cuenta', calculation: 'Rango', percentage: '1%', commissionCurrency: '', fixed: '', rangeStart: '1000.01', rangeEnd: 'En adelante', status: 'Activo' },
      ],
    },
  ],
  'reports-hub': [],
  reports: [
    {
      storageKey: 'reports',
      title: 'Reportes operativos',
      description: 'Reportes disponibles para consulta y exportacion.',
      idPrefix: 'REP',
      columns: [
        { key: 'id', label: 'IdReporte', readOnly: true },
        { key: 'report', label: 'Reporte' },
        { key: 'filters', label: 'Filtros' },
        { key: 'export', label: 'Exportacion' },
        { key: 'status', label: 'Estado', inputKind: 'select', options: ['Activo', 'Inactivo'] },
      ],
      rows: [
        { id: 'REP-001', report: 'Transacciones', filters: 'Fecha, entidad, cajero', export: 'Excel/PDF', status: 'Activo' },
        { id: 'REP-002', report: 'Turnos', filters: 'Fecha, caja, estado', export: 'Excel/PDF', status: 'Activo' },
        { id: 'REP-003', report: 'Pendientes', filters: 'Estado, persona, vencimiento', export: 'Excel/PDF', status: 'Activo' },
      ],
    },
  ],
  'commission-reports': [
    {
      storageKey: 'commission-reports',
      title: 'Reporte de comisiones',
      description: 'Ganancias filtrables por periodo, entidad y moneda.',
      idPrefix: 'RCO',
      columns: [
        { key: 'id', label: 'IdRegistro', readOnly: true },
        { key: 'period', label: 'Periodo' },
        { key: 'entity', label: 'Entidad', inputKind: 'select', options: ['BAC', 'BANPRO', 'LAFISE', 'BDF', 'PEX', 'TELEDOLAR'] },
        { key: 'commission', label: 'Comision' },
        { key: 'currency', label: 'Moneda', inputKind: 'select', options: ['NIO', 'USD'] },
        { key: 'status', label: 'Estado', inputKind: 'select', options: ['Activo', 'Inactivo'] },
      ],
      rows: [
        { id: 'RCO-001', period: 'Hoy', entity: 'BAC', commission: 'C$ 0.00', currency: 'NIO', status: 'Activo' },
        { id: 'RCO-002', period: 'Hoy', entity: 'TELEDOLAR', commission: '$ 0.00', currency: 'USD', status: 'Activo' },
      ],
    },
  ],
  'general-consolidation': [],
  pending: [],
  imports: [
    {
      storageKey: 'imports',
      title: 'Importaciones',
      description: 'Archivos historicos cargados o pendientes de validar.',
      idPrefix: 'IMP',
      columns: [
        { key: 'id', label: 'IdImportacion', readOnly: true },
        { key: 'file', label: 'Archivo' },
        { key: 'date', label: 'Fecha detectada' },
        { key: 'status', label: 'Estado', inputKind: 'select', options: ['Activo', 'Inactivo', 'Sin validar', 'Validado', 'Con errores'] },
      ],
      rows: [
        { id: 'IMP-001', file: 'Registro.xlsm', date: 'Pendiente', status: 'Sin validar' },
        { id: 'IMP-002', file: 'Historico abril.xlsx', date: '2026-04-30', status: 'Activo' },
      ],
    },
  ],
  users: [
    {
      storageKey: 'users',
      title: 'Usuarios',
      description: 'Usuarios con rol asignado y estado de acceso.',
      idPrefix: 'USR',
      columns: [
        { key: 'id', label: 'IdUsuario', readOnly: true },
        { key: 'firstName', label: 'Nombres' },
        { key: 'lastName', label: 'Apellidos' },
        { key: 'username', label: 'Usuario' },
        { key: 'email', label: 'Correo' },
        // La clave temporal solo se captura al crear o cambiar el acceso; nunca se muestra en la tabla.
        { key: 'password', label: 'Contraseña temporal', inputKind: 'password', hiddenInTable: true },
        { key: 'role', label: 'Rol', inputKind: 'select', options: [] },
        { key: 'status', label: 'Estado', inputKind: 'select', options: ['Activo', 'Inactivo', 'Bloqueado'] },
      ],
      rows: [
        { id: 'USR-001', firstName: 'ROXANA', lastName: 'OLIVERA', username: 'ROXANA', roleId: 'ROL-001', role: 'Administrador', status: 'Activo' },
        { id: 'USR-002', firstName: 'KIMBERLY', lastName: 'MOLINA', username: 'KIMBERLYM', roleId: 'ROL-002', role: 'Cajero', status: 'Activo' },
        { id: 'USR-003', firstName: 'CRISTINA', lastName: '', username: 'CRISTINA', roleId: 'ROL-002', role: 'Cajero', status: 'Activo' },
        { id: 'USR-004', firstName: 'DIEGO', lastName: 'MAYORGA', username: 'DIEGOM', roleId: 'ROL-002', role: 'Cajero', status: 'Activo' },
      ],
    },
  ],
  'role-permissions': [],
  audit: [
    {
      storageKey: 'audit',
      title: 'Auditoria',
      description: 'Ultimos 500 eventos registrados.',
      idPrefix: 'AUD',
      columns: [
        { key: 'id', label: 'IdAuditoria', readOnly: true },
        { key: 'date', label: 'Fecha' },
        { key: 'user', label: 'Usuario' },
        { key: 'action', label: 'Accion' },
        { key: 'entity', label: 'Entidad' },
        { key: 'record', label: 'Registro', readOnly: true },
        { key: 'ip', label: 'IP', readOnly: true },
        { key: 'device', label: 'Dispositivo', readOnly: true },
        { key: 'browser', label: 'Navegador', readOnly: true },
      ],
      rows: [],
    },
  ],
};

const catalogEndpointByStorageKey: Record<string, string> = {
  roles: '/catalogs/roles',
  users: '/catalogs/usuarios',
  banks: '/catalogs/entidades-bancarias',
  branches: '/catalogs/sucursales',
  accounts: '/catalogs/cuentas-bancarias',
  movements: '/catalogs/movimientos-bancarios',
  commissions: '/catalogs/reglas-comisiones',
  audit: '/catalogs/auditoria',
};

const writableCatalogStorageKeys = new Set(Object.keys(catalogEndpointByStorageKey).filter((key) => key !== 'audit'));

function displayCatalogStatus(value: unknown) {
  const normalized = String(value ?? '').trim().toUpperCase();
  if (normalized === 'INACTIVO') return 'Inactivo';
  if (normalized === 'BLOQUEADO') return 'Bloqueado';
  return 'Activo';
}

function displayEntityKind(value: unknown) {
  const normalized = String(value ?? '').trim().toUpperCase();
  if (normalized === 'SERVICIO_FINANCIERO') return 'Servicio financiero';
  if (normalized === 'SERVICIO_REMESAS') return 'Servicio remesas';
  if (normalized === 'OTRO') return 'Otro';
  return 'Banco real';
}

function displayCalculation(value: unknown) {
  const normalized = String(value ?? '').trim().toUpperCase();
  if (normalized === 'PORCENTAJE') return 'Porcentaje';
  if (normalized === 'RANGO') return 'Rango';
  if (normalized === 'MANUAL') return 'Manual';
  return 'Fijo';
}

function findFallbackCatalogRow(storageKey: string, apiRow: CatalogApiRow, fallbackRows: CrudRow[]) {
  const candidates: Record<string, string> = {
    roles: String(apiRow.codigo ?? ''),
    users: String(apiRow.usuario ?? ''),
    banks: String(apiRow.codigo ?? ''),
    branches: String(apiRow.nombre ?? ''),
    accounts: String(apiRow.alias ?? ''),
    movements: `${String(apiRow.codigo ?? '')}|${String(apiRow.nombre ?? '')}`,
  };
  const value = normalizeLookupValue(candidates[storageKey]);
  return fallbackRows.find((row) => {
    const rowValue =
      storageKey === 'roles' || storageKey === 'banks'
        ? row.code
        : storageKey === 'users'
          ? row.username
        : storageKey === 'branches'
            ? row.name
            : storageKey === 'movements'
              ? `${row.code}|${row.name}`
            : storageKey === 'accounts'
              ? row.alias
              : '';
    return normalizeLookupValue(rowValue) === value;
  });
}

function buildAccountVisibleIds(apiRows: CatalogApiRow[], config: CrudConfig) {
  const idsByDatabaseId = new Map<string, string>();
  const usedIds = new Set<string>();

  apiRows.forEach((apiRow) => {
    const databaseId = String(apiRow.id ?? '');
    const fallback = findFallbackCatalogRow('accounts', apiRow, config.rows);
    if (databaseId && fallback?.id && !usedIds.has(fallback.id)) {
      idsByDatabaseId.set(databaseId, fallback.id);
      usedIds.add(fallback.id);
    }
  });

  let nextNumber =
    config.rows.reduce((maximum, row) => {
      const match = String(row.id ?? '').match(/^CTA-(\d+)$/i);
      return Math.max(maximum, Number(match?.[1] ?? 0));
    }, 0) + 1;

  [...apiRows]
    .sort((first, second) => {
      const firstCreatedAt = String(first.fecha_creacion ?? '');
      const secondCreatedAt = String(second.fecha_creacion ?? '');
      return firstCreatedAt.localeCompare(secondCreatedAt) || String(first.id ?? '').localeCompare(String(second.id ?? ''));
    })
    .forEach((apiRow) => {
      const databaseId = String(apiRow.id ?? '');
      if (!databaseId || idsByDatabaseId.has(databaseId)) return;
      let visibleId = `CTA-${String(nextNumber).padStart(3, '0')}`;
      while (usedIds.has(visibleId)) {
        nextNumber += 1;
        visibleId = `CTA-${String(nextNumber).padStart(3, '0')}`;
      }
      idsByDatabaseId.set(databaseId, visibleId);
      usedIds.add(visibleId);
      nextNumber += 1;
    });

  return idsByDatabaseId;
}

function auditEntityLabel(entity: string) {
  const labels: Record<string, string> = {
    seguridad: 'Control de acceso',
    usuarios: 'Usuario', roles: 'Rol', transacciones: 'Transaccion',
    grupos_transacciones: 'Grupo de transacciones', pagos_pendientes: 'Pendiente',
    correcciones_transacciones_cerradas: 'Correccion de transaccion cerrada',
    abonos_pendientes: 'Liquidacion de pendiente', turnos: 'Turno', traspasos_turno: 'Traspaso de turno',
    transferencias: 'Transferencia', transferencias_efectivo: 'Transferencia de efectivo',
    transferencias_digitales: 'Transferencia digital', sucursales: 'Sucursal',
    cuentas_bancarias: 'Cuenta bancaria', entidades_bancarias: 'Banco',
    movimientos: 'Movimiento bancario', movimientos_bancarios: 'Movimiento bancario', reglas_comisiones: 'Regla de comision',
    directorio: 'Contacto del directorio', contrapartes: 'Contacto',
  };
  return labels[entity] ?? entity.replace(/_/g, ' ');
}

function mapCatalogApiRows(storageKey: string, apiRows: CatalogApiRow[], config: CrudConfig) {
  const accountVisibleIds = storageKey === 'accounts' ? buildAccountVisibleIds(apiRows, config) : null;
  return apiRows.map((apiRow, index): CrudRow => {
    if (storageKey === 'audit') {
      return {
        id: `AUD-${String(apiRow.numero ?? '').padStart(4, '0')}`, databaseId: String(apiRow.id ?? ''),
        date: String(apiRow.fecha ?? ''),
        user: String(apiRow.usuario ?? ''), action: String(apiRow.accion ?? ''),
        entity: auditEntityLabel(String(apiRow.entidad ?? '')),
        record: `${auditEntityLabel(String(apiRow.entidad ?? ''))}\n${String(apiRow.codigo_registro ?? apiRow.registro ?? '')}`,
        ip: String(apiRow.ip ?? ''),
        device: String(apiRow.dispositivo ?? ''), browser: String(apiRow.navegador ?? ''),
      };
    }
    const fallback = findFallbackCatalogRow(storageKey, apiRow, config.rows);
    const databaseId = String(apiRow.id ?? '');
    const visibleId =
      accountVisibleIds?.get(databaseId) ||
      fallback?.id ||
      `${config.idPrefix}-${String(index + 1).padStart(3, '0')}`;
    if (storageKey === 'roles') {
      return {
        id: visibleId,
        databaseId,
        code: String(apiRow.codigo ?? ''),
        name: String(apiRow.nombre ?? ''),
        description: String(apiRow.descripcion ?? ''),
        status: displayCatalogStatus(apiRow.estado),
      };
    }
    if (storageKey === 'users') {
      return {
        id: visibleId,
        databaseId,
        firstName: String(apiRow.nombres ?? ''),
        lastName: String(apiRow.apellidos ?? ''),
        username: String(apiRow.usuario ?? ''),
        email: String(apiRow.correo ?? ''),
        roleId: String(apiRow.id_rol ?? ''),
        role: String(apiRow.rol ?? ''),
        status: displayCatalogStatus(apiRow.estado),
      };
    }
    if (storageKey === 'banks') {
      return {
        id: visibleId,
        databaseId,
        code: String(apiRow.codigo ?? ''),
        shortName: String(apiRow.nombre_corto ?? ''),
        name: String(apiRow.nombre_largo ?? ''),
        kind: displayEntityKind(apiRow.tipo),
        status: displayCatalogStatus(apiRow.estado),
      };
    }
    if (storageKey === 'branches') {
      return {
        id: visibleId,
        databaseId,
        code: String(apiRow.codigo ?? ''),
        name: String(apiRow.nombre ?? ''),
        cashiers: String(apiRow.cajeros ?? ''),
        cashierIds: String(apiRow.cajero_ids ?? ''),
        accounts: String(apiRow.cuentas ?? ''),
        accountIds: String(apiRow.cuenta_ids ?? ''),
        status: displayCatalogStatus(apiRow.estado),
      };
    }
    if (storageKey === 'accounts') {
      return {
        id: visibleId,
        databaseId,
        alias: String(apiRow.alias ?? ''),
        entity: String(apiRow.entidad ?? ''),
        currency: String(apiRow.moneda ?? ''),
        scope: String(apiRow.alcance ?? 'Global'),
        branchIds: String(apiRow.sucursal_ids ?? ''),
        accountNumber: String(apiRow.numero_cuenta ?? ''),
        status: displayCatalogStatus(apiRow.estado),
      };
    }
    if (storageKey === 'movements') {
      return {
        id: visibleId,
        databaseId,
        code: String(apiRow.codigo ?? '').trim(),
        name: String(apiRow.nombre ?? ''),
        direction: String(apiRow.direccion ?? 'Ingreso'),
        banks: String(apiRow.bancos ?? ''),
        currencies: String(apiRow.monedas ?? ''),
        mappingIds: String(apiRow.mapeo_ids ?? ''),
        status: displayCatalogStatus(apiRow.estado),
      };
    }
    return {
      id: visibleId,
      databaseId,
      entity: String(apiRow.entidad_bancaria ?? ''),
      currency: String(apiRow.moneda ?? ''),
      movement: String(apiRow.movimiento ?? ''),
      calculation: displayCalculation(apiRow.tipo_calculo),
      percentage: String(apiRow.porcentaje ?? ''),
      commissionCurrency: String(apiRow.moneda_comision ?? ''),
      fixed: String(apiRow.monto_fijo ?? ''),
      rangeStart: String(apiRow.rango_inicio ?? ''),
      rangeEnd: String(apiRow.rango_fin ?? ''),
      status: displayCatalogStatus(apiRow.estado),
    };
  });
}

async function loadCatalogRows(storageKey: string, config: CrudConfig) {
  const requestToken = window.sessionStorage.getItem(authTokenStorageKey);
  const endpoint = catalogEndpointByStorageKey[storageKey];
  if (!endpoint) return config.rows;
  const apiRows = await apiRequest<CatalogApiRow[]>(endpoint);
  const rows = mapCatalogApiRows(storageKey, apiRows, config);
  operationalCache.setItem(`temo:${storageKey}`, JSON.stringify(rows), requestToken);
  return rows;
}

async function hydrateRelationalCatalogs(includeAdministrativeCatalogs: boolean) {
  const requestToken = window.sessionStorage.getItem(authTokenStorageKey);
  await Promise.all(
    Object.entries(catalogEndpointByStorageKey)
      .filter(([storageKey]) => storageKey !== 'audit' && (includeAdministrativeCatalogs || !['commissions', 'users', 'roles'].includes(storageKey)))
      .map(async ([storageKey]) => {
      const config =
        storageKey === 'roles'
          ? roleCatalogConfig
          : Object.values(crudConfigs).flat().find((candidate) => candidate.storageKey === storageKey);
      if (config) await loadCatalogRows(storageKey, config);
      }),
  );
  const currencies = await apiRequest<CatalogApiRow[]>('/catalogs/monedas');
  operationalCache.setItem('temo:currencies', JSON.stringify(currencies), requestToken);
}

// Formularios operativos que aun no representan una tabla administrativa.
const processForms: Partial<Record<ScreenId, { title: string; fields: ProcessField[] }>> = {
  login: {
    title: 'Credenciales',
    fields: [
      { label: 'Usuario', placeholder: 'administrador' },
      { label: 'Contrasena', kind: 'password', placeholder: '********' },
    ],
  },
};

const cashDenominations: Record<CashCurrency, CashDenomination[]> = {
  NIO: [
    { id: 'nio-1000', value: 1000, label: 'C$ 1,000.00' },
    { id: 'nio-500', value: 500, label: 'C$ 500.00' },
    { id: 'nio-200', value: 200, label: 'C$ 200.00' },
    { id: 'nio-100', value: 100, label: 'C$ 100.00' },
    { id: 'nio-50', value: 50, label: 'C$ 50.00' },
    { id: 'nio-20', value: 20, label: 'C$ 20.00' },
    { id: 'nio-10', value: 10, label: 'C$ 10.00' },
    { id: 'nio-5', value: 5, label: 'C$ 5.00' },
    { id: 'nio-1', value: 1, label: 'C$ 1.00' },
    ...nioCentCoins,
  ],
  USD: [
    { id: 'usd-100', value: 100, label: '$ 100.00' },
    { id: 'usd-50', value: 50, label: '$ 50.00' },
    { id: 'usd-20', value: 20, label: '$ 20.00' },
    { id: 'usd-10', value: 10, label: '$ 10.00' },
    { id: 'usd-5', value: 5, label: '$ 5.00' },
    { id: 'usd-1', value: 1, label: '$ 1.00' },
  ],
};

const defaultExchangeRate: ExchangeRate = {
  buy: '36.40',
  sell: '37.00',
};

// Comunica entre pantallas que Transacciones debe abrir directamente un registro nuevo.
const openTransactionRequestKey = 'temo:open-new-transaction';

// Convierte el hash actual en una pantalla valida para simular rutas sin instalar un router.
function getScreenFromHash(): ScreenId {
  const currentRoute = window.location.hash.replace('#', '') || '/login';
  if (currentRoute === '/login') {
    return 'login';
  }
  if (currentRoute === '/saldos') return 'cash-count';
  return navItems.find((item) => item.route === currentRoute)?.id ?? 'dashboard';
}

// Ubica el grupo padre para desplegar solo el bloque relacionado con la pantalla activa.
function findParentGroupId(screenId: ScreenId): ScreenId | null {
  const parent = navGroups.find((group) => group.item.id === screenId || group.children?.some((child) => child.id === screenId));
  return parent?.children?.length ? parent.item.id : null;
}

function readAuthenticatedUser() {
  try {
    const storedUser = window.sessionStorage.getItem(authUserStorageKey);
    return storedUser ? (JSON.parse(storedUser) as AuthUser) : null;
  } catch {
    return null;
  }
}

function screenPermissionCode(screen: ScreenId) {
  return `VER_${screen.toUpperCase().replace(/-/g, '_')}`;
}

function canAccessScreen(user: AuthUser, screen: ScreenId) {
  return screen === 'login' || user.permissions.includes(screenPermissionCode(screen));
}

function getDefaultScreen(user: AuthUser): ScreenId {
  if (canAccessScreen(user, 'dashboard')) {
    return 'dashboard';
  }
  if (canAccessScreen(user, 'transactions')) {
    return 'transactions';
  }
  return navItems.find((item) => canAccessScreen(user, item.id))?.id ?? 'login';
}

// Detecta si el menu debe comportarse como drawer temporal.
function isCompactViewport() {
  return window.matchMedia('(max-width: 980px)').matches;
}

// Genera ids legibles sin reutilizar un numero aunque el arreglo cambie de orden.
function nextReadableId(rows: CrudRow[], prefix: string) {
  const greatest = rows.reduce((maximum, row) => {
    const match = String(row.id ?? '').match(new RegExp(`^${prefix}-(\\d+)$`, 'i'));
    return Math.max(maximum, Number(match?.[1] ?? 0));
  }, 0);
  const next = greatest + 1;
  return `${prefix}-${String(next).padStart(3, '0')}`;
}

function offsetReadableId(id: string, offset: number) {
  const match = id.match(/^(.*?)(\d+)$/);
  if (!match) {
    return `${id}-${offset + 1}`;
  }
  const [, prefix, numericPart] = match;
  return `${prefix}${String(Number(numericPart) + offset).padStart(numericPart.length, '0')}`;
}

// Genera alias de cuenta con Entidad + Moneda + consecutivo independiente.
function buildAccountAlias(rows: CrudRow[], entity = '', currency = '', currentId?: string) {
  const normalizedEntity = normalizeLookupValue(entity);
  const normalizedCurrency = normalizeLookupValue(currency);
  if (!normalizedEntity || !normalizedCurrency) {
    return '';
  }

  const currentRow = currentId ? rows.find((row) => row.id === currentId) : undefined;
  const keepsCombination =
    currentRow &&
    normalizeLookupValue(currentRow.entity) === normalizedEntity &&
    normalizeLookupValue(currentRow.currency) === normalizedCurrency;
  if (keepsCombination) {
    return currentRow.alias;
  }

  const greatestConsecutive = rows.reduce((maximum, row) => {
    const matchesCombination =
      row.id !== currentId &&
      normalizeLookupValue(row.entity) === normalizedEntity &&
      normalizeLookupValue(row.currency) === normalizedCurrency;
    if (!matchesCombination) {
      return maximum;
    }

    const aliasConsecutive = Number(row.alias.match(/(\d+)\s*$/)?.[1] ?? 0);
    return Math.max(maximum, Number.isFinite(aliasConsecutive) ? aliasConsecutive : 0);
  }, 0);
  const nextConsecutive = greatestConsecutive + 1;
  return `${entity.trim()} ${currency.trim()} ${String(nextConsecutive).padStart(2, '0')}`;
}

// Convierte campos guardados como "A, B, C" a lista para selectores multiples.
function parseMultiValue(value?: string) {
  return String(value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

// Define el valor inicial real que debe guardarse para cada tipo de campo.
function getDefaultColumnValue(column: CrudColumn) {
  if (column.key === 'status') {
    return 'Activo';
  }
  if (column.inputKind === 'select') {
    return column.options?.[0] ?? '';
  }
  return '';
}

// Normaliza registros antes de mostrarlos o guardarlos para que los selects no persistan vacios.
function normalizeRowDefaults(row: CrudRow, columns: CrudColumn[]) {
  return columns.reduce<CrudRow>((acc, column) => {
    const currentValue = acc[column.key];
    if (!currentValue && (column.inputKind === 'select' || column.key === 'status')) {
      acc[column.key] = getDefaultColumnValue(column);
    }
    return acc;
  }, { ...row });
}

// Centraliza la deteccion de registros inactivos para filtros y botones de estado.
function isInactive(row: CrudRow) {
  const status = row.status?.toLowerCase();
  return status === 'inactivo' || status === 'anulada';
}

// Recupera catalogos persistidos para que pantallas relacionadas usen datos actualizados por el usuario.
function mergeInitialCatalogRows(storageKey: string, rows: CrudRow[], fallbackRows: CrudRow[]) {
  const legacyPrefix = storageKey === 'users' ? 'USR-' : storageKey === 'accounts' ? 'CTA-' : '';
  if (!legacyPrefix || !rows.length || !rows.every((row) => row.id.startsWith(legacyPrefix))) {
    return rows;
  }
  const existingIds = new Set(rows.map((row) => row.id));
  return [...rows, ...fallbackRows.filter((row) => !existingIds.has(row.id))];
}

function readStoredRows(storageKey: string, fallbackRows: CrudRow[]) {
  const stored = operationalCache.getItem(`temo:${storageKey}`);
  if (!stored) {
    return catalogEndpointByStorageKey[storageKey] ? [] : fallbackRows;
  }
  let parsedRows = JSON.parse(stored) as CrudRow[];
  if (storageKey === 'users' && parsedRows.some((row) => 'temporaryPassword' in row)) {
    parsedRows = parsedRows.map((row) => {
      const sanitizedRow = { ...row };
      delete sanitizedRow.temporaryPassword;
      return sanitizedRow;
    });
    operationalCache.setItem(`temo:${storageKey}`, JSON.stringify(parsedRows));
  }
  if (storageKey === 'movements') {
    parsedRows = normalizeMovementCurrencyRules(parsedRows);
  }
  return catalogEndpointByStorageKey[storageKey]
    ? parsedRows
    : mergeInitialCatalogRows(storageKey, parsedRows, fallbackRows);
}

function normalizeMovementCurrencyRules(rows: CrudRow[]) {
  return rows.map((row) => {
    const isBacRc =
      normalizeLookupValue(row.code) === 'rc' &&
      parseMultiValue(row.banks).some((bank) => normalizeLookupValue(bank) === 'bac');
    return isBacRc ? { ...row, currencies: 'NIO' } : row;
  });
}

function getRoleRows() {
  return readStoredRows(roleCatalogConfig.storageKey, roleCatalogConfig.rows);
}

function normalizeUserRow(row: CrudRow): CrudRow {
  const normalizedRole = normalizeLookupValue(row.role);
  const role = getRoleRows().find(
    (candidate) =>
      candidate.id === row.roleId ||
      normalizeLookupValue(candidate.name) === normalizedRole ||
      normalizeLookupValue(candidate.code) === normalizedRole,
  );
  return {
    ...row,
    roleId: role?.databaseId || role?.id || row.roleId || '',
    role: role?.name || row.role || '',
  };
}

function getUserDisplayName(row: CrudRow) {
  return [row.firstName, row.lastName].filter(Boolean).join(' ').trim() || row.username || row.id;
}

function normalizeBranchRow(row: CrudRow): CrudRow {
  const userConfig = crudConfigs.users[0];
  const accountConfig = crudConfigs.accounts[0];
  const users = readStoredRows(userConfig.storageKey, userConfig.rows).map(normalizeUserRow);
  const accounts = readStoredRows(accountConfig.storageKey, accountConfig.rows);
  const selectedUserIds = new Set(parseMultiValue(row.cashierIds));
  const selectedCashierNames = parseMultiValue(row.cashiers);
  const legacyUsers: Record<string, string> = {
    administrador: 'administrador',
    'cajera 1': 'cajero1',
    'cajera 2': 'cajero2',
    'cajero 3': 'cajero3',
  };
  const selectedUsers = users.filter((user) => {
    if (selectedUserIds.has(user.databaseId || user.id) || selectedUserIds.has(user.id)) {
      return true;
    }
    return selectedCashierNames.some((name) => {
      const normalizedName = normalizeLookupValue(name);
      return (
        normalizedName === normalizeLookupValue(getUserDisplayName(user)) ||
        legacyUsers[normalizedName] === normalizeLookupValue(user.username)
      );
    });
  });
  const selectedAccountIds = new Set(parseMultiValue(row.accountIds));
  const selectedAccountNames = new Set(parseMultiValue(row.accounts).map(normalizeLookupValue));
  const selectedAccounts = accounts.filter(
    (account) =>
      selectedAccountIds.has(account.databaseId || account.id) ||
      selectedAccountIds.has(account.id) ||
      selectedAccountNames.has(normalizeLookupValue(account.alias)),
  );
  return {
    ...row,
    cashiers: selectedUsers.map(getUserDisplayName).join(', '),
    cashierIds: selectedUsers.map((user) => user.id).join(', '),
    accounts: selectedAccounts.map((account) => account.alias).join(', '),
    accountIds: selectedAccounts.map((account) => account.id).join(', '),
  };
}

function includeCurrentOptions(options: string[], currentValue?: string) {
  return [...new Set([...options, ...parseMultiValue(currentValue)])].filter(Boolean);
}

function getAvailableRoleNames(currentValue?: string) {
  const available = getRoleRows()
    .filter((row) => !isInactive(row))
    .map((row) => row.name)
    .filter(Boolean);
  return includeCurrentOptions(available, currentValue);
}

function getAvailableUserNames() {
  const userConfig = crudConfigs.users[0];
  const available = readStoredRows(userConfig.storageKey, userConfig.rows)
    .map(normalizeUserRow)
    .filter((row) => !isInactive(row) && normalizeLookupValue(row.status) !== 'bloqueado')
    .map(getUserDisplayName)
    .filter(Boolean);
  return available;
}

function getAvailableAccountAliases() {
  const accountConfig = crudConfigs.accounts[0];
  const available = readStoredRows(accountConfig.storageKey, accountConfig.rows)
    .filter((row) => !isInactive(row))
    .map((row) => row.alias)
    .filter(Boolean);
  return available;
}

function getAvailableBranchNames() {
  const branchConfig = crudConfigs.branches[0];
  const available = readStoredRows(branchConfig.storageKey, branchConfig.rows)
    .filter((row) => !isInactive(row))
    .map((row) => row.name)
    .filter(Boolean);
  return available;
}

function attachInternalCatalogIds(storageKey: string, row: CrudRow): CrudRow {
  if (storageKey === 'users') {
    const role = getRoleRows().find(
      (candidate) => normalizeLookupValue(candidate.name) === normalizeLookupValue(row.role),
    );
    return { ...row, roleId: role?.databaseId || role?.id || row.roleId || '' };
  }

  if (storageKey === 'branches') {
    const userConfig = crudConfigs.users[0];
    const accountConfig = crudConfigs.accounts[0];
    const selectedUsers = new Set(parseMultiValue(row.cashiers).map(normalizeLookupValue));
    const selectedAccounts = new Set(parseMultiValue(row.accounts).map(normalizeLookupValue));
    const cashierIds = readStoredRows(userConfig.storageKey, userConfig.rows)
      .map(normalizeUserRow)
      .filter((user) => selectedUsers.has(normalizeLookupValue(getUserDisplayName(user))))
      .map((user) => user.databaseId || user.id);
    const accountIds = readStoredRows(accountConfig.storageKey, accountConfig.rows)
      .filter((account) => selectedAccounts.has(normalizeLookupValue(account.alias)))
      .map((account) => account.databaseId || account.id);
    return {
      ...row,
      cashierIds: cashierIds.join(', '),
      accountIds: accountIds.join(', '),
    };
  }

  if (storageKey === 'accounts') {
    const branchConfig = crudConfigs.branches[0];
    const selectedBranches = new Set(
      parseMultiValue(row.scope)
        .filter((branch) => normalizeLookupValue(branch) !== 'global')
        .map(normalizeLookupValue),
    );
    const branchIds = readStoredRows(branchConfig.storageKey, branchConfig.rows)
      .filter((branch) => selectedBranches.has(normalizeLookupValue(branch.name)))
      .map((branch) => branch.databaseId || branch.id);
    return {
      ...row,
      scope: selectedBranches.size ? row.scope : 'Global',
      branchIds: branchIds.join(', '),
    };
  }

  return row;
}

function syncAccountsFromBranch(previousBranch: CrudRow | undefined, branch: CrudRow) {
  const accountConfig = crudConfigs.accounts[0];
  const selectedAliases = new Set(parseMultiValue(branch.accounts).map(normalizeLookupValue));
  const previousName = previousBranch?.name;
  const nextAccounts = readStoredRows(accountConfig.storageKey, accountConfig.rows).map((account) => {
    const scope = parseMultiValue(account.scope).filter(
      (name) =>
        normalizeLookupValue(name) !== 'global' &&
        normalizeLookupValue(name) !== normalizeLookupValue(previousName) &&
        normalizeLookupValue(name) !== normalizeLookupValue(branch.name),
    );
    if (selectedAliases.has(normalizeLookupValue(account.alias))) {
      scope.push(branch.name);
    }
    const uniqueScope = [...new Set(scope)].filter(Boolean);
    const branchConfig = crudConfigs.branches[0];
    const branchIds = readStoredRows(branchConfig.storageKey, branchConfig.rows)
      .filter((candidate) =>
        uniqueScope.some((name) => normalizeLookupValue(name) === normalizeLookupValue(candidate.name)),
      )
      .map((candidate) => candidate.id);
    if (
      uniqueScope.some((name) => normalizeLookupValue(name) === normalizeLookupValue(branch.name)) &&
      !branchIds.includes(branch.id)
    ) {
      branchIds.push(branch.id);
    }
    return {
      ...account,
      scope: uniqueScope.length ? uniqueScope.join(', ') : 'Global',
      branchIds: branchIds.join(', '),
    };
  });
  operationalCache.setItem(`temo:${accountConfig.storageKey}`, JSON.stringify(nextAccounts));
}

function syncBranchesFromAccount(previousAccount: CrudRow | undefined, account: CrudRow) {
  const branchConfig = crudConfigs.branches[0];
  const selectedBranches = new Set(
    parseMultiValue(account.scope)
      .filter((name) => normalizeLookupValue(name) !== 'global')
      .map(normalizeLookupValue),
  );
  const nextBranches = readStoredRows(branchConfig.storageKey, branchConfig.rows).map((branch) => {
    const accounts = parseMultiValue(branch.accounts).filter(
      (alias) =>
        normalizeLookupValue(alias) !== normalizeLookupValue(previousAccount?.alias) &&
        normalizeLookupValue(alias) !== normalizeLookupValue(account.alias),
    );
    if (selectedBranches.has(normalizeLookupValue(branch.name))) {
      accounts.push(account.alias);
    }
    const uniqueAccounts = [...new Set(accounts)].filter(Boolean);
    const accountConfig = crudConfigs.accounts[0];
    const accountIds = readStoredRows(accountConfig.storageKey, accountConfig.rows)
      .filter((candidate) =>
        uniqueAccounts.some((alias) => normalizeLookupValue(alias) === normalizeLookupValue(candidate.alias)),
      )
      .map((candidate) => candidate.id);
    if (
      uniqueAccounts.some((alias) => normalizeLookupValue(alias) === normalizeLookupValue(account.alias)) &&
      !accountIds.includes(account.id)
    ) {
      accountIds.push(account.id);
    }
    return {
      ...branch,
      accounts: uniqueAccounts.join(', '),
      accountIds: accountIds.join(', '),
    };
  });
  operationalCache.setItem(`temo:${branchConfig.storageKey}`, JSON.stringify(nextBranches));
}

function normalizeLookupValue(value?: string) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function getMovementRows() {
  const movementConfig = crudConfigs.catalogs[0];
  return readStoredRows(movementConfig.storageKey, movementConfig.rows);
}

function getMovementRowsForEntity(entity: string) {
  const normalizedEntity = normalizeLookupValue(entity);
  return getMovementRows().filter(
    (row) =>
      !isInactive(row) &&
      parseMultiValue(row.banks).some((bank) => normalizeLookupValue(bank) === normalizedEntity),
  );
}

function getTransactionMovementByName(entity: string, movement: string) {
  const normalizedMovement = normalizeLookupValue(normalizeTransactionMovement(movement));
  return getMovementRowsForEntity(entity).find((row) => normalizeLookupValue(row.name) === normalizedMovement);
}

function getMovementCurrencies(movement?: CrudRow): CashCurrency[] {
  return parseMultiValue(movement?.currencies)
    .map((currency) => currency.toUpperCase())
    .filter((currency): currency is CashCurrency => currency === 'NIO' || currency === 'USD');
}

function getDefaultMovementCurrency(movement?: CrudRow): CashCurrency {
  const currencies = getMovementCurrencies(movement);
  if (currencies.includes('NIO')) {
    return 'NIO';
  }
  return currencies[0] ?? 'NIO';
}

function getTransactionMovementDirection(entity: string, movement: string) {
  const movementRow = getTransactionMovementByName(entity, movement);
  return movementRow?.direction === 'Salida' ? 'Salida' : 'Ingreso';
}

// Obtiene movimientos activos que aun pueden asociarse a una regla de comision.
function getAvailableCommissionMovements(commissionRows: CrudRow[], currentRow?: CrudRow) {
  const movementConfig = crudConfigs.catalogs[0];
  const movementRows = readStoredRows(movementConfig.storageKey, movementConfig.rows);
  void commissionRows;
  return includeCurrentOptions(
    movementRows
    .filter((row) => !isInactive(row))
    .map((row) => row.name)
    .filter(Boolean),
    currentRow?.movement,
  );
}

// Limpia el porcentaje para que el usuario escriba solo el numero y la tabla agregue el simbolo.
function normalizePercentage(value?: string) {
  return String(value ?? '')
    .replace('%', '')
    .replace(/[^\d.,]/g, '')
    .trim();
}

// Une entidad y moneda en una columna compacta sin tocar los campos originales.
function formatBankCurrency(row: CrudRow) {
  return [row.entity, row.currency].filter(Boolean).join(' ');
}

// Une porcentaje o monto fijo en una sola lectura de comision para reducir columnas.
function formatCommissionValue(row: CrudRow) {
  const percentage = normalizePercentage(row.percentage);
  if (percentage) {
    return `${percentage}%`;
  }
  if (row.fixed) {
    return [row.fixed, row.commissionCurrency].filter(Boolean).join(' ');
  }
  return '';
}

// Normaliza el fin de rango abierto para que la tabla lo lea como "A más".
function formatRangeEnd(row: CrudRow) {
  const rangeEnd = String(row.rangeEnd ?? '').trim();
  if (rangeEnd.toLowerCase() === 'en adelante') {
    return 'A más';
  }
  return rangeEnd || (row.rangeStart ? 'A más' : '');
}

function formatShiftDateTime(date: Date) {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? 'pm' : 'am';
  const displayHours = String(hours % 12 || 12).padStart(2, '0');
  return `${day}/${month}/${year}\n${displayHours}:${minutes} ${period}`;
}

function parseMoneyValue(value?: string) {
  const cleanValue = String(value ?? '').replace(/[^\d,.-]/g, '');
  const normalized = cleanValue.includes(',') && cleanValue.includes('.')
    ? cleanValue.replace(/,/g, '')
    : cleanValue.replace(/,/g, '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function sanitizeRateValue(value: string) {
  const normalized = value.replace(/[^\d.]/g, '');
  const [integerPart, decimalPart = ''] = normalized.split('.');
  return decimalPart ? `${integerPart}.${decimalPart.slice(0, 2)}` : integerPart;
}

function readExchangeRate(): ExchangeRate {
  const stored = window.localStorage.getItem('temo:exchange-rate');
  if (!stored) {
    return defaultExchangeRate;
  }
  try {
    return { ...defaultExchangeRate, ...(JSON.parse(stored) as Partial<ExchangeRate>) };
  } catch {
    return defaultExchangeRate;
  }
}

function parseExchangeRate(value?: string) {
  const parsed = parseMoneyValue(value);
  return parsed > 0 ? parsed : parseMoneyValue(defaultExchangeRate.buy);
}

function formatRateDisplay(value?: string) {
  return parseExchangeRate(value).toFixed(2);
}

function parseCashQuantity(value?: string) {
  const parsed = Number.parseInt(String(value ?? '').replace(/\D/g, ''), 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function calculatePileQuantity(pile?: CashPileDraft) {
  return parseCashQuantity(pile?.groups) * 25 + parseCashQuantity(pile?.loose);
}

// Convierte cantidades antiguas al formato actual de montones y unidades sueltas.
function splitCashQuantity(value?: string): CashPileDraft {
  const quantity = parseCashQuantity(value);
  const groups = Math.floor(quantity / 25);
  const loose = quantity % 25;
  return {
    groups: groups ? String(groups) : '',
    loose: loose ? String(loose) : '',
  };
}

function getCashPileDraft(
  denominationId: string,
  quantities: Record<string, string>,
  pileDrafts: Record<string, CashPileDraft>,
) {
  const pile = pileDrafts[denominationId];
  return pile?.groups || pile?.loose ? pile : splitCashQuantity(quantities[denominationId]);
}

function calculateCashPileTotal(denominations: CashDenomination[], pileDrafts: Record<string, CashPileDraft>) {
  return denominations.reduce((total, denomination) => {
    return total + calculatePileQuantity(pileDrafts[denomination.id]) * denomination.value;
  }, 0);
}

function readTransactionCashCount(value?: string) {
  if (!value) {
    return {};
  }

  try {
    return JSON.parse(value) as Record<string, CashPileDraft>;
  } catch {
    return {};
  }
}

function serializeTransactionCashCount(value: Record<string, CashPileDraft>) {
  return JSON.stringify(value);
}

function cashCountLines(value: string | undefined, currency: CashCurrency) {
  const counts = readTransactionCashCount(value);
  return cashDenominations[currency].map((denomination) => ({
    denomination: denomination.value,
    piles25: parseCashQuantity(counts[denomination.id]?.groups),
    loose: parseCashQuantity(counts[denomination.id]?.loose),
  }));
}

function toApiRateKind(value?: string): 'COMPRA' | 'VENTA' {
  return value === 'Venta' ? 'VENTA' : 'COMPRA';
}

// Traduce el arqueo propio de una pestaña al contrato de la API.
function transactionSettlementPayload(row: CrudRow) {
  return {
    primaryRateKind: toApiRateKind(row.settlementExchangeRateType || row.exchangeRateType),
    changeRateKind: toApiRateKind(row.changeExchangeRateType),
    expectedChange: {
      NIO: parseMoneyValue(row.expectedChangeNio),
      USD: parseMoneyValue(row.expectedChangeUsd),
    },
    primaryCounts: {
      NIO: cashCountLines(row.cashCountNio, 'NIO'),
      USD: cashCountLines(row.cashCountUsd, 'USD'),
    },
    changeCounts: {
      NIO: cashCountLines(row.changeCashCountNio, 'NIO'),
      USD: cashCountLines(row.changeCashCountUsd, 'USD'),
    },
  };
}

function buildTransactionBatchPayload(rows: CrudRow[]) {
  const settlementRow = rows[0];
  const rate = readExchangeRate();
  const pendingSettlementIds = (() => {
    try {
      const parsed = JSON.parse(settlementRow.settledPendingIds || '[]');
      return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === 'string') : [];
    } catch {
      return [];
    }
  })();
  return {
    rates: {
      buy: parseExchangeRate(rate.buy),
      sell: parseExchangeRate(rate.sell),
    },
    ...(rows.some((row) => row.specialExchangeRate === '36.55') ? { specialExchangeRate: 36.55 } : {}),
    transactions: rows.map((row) => ({
      entityCode: row.entity,
      movementCode: row.movementCode,
      currencyCode: row.currency === 'USD' ? 'USD' as const : 'NIO' as const,
      amount: parseMoneyValue(row.amountValue),
      pendingName: row.pendingName.trim().toUpperCase(),
      description: row.description.trim(),
      settlement: transactionSettlementPayload(row),
    })),
    pendingSettlementIds,
    settlement: transactionSettlementPayload(settlementRow),
  };
}

function mapApiTransactionRow(row: TransactionApiRow): CrudRow {
  return normalizeTransactionRow({
    editVersion:row.edit_version??'',
    id: row.id,
    databaseId: row.database_id,
    transactionGroupId: row.id_grupo_transacciones,
    transactionGroupOrder: String(row.orden_grupo),
    registeredAt: coerceTransactionDateTime(row.fecha_transaccion),
    registeredTimestamp: row.fecha_transaccion,
    entity: row.entidad,
    movementCode: row.codigo_movimiento,
    movement: row.movimiento,
    direction: row.direccion === 'SALE' ? 'Salida' : 'Ingreso',
    currency: row.moneda,
    amountValue: String(row.monto),
    pendingName: row.pendiente || '',
    pendingDatabaseId: row.pending_database_id || '',
    pendingType: row.pending_type || '',
    pendingStatus: row.pending_status || '',
    pendingBalance: row.pending_balance || '',
    operatorBranch: `${row.cajero}\n${row.sucursal}`,
    description: row.descripcion || '',
    status: row.estado === 'ANULADA' ? 'Anulada' : 'Registrada',
  });
}

type TransactionTableResponse = {
  rows: TransactionApiRow[];
  total: number;
  totals: Record<string, { income: string; expense: string }>;
};

function isPayableTransaction(row: CrudRow) {
  return Boolean(row.pendingDatabaseId) && ['PENDIENTE', 'ABONADO', 'VENCIDO'].includes(row.pendingStatus);
}

function preparePendingPaymentRow(row: CrudRow) {
  return normalizeTransactionRow({
    ...row,
    direction: row.pendingType === 'POR_PAGAR' ? 'Salida' : 'Ingreso',
    amountValue: row.pendingBalance || row.amountValue,
    cashCountNio: '{}',
    cashCountUsd: '{}',
    changeCashCountNio: '{}',
    changeCashCountUsd: '{}',
    expectedChangeNio: '0',
    expectedChangeUsd: '0',
  });
}

function cashCountApiLinesToDraft(
  lines: TransactionCashCountApiLine[],
  currency: CashCurrency,
) {
  return serializeTransactionCashCount(
    lines.reduce<Record<string, CashPileDraft>>((result, line) => {
      const denomination = cashDenominations[currency].find(
        (item) => Math.abs(item.value - Number(line.denomination)) < 0.001,
      );
      if (denomination) {
        result[denomination.id] = {
          groups: line.piles25 ? String(line.piles25) : '',
          loose: line.loose ? String(line.loose) : '',
        };
      }
      return result;
    }, {}),
  );
}

function mapApiTransactionDetail(detail: TransactionDetailApi): CrudRow {
  const row = mapApiTransactionRow(detail.transaction);
  return normalizeTransactionRow({
    ...row,
    editVersion:detail.editVersion??'',
    historicalCorrection: detail.transaction.historicalCorrection ? '1' : '',
    closedShift: detail.transaction.closedShift ? '1' : '',
    digitalSettlement: detail.transaction.digitalsettlement ? '1' : '',
    cashCountNio: cashCountApiLinesToDraft(detail.settlement.primaryCounts.NIO, 'NIO'),
    cashCountUsd: cashCountApiLinesToDraft(detail.settlement.primaryCounts.USD, 'USD'),
    changeCashCountNio: cashCountApiLinesToDraft(detail.settlement.changeCounts.NIO, 'NIO'),
    changeCashCountUsd: cashCountApiLinesToDraft(detail.settlement.changeCounts.USD, 'USD'),
    exchangeRateBuy: String(detail.rates.buy),
    exchangeRateSell: String(detail.rates.sell),
    settlementExchangeRateType: detail.settlement.primaryRateKind === 'VENTA' ? 'Venta' : 'Compra',
    changeExchangeRateType: detail.settlement.changeRateKind === 'VENTA' ? 'Venta' : 'Compra',
    expectedChangeNio: String(detail.settlement.expectedChange.NIO || 0),
    expectedChangeUsd: String(detail.settlement.expectedChange.USD || 0),
  });
}

function getTransactionExchangeRateKind(direction: string, currency: string): ExchangeRateKind {
  if ((direction === 'Ingreso' && currency === 'NIO') || (direction === 'Salida' && currency === 'USD')) {
    return 'Compra';
  }
  return 'Venta';
}

function getTransactionRateValue(rate: ExchangeRate, kind: ExchangeRateKind) {
  return parseExchangeRate(kind === 'Compra' ? rate.buy : rate.sell);
}

// La tasa de compensacion depende de quien entrega el valor en USD:
// TEMO entrega su equivalente al cliente = compra; TEMO lo recibe = venta.
function getCustomerBalanceRateKind(
  balanceNio: number,
  balanceUsd: number,
  fallback: ExchangeRateKind,
): ExchangeRateKind {
  if (balanceUsd > 0.0001) return 'Compra';
  if (balanceUsd < -0.0001) return 'Venta';
  if (balanceNio > 0.0001) return 'Venta';
  if (balanceNio < -0.0001) return 'Compra';
  return fallback;
}

type TransactionCustomerBalanceStep = {
  balanceBeforeChangeNio: number;
  balanceBeforeChangeUsd: number;
  balanceNio: number;
  balanceUsd: number;
  rateKind: ExchangeRateKind;
  rateValue: number;
  changeRateKind: ExchangeRateKind;
  changeRateValue: number;
  conversions: Array<{ from: CashCurrency; to: CashCurrency; amount: number; converted: number; rate: number; kind: ExchangeRateKind }>;
};

// Permite residuos menores a la moneda fisica minima sin descartar su valor contable.

// Calcula en secuencia cuánto efectivo se debe entregar o recibir del cliente en todo el grupo.
function calculateTransactionCustomerBalanceSteps(
  rows: CrudRow[],
  rate: ExchangeRate,
  pendingCompensation?: { currency: CashCurrency; amount: number },
  recordedCompensation: Partial<Record<CashCurrency, number>> = {},
) {
  let balanceNio = 0;
  let balanceUsd = 0;
  let conversions: TransactionCustomerBalanceStep['conversions'] = [];
  const lastEffectiveIndex = rows.reduce(
    (lastIndex, row, index) => row.direction && row.movement && !row.pendingName.trim() ? index : lastIndex,
    -1,
  );

  // Compensa monedas distintas solo cuando sus saldos tienen signos opuestos.
  function offsetCurrencyBalances() {
    if (balanceNio < 0 && balanceUsd > 0) {
      const rateValue = getTransactionRateValue(rate, 'Compra') || 1;
      const usdUsed = Math.min(balanceUsd, -balanceNio / rateValue);
      if (usdUsed > 1e-8) conversions.push({ from: 'USD', to: 'NIO', amount: usdUsed, converted: usdUsed * rateValue, rate: rateValue, kind: 'Compra' });
      balanceUsd -= usdUsed;
      balanceNio += usdUsed * rateValue;
    } else if (balanceUsd < 0 && balanceNio > 0) {
      const rateValue = getTransactionRateValue(rate, 'Venta') || 1;
      const nioUsed = Math.min(balanceNio, -balanceUsd * rateValue);
      if (nioUsed > 1e-8) conversions.push({ from: 'NIO', to: 'USD', amount: nioUsed, converted: nioUsed / rateValue, rate: rateValue, kind: 'Venta' });
      balanceNio -= nioUsed;
      balanceUsd += nioUsed / rateValue;
    }
  }

  return rows.map<TransactionCustomerBalanceStep>((row, index) => {
    conversions = [];
    const currency: CashCurrency = row.currency === 'USD' ? 'USD' : 'NIO';
    const direction = row.direction === 'Salida' ? 'Salida' : 'Ingreso';
    const rateKind = getTransactionExchangeRateKind(direction, currency);
    const rateValue = getTransactionRateValue(rate, rateKind) || 1;
    // Los pendientes totales no alteran el efectivo hasta que sean cancelados.
    if (!row.direction || !row.movement || row.pendingName.trim()) {
      return {
        balanceBeforeChangeNio: balanceNio,
        balanceBeforeChangeUsd: balanceUsd,
        balanceNio,
        balanceUsd,
        rateKind,
        rateValue,
        changeRateKind: rateKind,
        changeRateValue: rateValue,
        conversions,
      };
    }

    const amount = parseMoneyValue(row.amountValue);
    const primaryNio = calculateCashPileTotal(
      cashDenominations.NIO,
      readTransactionCashCount(row.cashCountNio),
    );
    const primaryUsd = calculateCashPileTotal(
      cashDenominations.USD,
      readTransactionCashCount(row.cashCountUsd),
    );

    // Conserva cada moneda por separado para restar USD contra USD antes de aplicar una tasa de cambio.
    if (currency === 'NIO') balanceNio += direction === 'Salida' ? amount : -amount;
    else balanceUsd += direction === 'Salida' ? amount : -amount;
    balanceNio += direction === 'Ingreso' ? primaryNio : -primaryNio;
    balanceUsd += direction === 'Ingreso' ? primaryUsd : -primaryUsd;
    if (index === lastEffectiveIndex && pendingCompensation?.amount) {
      if (pendingCompensation.currency === 'USD') balanceUsd -= pendingCompensation.amount;
      else balanceNio -= pendingCompensation.amount;
    }
    if (index === lastEffectiveIndex) {
      balanceNio -= recordedCompensation.NIO || 0;
      balanceUsd -= recordedCompensation.USD || 0;
    }
    offsetCurrencyBalances();
    const changeRateKind = getCustomerBalanceRateKind(balanceNio, balanceUsd, rateKind);
    const changeRateValue = getTransactionRateValue(rate, changeRateKind) || 1;
    const balanceBeforeChangeNio = balanceNio;
    const balanceBeforeChangeUsd = balanceUsd;
    const changeNio = calculateCashPileTotal(
      cashDenominations.NIO,
      readTransactionCashCount(row.changeCashCountNio),
    );
    const changeUsd = calculateCashPileTotal(
      cashDenominations.USD,
      readTransactionCashCount(row.changeCashCountUsd),
    );
    balanceNio -= changeNio;
    balanceUsd -= changeUsd;
    offsetCurrencyBalances();

    return {
      balanceBeforeChangeNio,
      balanceBeforeChangeUsd,
      balanceNio,
      balanceUsd,
      rateKind,
      rateValue,
      changeRateKind,
      changeRateValue,
      conversions,
    };
  });
}

function calculateChangeCashDifference({
  cashTotals,
  expectedChange,
  rateValue,
}: {
  cashTotals: Record<CashCurrency, number>;
  expectedChange: Record<CashCurrency, number>;
  rateValue: number;
}) {
  // NIO y USD muestran el mismo vuelto en dos equivalencias; no deben sumarse entre si.
  const actualNio = cashTotals.NIO + cashTotals.USD * rateValue;
  const expectedNio = expectedChange.NIO;
  const differenceNio = actualNio - expectedNio;
  return {
    differenceNio,
    differenceUsd: differenceNio / rateValue,
  };
}

function calculateShiftCashDifference({
  actual,
  expected,
  registeredDifferenceNio,
  buyRate,
}: {
  actual: Record<CashCurrency, number>;
  expected: Record<CashCurrency, number>;
  registeredDifferenceNio: number;
  buyRate: number;
}) {
  const safeRate = buyRate > 0 ? buyRate : 1;
  const actualEquivalentNio = actual.NIO + actual.USD * safeRate;
  const expectedEquivalentNio = expected.NIO + expected.USD * safeRate;
  // La diferencia pendiente descuenta el sobrante o faltante que el cajero ya reconocio.
  const differenceNio = actualEquivalentNio - expectedEquivalentNio - registeredDifferenceNio;
  return {
    differenceNio,
    differenceUsd: differenceNio / safeRate,
  };
}

function formatCashCountMoney(value: number, currency: CashCurrency) {
  const symbol = currency === 'NIO' ? 'C$' : '$';
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
  return `${symbol} ${formatted}`;
}

function getCurrencySymbol(currency: CashCurrency) {
  return currency === 'NIO' ? 'C$' : '$';
}

function formatMoneyNumber(value: number) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function normalizeConsolidationRaw(value?: string) {
  const rawValue = String(value ?? '').trim();
  const decimalNormalized = rawValue.includes('.') ? rawValue.replace(/,/g, '') : rawValue.replace(',', '.');
  const normalized = decimalNormalized.replace(/[^\d.]/g, '');
  const [integerPart = '', ...decimalParts] = normalized.split('.');
  const integerDigits = integerPart.replace(/\D/g, '').slice(0, 10);
  if (!decimalParts.length) {
    return integerDigits;
  }
  const decimalDigits = decimalParts.join('').replace(/\D/g, '').slice(0, 2);
  return `${integerDigits || '0'}.${decimalDigits}`;
}

function normalizeAccountingMoneyRaw(value?: string) {
  return normalizeConsolidationRaw(value);
}

function formatAccountingMoneyInput(value?: string) {
  const rawValue = normalizeConsolidationRaw(value);
  if (!rawValue) {
    return '';
  }
  const [integerPart = '0', decimalPart = ''] = rawValue.split('.');
  const decimalDigits = decimalPart.padEnd(2, '0').slice(0, 2);
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(`${integerPart || '0'}.${decimalDigits}`));
}

function formatAccountingMoneyRaw(value?: string | number | null) {
  const numericValue = Number(String(value ?? 0).replace(/,/g, '')) || 0;
  return numericValue.toFixed(2);
}

function normalizeSignedAccountingMoneyRaw(value?: string) {
  const source = String(value ?? '').trim();
  const negative = source.startsWith('-');
  const normalized = normalizeAccountingMoneyRaw(source.replace(/-/g, ''));
  return negative && normalized !== '0' ? `-${normalized}` : normalized;
}

function cashDraftFromShiftCounts(counts?: Partial<Record<CashCurrency, ShiftCashCount>>) {
  const draft: Record<string, CashPileDraft> = {};
  for (const currency of ['NIO', 'USD'] as CashCurrency[]) {
    for (const denomination of cashDenominations[currency]) {
      const line = counts?.[currency]?.lines.find((item) => Number(item.denomination) === denomination.value);
      if (line && (line.piles25 || line.loose)) {
        draft[denomination.id] = {
          groups: line.piles25 ? String(line.piles25) : '',
          loose: line.loose ? String(line.loose) : '',
        };
      }
    }
  }
  return draft;
}

function cashCountPayload(draft: Record<string, CashPileDraft>) {
  return (['NIO', 'USD'] as CashCurrency[]).reduce<Record<CashCurrency, ShiftCashLine[]>>(
    (output, currency) => ({
      ...output,
      [currency]: cashDenominations[currency].map((denomination) => ({
        denomination: denomination.value,
        piles25: Number(draft[denomination.id]?.groups || 0),
        loose: Number(draft[denomination.id]?.loose || 0),
      })),
    }),
    { NIO: [], USD: [] },
  );
}

function formatConsolidationInput(value?: string) {
  const numericValue = Number(String(value ?? '').replace(/,/g, ''));
  return Number.isFinite(numericValue) && String(value ?? '').trim()
    ? new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(numericValue)
    : '';
}

function parseConsolidationValue(value?: string) {
  const rawValue = normalizeSignedAccountingMoneyRaw(value);
  return rawValue ? Number(rawValue) : 0;
}

function getAccountingMoneyKeyValue(event: KeyboardEvent<HTMLInputElement>, currentValue?: string) {
  // Deja pasar las teclas de navegacion para que las tablas administren el cambio de campo.
  const allowedControlKeys = [
    'Tab',
    'Enter',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'Home',
    'End',
  ];
  if (event.ctrlKey || event.metaKey || allowedControlKeys.includes(event.key)) {
    return undefined;
  }

  const currentRaw = normalizeAccountingMoneyRaw(currentValue);
  const displayedValue = event.currentTarget.value;
  const selectionStart = event.currentTarget.selectionStart ?? 0;
  const selectionEnd = event.currentTarget.selectionEnd ?? selectionStart;
  const hasSelection = selectionEnd > selectionStart;
  const displayedDecimalIndex = displayedValue.indexOf('.');
  const editingDecimals = !hasSelection && displayedDecimalIndex >= 0 && selectionStart > displayedDecimalIndex;

  if (hasSelection && (/^\d$/.test(event.key) || event.key === '.' || event.key === 'Backspace' || event.key === 'Delete')) {
    const replacement = event.key === 'Backspace' || event.key === 'Delete' ? '' : event.key;
    const replacedValue =
      displayedValue.slice(0, selectionStart) +
      replacement +
      displayedValue.slice(selectionEnd);
    return normalizeAccountingMoneyRaw(replacedValue);
  }

  if (event.key === 'Backspace') {
    const [integerPart = '', decimalPart = ''] = currentRaw.split('.');
    if (editingDecimals) {
      const decimalOffset = Math.min(2, selectionStart - displayedDecimalIndex - 1);
      if (decimalOffset <= 0) {
        return currentRaw;
      }
      const decimalDigits = decimalPart.padEnd(2, '0').split('');
      decimalDigits[decimalOffset - 1] = '0';
      return `${integerPart || '0'}.${decimalDigits.join('')}`;
    }
    return `${integerPart.slice(0, -1)}${currentRaw.includes('.') ? `.${decimalPart}` : ''}`;
  }

  if (event.key === 'Delete') {
    return '';
  }

  if (event.key === '.') {
    const [integerPart = '0', decimalPart = ''] = currentRaw.split('.');
    return `${integerPart || '0'}.${decimalPart}`;
  }

  if (/^\d$/.test(event.key)) {
    const [integerPart = '', decimalPart = ''] = currentRaw.split('.');
    const normalizedIntegerPart = integerPart.replace(/^0+(?=\d)/, '');
    if (editingDecimals) {
      const decimalOffset = Math.min(1, selectionStart - displayedDecimalIndex - 1);
      const decimalDigits = decimalPart.padEnd(2, '0').split('');
      decimalDigits[decimalOffset] = event.key;
      return `${normalizedIntegerPart || '0'}.${decimalDigits.join('')}`;
    }
    if (normalizedIntegerPart.length < 10) {
      return `${normalizedIntegerPart}${event.key}${currentRaw.includes('.') ? `.${decimalPart}` : ''}`;
    }
    return null;
  }

  return null;
}

function getSignedAccountingMoneyKeyValue(event: KeyboardEvent<HTMLInputElement>, currentValue?: string) {
  const source = String(currentValue ?? '');
  const isNegative = source.trim().startsWith('-');
  const unsignedValue = source.replace(/-/g, '');
  if (event.key === '-') {
    const normalized = normalizeAccountingMoneyRaw(unsignedValue) || '0';
    return isNegative ? normalized : `-${normalized}`;
  }
  const nextValue = getAccountingMoneyKeyValue(event, unsignedValue);
  if (typeof nextValue !== 'string') return nextValue;
  return isNegative && nextValue ? `-${nextValue}` : nextValue;
}

function queueAccountingMoneyCaret(event: KeyboardEvent<HTMLInputElement>, nextValue: string) {
  const input = event.currentTarget;
  const displayedDecimalIndex = input.value.indexOf('.');
  const selectionStart = input.selectionStart ?? 0;
  const selectionEnd = input.selectionEnd ?? selectionStart;
  const hadSelection = selectionEnd > selectionStart;
  const wasEditingDecimals = !hadSelection && displayedDecimalIndex >= 0 && selectionStart > displayedDecimalIndex;
  const crossesDecimalSeparator = event.key === 'Backspace'
    && wasEditingDecimals
    && selectionStart === displayedDecimalIndex + 1;
  const decimalOffset = event.key === '.'
    ? 0
    : wasEditingDecimals && /^\d$/.test(event.key)
      ? Math.min(2, selectionStart - displayedDecimalIndex)
      : wasEditingDecimals && event.key === 'Backspace'
        ? Math.max(0, selectionStart - displayedDecimalIndex - 2)
        : 0;

  window.setTimeout(() => {
    const formattedValue = formatAccountingMoneyInput(nextValue);
    const decimalIndex = formattedValue.indexOf('.');
    const caretPosition = crossesDecimalSeparator
      ? decimalIndex
      : event.key === '.' || wasEditingDecimals
        ? Math.min(formattedValue.length, decimalIndex + 1 + decimalOffset)
      : decimalIndex >= 0
        ? decimalIndex
        : formattedValue.length;
    input.setSelectionRange(caretPosition, caretPosition);
  }, 0);
}

function placeAccountingMoneyCaretBeforeDecimals(input: HTMLInputElement) {
  const numericValue = Number(input.value.replace(/,/g, '')) || 0;
  if (numericValue !== 0) {
    return;
  }
  window.setTimeout(() => {
    const decimalIndex = input.value.indexOf('.');
    const caretPosition = decimalIndex >= 0 ? decimalIndex : input.value.length;
    input.setSelectionRange(caretPosition, caretPosition);
  }, 0);
}

function getConsolidationKey(currency: CashCurrency, entity: string) {
  return `${currency}:${entity}`;
}

function getActiveEntities() {
  const bankConfig = crudConfigs.banks[0];
  return readStoredRows(bankConfig.storageKey, bankConfig.rows)
    .filter((row) => !isInactive(row))
    .map((row) => row.code || row.name)
    .filter(Boolean);
}

function getAvailableCurrencyCodes(currentValue?: string) {
  try {
    const rows = JSON.parse(operationalCache.getItem('temo:currencies') ?? '[]') as CatalogApiRow[];
    const currencies = rows
      .filter((row) => String(row.estado ?? '').toUpperCase() === 'ACTIVO')
      .map((row) => String(row.codigo ?? '').toUpperCase())
      .filter(Boolean);
    return includeCurrentOptions(currencies.length ? currencies : ['NIO', 'USD'], currentValue);
  } catch {
    return includeCurrentOptions(['NIO', 'USD'], currentValue);
  }
}

function getShiftAccountsForBranch(branch: string) {
  const accountConfig = crudConfigs.accounts[0];
  return readStoredRows(accountConfig.storageKey, accountConfig.rows).filter((account) => {
    if (isInactive(account)) {
      return false;
    }
    const scope = parseMultiValue(account.scope);
    return (
      scope.length === 0 ||
      scope.some((value) => normalizeLookupValue(value) === 'global') ||
      scope.some((value) => normalizeLookupValue(value) === normalizeLookupValue(branch))
    );
  });
}

function readShiftBankBalances(row: CrudRow, phase: 'opening' | 'closing'): ShiftBankBalanceDraft {
  const key = phase === 'opening' ? 'openingBankBalances' : 'closingBankBalances';
  try {
    return row[key] ? JSON.parse(row[key]) as ShiftBankBalanceDraft : {};
  } catch {
    return {};
  }
}

function serializeShiftBankBalances(value: ShiftBankBalanceDraft) {
  return JSON.stringify(value);
}

function getShiftBalanceAccount(accounts: CrudRow[], currency: CashCurrency, entity: string) {
  return accounts.find(
    (account) =>
      account.currency === currency &&
      normalizeLookupValue(account.entity) === normalizeLookupValue(entity),
  );
}

function mapShiftBalancesToConsolidation(
  accounts: CrudRow[],
  openingBalances: ShiftBankBalanceDraft,
  closingBalances: ShiftBankBalanceDraft,
) {
  return accounts.reduce<Record<string, ConsolidationBalance>>((balances, account) => {
    const currency: CashCurrency = account.currency === 'USD' ? 'USD' : 'NIO';
    const key = getConsolidationKey(currency, account.entity);
    balances[key] = {
      initial: openingBalances[account.id] || '',
      system: closingBalances[account.id] || '',
    };
    return balances;
  }, {});
}

function mapApiShiftBalancesToConsolidation(balances: ShiftDetail['balances']) {
  return balances.reduce<Record<string, ConsolidationBalance>>((result, balance) => {
    const key = getConsolidationKey(balance.currency, balance.entity);
    const current = result[key] ?? {};
    result[key] = {
      initial: String(parseMoneyValue(current.initial) + Number(balance.initial ?? 0)),
      system: String(
        parseMoneyValue(current.system) +
        Number(balance.system ?? balance.calculated ?? balance.initial ?? 0),
      ),
      systemIncome: balance.system_income == null
        ? current.systemIncome
        : String(parseMoneyValue(current.systemIncome) + Number(balance.system_income)),
      systemExpense: balance.system_expense == null
        ? current.systemExpense
        : String(parseMoneyValue(current.systemExpense) + Number(balance.system_expense)),
    };
    return result;
  }, {});
}

function mapApiShiftBalanceAccounts(balances: ShiftDetail['balances']) {
  return balances.reduce<Record<string, string>>((result, balance) => {
    const key = getConsolidationKey(balance.currency, balance.entity);
    result[key] ??= balance.account;
    return result;
  }, {});
}

function summarizeShiftBalancesByEntity(
  balances: ShiftDetail['balances'],
  currency: CashCurrency,
) {
  return balances.reduce<Record<string, { income: number; expense: number }>>((summary, balance) => {
    if (balance.currency !== currency) {
      return summary;
    }
    const current = summary[balance.entity] ?? { income: 0, expense: 0 };
    current.income += Number(balance.income ?? 0);
    current.expense += Number(balance.expense ?? 0);
    summary[balance.entity] = current;
    return summary;
  }, {});
}

function formatCurrencyValue(value: string | undefined, currency: 'NIO' | 'USD') {
  const parsed = parseMoneyValue(value);
  const formatted = new Intl.NumberFormat('es-NI', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(parsed);
  return currency === 'NIO' ? `NIO C$ ${formatted}` : `USD $ ${formatted}`;
}

function formatShiftCash(nio?: string, usd?: string) {
  return `${formatCurrencyValue(nio, 'NIO')}\n${formatCurrencyValue(usd, 'USD')}`;
}

function shiftDetailToCrudRow(shift: ShiftDetail): CrudRow {
  const openingNio = String(shift.efectivo_inicial_nio ?? '0');
  const openingUsd = String(shift.efectivo_inicial_usd ?? '0');
  const closingNio = String(shift.efectivo_final_nio ?? '');
  const closingUsd = String(shift.efectivo_final_usd ?? '');
  const openedAt = (shift as unknown as { fecha_apertura?: string }).fecha_apertura;
  const closedAt = (shift as unknown as { fecha_cierre?: string | null }).fecha_cierre;
  return normalizeShiftRow({
    databaseId: shift.database_id,
    id: shift.id,
    branchId: shift.id_sucursal,
    branch: shift.sucursal,
    register: shift.caja,
    cashier: shift.cajero,
    openedAt: openedAt ? formatShiftDateTime(new Date(openedAt)) : '',
    openedDate: openedAt ? new Date(openedAt).toLocaleDateString('en-CA', { timeZone: 'America/Managua' }) : '',
    sortTimestamp: openedAt ? String(new Date(openedAt).getTime()) : '0',
    closedAt: closedAt ? formatShiftDateTime(new Date(closedAt)) : '',
    closedDate: closedAt ? new Date(closedAt).toLocaleDateString('en-CA', { timeZone: 'America/Managua' }) : '',
    openingNio,
    openingUsd,
    closingNio,
    closingUsd,
    changeNio: String(shift.cambio_nio ?? '0'),
    openingCash: formatShiftCash(openingNio, openingUsd),
    closingCash: closingNio || closingUsd ? formatShiftCash(closingNio, closingUsd) : '',
    status:
      shift.estado === 'CERRADO'
        ? 'Cerrado'
        : shift.estado === 'EN_REVISION' ? 'En revisión' : shift.estado === 'PENDIENTE_APERTURA'
          ? 'Pendiente de abrir'
          : 'Abierto',
  });
}

function closingUserObservations(shift:ShiftDetail) {
  const raw=shift.estado==='CERRADO'?shift.observaciones_cierre||'':shift.solicitud_observaciones||shift.observaciones_cierre||'';
  if(!shift.handover)return raw;
  if(raw.startsWith('Traspaso del turno '))return raw.includes('\nObservaciones: ')?raw.split('\nObservaciones: ').slice(1).join('\nObservaciones: '):shift.handover.observations||'';
  const heading=`${shift.handover.sender} → ${shift.handover.receiver}\n`;
  return raw.startsWith(heading)?raw.split('\n').slice(2).join('\n'):raw;
}

function shiftDetailToEditableRow(shift: ShiftDetail): CrudRow {
  const baseRow = shiftDetailToCrudRow(shift);
  const openingDraft = cashDraftFromShiftCounts(shift.cashCounts.APERTURA);
  const closingDraft = cashDraftFromShiftCounts(shift.cashCounts.CIERRE_CONTADO ?? shift.cashCounts.ACTUAL);
  const accountRows = getShiftAccountsForBranch(shift.sucursal);
  const openingBalances: ShiftBankBalanceDraft = {};
  const closingBalances: ShiftBankBalanceDraft = {};
  for (const balance of shift.balances) {
    const account = accountRows.find((item) => normalizeLookupValue(item.alias) === normalizeLookupValue(balance.account));
    if (account) {
      openingBalances[account.id] = String(balance.initial ?? '0');
      closingBalances[account.id] = String(balance.system ?? balance.calculated ?? balance.initial ?? '0');
      if (normalizeLookupValue(balance.entity) === 'teledolar') {
        closingBalances[`${account.id}:income`] = String(balance.system_income ?? '');
        closingBalances[`${account.id}:expense`] = String(balance.system_expense ?? '');
      }
    }
  }
  return {
    ...baseRow,
    expectedNio: String(shift.expectedCash.NIO),
    expectedUsd: String(shift.expectedCash.USD),
    expectedRate: String(shift.expectedGeneralRate ?? 36.4),
    closingNio: baseRow.closingNio || String(calculateCashPileTotal(cashDenominations.NIO, closingDraft)),
    closingUsd: baseRow.closingUsd || String(calculateCashPileTotal(cashDenominations.USD, closingDraft)),
    openingCashCountNio: serializeTransactionCashCount(openingDraft),
    openingCashCountUsd: serializeTransactionCashCount(openingDraft),
    closingCashCountNio: serializeTransactionCashCount(closingDraft),
    closingCashCountUsd: serializeTransactionCashCount(closingDraft),
    openingBankBalances: serializeShiftBankBalances(openingBalances),
    closingBankBalances: serializeShiftBankBalances(closingBalances),
    openingNotes: shift.observaciones_apertura ?? '',
    closingNotes: closingUserObservations(shift),
    handoverSender:shift.handover?.sender||'',handoverReceiver:shift.handover?.receiver||'',
    handoverSource:shift.handover?.source||'',handoverDestination:shift.handover?.destination||'',
    handoverMode:shift.handover?.mode||'',handoverState:shift.estado,
    dollarPurchaseDifferenceNio: String(shift.dollarPurchases?.differenceNio ?? 0),
  };
}

function normalizeShiftRow(row: CrudRow): CrudRow {
  const openingNio = row.openingNio ?? '';
  const openingUsd = row.openingUsd ?? '';
  const closingNio = row.closingNio ?? '';
  const closingUsd = row.closingUsd ?? '';
  return {
    ...row,
    branch: row.branch || 'Tienda principal',
    register: row.register || 'Caja 1',
    cashier: row.cashier || 'Administrador',
    openedAt: row.openedAt || row.date || '',
    closedAt: row.closedAt || '',
    openingNio,
    openingUsd,
    closingNio,
    closingUsd,
    openingCash: row.openingCash || formatShiftCash(openingNio, openingUsd),
    closingCash: row.closingCash || (closingNio || closingUsd ? formatShiftCash(closingNio, closingUsd) : ''),
    openingNotes: row.openingNotes || '',
    closingNotes: row.closingNotes || '',
    status:
      row.status === 'Cerrado'
        ? 'Cerrado'
        : row.status === 'Pendiente de abrir'
          ? 'Pendiente de abrir'
          : 'Abierto',
  };
}

function getNextShiftRegister(branch: string, shifts: CrudRow[], excludedShiftId?: string) {
  const usedRegisters = new Set(
    shifts
      .map(normalizeShiftRow)
      .filter(
        (shift) =>
          shift.id !== excludedShiftId &&
          shift.status !== 'Cerrado' &&
          normalizeLookupValue(shift.branch) === normalizeLookupValue(branch),
      )
      .map((shift) => Number.parseInt(shift.register.match(/\d+/)?.[0] ?? '', 10))
      .filter((value) => Number.isFinite(value) && value > 0),
  );

  let registerNumber = 1;
  while (usedRegisters.has(registerNumber)) {
    registerNumber += 1;
  }
  return `Caja ${registerNumber}`;
}

function buildCashPileDraftFromTotal(totalValue: string | undefined, currency: CashCurrency) {
  let remaining = Math.max(0, Number.parseFloat(totalValue || '0') || 0);
  return cashDenominations[currency].reduce<Record<string, CashPileDraft>>((counts, denomination) => {
    const quantity = Math.floor((remaining + 0.0001) / denomination.value);
    if (quantity > 0) {
      counts[denomination.id] = {
        groups: Math.floor(quantity / 25) ? String(Math.floor(quantity / 25)) : '',
        loose: quantity % 25 ? String(quantity % 25) : '',
      };
      remaining -= quantity * denomination.value;
    }
    return counts;
  }, {});
}

function readShiftCashCount(row: CrudRow, currency: CashCurrency, phase: 'opening' | 'closing') {
  const countKey = `${phase}CashCount${currency === 'NIO' ? 'Nio' : 'Usd'}`;
  const totalKey = `${phase}${currency === 'NIO' ? 'Nio' : 'Usd'}`;
  const storedCount = readTransactionCashCount(row[countKey]);
  return Object.keys(storedCount).length ? storedCount : buildCashPileDraftFromTotal(row[totalKey], currency);
}

function getShiftCashierIdentity(name: string) {
  const normalizedName = normalizeLookupValue(name);
  const legacyUsernames: Record<string, string> = {
    administrador: 'administrador',
    'cajera 1': 'cajero1',
    'cajera 2': 'cajero2',
    'cajero 3': 'cajero3',
  };
  const userConfig = crudConfigs.users[0];
  const user = readStoredRows(userConfig.storageKey, userConfig.rows)
    .map(normalizeUserRow)
    .find(
      (candidate) =>
        normalizeLookupValue(getUserDisplayName(candidate)) === normalizedName ||
        normalizeLookupValue(candidate.username) === normalizedName ||
        normalizeLookupValue(candidate.username) === legacyUsernames[normalizedName],
    );
  return user?.id || normalizedName;
}

function getShiftCashiersForBranch(branch: string, currentCashier?: string) {
  const branchConfig = crudConfigs.branches[0];
  const branchRow = readStoredRows(branchConfig.storageKey, branchConfig.rows)
    .map(normalizeBranchRow)
    .find((candidate) => normalizeLookupValue(candidate.name) === normalizeLookupValue(branch));
  const assignedCashiers = parseMultiValue(branchRow?.cashiers);
  const availableCashiers = getAvailableUserNames();
  const availableIdentities = new Set(availableCashiers.map(getShiftCashierIdentity));
  const scopedCashiers = assignedCashiers.filter((cashier) => availableIdentities.has(getShiftCashierIdentity(cashier)));
  return includeCurrentOptions(scopedCashiers.length ? scopedCashiers : availableCashiers, currentCashier);
}

function getDatabaseCashiersForBranch(
  branches: BranchCatalogRow[],
  branch: string,
  currentCashier?: string,
) {
  const databaseBranch = branches.find(
    (candidate) => normalizeLookupValue(candidate.nombre) === normalizeLookupValue(branch),
  );
  const assignedCashiers = parseMultiValue(databaseBranch?.cajeros);
  if (databaseBranch) {
    return includeCurrentOptions(assignedCashiers, currentCashier);
  }
  return includeCurrentOptions(
    getShiftCashiersForBranch(branch),
    currentCashier,
  );
}

function formatTransactionDateTime(date: Date) {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

function coerceTransactionDateTime(value?: string) {
  const rawValue = String(value ?? '').trim();
  if (/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/.test(rawValue)) {
    return rawValue;
  }

  const relativeMatch = rawValue.match(/^(Hoy|Ayer)\s+(\d{1,2}:\d{2})$/i);
  if (relativeMatch) {
    const date = new Date();
    if (relativeMatch[1].toLowerCase() === 'ayer') {
      date.setDate(date.getDate() - 1);
    }
    const [hours, minutes] = relativeMatch[2].split(':').map(Number);
    date.setHours(hours, minutes, 0, 0);
    return formatTransactionDateTime(date);
  }

  const parsed = new Date(rawValue);
  return Number.isNaN(parsed.getTime()) ? formatTransactionDateTime(new Date()) : formatTransactionDateTime(parsed);
}

function normalizeTransactionMovement(value?: string) {
  // Conserva el nombre oficial recibido del catalogo para que coincida con el selector.
  return String(value ?? '').trim();
}

function formatTransactionMoney(row: CrudRow) {
  const symbol = row.currency === 'USD' ? '$' : 'C$';
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(parseMoneyValue(row.amountValue || row.amount));
  return `${symbol} ${formatted}`;
}

function normalizeTransactionRow(row: CrudRow): CrudRow {
  const amountText = String(row.amount ?? '').trim();
  const amountValue = row.amountValue || row.amount || '';
  const entity = row.entity || 'BAC';
  const hasMovement = Object.prototype.hasOwnProperty.call(row, 'movement');
  const movement = normalizeTransactionMovement(hasMovement ? row.movement : 'Depositos a cuenta');
  const movementRow = getTransactionMovementByName(entity, movement);
  const requestedCurrency: CashCurrency =
    row.currency === 'USD' || (!row.currency && amountText.startsWith('$')) ? 'USD' : 'NIO';
  const movementCurrencies = getMovementCurrencies(movementRow);
  const currency =
    movementRow && !movementCurrencies.includes(requestedCurrency)
      ? getDefaultMovementCurrency(movementRow)
      : requestedCurrency;
  const movementCode = row.movementCode || movementRow?.code || '';
  const hasDirection = Object.prototype.hasOwnProperty.call(row, 'direction');
  const direction = hasDirection ? row.direction : getTransactionMovementDirection(entity, movement);
  const exchangeRate = readExchangeRate();
  const exchangeRateType: ExchangeRateKind =
    row.exchangeRateType === 'Compra' || row.exchangeRateType === 'Venta'
      ? row.exchangeRateType
      : getTransactionExchangeRateKind(direction || 'Ingreso', currency);
  const defaultChangeExchangeRateType = exchangeRateType;
  const changeExchangeRateType: ExchangeRateKind =
    row.changeExchangeRateType === 'Compra' || row.changeExchangeRateType === 'Venta'
      ? row.changeExchangeRateType
      : defaultChangeExchangeRateType;
  return {
    ...row,
    registeredAt: coerceTransactionDateTime(row.registeredAt || row.date),
    entity,
    movementCode,
    movement,
    direction,
    currency,
    amountValue,
    amount: row.amount || formatTransactionMoney({ ...row, currency, amountValue }),
    pendingName: row.pendingName || '',
    paymentMethod: row.paymentMethod || 'Efectivo',
    description: row.description || '',
    cashCountNio: row.cashCountNio || '{}',
    cashCountUsd: row.cashCountUsd || '{}',
    changeCashCountNio: row.changeCashCountNio || '{}',
    changeCashCountUsd: row.changeCashCountUsd || '{}',
    exchangeRateType,
    exchangeRateValue:
      row.exchangeRateValue ||
      formatRateDisplay(exchangeRateType === 'Compra' ? exchangeRate.buy : exchangeRate.sell),
    changeExchangeRateType,
    changeExchangeRateValue:
      row.changeExchangeRateValue ||
      formatRateDisplay(changeExchangeRateType === 'Compra' ? exchangeRate.buy : exchangeRate.sell),
    status: row.status || 'Registrada',
  };
}

// Devuelve el valor visible de una celda, sea directo o calculado para tablas compactas.
function getCellValue(row: CrudRow, column: TableColumn) {
  return column.valueGetter?.(row) ?? row[column.key] ?? '';
}

// Define columnas visibles por tabla; Comisiones se compacta sin cambiar formulario ni datos.
function getVisibleColumns(config: CrudConfig): TableColumn[] {
  const baseColumns = config.columns.filter((column) => !column.hiddenInTable && column.key !== 'status');
  if (config.storageKey === 'shifts') {
    const combinedOperator: TableColumn = {
      key: 'cashierBranch',
      label: 'CAJERO / SUCURSAL',
      valueGetter: (row) => `${row.cashier || 'Sin cajero'}\n${row.branch || 'Sin sucursal'}`,
    };
    const columnsWithoutOperator = baseColumns.filter((column) => !['cashier', 'branch'].includes(column.key));
    const registerIndex = columnsWithoutOperator.findIndex((column) => column.key === 'register');
    columnsWithoutOperator.splice(registerIndex + 1, 0, combinedOperator);
    return columnsWithoutOperator;
  }
  if (config.storageKey !== 'commissions') {
    return baseColumns;
  }

  const columnByKey = Object.fromEntries(baseColumns.map((column) => [column.key, column]));
  return [
    columnByKey.id,
    { key: 'bankCurrency', label: 'BANCO / MONEDA', valueGetter: formatBankCurrency },
    columnByKey.movement,
    columnByKey.calculation,
    { key: 'commissionValue', label: 'COMISION', valueGetter: formatCommissionValue },
    columnByKey.rangeStart,
    { ...columnByKey.rangeEnd, valueGetter: formatRangeEnd },
  ].filter(Boolean) as TableColumn[];
}

// Conserva snapshots solo durante la sesion autenticada de esta pestana.
function usePersistentRows(storageKey: string, initialRows: CrudRow[]) {
  const sessionToken = window.sessionStorage.getItem(authTokenStorageKey);
  const [rows, setRows] = useState<CrudRow[]>(() => {
    if (storageKey === 'audit') return [];
    const stored = operationalCache.getItem(`temo:${storageKey}`);
    const storedRows = stored ? (JSON.parse(stored) as CrudRow[]) : initialRows;
    let parsedRows = mergeInitialCatalogRows(storageKey, storedRows, initialRows);
    if (storageKey === 'movements' && (parsedRows.length < 20 || !parsedRows.every((row) => row.direction))) {
      return initialRows;
    }
    if (storageKey === 'movements') {
      parsedRows = normalizeMovementCurrencyRules(parsedRows);
    }
    if (storageKey === 'users') {
      return parsedRows.map(normalizeUserRow);
    }
    if (storageKey === 'branches') {
      return parsedRows.map(normalizeBranchRow);
    }
    return parsedRows;
  });

  useEffect(() => {
    operationalCache.setItem(`temo:${storageKey}`, JSON.stringify(rows), sessionToken);
  }, [rows, storageKey, sessionToken]);

  useEffect(() => {
    const endpoint = catalogEndpointByStorageKey[storageKey];
    if (!endpoint) return;
    const config =
      storageKey === 'roles'
        ? roleCatalogConfig
        : Object.values(crudConfigs).flat().find((candidate) => candidate.storageKey === storageKey);
    if (!config) return;
    let cancelled = false;
    void loadCatalogRows(storageKey, config)
      .then((databaseRows) => {
        if (!cancelled) setRows(databaseRows);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [storageKey]);

  useOperationalRefresh(async () => {
    const endpoint = catalogEndpointByStorageKey[storageKey];
    if (!endpoint) return;
    const config =
      storageKey === 'roles'
        ? roleCatalogConfig
        : Object.values(crudConfigs).flat().find((candidate) => candidate.storageKey === storageKey);
    if (config) setRows(await loadCatalogRows(storageKey, config));
  }, storageKey !== 'audit' && Boolean(catalogEndpointByStorageKey[storageKey]), 5000);

  return [rows, setRows] as const;
}

function useAutoFocusFirstField<T extends HTMLElement>() {
  const containerRef = useRef<T | null>(null);

  useEffect(() => {
    const firstField = containerRef.current?.querySelector<HTMLElement>(
      'input:not(:disabled), select:not(:disabled), textarea:not(:disabled)',
    );
    firstField?.focus();
  }, []);

  return containerRef;
}

const operationalDataChangedEvent = 'temo:operational-data-changed';
const systemConfirmEvent = 'temo:system-confirm';

type SystemConfirmOptions = {
  title?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  alertOnly?: boolean;
};

type SystemConfirmRequest = Required<SystemConfirmOptions> & {
  message: string;
  resolve: (accepted: boolean) => void;
};

function requestSystemConfirm(message: string, options: SystemConfirmOptions = {}) {
  return new Promise<boolean>((resolve) => {
    window.dispatchEvent(new CustomEvent<SystemConfirmRequest>(systemConfirmEvent, {
      detail: {
        message,
        title: options.title ?? 'Confirmar accion',
        confirmLabel: options.confirmLabel ?? 'Confirmar',
        cancelLabel: options.cancelLabel ?? 'Cancelar',
        tone: options.tone ?? 'primary',
        alertOnly: options.alertOnly ?? false,
        resolve,
      },
    }));
  });
}

// Presenta avisos informativos con la misma ventana visual de TEMO.
function requestSystemAlert(message: string, title = 'Aviso') {
  return requestSystemConfirm(message, {
    title,
    confirmLabel: 'Entendido',
    alertOnly: true,
  });
}

function announceOperationalDataChange() {
  window.dispatchEvent(new Event(operationalDataChangedEvent));
  try {
    window.localStorage.setItem('temo:operational-data-revision', String(Date.now()));
  } catch {
    // La sincronizacion periodica sigue funcionando si el almacenamiento no esta disponible.
  }
}

function useOperationalRefresh(
  refresh: () => void | Promise<void>,
  enabled = true,
  intervalMs = 3000,
) {
  const refreshRef = useRef(refresh);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let running = false;
    const run = async () => {
      if (!active || running || document.visibilityState === 'hidden') return;
      running = true;
      try {
        await refreshRef.current();
      } catch {
        // Un fallo transitorio no debe interrumpir los siguientes intentos.
      } finally {
        running = false;
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'temo:operational-data-revision') void run();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void run();
    };
    const timer = window.setInterval(() => void run(), intervalMs);
    window.addEventListener('focus', run);
    window.addEventListener('storage', handleStorage);
    window.addEventListener(operationalDataChangedEvent, run);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', run);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(operationalDataChangedEvent, run);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enabled, intervalMs]);
}

function CashierShiftWaiting({ user, preparedShift, onOpen, onLogout, onReceived }: { user: AuthUser; preparedShift: ShiftAccessSummary | null; onReceived: () => void; onOpen: () => Promise<void>; onLogout: () => void }) {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');
  async function openPrepared() {
    setOpening(true);
    setError('');
    try { await onOpen(); }
    catch (openError) { setError(openError instanceof Error ? openError.message : 'No fue posible abrir el turno.'); }
    finally { setOpening(false); }
  }
  return <main className="shift-waiting-screen">
    <section className="shift-waiting-content">
      <img src="/LOGO_TEMO_TRANSPARENT.png" alt="TEMO"/>
      <p>Bienvenido, {user.fullName}</p>
      <h1>{preparedShift ? 'Tu turno está listo' : 'Sin turno abierto'}</h1>
      <span>{preparedShift ? `${preparedShift.sucursal} · ${preparedShift.caja}` : 'El Administrador todavía no ha preparado un turno para tu usuario.'}</span>
      {error && <p className="login-error" role="alert">{error}</p>}
      <div className="shift-waiting-actions">
        <ShiftHandovers userId={user.id} request={apiRequest} onReceived={onReceived} onChanged={announceOperationalDataChange}/>
        {preparedShift && <button type="button" className="primary-button" disabled={opening} onClick={() => void openPrepared()}><LogIn size={18}/>{opening ? 'Abriendo...' : 'Abrir turno'}</button>}
        <button type="button" className="secondary-button" onClick={onLogout}><LogOut size={18}/>Cerrar sesión</button>
      </div>
    </section>
  </main>;
}

function cleanNotificationObservation(value: string | null | undefined) {
  const detail = String(value ?? '')
    .replace(/^Se registr[oó] una transferencia de .*?\.\s*/i, '')
    .trim();
  return /^Sin descripci[oó]n adicional\.?$/i.test(detail) ? '' : detail;
}

export function App() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => readAuthenticatedUser());
  const [cashierShiftAccess, setCashierShiftAccess] = useState<{ loaded: boolean; active: ShiftAccessSummary | null; prepared: ShiftAccessSummary | null }>({ loaded: false, active: null, prepared: null });
  const cashierShiftAccessRef = useRef(cashierShiftAccess);
  const [activeScreen, setActiveScreen] = useState<ScreenId>(getScreenFromHash);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [openGroupId, setOpenGroupId] = useState<ScreenId | null>(() => findParentGroupId(getScreenFromHash()));
  const [notifications, setNotifications] = useState<ShiftNotification[]>([]);
  const [openingNotice,setOpeningNotice]=useState('');
  const [noticeError,setNoticeError]=useState('');
  const pollRevision=useRef(0);
  const [dismissedNotifications, setDismissedNotifications] = useState<string[]>([]);
  const [closingShift, setClosingShift] = useState<ShiftDetail | null>(null);
  const [systemConfirm, setSystemConfirm] = useState<SystemConfirmRequest | null>(null);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [profilePhotoError, setProfilePhotoError] = useState('');
  const [isUploadingProfilePhoto, setIsUploadingProfilePhoto] = useState(false);
  const [, setCatalogRevision] = useState(0);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const profilePhotoInputRef = useRef<HTMLInputElement>(null);

  // Bloquea la navegacion del cajero hasta que exista o confirme un turno asignado.
  useEffect(() => {
    if (currentUser?.roleCode !== 'CAJERO') {
      const nextAccess = { loaded: true, active: null, prepared: null };
      cashierShiftAccessRef.current = nextAccess;
      setCashierShiftAccess(nextAccess);
      return;
    }
    let active = true;
    const initialAccess = { loaded: false, active: null, prepared: null };
    cashierShiftAccessRef.current = initialAccess;
    setCashierShiftAccess(initialAccess);
    const loadShiftAccess = async () => {
      try {
        const summary = await apiRequest<{ active: ShiftAccessSummary | null; prepared: ShiftAccessSummary | null }>('/shifts/access');
        if (!active) return;
        const nextAccess = { loaded: true, ...summary };
        cashierShiftAccessRef.current = nextAccess;
        setCashierShiftAccess(nextAccess);
      } catch {
        if (!active) return;
        const nextAccess = { ...cashierShiftAccessRef.current, loaded: true };
        cashierShiftAccessRef.current = nextAccess;
        setCashierShiftAccess(nextAccess);
      }
    };
    const stop = startVisiblePolling(loadShiftAccess, 5000, operationalDataChangedEvent);
    return () => { active = false; stop(); };
  }, [currentUser?.id, currentUser?.roleCode]);

  // Cierra el menu de usuario al hacer clic fuera o presionar Escape.
  useEffect(() => {
    if (!isProfileMenuOpen) return;
    const closeFromPointer = (event: MouseEvent) => {
      if (!profileMenuRef.current?.contains(event.target as Node)) setIsProfileMenuOpen(false);
    };
    const closeFromKeyboard = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setIsProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', closeFromPointer);
    window.addEventListener('keydown', closeFromKeyboard);
    return () => {
      document.removeEventListener('mousedown', closeFromPointer);
      window.removeEventListener('keydown', closeFromKeyboard);
    };
  }, [isProfileMenuOpen]);

  // Cierra sesiones abandonadas sin guardar contrasenas ni informacion sensible.
  useEffect(() => {
    if (!currentUser) return;
    const idleMinutes = Number(
      (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env
        ?.VITE_SESSION_IDLE_MINUTES || '30',
    );
    const idleMs = Math.max(5, Number.isFinite(idleMinutes) ? idleMinutes : 30) * 60_000;
    let timer = window.setTimeout(() => window.dispatchEvent(new Event('temo:session-expired')), idleMs);
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => window.dispatchEvent(new Event('temo:session-expired')), idleMs);
    };
    const events: Array<keyof WindowEventMap> = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((event) => window.addEventListener(event, reset, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((event) => window.removeEventListener(event, reset));
    };
  }, [currentUser?.id]);

  // Restaura una sesion valida y descarta tokens vencidos o usuarios inactivos.
  useEffect(() => {
    const handleSystemConfirm = (event: Event) => setSystemConfirm((event as CustomEvent<SystemConfirmRequest>).detail);
    window.addEventListener(systemConfirmEvent, handleSystemConfirm);
    return () => window.removeEventListener(systemConfirmEvent, handleSystemConfirm);
  }, []);

  useEffect(() => {
    if (!systemConfirm) return;
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        systemConfirm.resolve(false);
        setSystemConfirm(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [systemConfirm]);

  useEffect(() => {
    const token = window.sessionStorage.getItem(authTokenStorageKey);
    if (!token || !currentUser) {
      return;
    }
    void apiRequest<{ user: AuthUser }>('/auth/me')
      .then(({ user }) => {
        if (window.sessionStorage.getItem(authTokenStorageKey) !== token) return;
        window.sessionStorage.setItem(authUserStorageKey, JSON.stringify(user));
        setCurrentUser(user);
      })
      .catch((error: unknown) => {
        // A temporary transport/5xx failure is not evidence of revoked access.
        // The server still authorizes every request; only 401 ends this session.
        if (!(error instanceof ApiRequestError) || error.status !== 401) return;
        if (window.sessionStorage.getItem(authTokenStorageKey) !== token) return;
        window.sessionStorage.removeItem(authTokenStorageKey);
        window.sessionStorage.removeItem(authUserStorageKey);
        operationalCache.clear();
        setCurrentUser(null);
        window.location.hash = '/login';
      });
  }, []);

  useEffect(() => {
    pollRevision.current++;
    setNotifications([]);
    setDismissedNotifications([]);
    setOpeningNotice('');
    setNoticeError('');
    if (!currentUser) {
      return;
    }
    let active = true;
    const loadNotifications = async () => {
      const revision=pollRevision.current;
      const items = await apiRequest<ShiftNotification[]>('/shifts/notifications');
      if (active && revision===pollRevision.current) setNotifications(items);
    };
    const stop = startVisiblePolling(loadNotifications, 5000, operationalDataChangedEvent);
    return () => {
      active = false;
      stop();
    };
  }, [currentUser?.id]);

  useEffect(() => {
    if (!currentUser) return;
    let cancelled = false;
    void hydrateRelationalCatalogs(currentUser.roleCode === 'JEFA')
      .then(() => {
        if (!cancelled) setCatalogRevision((current) => current + 1);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [currentUser?.id]);

  // Cierra la interfaz cuando cualquier llamada detecta que la sesion vencio.
  useEffect(() => {
    const handleExpiredSession = () => {
      sessionInterruptionNotice = true;
      window.sessionStorage.removeItem(authTokenStorageKey);
      window.sessionStorage.removeItem(authUserStorageKey);
      operationalCache.clear();
      setCurrentUser(null);
      setActiveScreen('login');
      window.location.hash = '/login';
    };
    window.addEventListener('temo:session-expired', handleExpiredSession);
    return () => window.removeEventListener('temo:session-expired', handleExpiredSession);
  }, []);

  // Mantiene sincronizada la ruta y bloquea pantallas fuera del perfil autenticado.
  useEffect(() => {
    const handleRouteChange = () => {
      if (!currentUser) {
        setActiveScreen('login');
        if (window.location.hash !== '#/login') {
          window.location.hash = '/login';
        }
        return;
      }
      const nextScreen = getScreenFromHash();
      const permittedScreen =
        nextScreen !== 'login' && canAccessScreen(currentUser, nextScreen)
          ? nextScreen
          : getDefaultScreen(currentUser);
      const permittedItem = navItems.find((item) => item.id === permittedScreen);
      if (permittedItem && window.location.hash !== `#${permittedItem.route}`) {
        window.location.hash = permittedItem.route;
      }
      setActiveScreen(permittedScreen);
      setOpenGroupId(findParentGroupId(permittedScreen));
      if (isCompactViewport()) {
        setIsSidebarOpen(false);
      }
    };
    handleRouteChange();
    window.addEventListener('hashchange', handleRouteChange);
    return () => window.removeEventListener('hashchange', handleRouteChange);
  }, [currentUser]);

  // Si la pantalla vuelve a ser ancha, el sidebar deja de depender del estado mobile.
  useEffect(() => {
    const handleResize = () => {
      if (isCompactViewport()) {
        setIsSidebarCollapsed(false);
      } else {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Memoiza el encabezado para evitar recalculos innecesarios.
  const activeHeader = useMemo(() => screenHeaders[activeScreen], [activeScreen]);
  const visibleNavGroups = useMemo(() => {
    if (!currentUser) {
      return [];
    }
    return navGroups
      .map((group) => ({
        ...group,
        children: group.children?.filter((child) => canAccessScreen(currentUser, child.id)),
      }))
      .filter(
        (group) =>
          canAccessScreen(currentUser, group.item.id) || Boolean(group.children?.length),
      );
  }, [currentUser]);

  // Cambia la ruta simulada y deja marcado el boton activo del menu.
  function navigateTo(item: NavItem) {
    if (!currentUser || !canAccessScreen(currentUser, item.id)) {
      return;
    }
    window.location.hash = item.route;
    setActiveScreen(item.id);
    setOpenGroupId(findParentGroupId(item.id));
    if (isCompactViewport()) {
      setIsSidebarOpen(false);
    }
  }

  function navigateFromBrand() {
    if (!currentUser) {
      return;
    }
    const targetScreen = getDefaultScreen(currentUser);
    const targetItem = navItems.find((item) => item.id === targetScreen);
    if (targetItem) {
      navigateTo(targetItem);
    }
  }

  function toggleNavGroup(group: NavGroup) {
    setOpenGroupId((current) => (current === group.item.id ? null : group.item.id));
  }

  function toggleSidebar() {
    if (isCompactViewport()) {
      setIsSidebarOpen((current) => !current);
      return;
    }
    setIsSidebarCollapsed((current) => !current);
  }

  function completeLogin(response: LoginResponse) {
    sessionInterruptionNotice = false;
    transactionRecovery.retainOwner(response.user.id + ':' + response.user.roleCode);
    window.sessionStorage.setItem(authTokenStorageKey, response.token);
    window.sessionStorage.setItem(authUserStorageKey, JSON.stringify(response.user));
    setCurrentUser(response.user);
    const target = getDefaultScreen(response.user);
    setActiveScreen(target);
    const targetItem = navItems.find((item) => item.id === target);
    window.location.hash = targetItem?.route ?? '/login';
  }

  function closeSession() {
    sessionInterruptionNotice = false;
    transactionRecovery.clear();
    void apiRequest('/auth/logout', { method: 'POST' }).catch(() => undefined);
    window.sessionStorage.removeItem(authTokenStorageKey);
    window.sessionStorage.removeItem(authUserStorageKey);
    operationalCache.clear();
    removeLegacyOperationalCache(window.localStorage);
    setCurrentUser(null);
    setActiveScreen('login');
    window.location.hash = '/login';
  }

  // Sustituye el usuario autenticado y conserva la sesion emitida al cambiar contrasena.
  function completeProfilePasswordChange(response: LoginResponse) {
    completeLogin(response);
    setIsPasswordDialogOpen(false);
    setIsProfileMenuOpen(false);
  }

  // Procesa y guarda la fotografia seleccionada en el perfil del usuario actual.
  async function changeProfilePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || isUploadingProfilePhoto) return;
    setIsUploadingProfilePhoto(true);
    setProfilePhotoError('');
    try {
      const photoDataUrl = await prepareProfilePhoto(file);
      const response = await apiRequest<{ user: AuthUser }>('/auth/profile-photo', {
        method: 'POST',
        body: JSON.stringify({ photoDataUrl }),
      });
      window.sessionStorage.setItem(authUserStorageKey, JSON.stringify(response.user));
      setCurrentUser(response.user);
      setIsProfileMenuOpen(false);
    } catch (photoError) {
      setProfilePhotoError(photoError instanceof Error ? photoError.message : 'No fue posible cambiar la fotografia.');
    } finally {
      setIsUploadingProfilePhoto(false);
    }
  }

  const notificationKey = (item: ShiftNotification) => item.kind==='CLOSE_REQUEST'?`${item.id}:${item.created_at}`:item.id;
  const visibleNotification = notifications.find((item) => !dismissedNotifications.includes(notificationKey(item)));
  const notificationCategory = (item: ShiftNotification) => item.kind === 'TRANSFER_RECORDED'
    ? item.transfer_type === 'EFECTIVO' ? 'Transferencia de Efectivo' : 'Transferencia Digital' : 'Cierres y otros avisos';
  const adminBatch = currentUser?.roleCode === 'JEFA' && visibleNotification
    ? notifications.filter(item => !dismissedNotifications.includes(notificationKey(item)) && notificationCategory(item) === notificationCategory(visibleNotification)) : [];
  const visibleNotificationObservation = cleanNotificationObservation(visibleNotification?.observations);

  async function openShiftClosure(shiftId: string) {
    const detail = await apiRequest<ShiftDetail>(`/shifts/${shiftId}`);
    setClosingShift(detail);
  }

  async function acceptCloseRequest(notification: ShiftNotification) {
    setDismissedNotifications((current) => [...current, notificationKey(notification)]);
    const shiftsItem = navItems.find((item) => item.id === 'shifts');
    if (shiftsItem) {
      navigateTo(shiftsItem);
    }
    await openShiftClosure(notification.shift_id);
  }

  async function acceptSummary(batch: ShiftNotification[]) {
    const token=window.sessionStorage.getItem(authTokenStorageKey);
    const keys=batch.map(notificationKey);
    const unread=batch.filter(item=>item.kind!=='CLOSE_REQUEST').map(item=>item.id);
    const sameSession=()=>token===window.sessionStorage.getItem(authTokenStorageKey);
    setNoticeError('');
    setDismissedNotifications(previous=>[...previous,...keys]);
    try {
      while(unread.length){
        if(!sameSession())return;
        const ids=unread.slice(0,200);
        const result=await apiRequest<{acknowledged:number}>('/shifts/notifications/'+ids[0]+'/acknowledge',
          {method:'POST',body:JSON.stringify({ids})});
        if(result.acknowledged!==ids.length)throw Error('Incomplete acknowledgement');
        unread.splice(0,ids.length);
      }
    }catch{
      if(sameSession())setNoticeError('No se pudo confirmar todo el resumen. Revise los avisos pendientes e intente de nuevo.');
    }finally{
      if(sameSession()){
        pollRevision.current++;
        const read=new Set(batch.filter(n=>n.kind!=='CLOSE_REQUEST'&&!unread.includes(n.id)).map(notificationKey));
        setNotifications(previous=>previous.filter(n=>!read.has(notificationKey(n))));
        setDismissedNotifications(previous=>previous.filter(key=>!read.has(key)&&!unread.includes(key)));
      }
    }
  }

  async function acknowledgeNotification(notification: ShiftNotification) {
    const token=window.sessionStorage.getItem(authTokenStorageKey);
    try {
      await apiRequest('/shifts/notifications/'+notification.id+'/acknowledge', {method:'POST'});
    }catch{
      if(token===window.sessionStorage.getItem(authTokenStorageKey))setNoticeError('No se pudo confirmar el aviso. Intente de nuevo.');
      return;
    }
    if(token!==window.sessionStorage.getItem(authTokenStorageKey))return;
    pollRevision.current++;
    setNoticeError('');
    setNotifications((current) => current.filter((item) => item.id !== notification.id));
  }

  if (!currentUser) {
    return <LoginScreen onLogin={completeLogin} />;
  }

  if (currentUser.mustChangePassword) {
    return <ChangePasswordScreen user={currentUser} onChanged={completeLogin} onCancel={closeSession} />;
  }

  if (currentUser.roleCode === 'CAJERO' && (!cashierShiftAccess.loaded || !cashierShiftAccess.active)) {
    return <CashierShiftWaiting
      user={currentUser}
      preparedShift={cashierShiftAccess.prepared}
      onReceived={()=>setOpeningNotice('Traspaso recibido exitosamente. Tu nuevo turno est\u00e1 activo.')}
      onLogout={closeSession}
      onOpen={async () => {
        if (!cashierShiftAccess.prepared) return;
        const opened = await apiRequest<ShiftDetail>(`/shifts/${cashierShiftAccess.prepared.database_id}/open-prepared`, { method: 'POST' });
        const nextAccess = { loaded: true, active: opened, prepared: null };
        cashierShiftAccessRef.current = nextAccess;
        setCashierShiftAccess(nextAccess);
        setOpeningNotice('Turno iniciado correctamente.');
        announceOperationalDataChange();
        const target = navItems.find((item) => item.id === getDefaultScreen(currentUser));
        window.location.hash = target?.route ?? '/transacciones';
      }}
    />;
  }

  return (
    <>
    <main className={`app-shell ${activeScreen === 'cash-count' ? 'app-shell--cash-workspace' : ''} ${isSidebarOpen ? 'app-shell--sidebar-open' : ''} ${isSidebarCollapsed ? 'app-shell--sidebar-collapsed' : ''}`}>
      {/* Fondo mobile para cerrar el menu al tocar fuera de la barra lateral. */}
      <button
        type="button"
        className="sidebar-backdrop"
        aria-label="Cerrar menu"
        onClick={() => setIsSidebarOpen(false)}
      />
      <aside className="sidebar">
        {/* Identidad fija del sistema en el menu lateral. */}
        <button type="button" className="brand" onClick={navigateFromBrand}>
          <img className="brand__logo" src="/LOGO_TEMO_TRANSPARENT.png" alt="TEMO" />
          <div>
            <strong>TEMO</strong>
            <span>Transacciones Económicas Miscelánea Olivera</span>
          </div>
        </button>

        {/* Cada grupo navega a una pantalla principal y muestra sus pantallas hijas debajo. */}
        <nav className="nav-list" aria-label="Principal">
          {visibleNavGroups.map((group) => {
            const Icon = group.item.icon;
            const groupIsActive =
              activeScreen === group.item.id || Boolean(group.children?.some((child) => child.id === activeScreen));
            const groupIsOpen = openGroupId === group.item.id;
            return (
              <div key={group.item.id} className="nav-group">
                <div className={`nav-button nav-button--group ${groupIsActive ? 'nav-button--active' : ''}`}>
                  <button type="button" className="nav-main-action" onClick={() => navigateTo(group.item)}>
                    <Icon size={18} />
                    <span>{group.item.label}</span>
                  </button>
                  {Boolean(group.children?.length) && (
                    <button
                      type="button"
                      className="nav-chevron"
                      onClick={() => toggleNavGroup(group)}
                      aria-label={groupIsOpen ? `Contraer ${group.item.label}` : `Desplegar ${group.item.label}`}
                      aria-expanded={groupIsOpen}
                    >
                      {groupIsOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                    </button>
                  )}
                </div>
                {group.children && (groupIsOpen || isSidebarCollapsed) && (
                  <div className="nav-sublist">
                    {group.children.map((child) => {
                      const ChildIcon = child.icon;
                      return (
                        <button
                          key={child.id}
                          type="button"
                          className={`nav-button nav-button--child ${activeScreen === child.id ? 'nav-button--active' : ''}`}
                          onClick={() => navigateTo(child)}
                        >
                          <ChildIcon size={16} />
                          <span>{child.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </aside>

      <section className="workspace">
        {/* Barra superior con titulo contextual de la pantalla activa. */}
        <header className="topbar">
          <button
            type="button"
            className="icon-button"
            aria-label={isCompactViewport() ? 'Abrir menu' : isSidebarCollapsed ? 'Expandir menu' : 'Contraer menu'}
            onClick={(event) => {
              event.stopPropagation();
              toggleSidebar();
            }}
          >
            <Menu size={20} />
          </button>
          <div>
            <p>{activeHeader.eyebrow}</p>
            <h1>{activeHeader.title}</h1>
          </div>
          {/* Identidad del usuario y acciones personales disponibles desde un menu contextual. */}
          <div className="session-controls" ref={profileMenuRef}>
            <button
              type="button"
              className="profile-menu-trigger"
              aria-expanded={isProfileMenuOpen}
              aria-haspopup="menu"
              onClick={() => {
                setProfilePhotoError('');
                setIsProfileMenuOpen((current) => !current);
              }}
            >
              <span className="profile-avatar">
                {currentUser.profilePhoto
                  ? <img src={currentUser.profilePhoto} alt="Foto de perfil" />
                  : <UserRound size={21} />}
              </span>
              <span className="session-user">
                <strong>{currentUser.fullName}</strong>
                <span>{currentUser.roleCode === 'JEFA' ? 'Administrador' : currentUser.roleName}</span>
              </span>
              <ChevronDown size={16} className={isProfileMenuOpen ? 'profile-menu-chevron--open' : ''} />
            </button>
            {isProfileMenuOpen && (
              <div className="profile-menu" role="menu">
                <button type="button" role="menuitem" onClick={() => setIsPasswordDialogOpen(true)}>
                  <KeyRound size={18} /><span>Cambiar contraseña</span>
                </button>
                <button type="button" role="menuitem" disabled={isUploadingProfilePhoto} onClick={() => profilePhotoInputRef.current?.click()}>
                  <Camera size={18} /><span>{isUploadingProfilePhoto ? 'Procesando foto...' : 'Cambiar foto de perfil'}</span>
                </button>
                <button type="button" role="menuitem" className="profile-menu__logout" onClick={closeSession}>
                  <LogOut size={18} /><span>Cerrar sesión</span>
                </button>
                {profilePhotoError && <p role="alert">{profilePhotoError}</p>}
              </div>
            )}
            <input ref={profilePhotoInputRef} className="profile-photo-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void changeProfilePhoto(event)} />
          </div>
        </header>

        <div className="session-warning-global"><SessionExpiryNotice /></div>
        {/* Renderiza el contenido especializado o CRUD de cada pantalla. */}
        <div
          onClick={() => {
            if (isCompactViewport()) {
              setIsSidebarOpen(false);
            }
          }}
        >
          <ScreenContent screen={activeScreen} currentUser={currentUser} onOpenShiftClose={openShiftClosure} />
        </div>
      </section>
    </main>
    {openingNotice && !visibleNotification && <div className="shift-opening-feedback" role="status">
      <CheckCircle2 size={20}/><span>{openingNotice}</span>
      <button type="button" className="primary-button" onClick={()=>setOpeningNotice('')}>Aceptar</button>
    </div>}
    {noticeError && <div role="alert" className="shift-opening-feedback shift-opening-feedback--error">
      {noticeError}<button type="button" className="icon-button" aria-label="Cerrar aviso de error" onClick={()=>setNoticeError('')}><X size={18}/></button>
    </div>}
    {adminBatch.length > 0 && <NotificationSummary
      key={notificationCategory(adminBatch[0])}
      title={notificationCategory(adminBatch[0])}
      items={adminBatch}
      onAccept={()=>acceptSummary(adminBatch)}
      onReview={async (notification) => {
        setDismissedNotifications(current=>[...current,...adminBatch.map(notificationKey)]);
        await acceptCloseRequest(notification);
      }}
      onReject={async notification => {
        if (!await rejectShiftClose(notification.shift_id)) return;
        setNotifications(current => current.filter(item => item.id !== notification.id));
      }}
    />}
    {visibleNotification && adminBatch.length === 0 && (
      <div className="modal-backdrop shift-notification-backdrop" role="dialog" aria-modal="true">
        <section className={`shift-notification-modal ${visibleNotification.kind === 'TRANSFER_RECORDED' ? `shift-notification-modal--${visibleNotification.transfer_direction === 'SALE' ? 'out' : 'in'}` : ''}`}>
          <div className="shift-notification-icon">
            {visibleNotification.kind === 'TRANSFER_RECORDED' ? (visibleNotification.transfer_direction === 'SALE' ? <ArrowUpRight size={24}/> : <ArrowDownLeft size={24}/>) : <Banknote size={24} />}
          </div>
          <div className="shift-notification-content">
            <p>{visibleNotification.kind === 'SHIFT_HANDOVER' ? 'Traspaso de turno realizado' : visibleNotification.kind === 'CLOSE_REQUEST' ? 'Solicitud de cierre de caja' : visibleNotification.kind === 'PENDING_PAID' ? 'Pendiente pagado' : visibleNotification.kind === 'TRANSFER_RECORDED' ? 'Transferencia registrada' : 'Caja cerrada exitosamente'}</p>
            {visibleNotification.kind === 'TRANSFER_RECORDED' ? <>
              <h2 className={`shift-notification-amount shift-notification-amount--${visibleNotification.transfer_direction === 'SALE' ? 'out' : 'in'}`}>
                {visibleNotification.transfer_direction === 'SALE' ? <ArrowUpRight size={21}/> : <ArrowDownLeft size={21}/>}
                {visibleNotification.currency ? formatCashCountMoney(Number(visibleNotification.amount || 0), visibleNotification.currency) : 'Monto no disponible'}
              </h2>
              <div className="shift-notification-meta">
                <strong>{visibleNotification.transfer_type === 'EFECTIVO' ? 'Transferencia de Efectivo' : 'Transferencia Digital'}</strong>
                {visibleNotification.transfer_entity && <span>{visibleNotification.transfer_entity}{visibleNotification.transfer_account ? ` · ${visibleNotification.transfer_account}` : ''}</span>}
              </div>
              {currentUser.roleCode === 'JEFA' && <span className="shift-notification-operator">{visibleNotification.cashier} · {visibleNotification.branch}</span>}
            </> : <>
              <h2>{visibleNotification.cashier}</h2>
              <strong>{visibleNotification.shift_code} · {new Date(visibleNotification.created_at).toLocaleString('es-NI', { timeZone: 'America/Managua' })}</strong>
              <span>{visibleNotification.kind === 'PENDING_PAID' && visibleNotification.currency ? formatCashCountMoney(Number(visibleNotification.amount || 0), visibleNotification.currency) : `${visibleNotification.branch} · ${visibleNotification.register}`}</span>
            </>}
            {visibleNotificationObservation && <blockquote>{visibleNotificationObservation}</blockquote>}
          </div>
          <div className="modal-footer">
            {visibleNotification.kind === 'CLOSE_REQUEST' ? (
              <>
                <button type="button" className="secondary-button danger-button" onClick={() => setDismissedNotifications((current) => [...current, notificationKey(visibleNotification)])}>Cancelar</button>
                <button type="button" className="primary-button" onClick={() => void acceptCloseRequest(visibleNotification)}>Aceptar</button>
              </>
            ) : (
              <button type="button" className="primary-button" onClick={() => void acknowledgeNotification(visibleNotification)}>Aceptar</button>
            )}
          </div>
        </section>
      </div>
    )}
    {systemConfirm && (
      <div className="system-dialog-backdrop" role="dialog" aria-modal="true" aria-labelledby="system-confirm-title">
        <section className={`system-dialog system-dialog--${systemConfirm.tone}`}>
          <div className="system-dialog__icon">{systemConfirm.tone === 'danger' ? <Ban size={24}/> : <ShieldCheck size={24}/>}</div>
          <div className="system-dialog__content"><p>{systemConfirm.alertOnly ? 'Notificacion' : 'Confirmacion'}</p><h2 id="system-confirm-title">{systemConfirm.title}</h2><span>{systemConfirm.message}</span></div>
          <div className="system-dialog__actions">{!systemConfirm.alertOnly && <button type="button" className="secondary-button danger-button" onClick={() => { systemConfirm.resolve(false); setSystemConfirm(null); }}><X size={17}/>{systemConfirm.cancelLabel}</button>}<button type="button" autoFocus className={systemConfirm.tone === 'danger' ? 'primary-button system-dialog__danger-action' : 'primary-button'} onClick={() => { systemConfirm.resolve(true); setSystemConfirm(null); }}><CheckCircle2 size={17}/>{systemConfirm.confirmLabel}</button></div>
        </section>
      </div>
    )}
    {/* Formulario modal para cambiar la contrasena sin abandonar la pantalla actual. */}
    {isPasswordDialogOpen && (
      <ChangePasswordDialog
        username={currentUser.username}
        onChanged={completeProfilePasswordChange}
        onCancel={() => setIsPasswordDialogOpen(false)}
      />
    )}
    {closingShift && (
      <ShiftClosureModal
        shift={closingShift}
        isAdministrator={currentUser.roleCode === 'JEFA'}
        onCancel={() => setClosingShift(null)}
        onClosed={() => {
          setClosingShift(null);
          setNotifications((current) => current.filter((item) => item.shift_id !== closingShift.database_id));
        }}
      />
    )}
    </>
  );
}

async function rejectShiftClose(shiftId: string) {
  if (!await requestSystemConfirm('Se habilitaran las correcciones del cajero. Un turno en revision conservara ese estado y no afectara al receptor.',
    { title: 'Rechazar cierre de turno', confirmLabel: 'Rechazar cierre', tone: 'danger' })) return false;
  await apiRequest(`/shifts/${shiftId}/reject-close`, { method: 'POST' });
  announceOperationalDataChange();
  return true;
}

function NotificationSummary({title,items,onAccept,onReview,onReject}:{title:string;items:ShiftNotification[];onAccept:()=>Promise<void>;onReview:(item:ShiftNotification)=>Promise<void>;onReject:(item:ShiftNotification)=>Promise<void>}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const grouped = summarizeTransferNotifications(items);
  const otherGroups = new Map<string, ShiftNotification[]>();
  for (const item of items.filter(item=>item.kind!=='TRANSFER_RECORDED')) {
    const group = otherGroups.get(item.kind) ?? [];
    group.push(item); otherGroups.set(item.kind, group);
  }
  const run=async(action:()=>Promise<void>)=>{setBusy(true);setError('');try{await action();}catch(e){setError(e instanceof Error?e.message:'No se pudo confirmar el resumen.');}finally{setBusy(false);}};
  return <div className="modal-backdrop shift-notification-backdrop" role="dialog" aria-modal="true" aria-label={title}>
    <section className="shift-notification-modal notification-summary">
      <h2>{title}</h2><p>{items.length} notificaciones</p>
      <div className="notification-summary-list">
        {grouped.map(group=><div className="notification-summary-branch" key={group.branch}>
          <h3>{group.branch}</h3>
          {group.directions.map(direction=><section className="notification-summary-direction" key={String(direction.out)}>
            <strong>{direction.out?'Egreso':'Ingreso'} ({direction.count})</strong>
            {direction.rows.map(row=><div className="notification-summary-transfer" key={JSON.stringify([row.cashier,row.bank,row.currency])}>
              <span>{row.cashier}{row.bank && <> · <strong>{row.bank}</strong></>}</span>
              <b className={`transaction-amount transaction-amount--${direction.out?'out':'in'}`}>
                {direction.out?<ArrowUpRight size={16}/>:<ArrowDownLeft size={16}/>} {formatCashCountMoney(row.amount,row.currency)}
              </b>
            </div>)}
          </section>)}
        </div>)}
        {[...otherGroups].map(([kind,group])=><div key={kind}>
          <strong>{kind==='SHIFT_HANDOVER'?'Traspasos de turno':kind==='CLOSE_REQUEST'?'Solicitudes de cierre':kind==='PENDING_PAID'?'Pendientes pagados':'Cierres de turno'} ({group.length})</strong>
          {kind==='SHIFT_HANDOVER'&&group.map(item=><div className="notification-handover" key={item.id}>
            {item.handover_receiver?<HandoverIdentity value={{sender:item.handover_sender||item.cashier,receiver:item.handover_receiver,source:item.shift_code,destination:item.handover_destination||'---',mode:item.handover_mode||'CON_CIERRE',state:item.shift_state}}/>:<p>{item.observations}</p>}
            <div className="notification-location"><Building2 size={15}/><span>{item.branch} · {item.register}</span></div>
            <small className="notification-time"><Clock3 size={14}/>{new Date(item.created_at).toLocaleString('es-NI',{timeZone:'America/Managua'})}</small>
          </div>)}
          {kind==='CLOSE_REQUEST'&&group.map(item=><div className="notification-close-request" key={item.id}>
            <strong className="notification-cashier"><UserRound size={17}/>{item.cashier}</strong>
            <span className="notification-location"><Building2 size={15}/>{item.branch} · {item.shift_code}{item.shift_state==='EN_REVISION'?' · En revisión':''}</span>
            <div className="notification-close-actions"><button type="button" className="primary-button notification-review-close" disabled={busy} onClick={()=>void run(()=>onReview(item))}><ClipboardCheck size={18}/>Revisar cierre</button>
            <button type="button" className="secondary-button danger-button" disabled={busy} onClick={()=>void run(()=>onReject(item))}><X size={17}/>Rechazar cierre</button></div>
          </div>)}
        </div>)}
      </div>
      {error&&<p role="alert" className="login-error">{error}</p>}
      <button type="button" className="primary-button" disabled={busy} onClick={()=>void run(onAccept)}>{busy?'Procesando...':'Aceptar resumen'}</button>
    </section>
  </div>;
}

function ShiftClosureModal({
  shift,
  isAdministrator,
  onCancel,
  onClosed,
}: {
  shift: ShiftDetail;
  isAdministrator: boolean;
  onCancel: () => void;
  onClosed: () => void;
}) {
  const [cashDraft, setCashDraft] = useState<Record<string, CashPileDraft>>(() => cashDraftFromShiftCounts(shift.cashCounts.ACTUAL));
  const [balances, setBalances] = useState<Record<string, string>>(() => Object.fromEntries(
    shift.balances.map((balance) => [balance.account, formatAccountingMoneyRaw(balance.system || balance.calculated || balance.initial)]),
  ));
  const [teledolarBalances, setTeledolarBalances] = useState<Record<string, { income: string; expense: string }>>(() => Object.fromEntries(
    shift.balances
      .filter((balance) => normalizeLookupValue(balance.entity) === 'teledolar')
      .map((balance) => [balance.account, {
        income: balance.system_income == null ? '' : formatAccountingMoneyRaw(balance.system_income),
        expense: balance.system_expense == null ? '' : formatAccountingMoneyRaw(balance.system_expense),
      }]),
  ));
  const [observations, setObservations] = useState(()=>closingUserObservations(shift));
  const [changeNio, setChangeNio] = useState(() => formatAccountingMoneyRaw(shift.cambio_nio));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const rate = shift.expectedGeneralRate ?? parseExchangeRate(readExchangeRate().buy);
  const finalNio = calculateCashPileTotal(cashDenominations.NIO, cashDraft);
  const finalUsd = calculateCashPileTotal(cashDenominations.USD, cashDraft);
  const { differenceNio, differenceUsd } = calculateShiftCashDifference({
    actual: { NIO: finalNio, USD: finalUsd },
    expected: shift.expectedCash,
    registeredDifferenceNio: parseMoneyValue(changeNio),
    buyRate: rate,
  });

  function updateCash(denominationId: string, field: 'groups' | 'loose', value: string) {
    const clean = value.replace(/\D/g, '');
    setCashDraft((current) => ({
      ...current,
      [denominationId]: { ...current[denominationId], [field]: clean ? String(Number(clean)) : '' },
    }));
  }

  function handleClosingBalanceKeyDown(event: KeyboardEvent<HTMLInputElement>, account: string, currency: CashCurrency, rowIndex: number, rowCount: number) {
    const nextValue = getSignedAccountingMoneyKeyValue(event, balances[account]);
    if (nextValue !== undefined) {
      event.preventDefault();
      if (nextValue !== null) {
        setBalances((current) => ({ ...current, [account]: nextValue }));
        queueAccountingMoneyCaret(event, nextValue);
      }
      return;
    }

    const focusSelector = (selector: string) => window.setTimeout(() => {
      const input = document.querySelector<HTMLElement>(selector);
      input?.focus();
      if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) input.select();
    }, 0);
    const next = () => {
      if (rowIndex < rowCount - 1) {
        focusSelector(`[data-shift-close-balance-currency="${currency}"][data-shift-close-balance-row="${rowIndex + 1}"]`);
        return true;
      }
      if (currency === 'NIO') {
        focusSelector('[data-shift-close-balance-currency="USD"][data-shift-close-balance-row="0"]');
        return true;
      }
      focusSelector('[data-shift-close-observations]');
      return true;
    };
    if (event.key === 'Enter' || event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      next();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      if (rowIndex > 0) {
        focusSelector(`[data-shift-close-balance-currency="${currency}"][data-shift-close-balance-row="${rowIndex - 1}"]`);
      }
    } else if (event.key === 'Tab') {
      if (event.shiftKey && rowIndex > 0) {
        event.preventDefault();
        focusSelector(`[data-shift-close-balance-currency="${currency}"][data-shift-close-balance-row="${rowIndex - 1}"]`);
      } else if (!event.shiftKey) {
        event.preventDefault();
        next();
      }
    }
  }

  async function closeShift() {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      if (Math.abs(Number(differenceNio.toFixed(2))) > 0 && !await requestSystemConfirm(
        'Queda una diferencia de efectivo de ' + formatCashCountMoney(differenceNio,'NIO') + ' sin registrar. Puede volver para revisar y registrar la diferencia, o cerrar conservando el faltante o sobrante.',
        {title:'Diferencia sin registrar',confirmLabel:'Cerrar sin registrar',tone:'danger'})) return;
      // Envía arqueo, cambio, saldos y cierre en una única transacción del servidor.
      await apiRequest(`/shifts/${shift.database_id}/close`, {
        method: 'POST',
        body: JSON.stringify({
          expectedCloseRequest:shift.closure_version||undefined,
          counts: cashCountPayload(cashDraft),
          balances: shift.balances.map((balance) => {
            const daily = teledolarBalances[balance.account];
            return {
              account: balance.account,
              amount: daily
                ? parseMoneyValue(daily.income) - parseMoneyValue(daily.expense)
                : parseMoneyValue(balances[balance.account]),
              income: daily ? parseMoneyValue(daily.income) : undefined,
              expense: daily ? parseMoneyValue(daily.expense) : undefined,
            };
          }),
          changeNio: parseMoneyValue(changeNio),
          observations,
        }),
      });
      announceOperationalDataChange();
      onClosed();
    } catch (closeError) {
      setError(closeError instanceof Error ? closeError.message : 'No fue posible cerrar el turno.');
    } finally {
      setSaving(false);
    }
  }

  async function rejectClose() {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      if (await rejectShiftClose(shift.database_id)) onClosed();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No fue posible rechazar el cierre.');
    } finally { setSaving(false); }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="close-shift-title">
      <section className="shift-close-modal">
        <header className="modal-header">
          <div><p>{shift.id} · {shift.cajero} · {shift.sucursal}</p><h2 id="close-shift-title">Cerrar turno</h2></div>
          <button type="button" className="icon-button close-button" onClick={onCancel} aria-label="Cerrar"><X size={18} /></button>
        </header>
        <div className="shift-close-body">
          <div className="shift-close-summary shift-close-summary--identity">
            <label>ID<strong>{shift.id}</strong></label><label>Sucursal<strong>{shift.sucursal}</strong></label><label>Caja<strong>{shift.caja}</strong></label><label>Cajero<strong>{shift.cajero}</strong></label>
          </div>
          <div className="transaction-cash-count-grid shift-close-cash-grid">
            <TransactionCashCountTable currency="NIO" denominations={cashDenominations.NIO} focusScope="shift-close" pileDrafts={cashDraft} conversionRate={rate} nextFocusSelector={'[data-cash-scope="shift-close"][data-cash-currency="USD"][data-cash-row="0"][data-cash-column="0"]'} onPileFieldChange={updateCash} />
            <div className="cash-count-right-column">
              <TransactionCashCountTable currency="USD" denominations={cashDenominations.USD} focusScope="shift-close" pileDrafts={cashDraft} conversionRate={rate} onPileFieldChange={updateCash} />
              <div className="cash-count-adjustments shift-close-adjustments">
                <div><strong>Diferencia NIO</strong>{renderDifference(differenceNio, 'NIO', { positiveLabel: '' })}</div>
                <div><strong>Diferencia USD</strong>{renderDifference(differenceUsd, 'USD', { positiveLabel: '' })}</div>
                <label>
                  <strong>Diferencia registrada</strong>
                  <span className="cash-change-entry"><span>C$</span><input value={changeNio} inputMode="decimal" onChange={(event) => setChangeNio(normalizeSignedAccountingMoneyRaw(event.target.value))} /></span>
                  <button type="button" className="secondary-button" onClick={() => setChangeNio(formatAccountingMoneyRaw(parseMoneyValue(changeNio) + differenceNio))}>Agregar cambio</button>
                </label>
                <div className="shift-purchase-difference"><strong>Diferencia por compra de dólares</strong><span>{formatCashCountMoney(shift.dollarPurchases?.differenceNio ?? 0,'NIO')}</span></div>
              </div>
            </div>
          </div>
          <section className="shift-close-balances">
            <h3>Saldos de cuentas de la sucursal</h3>
            <div className="shift-close-balance-tables">
              {(['NIO', 'USD'] as CashCurrency[]).map((currency) => (
                <section className={`shift-close-balance-card shift-close-balance-card--${currency.toLowerCase()}`} key={currency}>
                  <header>{currency === 'NIO' ? 'Saldos en Cordobas (NIO)' : 'Saldos en Dolares (USD)'}</header>
                  <table>
                    <thead><tr><th>Banco / Cuenta</th><th>Saldo del sistema</th><th>Diferencia</th></tr></thead>
                    <tbody>
                      {shift.balances.filter((balance) => balance.currency === currency).map((balance, rowIndex, currencyBalances) => {
                        const systemAmount = parseMoneyValue(balances[balance.account]);
                        const calculatedAmount = parseMoneyValue(balance.calculated);
                        const isTeledolar = normalizeLookupValue(balance.entity) === 'teledolar';
                        const daily = teledolarBalances[balance.account] ?? { income: '', expense: '' };
                        if (isTeledolar) {
                          return (
                            <tr className="shift-close-teledolar-row" key={balance.account}>
                              <td><strong>{balance.entity}</strong><small>{balance.account}</small></td>
                              <td colSpan={2}>
                                <div className="shift-close-teledolar-grid">
                                  <strong>Movimiento</strong><strong>Saldo del sistema</strong><strong>Diferencia</strong>
                                  <span>Pagos</span>
                                  <span className="consolidation-input-wrap"><span>{getCurrencySymbol(currency)}</span><input value={formatConsolidationInput(daily.income)} inputMode="decimal" onChange={(event) => setTeledolarBalances((current) => ({ ...current, [balance.account]: { ...daily, income: normalizeAccountingMoneyRaw(event.target.value) } }))} onFocus={(event) => event.currentTarget.select()} onClick={(event) => event.currentTarget.select()} /></span>
                                  {renderDifference(parseMoneyValue(daily.income) - parseMoneyValue(balance.income), currency, { positiveLabel: '' })}
                                  <span>Envíos</span>
                                  <span className="consolidation-input-wrap"><span>{getCurrencySymbol(currency)}</span><input value={formatConsolidationInput(daily.expense)} inputMode="decimal" onChange={(event) => setTeledolarBalances((current) => ({ ...current, [balance.account]: { ...daily, expense: normalizeAccountingMoneyRaw(event.target.value) } }))} onFocus={(event) => event.currentTarget.select()} onClick={(event) => event.currentTarget.select()} /></span>
                                  {renderDifference(parseMoneyValue(daily.expense) - parseMoneyValue(balance.expense), currency, { positiveLabel: '' })}
                                </div>
                              </td>
                            </tr>
                          );
                        }
                        return (
                          <tr key={balance.account}>
                            <td><strong>{balance.entity}</strong><small>{balance.account}</small></td>
                            <td><div className="consolidation-input-wrap"><span>{getCurrencySymbol(currency)}</span><input data-shift-close-balance-currency={currency} data-shift-close-balance-row={rowIndex} value={formatConsolidationInput(balances[balance.account])} inputMode="decimal" onChange={(event) => setBalances((current) => ({ ...current, [balance.account]: normalizeSignedAccountingMoneyRaw(event.target.value) }))} onKeyDown={(event) => handleClosingBalanceKeyDown(event, balance.account, currency, rowIndex, currencyBalances.length)} onFocus={(event) => event.currentTarget.select()} onClick={(event) => event.currentTarget.select()} /></div></td>
                            <td>{renderDifference(systemAmount - calculatedAmount, currency, { positiveLabel: '' })}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </section>
              ))}
            </div>
          </section>
          {shift.handover&&<HandoverIdentity value={shift.handover}/>}
          <label className="form-field">Observaciones de cierre<textarea rows={2} data-shift-close-observations value={observations} onChange={(event) => setObservations(event.target.value)} /></label>
          {error && <p className="login-error">{error}</p>}
        </div>
        <footer className="modal-footer">
          <button type="button" className="secondary-button danger-button" onClick={onCancel}><X size={17} />Cancelar</button>
          {isAdministrator && shift.solicitud_estado==='PENDIENTE' && <button type="button" className="secondary-button danger-button" disabled={saving} onClick={() => void rejectClose()}><X size={17}/>Rechazar cierre</button>}
          <button type="button" className="primary-button" onClick={() => void closeShift()} disabled={saving}><Save size={17} />{saving ? 'Guardando...' : 'Guardar'}</button>
        </footer>
      </section>
    </div>
  );
}

function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="password-input-wrap">
      <input {...props} type={visible ? 'text' : 'password'} />
      <button
        type="button"
        className="password-visibility-button"
        aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        title={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
}

function ChangePasswordScreen({
  user,
  onChanged,
  onCancel,
}: {
  user: AuthUser;
  onChanged: (response: LoginResponse) => void;
  onCancel: () => void;
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const formRef = useAutoFocusFirstField<HTMLFormElement>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (newPassword !== confirmation) {
      setError('La confirmacion no coincide con la nueva contrasena.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const response = await apiRequest<LoginResponse>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      onChanged(response);
    } catch (changeError) {
      setError(changeError instanceof Error ? changeError.message : 'No fue posible cambiar la contrasena.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-panel" aria-labelledby="change-password-title">
        <div className="login-brand">
          <img src="/LOGO_TEMO_TRANSPARENT.png" alt="TEMO" />
          <span>Transacciones Económicas Miscelánea Olivera</span>
        </div>
        <div className="login-heading">
          <small>Primer ingreso de {user.username}</small>
          <h1 id="change-password-title">Cambiar contraseña</h1>
          <p>Utilice al menos 10 caracteres, una mayúscula, una minúscula y un número.</p>
        </div>
        <form className="login-form" onSubmit={submit} ref={formRef}>
          <label className="form-field">Contraseña actual<PasswordInput autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required /></label>
          <label className="form-field">Nueva contraseña<PasswordInput autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={10} required /></label>
          <label className="form-field">Confirmar contraseña<PasswordInput autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} minLength={10} required /></label>
          {error && <p className="login-error" role="alert">{error}</p>}
          <button type="submit" className="primary-button login-submit" disabled={saving}><ShieldCheck size={19} />{saving ? 'Actualizando...' : 'Cambiar contraseña'}</button>
          <button type="button" className="secondary-button danger-button login-submit" onClick={onCancel}><X size={18} />Cancelar</button>
        </form>
      </section>
    </main>
  );
}

function ChangePasswordDialog({
  username,
  onChanged,
  onCancel,
}: {
  username: string;
  onChanged: (response: LoginResponse) => void;
  onCancel: () => void;
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const formRef = useAutoFocusFirstField<HTMLFormElement>();

  // Valida la confirmacion y solicita una nueva sesion con la contrasena actualizada.
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (newPassword !== confirmation) {
      setError('La confirmación no coincide con la nueva contraseña.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const response = await apiRequest<LoginResponse>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      onChanged(response);
    } catch (changeError) {
      setError(changeError instanceof Error ? changeError.message : 'No fue posible cambiar la contraseña.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop profile-password-backdrop" role="dialog" aria-modal="true" aria-labelledby="profile-password-title">
      <section className="modal-panel profile-password-modal">
        {/* Encabezado compacto que mantiene visible la accion de cancelar. */}
        <header className="modal-header">
          <div><p>Seguridad de {username}</p><h2 id="profile-password-title">Cambiar contraseña</h2></div>
          <button type="button" className="icon-button danger-button" onClick={onCancel} aria-label="Cancelar"><X size={19} /></button>
        </header>
        {/* Campos requeridos para verificar la identidad y definir la nueva clave. */}
        <form className="profile-password-form" onSubmit={submit} ref={formRef}>
          <p className="muted-copy">Utilice al menos 10 caracteres, una mayúscula, una minúscula y un número.</p>
          <label className="form-field">Contraseña actual<PasswordInput autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required /></label>
          <label className="form-field">Nueva contraseña<PasswordInput autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={10} required /></label>
          <label className="form-field">Confirmar contraseña<PasswordInput autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} minLength={10} required /></label>
          {error && <p className="login-error" role="alert">{error}</p>}
          <footer className="modal-actions">
            <button type="button" className="secondary-button danger-button" onClick={onCancel}><X size={17} />Cancelar</button>
            <button type="submit" className="primary-button" disabled={saving}><ShieldCheck size={18} />{saving ? 'Actualizando...' : 'Cambiar contraseña'}</button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function LoginScreen({ onLogin }: { onLogin: (response: LoginResponse) => void }) {
  const rememberedUsername = window.localStorage.getItem(rememberedUsernameStorageKey) ?? '';
  const [username, setUsername] = useState(rememberedUsername);
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(Boolean(rememberedUsername));
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRecoveryOpen, setIsRecoveryOpen] = useState(false);
  const [isApiReady, setIsApiReady] = useState(false);
  const [mfaChallenge, setMfaChallenge] = useState<MfaChallenge | null>(null);
  const loginRef = useAutoFocusFirstField<HTMLFormElement>();

  useEffect(() => {
    let active = true;
    // Despierta anticipadamente la instancia gratuita mientras el usuario completa sus credenciales.
    void apiRequest<{ status: string }>('/health')
      .then(() => active && setIsApiReady(true))
      .catch(() => active && setIsApiReady(false));
    return () => {
      active = false;
    };
  }, []);

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }
    setError('');
    setSuccess('');
    setIsSubmitting(true);
    try {
      const response = await apiRequest<LoginResponse | MfaChallenge>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: username.trim(), password }),
      });
      setPassword('');
      if ('mfaRequired' in response) {
        setMfaChallenge(response);
        return;
      }
      if (rememberMe) {
        window.localStorage.setItem(rememberedUsernameStorageKey, response.user.username);
      } else {
        window.localStorage.removeItem(rememberedUsernameStorageKey);
      }
      setPassword('');
      onLogin(response);
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'No fue posible iniciar sesion.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-panel" aria-labelledby="login-title">
        <div className="login-brand">
          <img src="/LOGO_TEMO_TRANSPARENT.png" alt="TEMO" />
          <span>Transacciones Económicas Miscelánea Olivera</span>
        </div>

        {mfaChallenge ? <MfaLogin<LoginResponse & { recoveryCodes?: string[] }>
          challenge={mfaChallenge}
          verify={(code, recoveryCode) => apiRequest('/auth/mfa/verify', { method: 'POST', body: JSON.stringify({ challenge: mfaChallenge.challenge, code, recoveryCode }) })}
          complete={response => {
            if (rememberMe) window.localStorage.setItem(rememberedUsernameStorageKey, response.user.username);
            else window.localStorage.removeItem(rememberedUsernameStorageKey);
            setMfaChallenge(null); onLogin(response);
          }}
          cancel={() => { setMfaChallenge(null); setError(''); }}
        /> : <><div className="login-heading">
          <h1 id="login-title">Iniciar sesión</h1>
          {sessionInterruptionNotice && <p role="status">La sesión terminó. Ingrese nuevamente sin recargar ni cerrar esta pestaña. Si tenía un registro nuevo de transacciones, podrá recuperarlo al pulsar Agregar en Transacciones con el mismo usuario y turno.</p>}
        </div>

        <form className="login-form" onSubmit={submitLogin} ref={loginRef}>
          <label className="form-field">
            Usuario
            <input
              autoComplete="username"
              name="username"
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />
          </label>
          <label className="form-field">
            Contraseña
            <PasswordInput
              autoComplete="current-password"
              name="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>

          <label className="remember-control">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
            />
            <span>Recordarme</span>
          </label>

          {/* Acceso al flujo seguro de recuperación para cuentas con rol Administrador. */}
          <button type="button" className="login-recovery-link" onClick={() => { setError(''); setSuccess(''); setIsRecoveryOpen(true); }}>
            <KeyRound size={16} />Olvidé mi contraseña
          </button>

          {error && <p className="login-error" role="alert">{error}</p>}
          {success && <p className="login-success" role="status">{success}</p>}
          {!isApiReady && <p className="login-preparation-status" role="status">Preparando conexión segura...</p>}

          <button type="submit" className="primary-button login-submit" disabled={isSubmitting}>
            <LogIn size={19} strokeWidth={2.25} />
            {isSubmitting ? (isApiReady ? 'Ingresando...' : 'Iniciando sistema...') : 'Ingresar'}
          </button>
        </form>
        </>}
      </section>
      {/* El diálogo conserva el diseño del sistema y devuelve al inicio al completar el cambio. */}
      {isRecoveryOpen && (
        <PasswordRecoveryDialog
          initialIdentifier={username}
          onCancel={() => setIsRecoveryOpen(false)}
          onRecovered={(message) => {
            setIsRecoveryOpen(false);
            setSuccess(message);
            setPassword('');
          }}
        />
      )}
    </main>
  );
}

function PasswordRecoveryDialog({
  initialIdentifier,
  onCancel,
  onRecovered,
}: {
  initialIdentifier: string;
  onCancel: () => void;
  onRecovered: (message: string) => void;
}) {
  const [step, setStep] = useState<'request' | 'confirm'>('request');
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Solicita el correo sin informar si el usuario introducido existe.
  async function requestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const response = await apiRequest<{ message: string }>('/auth/password-recovery/request', {
        method: 'POST',
        body: JSON.stringify({ identifier }),
      });
      setMessage(response.message);
      setStep('confirm');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No fue posible solicitar la recuperación.');
    } finally {
      setSaving(false);
    }
  }

  // Comprueba el código y reemplaza la contraseña cuando ambas entradas coinciden.
  async function confirmCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (newPassword !== confirmation) {
      setError('La confirmación no coincide con la nueva contraseña.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const response = await apiRequest<{ message: string }>('/auth/password-recovery/confirm', {
        method: 'POST',
        body: JSON.stringify({ identifier, code, newPassword }),
      });
      onRecovered(response.message);
    } catch (confirmError) {
      setError(confirmError instanceof Error ? confirmError.message : 'No fue posible cambiar la contraseña.');
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop profile-password-backdrop" role="dialog" aria-modal="true" aria-labelledby="recovery-title">
      <section className="modal-panel profile-password-modal">
        {/* Encabezado compartido por las dos etapas del proceso. */}
        <header className="modal-header">
          <div><p>Acceso seguro</p><h2 id="recovery-title">Recuperar contraseña</h2></div>
          <button type="button" className="icon-button danger-button" onClick={onCancel} aria-label="Cancelar"><X size={19} /></button>
        </header>
        {step === 'request' ? (
          <form className="profile-password-form" onSubmit={requestCode}>
            {/* La cuenta se localiza por usuario o por su correo previamente registrado. */}
            <p className="muted-copy">Disponible para usuarios con rol Administrador y correo registrado.</p>
            <label className="form-field">Usuario o correo<input autoComplete="username" value={identifier} onChange={(event) => setIdentifier(event.target.value)} required /></label>
            {error && <p className="login-error" role="alert">{error}</p>}
            <footer className="modal-actions">
              <button type="button" className="secondary-button danger-button" onClick={onCancel}><X size={17} />Cancelar</button>
              <button type="submit" className="primary-button" disabled={saving}><KeyRound size={18} />{saving ? 'Enviando...' : 'Enviar código'}</button>
            </footer>
          </form>
        ) : (
          <form className="profile-password-form" onSubmit={confirmCode}>
            {/* El código tiene seis dígitos, vence en diez minutos y sólo admite cinco intentos. */}
            <p className="login-success" role="status">{message}</p>
            <label className="form-field">Código de seis dígitos<input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} minLength={6} maxLength={6} required /></label>
            <label className="form-field">Nueva contraseña<PasswordInput autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={10} required /></label>
            <label className="form-field">Confirmar contraseña<PasswordInput autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} minLength={10} required /></label>
            {error && <p className="login-error" role="alert">{error}</p>}
            <button type="button" className="login-recovery-link" onClick={() => { setStep('request'); setCode(''); setError(''); }}>Solicitar otro código</button>
            <footer className="modal-actions">
              <button type="button" className="secondary-button danger-button" onClick={onCancel}><X size={17} />Cancelar</button>
              <button type="submit" className="primary-button" disabled={saving}><ShieldCheck size={18} />{saving ? 'Actualizando...' : 'Cambiar contraseña'}</button>
            </footer>
          </form>
        )}
      </section>
    </div>
  );
}

function ScreenContent({
  screen,
  currentUser,
  onOpenShiftClose,
}: {
  screen: ScreenId;
  currentUser: AuthUser;
  onOpenShiftClose: (shiftId: string) => Promise<void>;
}) {
  const configs = crudConfigs[screen];
  const processForm = processForms[screen];

  if (screen === 'dashboard') {
    return <AdminDashboard request={apiRequest} renderPendings={day => <PendingScreen currentUser={currentUser} dashboardDay={day} />} />;
  }

  if (screen === 'role-permissions') {
    return <RolePermissionsScreen />;
  }

  if (screen === 'reports-hub') {
    return <ReportsHubScreen />;
  }

  if (screen === 'shifts') {
    return <ShiftTable config={configs[0]} onOpenShiftClose={onOpenShiftClose} />;
  }

  if (screen === 'transactions') {
    return <TransactionTable config={configs[0]} currentUser={currentUser} />;
  }

  if (screen === 'transfers') {
    return <TransfersScreen currentUser={currentUser} />;
  }

  if (screen === 'dollar-purchases') {
    return <DollarPurchasesScreen currentUser={currentUser} />;
  }

  if (screen === 'directory') {
    return <DirectoryScreen currentUser={currentUser} />;
  }

  if (screen === 'cash-count') {
    return <CashCountScreen currentUser={currentUser} />;
  }

  if (screen === 'exchange-rate') {
    return <ExchangeRateScreen />;
  }

  if (screen === 'general-consolidation') {
    return <GeneralConsolidationScreen />;
  }

  if (screen === 'pending') {
    return <PendingScreen currentUser={currentUser} />;
  }

  if (processForm) {
    return <ProcessFormPanel title={processForm.title} fields={processForm.fields} />;
  }

  return (
    <section className="screen-stack">
      {/* Cada configuracion se pinta como una tabla CRUD independiente. */}
      {configs.map((config) => (
        <CrudTable key={config.storageKey} config={config} />
      ))}
    </section>
  );
}

function ReportsHubScreen() {
  const reportCards = [
    {
      title: 'Reportes operativos',
      description: 'Transacciones, turnos, pendientes y arqueos filtrables.',
      route: '/reportes/operativos',
      icon: FileDown,
    },
    {
      title: 'Reporte comisiones',
      description: 'Ganancias por entidad, movimiento, sucursal, cajero y moneda.',
      route: '/reportes/comisiones',
      icon: Coins,
    },
  ];

  return (
    <section className="report-card-grid">
      {/* La pantalla de Reportes funciona como entrada hacia los dos reportes principales. */}
      {reportCards.map((card) => {
        const Icon = card.icon;
        return (
          <button
            key={card.route}
            type="button"
            className="report-card"
            onClick={() => {
              window.location.hash = card.route;
            }}
          >
            <Icon size={26} />
            <span>{card.title}</span>
            <small>{card.description}</small>
          </button>
        );
      })}
    </section>
  );
}

function ProcessFormPanel({ title, fields }: { title: string; fields: ProcessField[] }) {
  const panelRef = useAutoFocusFirstField<HTMLElement>();

  return (
    <article className="panel" ref={panelRef}>
      {/* Formulario operativo con acciones explicitas de guardar o cancelar. */}
      <div className="panel__header">
        <div>
          <p>Captura</p>
          <h2>{title}</h2>
        </div>
        <div className="action-row">
          <button type="button" className="secondary-button danger-button">
            <X size={17} />
            Cancelar
          </button>
          <button type="button" className="primary-button">
            <Save size={17} />
            Guardar
          </button>
        </div>
      </div>

      {/* Los campos de proceso quedan listos para conectarse al backend despues. */}
      <div className="form-grid">
        {fields.map((field) => (
          <FormFieldControl key={field.label} field={field} />
        ))}
      </div>
    </article>
  );
}

function ExchangeRateScreen() {
  const [rate, setRate] = useState<ExchangeRate>(() => readExchangeRate());
  const [savedAt, setSavedAt] = useState(() => window.localStorage.getItem('temo:exchange-rate-saved-at') ?? '');
  const panelRef = useAutoFocusFirstField<HTMLElement>();

  function updateRateField(field: keyof ExchangeRate, value: string) {
    setRate((current) => ({ ...current, [field]: sanitizeRateValue(value) }));
  }

  function saveRate() {
    const normalizedRate = {
      buy: formatRateDisplay(rate.buy),
      sell: formatRateDisplay(rate.sell),
    };
    const nextSavedAt = formatTransactionDateTime(new Date());
    setRate(normalizedRate);
    setSavedAt(nextSavedAt);
    window.localStorage.setItem('temo:exchange-rate', JSON.stringify(normalizedRate));
    window.localStorage.setItem('temo:exchange-rate-saved-at', nextSavedAt);
  }

  return (
    <section className="screen-stack">
      <article className="panel exchange-rate-panel" ref={panelRef}>
        <div className="panel__header table-panel-header">
          <div>
            <p>Dolares</p>
            <h2>Tasa de Cambio</h2>
          </div>
          <button type="button" className="primary-button" onClick={saveRate}>
            <Save size={17} />
            Guardar
          </button>
        </div>

        <div className="exchange-rate-form">
          <label className="form-field">
            Compra
            <div className="input-affix">
              <input value={rate.buy} inputMode="decimal" onChange={(event) => updateRateField('buy', event.target.value)} />
              <span>C$</span>
            </div>
          </label>
          <label className="form-field">
            Venta
            <div className="input-affix">
              <input value={rate.sell} inputMode="decimal" onChange={(event) => updateRateField('sell', event.target.value)} />
              <span>C$</span>
            </div>
          </label>
        </div>

        <div className="exchange-rate-note">
          <span>Compra: C$ {formatRateDisplay(rate.buy)}</span>
          <span>Venta: C$ {formatRateDisplay(rate.sell)}</span>
          <small>{savedAt ? `Ultima actualizacion: ${savedAt}` : 'Valores iniciales del sistema.'}</small>
        </div>
      </article>
    </section>
  );
}

function CashCountScreen({ currentUser }: { currentUser: AuthUser }) {
  const [currencyFilter,setCurrencyFilter]=useState<CurrencySelection>(null);
  const balanceFlush=useRef<()=>Promise<void>>(async()=>{});
  const closeRequestBusy=useRef(false);
  const [requestingClose,setRequestingClose]=useState(false);
  const [handoverOpen,setHandoverOpen]=useState(false);
  const handoverVisible=useRef(false);handoverVisible.current=handoverOpen;
  const cashRevision=useRef(0);
  const cashSave=useRef<Promise<unknown>>(Promise.resolve());
  const [pileDrafts, setPileDrafts] = useState<Record<string, CashPileDraft>>({});
  const [exchangeRate] = useState<ExchangeRate>(() => readExchangeRate());
  const [shift, setShift] = useState<ShiftDetail | null>(null);
  const submitted=Boolean(shift?.write_locked||shift?.estado==='PENDIENTE_APROBACION');
  const [changeNio, setChangeNio] = useState('0.00');
  const [isLoaded, setIsLoaded] = useState(false);
  const [message, setMessage] = useState('');
  const [activeShifts, setActiveShifts] = useState<ShiftDetail[]>([]);
  const [closedShifts, setClosedShifts] = useState<ShiftDetail[]>([]);
  const [historyBranch, setHistoryBranch] = useState('');
  const [historyCashier, setHistoryCashier] = useState('');
  const [historyDate, setHistoryDate] = useState('');
  const [selectedShiftId, setSelectedShiftId] = useState('');
  const isBoss = currentUser.roleCode === 'JEFA';
  const historicalMatches = closedShifts.filter(item =>
    (!historyBranch || item.sucursal === historyBranch) &&
    (!historyCashier || item.cajero === historyCashier) &&
    (!historyDate || (item.fecha_apertura && new Date(item.fecha_apertura).toLocaleDateString('en-CA', { timeZone: 'America/Managua' }) === historyDate)));

  const totals = useMemo(
    () => ({
      NIO: calculateCashPileTotal(cashDenominations.NIO, pileDrafts),
      USD: calculateCashPileTotal(cashDenominations.USD, pileDrafts),
    }),
    [pileDrafts],
  );
  const buyRate = parseExchangeRate(exchangeRate.buy);
  const generalRate = shift?.expectedGeneralRate ?? buyRate;
  const expected = shift?.expectedCash ?? { NIO: 0, USD: 0 };
  const expectedGeneral = shift?.expectedGeneral ?? {
    NIO: expected.NIO + expected.USD * generalRate,
    USD: expected.USD + expected.NIO / generalRate,
  };
  const { differenceNio, differenceUsd } = calculateShiftCashDifference({
    actual: totals,
    expected,
    registeredDifferenceNio: parseMoneyValue(changeNio),
    buyRate: generalRate,
  });

  useEffect(() => {
    let isMounted = true;
    const request = isBoss
      ? apiRequest<ShiftDetail[]>('/shifts').then((shifts) => {
          const openShifts = shifts.filter((item) => ['ABIERTO', 'PENDIENTE_APROBACION','EN_REVISION'].includes(item.estado));
          setActiveShifts(openShifts);
          setClosedShifts(shifts.filter(item => item.estado === 'CERRADO'));
          const targetId = selectedShiftId || openShifts[0]?.database_id || '';
          setSelectedShiftId(targetId);
          // The selected-shift effect owns this request; do not fetch the same detail twice.
          return targetId ? undefined : null;
        })
      : Promise.all([apiRequest<ShiftDetail | null>('/shifts/current'),apiRequest<ShiftDetail[]>('/shifts')]).then(([current,own])=>{
          if(isMounted)setActiveShifts(own.filter(item=>['ABIERTO','PENDIENTE_APROBACION','EN_REVISION'].includes(item.estado)));
          return current;
        });
    request.then((currentShift) => {
        if (!isMounted || currentShift === undefined) {
          return;
        }
        setShift(currentShift);
        setChangeNio(currentShift ? formatAccountingMoneyRaw(currentShift.cambio_nio) : '0.00');
        setPileDrafts(currentShift ? cashDraftFromShiftCounts(currentShift.estado === 'CERRADO' ? currentShift.cashCounts.CIERRE_CONTADO ?? currentShift.cashCounts.ACTUAL : currentShift.cashCounts.ACTUAL) : {});
        setIsLoaded(true);
      })
      .catch((error) => { if (isMounted) setMessage(error instanceof Error ? error.message : 'No fue posible cargar el arqueo.'); });
    return () => {
      isMounted = false;
    };
  }, [currentUser.id, isBoss]);

  useEffect(() => {
    if (!selectedShiftId) return;
    let cancelled = false;
    setIsLoaded(false);
    apiRequest<ShiftDetail>(`/shifts/${selectedShiftId}`)
      .then((selectedShift) => {
        if (cancelled) return;
        setShift(selectedShift);
        setChangeNio(formatAccountingMoneyRaw(selectedShift.cambio_nio));
        setPileDrafts(cashDraftFromShiftCounts(selectedShift.estado === 'CERRADO' ? selectedShift.cashCounts.CIERRE_CONTADO ?? selectedShift.cashCounts.ACTUAL : selectedShift.cashCounts.ACTUAL));
        setIsLoaded(true);
      })
      .catch((error) => { if (!cancelled) setMessage(error instanceof Error ? error.message : 'No fue posible cargar el arqueo seleccionado.'); });
    return () => { cancelled = true; };
  }, [isBoss, selectedShiftId]);

  useOperationalRefresh(async () => {
    const revision=cashRevision.current;
    const latestShift = isBoss||selectedShiftId
      ? selectedShiftId ? await apiRequest<ShiftDetail>(`/shifts/${selectedShiftId}`) : null
      : await apiRequest<ShiftDetail | null>('/shifts/current');
    if (!latestShift||handoverVisible.current||closeRequestBusy.current||revision!==cashRevision.current) return;
    setShift(latestShift);
    const editingCash = document.activeElement instanceof HTMLElement
      && Boolean(document.activeElement.closest('[data-cash-scope="general-cash-count"]'));
    if (!editingCash) {
      setPileDrafts(current=>{
        const next=cashDraftFromShiftCounts(latestShift.cashCounts.ACTUAL);
        return JSON.stringify(current)===JSON.stringify(next)?current:next;
      });
      setChangeNio(formatAccountingMoneyRaw(latestShift.cambio_nio));
    }
  }, !handoverOpen&&Boolean((isBoss && selectedShiftId && shift?.estado !== 'CERRADO') || (!isBoss && shift)), 3000);

  useEffect(() => {
    if (handoverOpen || requestingClose || submitted || isBoss || !isLoaded || !shift || shift.estado === 'CERRADO') {
      return;
    }
    if(JSON.stringify(cashCountPayload(pileDrafts))===JSON.stringify(cashCountPayload(cashDraftFromShiftCounts(shift.cashCounts.ACTUAL)))
      &&parseMoneyValue(changeNio)===Number(shift.cambio_nio))return;
    const timer = window.setTimeout(() => {
      cashSave.current=apiRequest<ShiftDetail>(`/shifts/${shift.database_id}/cash-count`, {
        method: 'PUT',
        body: JSON.stringify({ counts: cashCountPayload(pileDrafts), changeNio: parseMoneyValue(changeNio) }),
      }).then(setShift).catch((error) => setMessage(error instanceof Error ? error.message : 'No fue posible guardar el arqueo.'));
    }, 500);
    return () => window.clearTimeout(timer);
  }, [pileDrafts, changeNio, isBoss, isLoaded, shift?.database_id,handoverOpen,requestingClose,submitted]);

  function updatePileField(denominationId: string, field: 'groups' | 'loose', value: string) {
    cashRevision.current++;
    const cleanValue = value.replace(/\D/g, '');
    const nextPile = {
      ...pileDrafts[denominationId],
      [field]: cleanValue ? String(Number(cleanValue)) : '',
    };
    setPileDrafts((current) => ({ ...current, [denominationId]: nextPile }));
  }

  async function requestClose() {
    if (!shift || closeRequestBusy.current) return;
    closeRequestBusy.current=true;
    setRequestingClose(true);
    try {
      const reviewing=shift.estado==='EN_REVISION';
      if (!await requestSystemConfirm(reviewing
        ? 'Se avisara al Administrador que las correcciones estan listas para revisar el cierre. El turno seguira en revision hasta su aprobacion.'
        : 'El Administrador recibira una solicitud para revisar y cerrar esta caja.', { title:'Solicitar cierre de caja', confirmLabel:'Enviar solicitud' })) return;
      await cashSave.current;
      await balanceFlush.current();
      await apiRequest(`/shifts/${shift.database_id}/cash-count`,{method:'PUT',body:JSON.stringify({counts:cashCountPayload(pileDrafts),changeNio:parseMoneyValue(changeNio)})});
      await apiRequest(`/shifts/${shift.database_id}/close-request`, { method: 'POST' });
      announceOperationalDataChange();
      setShift((current) => current?.database_id===shift.database_id ? { ...current, estado: reviewing?'EN_REVISION':'PENDIENTE_APROBACION', solicitud_estado: 'PENDIENTE',write_locked:true,closure_requested:true } : current);
      setMessage(reviewing?'Correcciones listas. Solicitud enviada al Administrador para revisar el cierre.':'Solicitud enviada al Administrador.');
    } catch(error) {
      setMessage(error instanceof Error?error.message:'No fue posible solicitar el cierre.');
    } finally {
      closeRequestBusy.current=false;
      setRequestingClose(false);
    }
  }

  async function cancelCloseRequest() {
    if(!shift||closeRequestBusy.current)return;
    closeRequestBusy.current=true;setRequestingClose(true);
    try{
      if(!await requestSystemConfirm('Se retirara la solicitud de cierre para corregir este turno.',{title:'Cancelar solicitud',confirmLabel:'Habilitar correcciones'}))return;
      setShift(await apiRequest<ShiftDetail>(`/shifts/${shift.database_id}/cancel-close-request`,{method:'POST'}));
      announceOperationalDataChange();setMessage('Solicitud cancelada. Puede corregir este turno.');
    }catch(error){setMessage(error instanceof Error?error.message:'No se pudo cancelar la solicitud.');}
    finally{closeRequestBusy.current=false;setRequestingClose(false);}
  }

  function openNewTransaction() {
    window.sessionStorage.setItem(openTransactionRequestKey, shift?.database_id||'1');
    window.location.hash = '/transacciones';
  }

  if (!isLoaded) return <section className="screen-stack"><article className="panel" aria-busy={!message}>
    <h2>Arqueo por denominacion</h2>
    <p role={message?'alert':'status'}>{message || 'Cargando arqueo y saldos del turno...'}</p>
  </article></section>;

  return (
    <section className="screen-stack cash-workspace" data-money-filter={currencyFilter||'ALL'}>
      <article className="panel">
        <div className="panel__header table-panel-header cash-count-header">
          <div className="cash-count-title-row">
            <div>
              <p>{shift?.estado === 'CERRADO' ? 'Solo lectura' : shift?.estado==='EN_REVISION'?'En revisión · Cierre administrativo pendiente':'Conteo fisico'}</p>
              <h2>Arqueo por denominacion</h2>
              <CurrencyFilter value={currencyFilter} onChange={setCurrencyFilter}/>
            </div>
            <div className="cash-rate-chip" aria-label="Tasa de cambio global">
              <span>Tasa global USD</span>
              <strong>Compra C$ {formatRateDisplay(String(generalRate))}</strong>
              <strong>Venta C$ {formatRateDisplay(exchangeRate.sell)}</strong>
            </div>
            <div className="cash-opening-chip" aria-label="Montos iniciales del turno">
              <div>
                <span>Montos iniciales</span>
                <small>{shift ? `${shift.sucursal} - ${shift.caja}` : 'Sin turno abierto'}</small>
              </div>
              <strong data-money-currency="NIO">{formatCashCountMoney(parseMoneyValue(shift?.efectivo_inicial_nio), 'NIO')}</strong>
              <strong data-money-currency="USD">{formatCashCountMoney(parseMoneyValue(shift?.efectivo_inicial_usd), 'USD')}</strong>
            </div>
            <div className="cash-opening-chip cash-summary-chip cash-summary-chip--pending" aria-label="Pendientes del turno">
              <div><span>Pendientes</span><small>Fuera del efectivo</small></div>
              <strong data-money-currency="NIO">{formatCashCountMoney(shift?.pendingCash?.NIO ?? 0, 'NIO')}</strong>
              <strong data-money-currency="USD">{formatCashCountMoney(shift?.pendingCash?.USD ?? 0, 'USD')}</strong>
            </div>
            <div className="cash-opening-chip cash-summary-chip cash-summary-chip--expected" aria-label="Monto esperado del turno">
              <div><span>Monto esperado</span><small>Fondo consolidado</small></div>
              <strong data-money-currency="NIO">{formatCashCountMoney(expectedGeneral.NIO, 'NIO')}</strong>
              <strong data-money-currency="USD">{formatCashCountMoney(expectedGeneral.USD, 'USD')}</strong>
            </div>
          </div>
          <div className="action-row">
            {currentUser.roleCode==='CAJERO'&&shift&&<ShiftHandovers userId={currentUser.id} shiftId={shift.estado==='ABIERTO'?shift.database_id:undefined} request={apiRequest} onChanged={announceOperationalDataChange} onOpenChange={setHandoverOpen} onRegistered={value=>{cashRevision.current++;setChangeNio(formatAccountingMoneyRaw(value));}} prepare={async()=>{
              await cashSave.current;
              await balanceFlush.current();
              await apiRequest(`/shifts/${shift.database_id}/cash-count`,{method:'PUT',body:JSON.stringify({counts:cashCountPayload(pileDrafts),changeNio:parseMoneyValue(changeNio)})});
            }}/>}
            {(isBoss||activeShifts.some(item=>item.estado==='EN_REVISION')) && (
              <label className="cash-shift-selector">Turno activo
                <select disabled={requestingClose} value={selectedShiftId||shift?.database_id||''} onChange={(event) => setSelectedShiftId(event.target.value)}>
                  <option value="">Seleccionar turno activo</option>
                  {activeShifts.map((item) => <option key={item.database_id} value={item.database_id}>{item.id} · {item.cajero} - {item.caja}{item.estado==='EN_REVISION'?' · En revisión':''}</option>)}
                </select>
              </label>
            )}
            {!isBoss && <button type="button" className="primary-button" onClick={openNewTransaction} disabled={submitted||!shift||shift.estado==='CERRADO'}>
              <Plus size={17} />
              Agregar transaccion
            </button>}
            {!isBoss && shift?.closure_requested&&<button type="button" className="secondary-button danger-button" disabled={requestingClose} onClick={()=>void cancelCloseRequest()}><RotateCcw size={17}/>Cancelar solicitud</button>}
            {!isBoss && <button type="button" className="primary-button cash-close-button" onClick={requestClose} disabled={submitted||requestingClose || !shift || !['ABIERTO','EN_REVISION'].includes(shift.estado)}>
              <LockKeyhole size={17} />
              {requestingClose?'Enviando...':shift?.estado==='EN_REVISION'?'Solicitar cierre':shift?.solicitud_estado === 'PENDIENTE' ? 'Cierre solicitado' : 'Cierre'}
            </button>}
        {isBoss && <details className="cash-history"><summary title={shift?.estado === 'CERRADO' ? `${shift.id} · ${shift.cajero} · ${shift.sucursal}` : 'Historial de turnos'}>{shift?.estado === 'CERRADO' ? shift.id : 'Historial de turnos'}</summary><fieldset className="consolidation-history-filters">
          <legend>Arqueos históricos</legend>
          <select aria-label="Sucursal histórica" value={historyBranch} onChange={event => { setHistoryBranch(event.target.value); setHistoryCashier(''); }}>
            <option value="">Sucursal</option>
            {[...new Set(closedShifts.map(item => item.sucursal))].sort().map(branch => <option key={branch}>{branch}</option>)}
          </select>
          <select aria-label="Cajero histórico" value={historyCashier} onChange={event => setHistoryCashier(event.target.value)}>
            <option value="">Cajero</option>
            {[...new Set(closedShifts.filter(item => !historyBranch || item.sucursal === historyBranch).map(item => item.cajero))].sort().map(cashier => <option key={cashier}>{cashier}</option>)}
          </select>
          <input aria-label="Día histórico" type="date" value={historyDate} onChange={event => setHistoryDate(event.target.value)} />
          <select aria-label="Arqueo histórico" value={historicalMatches.some(item => item.database_id === selectedShiftId) ? selectedShiftId : ''} onChange={event => setSelectedShiftId(event.target.value)}>
            <option value="">{historicalMatches.length ? 'Seleccionar turno' : 'Sin coincidencias'}</option>
            {historicalMatches.map(item => <option key={item.database_id} value={item.database_id}>{item.id} · {item.cajero} · {item.fecha_apertura ? new Date(item.fecha_apertura).toLocaleString('es-NI', { timeZone: 'America/Managua' }) : ''}</option>)}
          </select>
        </fieldset></details>}
          </div>
        </div>
        {!shift && isLoaded && <p className="cash-count-status">No tiene un turno abierto. El arqueo se habilitará al abrir su siguiente turno.</p>}
        {message && <p className="cash-count-status" role="status">{message}</p>}

        {submitted&&!isBoss&&<p className="cash-count-status" role="status"><LockKeyhole size={16}/>Solicitud pendiente: cancele el cierre o el traspaso para corregir este turno.</p>}
        {shift && <ShiftConsolidation key={shift.database_id} shift={shift} locked={!isBoss&&(submitted||requestingClose||handoverOpen)} flushRef={balanceFlush} onSaved={updated => setShift(current => current?.database_id === updated.database_id ? updated : current)} />}
        <div className="transaction-cash-count-grid cash-count-live-grid">
          <TransactionCashCountTable
            currency="NIO"
            denominations={cashDenominations.NIO}
            focusScope="general-cash-count"
            pileDrafts={pileDrafts}
            conversionRate={generalRate}
            readOnly={isBoss||submitted||requestingClose||handoverOpen}
            nextFocusSelector={'[data-cash-scope="general-cash-count"][data-cash-currency="USD"][data-cash-row="0"][data-cash-column="0"]'}
            onPileFieldChange={updatePileField}
          />
          <div className="cash-count-right-column">
          <TransactionCashCountTable
            currency="USD"
            denominations={cashDenominations.USD}
            focusScope="general-cash-count"
            pileDrafts={pileDrafts}
            conversionRate={generalRate}
            readOnly={isBoss||submitted||requestingClose||handoverOpen}
            nextFocusSelector='[data-general-cash-change]'
            onPileFieldChange={updatePileField}
          />
          <div className="cash-count-adjustments">
            <div data-money-currency="NIO"><strong>Diferencia NIO</strong>{renderDifference(differenceNio, 'NIO', { positiveLabel: '' })}</div>
            <div data-money-currency="USD"><strong>Diferencia USD</strong>{renderDifference(differenceUsd, 'USD', { positiveLabel: '' })}</div>
            <label data-money-currency="NIO">
              <strong>Diferencia registrada</strong>
              <span className="cash-change-values">
                <span className="cash-change-entry"><span>C$</span><input data-general-cash-change value={changeNio} inputMode="decimal" readOnly={isBoss||submitted||requestingClose||handoverOpen} onChange={(event) => {cashRevision.current++;setChangeNio(normalizeSignedAccountingMoneyRaw(event.target.value));}} /></span>
                <small>{formatCashCountMoney(parseMoneyValue(changeNio) / 36.4, 'USD')}</small>
              </span>
              {!isBoss && <button type="button" disabled={submitted||requestingClose||handoverOpen} className="secondary-button" onClick={() => {cashRevision.current++;setChangeNio(formatAccountingMoneyRaw(parseMoneyValue(changeNio) + differenceNio));}}>Registrar diferencia</button>}
            </label>
          </div>
          </div>
        </div>
      </article>
    </section>
  );
}

// Conserva el formato tabular anterior como referencia aislada durante la transicion de arqueos.
function _LegacyCashDenominationTable({
  currency,
  denominations,
  generalTotals,
  pileDrafts,
  quantities,
  title,
  total,
  onPileFieldChange,
}: {
  currency: CashCurrency;
  denominations: CashDenomination[];
  generalTotals?: { nio: number; usd: number };
  pileDrafts: Record<string, CashPileDraft>;
  quantities: Record<string, string>;
  title: string;
  total: number;
  onPileFieldChange: (denominationId: string, field: 'groups' | 'loose', value: string) => void;
}) {
  return (
    <section className={`cash-count-card cash-count-card--${currency.toLowerCase()}`}>
      <div className="cash-count-card__header">
        <div>
          <span>{currency}</span>
          <h3>{title}</h3>
        </div>
        <strong>{formatCashCountMoney(total, currency)}</strong>
      </div>

      <div className="table-wrap">
        <table className="cash-count-table">
          <thead>
            <tr>
              <th className="cash-count-table__pile">X25</th>
              <th className="cash-count-table__loose">Sueltos</th>
              <th className="cash-count-table__quantity">Cantidad</th>
              <th>Denominacion</th>
              <th>Monto</th>
            </tr>
          </thead>
          <tbody>
            {denominations.map((denomination) => {
              const pile = getCashPileDraft(denomination.id, quantities, pileDrafts);
              const quantity = calculatePileQuantity(pile);
              const amount = quantity * denomination.value;
              return (
                <tr key={denomination.id}>
                  <td className="cash-count-entry-cell">
                    <input
                      aria-label={`Montones de 25 para ${denomination.label}`}
                      className="cash-count-entry"
                      inputMode="numeric"
                      type="text"
                      value={pile.groups ?? ''}
                      onChange={(event) => onPileFieldChange(denomination.id, 'groups', event.target.value)}
                      placeholder="0"
                    />
                  </td>
                  <td className="cash-count-entry-cell">
                    <input
                      aria-label={`Billetes sueltos para ${denomination.label}`}
                      className="cash-count-entry"
                      inputMode="numeric"
                      type="text"
                      value={pile.loose ?? ''}
                      onChange={(event) => onPileFieldChange(denomination.id, 'loose', event.target.value)}
                      placeholder="0"
                    />
                  </td>
                  <td className="cash-total-quantity-cell">
                    <strong>{quantity}</strong>
                  </td>
                  <td className="cash-denomination-cell">{denomination.label}</td>
                  <td className="cash-amount-cell">{formatCashCountMoney(amount, currency)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4}>Total</td>
              <td>{formatCashCountMoney(total, currency)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      {generalTotals && (
        <div className="cash-grand-total" aria-label="Totales generales convertidos">
          <table>
            <tbody>
              <tr>
                <td>C$</td>
                <td>{formatCashCountMoney(generalTotals.nio, 'NIO')}</td>
              </tr>
              <tr>
                <td>$</td>
                <td>{formatCashCountMoney(generalTotals.usd, 'USD')}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const emptyPeriodFilter: PeriodFilter = { startDate: '', endDate: '', startTime: '', endTime: '' };

// Evalua fecha y hora local del registro contra los limites seleccionados.
function matchesPeriodFilter(value: string, period: PeriodFilter, includeDates: boolean) {
  let date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    const localized = value.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})/);
    if (localized) date = new Date(Number(localized[3]), Number(localized[2]) - 1, Number(localized[1]), Number(localized[4]), Number(localized[5]));
  }
  if (Number.isNaN(date.getTime())) return true;
  const localDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const minuteOfDay = date.getHours() * 60 + date.getMinutes();
  const toMinutes = (time: string) => {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  };
  if (includeDates && period.startDate && localDate < period.startDate) return false;
  if (includeDates && period.endDate && localDate > period.endDate) return false;
  if (period.startTime && minuteOfDay < toMinutes(period.startTime)) return false;
  if (period.endTime && minuteOfDay > toMinutes(period.endTime)) return false;
  return true;
}

function AnalogTimePicker({ value, label, onChange, onClose }: { value: string; label: string; onChange: (value: string) => void; onClose: () => void }) {
  const parsedHour = value ? Number(value.split(':')[0]) : 8;
  const [hour, setHour] = useState(((parsedHour + 11) % 12) + 1);
  const [minute, setMinute] = useState(value ? Number(value.split(':')[1]) : 0);
  const [period, setPeriod] = useState<'AM' | 'PM'>(parsedHour >= 12 ? 'PM' : 'AM');
  const [phase, setPhase] = useState<'hour' | 'minute'>('hour');
  const faceRef = useRef<HTMLDivElement>(null);

  // Convierte la posicion de la manecilla en una hora o minuto del reloj.
  function selectFromPointer(clientX: number, clientY: number) {
    const bounds = faceRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const angle = (Math.atan2(clientY - (bounds.top + bounds.height / 2), clientX - (bounds.left + bounds.width / 2)) * 180 / Math.PI + 450) % 360;
    if (phase === 'hour') setHour(Math.round(angle / 30) % 12 || 12);
    else setMinute((Math.round(angle / 6) * 5 / 5) % 60);
  }

  const handAngle = phase === 'hour' ? (hour % 12) * 30 : minute * 6;
  function confirm() {
    const hours24 = period === 'AM' ? hour % 12 : (hour % 12) + 12;
    onChange(`${String(hours24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`);
    onClose();
  }

  return <div className="time-picker-backdrop" role="dialog" aria-modal="true" aria-label={label}>
    <section className="analog-time-picker">
      <header><div><Clock3 size={19}/><strong>{label}</strong></div><button type="button" className="icon-button" onClick={onClose}><X size={17}/></button></header>
      <div className="analog-time-picker__display">
        <button type="button" className={phase === 'hour' ? 'active' : ''} onClick={() => setPhase('hour')}>{String(hour).padStart(2, '0')}</button>
        <span>:</span>
        <button type="button" className={phase === 'minute' ? 'active' : ''} onClick={() => setPhase('minute')}>{String(minute).padStart(2, '0')}</button>
        <div><button type="button" className={period === 'AM' ? 'active' : ''} onClick={() => setPeriod('AM')}>AM</button><button type="button" className={period === 'PM' ? 'active' : ''} onClick={() => setPeriod('PM')}>PM</button></div>
      </div>
      <div ref={faceRef} className="analog-clock-face" onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); selectFromPointer(event.clientX, event.clientY); }} onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) selectFromPointer(event.clientX, event.clientY); }}>
        {/* Las etiquetas comienzan en 12 para coincidir con la geometria usada al leer la manecilla. */}
        {(phase === 'hour' ? [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : Array.from({ length: 12 }, (_, index) => index * 5)).map((number, index) => <span key={number} style={{ transform: `rotate(${index * 30}deg) translateY(-92px) rotate(${-index * 30}deg)` }}>{String(number).padStart(phase === 'minute' ? 2 : 1, '0')}</span>)}
        <i className="analog-clock-hand" style={{ transform: `translateX(-50%) rotate(${handAngle}deg)` }}/><b/>
      </div>
      <footer><button type="button" className="secondary-button" onClick={() => setPhase(phase === 'hour' ? 'minute' : 'hour')}>{phase === 'hour' ? 'Elegir minutos' : 'Elegir hora'}</button><button type="button" className="primary-button" onClick={confirm}>Aceptar</button></footer>
    </section>
  </div>;
}

function PeriodFilterControl({ value, onChange, includeDates }: { value: PeriodFilter; onChange: (value: PeriodFilter) => void; includeDates: boolean }) {
  const [clockField, setClockField] = useState<'startTime' | 'endTime' | null>(null);
  const active = Object.values(value).some(Boolean);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Managua' });
  const todaySelected = value.startDate === today && value.endDate === today;
  return <div className="period-filter" aria-label="Filtro por periodo">
    {includeDates && <><label><span>Desde</span><input name="period-start-date" type="date" value={value.startDate} onChange={(event) => onChange({ ...value, startDate: event.target.value })}/></label><label><span>Hasta</span><input name="period-end-date" type="date" value={value.endDate} min={value.startDate} onChange={(event) => onChange({ ...value, endDate: event.target.value })}/></label><button type="button" className="secondary-button period-filter__today" aria-pressed={todaySelected} onClick={() => onChange({ ...value, startDate:today, endDate:today })}><CalendarDays size={16}/>Hoy</button></>}
    <button type="button" className="period-filter__time" onClick={() => setClockField('startTime')}><Clock3 size={16}/><span>Hora inicial</span><strong>{value.startTime || '--:--'}</strong></button>
    <button type="button" className="period-filter__time" onClick={() => setClockField('endTime')}><Clock3 size={16}/><span>Hora final</span><strong>{value.endTime || '--:--'}</strong></button>
    {active && <button type="button" className="icon-button" title="Limpiar periodo" onClick={() => onChange(emptyPeriodFilter)}><X size={16}/></button>}
    {clockField && <AnalogTimePicker label={clockField === 'startTime' ? 'Hora inicial' : 'Hora final'} value={value[clockField]} onChange={(time) => onChange({ ...value, [clockField]: time })} onClose={() => setClockField(null)}/>}
  </div>;
}

function TransfersScreen({ currentUser }: { currentUser: AuthUser }) {
  const [currencyFilter,setCurrencyFilter]=useState<CurrencySelection>(null);
  const isBoss = ['JEFA', 'TRANSFERISTA'].includes(currentUser.roleCode);
  const [rows, setRows] = useState<TransferApiRow[]>([]);
  const [context, setContext] = useState<TransferContext>({ shifts: [], accounts: [] });
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sortKey, setSortKey] = useState<'id' | 'fecha' | 'tipo' | 'banco' | 'monto' | 'operador'>('fecha');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [showInactive, setShowInactive] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState<string | null>(null);
  const [modal, setModal] = useState<{ mode: ModalMode; row?: TransferApiRow } | null>(null);
  const [voidRow, setVoidRow] = useState<TransferApiRow | null>(null);
  const openingVoid=useRef(false);
  const [error, setError] = useState('');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>(emptyPeriodFilter);

  async function transferConfirmed() {
    setModal(null);
    setVoidRow(null);
    announceOperationalDataChange();
    try { await reload(); }
    catch { setError('Transferencia confirmada. No se pudo actualizar la lista. Actualice la pantalla sin repetir la operación.'); }
  }

  async function reload() {
    const [loadedRows, loadedContext] = await Promise.all([
      apiRequest<TransferApiRow[]>('/transfers'), apiRequest<TransferContext>('/transfers/context'),
    ]);
    setRows(loadedRows);
    setContext(loadedContext);
  }

  useEffect(() => { void reload().catch((loadError) => setError(loadError instanceof Error ? loadError.message : 'No fue posible cargar las transferencias.')); }, [currentUser.id]);
  useOperationalRefresh(reload, !modal && !voidRow);

  const filtered = useMemo(() => {
    const result = rows.filter((row) => {
      if(!currencyVisible(currencyFilter,row.moneda))return false;
      if (!showInactive && row.estado !== 'ACTIVO') return false;
      const value = query.trim().toLowerCase();
      const matchesGeneral = !value || [row.id, row.tipo, row.direccion, row.moneda, row.monto, row.entidad, row.cuenta, row.cajero, row.sucursal].some((item) => String(item ?? '').toLowerCase().includes(value));
      const matchesColumns = Object.entries(filters).every(([key, filter]) =>
        !filter || getTransferColumnValue(row, key).toLowerCase().includes(filter.toLowerCase()),
      );
      return matchesGeneral && matchesColumns && matchesPeriodFilter(row.fecha_transferencia, periodFilter, true);
    });
    return [...result].sort((first, second) => {
      const firstValue = sortKey === 'fecha' ? new Date(first.fecha_transferencia).getTime() : sortKey === 'monto' ? Number(first.monto) : getTransferColumnValue(first, sortKey).toLowerCase();
      const secondValue = sortKey === 'fecha' ? new Date(second.fecha_transferencia).getTime() : sortKey === 'monto' ? Number(second.monto) : getTransferColumnValue(second, sortKey).toLowerCase();
      const comparison = firstValue < secondValue ? -1 : firstValue > secondValue ? 1 : 0;
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [currencyFilter, filters, periodFilter, query, rows, showInactive, sortDirection, sortKey]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const transferSummary = useMemo(() => {
    const initial = () => ({ NIO: 0, USD: 0 });
    const summary = {
      EFECTIVO: { ENTRA: initial(), SALE: initial() },
      CUENTA_BANCARIA: { ENTRA: initial(), SALE: initial() },
    };
    // Los anulados pueden mostrarse en la tabla, pero nunca regresan al consolidado operativo.
    for (const row of filtered) {
      if (row.estado !== 'ACTIVO') continue;
      summary[row.tipo][row.direccion][row.moneda] += Number(row.monto);
    }
    return summary;
  }, [filtered]);
  useEffect(() => setPage(1), [currencyFilter, filters, periodFilter, query, showInactive, pageSize]);

  function toggleSort(key: 'id' | 'fecha' | 'tipo' | 'banco' | 'monto' | 'operador') {
    if (sortKey === key) setSortDirection((current) => current === 'desc' ? 'asc' : 'desc');
    else { setSortKey(key); setSortDirection('desc'); }
  }

  function transferHeader(key: 'id' | 'fecha' | 'tipo' | 'banco' | 'monto' | 'operador', label: string) {
    return <th className={sortKey === key || filters[key] ? 'table-header--modified' : undefined}><div className="th-stack">
      <button type="button" className="th-sort-button" onClick={() => toggleSort(key)}>{label}{sortKey === key ? (sortDirection === 'desc' ? <ArrowUpZA size={14}/> : <ArrowDownAZ size={14}/>) : <ArrowUpDown size={14}/>}</button>
      <input name={`transfer-filter-${key}`} value={filters[key] ?? ''} onChange={(event) => setFilters((current) => ({ ...current, [key]: event.target.value }))} placeholder="Filtrar" />
    </div></th>;
  }

  async function openDetail(row: TransferApiRow, mode: ModalMode) {
    try { setModal({ mode, row: await apiRequest<TransferApiRow>(`/transfers/${row.database_id}`) }); }
    catch (detailError) { setError(detailError instanceof Error ? detailError.message : 'No fue posible abrir el registro.'); }
  }

  async function voidTransfer(row: TransferApiRow) {
    if(openingVoid.current)return;
    openingVoid.current=true;
    try{
      const latest=await apiRequest<TransferApiRow>(`/transfers/${row.database_id}`);
      if(latest.estado!=='ACTIVO'){await reload();setError('La transferencia ya no esta activa. Revise el registro actualizado.');return;}
      setVoidRow(latest);
    }catch(cause){setError(cause instanceof Error?cause.message:'No fue posible abrir la transferencia.');}
    finally{openingVoid.current=false;}
  }

  return (
    <section className="screen-stack"><article className="panel">
      <div className="panel__header table-panel-header"><div><p>Movimientos de efectivo y saldos bancarios por turno</p><h2>Transferencias registradas</h2></div>
        <div className="action-row"><CurrencyFilter value={currencyFilter} onChange={setCurrencyFilter}/><button type="button" className="primary-button" disabled={!context.shifts.length} onClick={() => setModal({ mode: 'create' })}><Plus size={17}/>Agregar</button></div>
      </div>
      <div className="table-consolidation" aria-label="Consolidado de transferencias">
        {([
          { key: 'EFECTIVO' as const, label: 'Efectivo', icon: Banknote },
          { key: 'CUENTA_BANCARIA' as const, label: 'Digital', icon: Landmark },
        ]).map(({ key, label, icon: SummaryIcon }) => (
          <section className={`table-consolidation__group table-consolidation__group--${key === 'EFECTIVO' ? 'cash' : 'digital'}`} key={key}>
            <header><SummaryIcon size={18}/><div><strong>{label}</strong><span>Transferencias activas</span></div></header>
            <div className="table-consolidation__metrics">
              <div><span><ArrowDownLeft size={15}/>Ingresos</span>{currencyVisible(currencyFilter,'NIO')&&<strong>{formatCashCountMoney(transferSummary[key].ENTRA.NIO, 'NIO')}</strong>}{currencyVisible(currencyFilter,'USD')&&<strong>{formatCashCountMoney(transferSummary[key].ENTRA.USD, 'USD')}</strong>}</div>
              <div><span><ArrowUpRight size={15}/>Egresos</span>{currencyVisible(currencyFilter,'NIO')&&<strong>{formatCashCountMoney(transferSummary[key].SALE.NIO, 'NIO')}</strong>}{currencyVisible(currencyFilter,'USD')&&<strong>{formatCashCountMoney(transferSummary[key].SALE.USD, 'USD')}</strong>}</div>
            </div>
          </section>
        ))}
      </div>
      <PeriodFilterControl value={periodFilter} onChange={setPeriodFilter} includeDates />
      <div className="table-toolbar"><label className="search-box"><Search size={17}/><input name="transfer-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar transferencias"/></label>
        <div className="table-toolbar-controls"><label className="switch-control switch-control--small"><input name="transfer-show-inactive" type="checkbox" checked={showInactive} onChange={(event) => setShowInactive(event.target.checked)}/><span/>Mostrar inactivos</label></div>
      </div>
      {error && <p className="pending-screen-message transfer-error" role="alert">{error}</p>}
      <div className="table-wrap"><table className="transfer-table"><thead><tr><th className="number-column"><div className="th-stack"><span>N°</span></div></th>{transferHeader('id','ID')}{isBoss && transferHeader('fecha','FECHA')}{transferHeader('tipo','TIPO')}{transferHeader('banco','BANCO / CUENTA')}{transferHeader('monto','MONTO')}{isBoss && transferHeader('operador','CAJERO / SUCURSAL')}<th><div className="th-stack"><span>ACCIONES</span></div></th></tr></thead>
        <tbody>{pageRows.map((row,index)=><tr key={row.database_id} className={`${row.estado !== 'ACTIVO' ? 'inactive-row' : ''} ${selected === row.database_id ? 'selected-row' : ''}`} onClick={()=>setSelected(row.database_id)} onDoubleClick={()=>void openDetail(row,'view')} {...touchRowDetail(()=>void openDetail(row,'view'))}>
          <td>{filtered.length - ((page-1)*pageSize+index)}</td><td>{row.id}</td>{isBoss && <td className="multi-line-cell">{formatTransferDate(row.fecha_transferencia)}</td>}
          <td><strong>{row.tipo === 'EFECTIVO' ? 'Efectivo' : 'Digital'}</strong><small>{row.direccion === 'ENTRA' ? 'Ingreso' : 'Egreso'}</small></td>
          <td className="multi-line-cell">{row.tipo === 'CUENTA_BANCARIA' ? <><strong>{row.entidad || 'Sin banco'}</strong><small>{row.cuenta || 'Sin cuenta'}</small></> : <span className="muted-copy">—</span>}</td>
          <td><span className={`transaction-amount transaction-amount--${row.direccion === 'SALE' ? 'out' : 'in'}`}>{row.direccion === 'SALE' ? <ArrowUpRight size={16}/> : <ArrowDownLeft size={16}/>} {formatCashCountMoney(Number(row.monto), row.moneda)}</span></td>
          {isBoss && <td className="multi-line-cell transaction-operator-cell"><strong>{row.cajero}</strong><small>{row.sucursal}</small></td>}
          <td><div className="row-actions"><button className="icon-action" type="button" title="Editar" disabled={!isBoss && !(row.tipo==='EFECTIVO'&&row.direccion==='SALE'&&row.estado==='ACTIVO')} onClick={(event)=>{event.stopPropagation();void openDetail(row,'edit')}}><Edit3 size={16}/></button><button className="icon-action" type="button" title="Anular" disabled={row.estado !== 'ACTIVO'||(!isBoss&&!(row.tipo==='EFECTIVO'&&row.direccion==='SALE'))} onClick={(event)=>{event.stopPropagation();void voidTransfer(row)}}><Ban size={16}/></button></div></td>
        </tr>)}</tbody></table></div>
      <div className="pagination-bar"><span>Mostrando {pageRows.length} de {filtered.length} registros</span><div className="action-row"><label className="page-size-control page-size-control--pagination">Registros<select name="transfer-page-size" value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>{[10,20,30,50].map((size)=><option key={size}>{size}</option>)}</select></label><button className="icon-button" type="button" disabled={page===1} onClick={()=>setPage(1)}><ChevronsLeft size={17}/></button><button className="icon-button" type="button" disabled={page===1} onClick={()=>setPage((value)=>Math.max(1,value-1))}><ChevronLeft size={17}/></button><span>Pagina {page} de {pages}</span><button className="icon-button" type="button" disabled={page===pages} onClick={()=>setPage((value)=>Math.min(pages,value+1))}><ChevronRight size={17}/></button><button className="icon-button" type="button" disabled={page===pages} onClick={()=>setPage(pages)}><ChevronsRight size={17}/></button></div></div>
    </article>
    {modal && <TransferModal key={modal.mode} mode={modal.mode} row={modal.row} context={context} isBoss={isBoss} onClose={()=>setModal(null)} onSaved={transferConfirmed} onEdit={modal.mode==='view'?()=>setModal({mode:'edit',row:modal.row}):undefined}/>}
    {voidRow && <TransferCancellationModal key={voidRow.database_id} row={voidRow} onClose={()=>setVoidRow(null)} onSaved={transferConfirmed}/>} </section>
  );
}

function DollarPurchasesScreen({ currentUser }: { currentUser: AuthUser }) {
  const [currencyFilter,setCurrencyFilter]=useState<CurrencySelection>(null);
  const [rows, setRows] = useState<DollarPurchaseApiRow[]>([]);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>(emptyPeriodFilter);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [error, setError] = useState('');
  const isBoss = currentUser.roleCode === 'JEFA';

  // Recarga el reporte cuando otra pantalla modifica transacciones o arqueos.
  async function reload() {
    setRows(await apiRequest<DollarPurchaseApiRow[]>('/dollar-purchases'));
  }

  useEffect(() => {
    void reload().catch((loadError) => setError(loadError instanceof Error ? loadError.message : 'No fue posible cargar las compras de dolares.'));
  }, []);
  useOperationalRefresh(reload);

  const filtered = useMemo(() => {
    const search = normalizeLookupValue(query);
    const columnValue = (row: DollarPurchaseApiRow, key: string) => {
      if (key === 'fecha') return row.fecha_transaccion;
      if (key === 'monto') return `${row.monto_comprado_usd} ${formatCashCountMoney(Number(row.monto_comprado_usd), 'USD')}`;
      if (key === 'diferencia') return `${row.diferencia_nio} ${row.tasa_venta_usada} ${row.tasa_compra_usada}`;
      if (key === 'operador') return `${row.cajero} ${row.sucursal}`;
      return String(row[key as keyof DollarPurchaseApiRow] ?? '');
    };
    return rows
      .filter((row) => {
        const matchesSearch = !search || normalizeLookupValue([
          row.id, row.cajero, row.sucursal, row.monto_comprado_usd, row.diferencia_nio,
        ].join(' ')).includes(search);
        const matchesColumns = Object.entries(filters).every(([key, value]) =>
          !value || normalizeLookupValue(columnValue(row, key)).includes(normalizeLookupValue(value)),
        );
        return matchesSearch && matchesColumns && (!isBoss || matchesPeriodFilter(row.fecha_transaccion, periodFilter, true));
      })
      .sort((first, second) => {
        const comparison = new Date(first.fecha_transaccion).getTime() - new Date(second.fecha_transaccion).getTime();
        return sortDirection === 'asc' ? comparison : -comparison;
      });
  }, [filters, isBoss, periodFilter, query, rows, sortDirection]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const totals = useMemo(() => filtered.reduce((result, row) => ({
    usd: result.usd + Number(row.monto_comprado_usd),
    nio: result.nio + Number(row.diferencia_nio),
  }), { usd: 0, nio: 0 }), [filtered]);

  useEffect(() => setPage(1), [filters, pageSize, periodFilter, query]);
  useEffect(() => setPage((current) => Math.min(current, totalPages)), [totalPages]);

  return <section className="screen-stack" data-money-filter={currencyFilter||'ALL'}><article className="panel">
    <div className="panel__header table-panel-header"><div><p>{isBoss ? 'Dolares financiados con cordobas dentro de transacciones individuales o multiples' : 'Dolares comprados durante tu turno activo'}</p><h2>Compras de dolares registradas</h2></div><CurrencyFilter value={currencyFilter} onChange={setCurrencyFilter}/></div>
    <div className="table-consolidation dollar-purchase-summary" aria-label="Consolidado de compras de dolares">
      <section data-money-currency="USD" className="table-consolidation__group table-consolidation__group--digital"><header><Coins size={18}/><div><strong>Dolares comprados</strong><span>{filtered.length} transacciones</span></div></header><div className="table-consolidation__totals"><strong>{formatCashCountMoney(totals.usd, 'USD')}</strong></div></section>
      <section className="table-consolidation__group table-consolidation__group--income"><header><Scale size={18}/><div><strong>Diferencia acumulada</strong><span>Diferencial compra / venta</span></div></header><div className="table-consolidation__totals"><strong data-money-currency="NIO">{formatCashCountMoney(totals.nio, 'NIO')}</strong><strong data-money-currency="USD">{formatCashCountMoney(totals.nio / 36.4, 'USD')}</strong></div></section>
    </div>
    {isBoss && <PeriodFilterControl value={periodFilter} onChange={setPeriodFilter} includeDates />}
    <div className="table-toolbar"><label className="search-box"><Search size={17}/><input name="dollar-purchase-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={isBoss ? 'Buscar por ID, cajero o sucursal' : 'Buscar por ID o monto'}/></label></div>
    {error && <p className="transaction-save-error" role="alert">{error}</p>}
    <div className="table-wrap"><table className="dollar-purchase-table"><thead><tr>
      <th className="number-column"><div className="th-stack"><span>N°</span></div></th>
      <th><div className="th-stack"><span>ID</span><input name="dollar-purchase-filter-id" value={filters.id ?? ''} onChange={(event)=>setFilters((current)=>({...current,id:event.target.value}))} placeholder="Filtrar"/></div></th>
      <th><div className="th-stack"><button type="button" className="th-sort-button" onClick={() => setSortDirection((current) => current === 'desc' ? 'asc' : 'desc')}>FECHA Y HORA{sortDirection === 'desc' ? <ArrowUpZA size={14}/> : <ArrowDownAZ size={14}/>}</button><input name="dollar-purchase-filter-fecha" value={filters.fecha ?? ''} onChange={(event)=>setFilters((current)=>({...current,fecha:event.target.value}))} placeholder="Filtrar"/></div></th>
      <th data-money-currency="USD"><div className="th-stack"><span>MONTO</span><input name="dollar-purchase-filter-monto" value={filters.monto ?? ''} onChange={(event)=>setFilters((current)=>({...current,monto:event.target.value}))} placeholder="Filtrar"/></div></th>
      <th data-money-currency="NIO"><div className="th-stack"><span>DIFERENCIA</span><input name="dollar-purchase-filter-diferencia" value={filters.diferencia ?? ''} onChange={(event)=>setFilters((current)=>({...current,diferencia:event.target.value}))} placeholder="Filtrar"/></div></th>
      {isBoss && <th><div className="th-stack"><span>CAJERO / SUCURSAL</span><input name="dollar-purchase-filter-operador" value={filters.operador ?? ''} onChange={(event)=>setFilters((current)=>({...current,operador:event.target.value}))} placeholder="Filtrar"/></div></th>}
    </tr></thead><tbody>
      {pageRows.map((row, index) => <tr key={row.database_id}>
        <td className="number-column">{filtered.length - ((page - 1) * pageSize + index)}</td>
        <td><strong>{row.id}</strong></td>
        <td className="multi-line-cell">{formatTransferDate(row.fecha_transaccion)}</td>
        <td data-money-currency="USD"><span className="transaction-amount transaction-amount--in">{formatCashCountMoney(Number(row.monto_comprado_usd), 'USD')}</span></td>
        <td data-money-currency="NIO"><strong>{formatCashCountMoney(Number(row.diferencia_nio), 'NIO')}</strong></td>
        {isBoss && <td className="multi-line-cell transaction-operator-cell"><strong>{row.cajero}</strong><small>{row.sucursal}</small></td>}
      </tr>)}
      {!pageRows.length && <tr><td colSpan={isBoss ? 6 : 5} className="empty-table-cell">No hay compras de dolares para mostrar.</td></tr>}
    </tbody></table></div>
    <div className="pagination-bar"><span>Mostrando {pageRows.length} de {filtered.length} registros</span><div className="action-row">
      <label className="page-size-control page-size-control--pagination">Registros<select name="dollar-purchase-page-size" value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>{[10,20,30,50,100].map((size)=><option key={size} value={size}>{size}</option>)}</select></label>
      <button type="button" className="icon-button" disabled={page===1} onClick={()=>setPage(1)}><ChevronsLeft size={17}/></button><button type="button" className="icon-button" disabled={page===1} onClick={()=>setPage((current)=>Math.max(1,current-1))}><ChevronLeft size={17}/></button><span>Pagina {page} de {totalPages}</span><button type="button" className="icon-button" disabled={page===totalPages} onClick={()=>setPage((current)=>Math.min(totalPages,current+1))}><ChevronRight size={17}/></button><button type="button" className="icon-button" disabled={page===totalPages} onClick={()=>setPage(totalPages)}><ChevronsRight size={17}/></button>
    </div></div>
  </article></section>;
}

function getTransferColumnValue(row: TransferApiRow, key: string) {
  if (key === 'fecha') {
    const date = new Date(row.fecha_transferencia);
    return Number.isNaN(date.getTime()) ? row.fecha_transferencia : `${date.toLocaleDateString('es-NI')} ${date.toLocaleTimeString('es-NI', { hour: '2-digit', minute: '2-digit', hour12: false })}`;
  }
  if (key === 'tipo') return `${row.tipo === 'EFECTIVO' ? 'Efectivo' : 'Digital'} ${row.direccion === 'ENTRA' ? 'Ingreso' : 'Egreso'} ${row.entidad ?? ''} ${row.cuenta ?? ''} ${row.cajero} ${row.sucursal}`;
  if (key === 'banco') return `${row.entidad ?? ''} ${row.cuenta ?? ''}`;
  if (key === 'operador') return `${row.cajero} ${row.sucursal}`;
  if (key === 'monto') return `${row.moneda} ${row.monto} ${formatCashCountMoney(Number(row.monto), row.moneda)}`;
  return String(row[key as keyof TransferApiRow] ?? '');
}

function formatTransferDate(value: string) {
  const localizedMatch = value.match(/^(\d{2})\/(\d{2})\/(\d{4})[ T](\d{1,2}):(\d{2})(?:\s*(am|pm))?$/i);
  const localizedHour = localizedMatch
    ? localizedMatch[6]
      ? (Number(localizedMatch[4]) % 12) + (localizedMatch[6].toLowerCase() === 'pm' ? 12 : 0)
      : Number(localizedMatch[4])
    : 0;
  const date = localizedMatch
    ? new Date(Number(localizedMatch[3]), Number(localizedMatch[2]) - 1, Number(localizedMatch[1]), localizedHour, Number(localizedMatch[5]))
    : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const hour = date.getHours();
  const displayHour = hour % 12 || 12;
  const period = hour < 12 ? 'am' : 'pm';
  return <><span>{new Intl.DateTimeFormat('es-NI',{day:'2-digit',month:'2-digit',year:'numeric'}).format(date)}</span><small>{String(displayHour).padStart(2, '0')}:{String(date.getMinutes()).padStart(2, '0')} {period}</small></>;
}

function useTransferConfirmation(onClose:()=>void) {
  const pending=useRef<{token:string;path:string;body:string} | null>(null);
  const [uncertain,setUncertain]=useState(false);
  async function send(path:string,method:string,payload:object,id?:string,voiding=false) {
    const token=window.sessionStorage.getItem(authTokenStorageKey);
    if(!token)throw new Error('Inicie sesión para guardar.');
    const previous=pending.current;
    if(previous && (previous.token!==token || previous.path!==path))
      throw new Error('La sesión o el registro cambió. Revise la transferencia antes de volver a operar.');
    const attempt=previous??{token,path,body:JSON.stringify(payload)};
    pending.current=attempt;
    try {
      const result=await apiRequest<{database_id?:string;ok?:boolean}>(path,{method,body:attempt.body});
      if(voiding ? result?.ok!==true : !result?.database_id || (id && result.database_id!==id))
        throw new Error('Respuesta incompleta.');
      pending.current=null;
      setUncertain(false);
    } catch(error) {
      if(!previous && error instanceof ApiRequestError && [400,401,403,404,409,413,422,429].includes(error.status??0)){
        pending.current=null;
        throw error;
      }
      setUncertain(true);
      const detail=error instanceof ApiRequestError ? error.message : 'Sin confirmación de la transferencia (RED-CON-002).';
      throw new Error(detail+' Revise el registro o reintente con los mismos datos.');
    }
  }
  async function close(){
    if(pending.current && !await requestSystemConfirm('Al cerrar perderá la referencia para reintentar. Revise las transferencias antes de registrar otra vez.',{title:'Transferencia sin confirmar',confirmLabel:'Cerrar y revisar'}))return;
    onClose();
  }
  return {send,uncertain,close};
}

function TransferCancellationModal({row,onClose,onSaved}:{row:TransferApiRow;onClose:()=>void;onSaved:()=>Promise<void>}) {
  const confirmation=useTransferConfirmation(onClose);
  const [requestId]=useState(createFinancialRequestId);
  const [reason,setReason]=useState('');
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const submitting=useRef(false);
  async function submit(event:FormEvent){
    event.preventDefault();if(submitting.current)return;
    submitting.current=true;setSaving(true);setError('');
    try{
      await confirmation.send(`/transfers/${row.database_id}/void`,'POST',{requestId,reason:reason.trim(),expectedVersion:requireEditVersion(row.edit_version)},row.database_id,true);
      await onSaved();
    }catch(cause){setError(cause instanceof Error?cause.message:'No fue posible anular la transferencia.');}
    finally{submitting.current=false;setSaving(false);}
  }
  return <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Anular transferencia"><form className="modal-panel transfer-cancellation-modal" onSubmit={submit}>
    <div className="modal-header"><div><p>{row.id} · {row.cajero}</p><h2>Anular transferencia</h2></div><strong className="modal-context-amount">{formatCashCountMoney(Number(row.monto),row.moneda)}</strong><button className="icon-button close-button" type="button" aria-label="Cerrar" disabled={saving} onClick={()=>void confirmation.close()}><X size={18}/></button></div>
    <div className="transfer-form-grid"><div className="form-field transfer-form-description"><label htmlFor="transfer-cancellation-reason">Motivo de anulacion</label><textarea id="transfer-cancellation-reason" value={reason} onChange={event=>setReason(event.target.value)} required minLength={3} maxLength={500} disabled={saving||confirmation.uncertain}/></div></div>
    {error&&<p className="login-error" role="alert">{error}</p>}
    <div className="modal-actions"><button className="secondary-button" type="button" disabled={saving} onClick={()=>void confirmation.close()}><X size={17}/>Cancelar</button><button className="secondary-button danger-button" type="submit" disabled={saving||reason.trim().length<3}><Ban size={17}/>{saving?'Anulando...':'Anular transferencia'}</button></div>
  </form></div>;
}

function TransferModal({ mode, row, context, isBoss, onClose, onSaved, onEdit }: { mode: ModalMode; row?: TransferApiRow; context: TransferContext; isBoss:boolean; onClose:()=>void; onSaved:()=>Promise<void>; onEdit?:()=>void }) {
  const confirmation=useTransferConfirmation(onClose);
  const [requestId,setRequestId]=useState(createFinancialRequestId);
  const enabled=persistentBatches&&(mode==='create'||mode==='edit');
  const editBaseline=useRef('');
  async function transferCommand<T>(command:object){
    return apiRequest<T>(row?'/transfers/edit-draft':'/transfers/draft',{method:'POST',body:JSON.stringify(row?
      {id:row.database_id,version:requireEditVersion(row.edit_version),command}:command)});
  }
  const writer=useRef<DraftWriter|null>(null);
  const [status,setStatus]=useState('');
  const [ready,setReady]=useState(!enabled);
  type TransferDraft={type:'EFECTIVO'|'DIGITAL';direction:'INGRESO'|'EGRESO';currency:CashCurrency;accountId:string;amount:string;description:string;piles:Record<string,CashPileDraft>};
  type Remote={status:'review'|'empty';requestId:string;revision:string;draft:TransferDraft};
  const [offer,setOffer]=useState<Remote>();
  const submitting=useRef(false);
  const [saving,setSaving]=useState(false);
  const readOnly = !ready||mode === 'view'||saving||confirmation.uncertain;
  const [shiftId,setShiftId]=useState(row?.id_turno ?? context.shifts[0]?.id ?? '');
  const [type,setType]=useState<'EFECTIVO'|'DIGITAL'>(row?.tipo === 'CUENTA_BANCARIA' ? 'DIGITAL' : 'EFECTIVO');
  const [direction,setDirection]=useState<'INGRESO'|'EGRESO'>(row ? (row.direccion === 'ENTRA' ? 'INGRESO' : 'EGRESO') : 'INGRESO');
  const [currency,setCurrency]=useState<CashCurrency>(row?.moneda ?? 'NIO');
  const [accountId,setAccountId]=useState(row?.id_cuenta ?? '');
  const [amount,setAmount]=useState(row?.monto ?? '');
  const [description,setDescription]=useState(row?.descripcion ?? '');
  const [piles,setPiles]=useState<Record<string,CashPileDraft>>(()=>{
    const next:Record<string,CashPileDraft>={}; for(const line of row?.cashLines ?? []) { const d=cashDenominations[row?.moneda ?? 'NIO'].find((item)=>item.value===Number(line.denomination)); if(d) next[d.id]={groups:String(line.piles25||''),loose:String(line.loose||'')}; } return next;
  });
  const [error,setError]=useState('');
  const [availableCashCounts,setAvailableCashCounts]=useState<Partial<Record<CashCurrency,ShiftCashCount>>>();
  const selectedShift=context.shifts.find((item)=>item.id===shiftId);
  const accounts=context.accounts.filter((item)=>item.currency===currency && (!item.branch_id || item.branch_id===selectedShift?.branch_id));
  const cashTotal=calculateCashPileTotal(cashDenominations[currency],piles);
  useEffect(()=>{if(type==='EFECTIVO')setAmount(String(cashTotal));},[cashTotal,type]);
  useEffect(()=>{if(!isBoss){setType('EFECTIVO');setDirection('EGRESO');}},[isBoss]);
  useEffect(()=>{
    if(isBoss)return;
    void apiRequest<ShiftDetail|null>('/shifts/current')
      .then((shift)=>setAvailableCashCounts(shift?.cashCounts.ACTUAL))
      .catch(()=>setAvailableCashCounts(undefined));
  },[isBoss]);
  function activateDraft(remote:Remote){
    const id=remote.status==='review'?remote.requestId:createFinancialRequestId();
    const token=sessionStorage.getItem(authTokenStorageKey);
    setRequestId(id);
    writer.current=new DraftWriter(remote.revision??null,async(action,revision,draft)=>{
      if(!token||token!==sessionStorage.getItem(authTokenStorageKey))throw Error();
      return transferCommand({action,input:{shiftId,requestId:id,revision,draft}});
    },setStatus);
    const data=remote.draft;
    if(data){
      setType(data.type);setDirection(data.direction);setCurrency(data.currency);
      setAccountId(data.accountId);setAmount(data.amount);setDescription(data.description);setPiles(data.piles);
      writer.current.seed(data);
    }
    setOffer(undefined);setReady(true);
  }
  useEffect(()=>{
    if(!enabled||!shiftId)return;
    let active=true;
    const token=sessionStorage.getItem(authTokenStorageKey);
    void transferCommand<Remote>({action:'load',shiftId}).then(remote=>{
      if(!active||token!==sessionStorage.getItem(authTokenStorageKey))return;
      if(remote.status==='review')setOffer(remote);
      else if(remote.status==='empty')activateDraft(remote);
      else throw Error();
    }).catch(()=>{if(active)setError('No se pudo consultar el borrador. Cierre y vuelva a intentar.');});
    return ()=>{active=false;writer.current?.stop();writer.current=null;};
  },[enabled,shiftId]);
  useEffect(()=>{
    if(ready&&row&&!status){
      const json=JSON.stringify({type,direction,currency,accountId,amount,description,piles});
      editBaseline.current ||= json;
      if(editBaseline.current===json)return;
    }
    if(ready&&writer.current&&(row||status||description||accountId||Number(amount)||Object.keys(piles).length||currency!=='NIO'||type==='DIGITAL'||direction!==(isBoss?'INGRESO':'EGRESO')))
      writer.current.change({type,direction,currency,accountId,amount,description,piles});
  },[ready,row,status,description,accountId,amount,piles,currency,type,direction,isBoss]);
  async function switchShift(next:string){
    if(!enabled){setShiftId(next);return;}
    setSaving(true);
    try{
      if(status)await writer.current?.flush();
      setReady(false);setOffer(undefined);setStatus('');setError('');
      setAmount('');setType('EFECTIVO');setDirection('INGRESO');setCurrency('NIO');
      setAccountId('');setDescription('');setPiles({});setShiftId(next);
    }catch{setError('No se confirmó el borrador del turno actual.');}
    finally{setSaving(false);}
  }
  async function closeDraft(){
    if(!writer.current||!status||confirmation.uncertain)return confirmation.close();
    if(!await requestSystemConfirm('¿Descartar el borrador de esta transferencia?',{title:'Descartar borrador',confirmLabel:'Descartar'}))return;
    setSaving(true);
    try{await writer.current.discard();onClose();}
    catch{setError('No se confirmó el descarte. Revise el borrador al volver a entrar.');
      if(await requestSystemConfirm('Podría conservarse otra versión en el servidor. ¿Cerrar sin confirmar el descarte?',{confirmLabel:'Cerrar'}))onClose();}
    finally{setSaving(false);}
  }
  function updatePile(id:string,field:'groups'|'loose',value:string){if(readOnly)return;setPiles((current)=>({...current,[id]:{...current[id],[field]:value.replace(/\D/g,'')}}));}
  function handleAmountKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if(readOnly)return;
    const nextValue = getAccountingMoneyKeyValue(event, amount);
    if (nextValue === undefined) return;
    event.preventDefault();
    if (nextValue !== null) {
      setAmount(nextValue);
      queueAccountingMoneyCaret(event, nextValue);
    }
  }
  async function save(event:FormEvent){
    event.preventDefault();if(!ready||submitting.current)return;submitting.current=true;setSaving(true);setError('');
    try{
      if(!confirmation.uncertain){
        if(type==='DIGITAL'&&!accounts.some(account=>account.id===accountId))throw Error('Seleccione una cuenta vigente.');
        await writer.current?.flush();
      }
      const payload={requestId,expectedVersion:row?requireEditVersion(row.edit_version):undefined,shiftId,type,direction,currency,accountId:type==='DIGITAL'?accountId:null,
        amount:type==='EFECTIVO'?cashTotal:parseMoneyValue(amount),description,
        cashLines:type==='EFECTIVO'?cashDenominations[currency].map(item=>({denomination:item.value,piles25:Number(piles[item.id]?.groups)||0,loose:Number(piles[item.id]?.loose)||0})):[]};
      await confirmation.send(row?`/transfers/${row.database_id}`:'/transfers',row?'PUT':'POST',payload,row?.database_id);
      writer.current?.stop();await onSaved();
    }catch(saveError){setError(saveError instanceof Error?saveError.message:'No fue posible guardar.');}
    finally{submitting.current=false;setSaving(false);}
  }
  return <div className="modal-backdrop"><form className="modal-panel transfer-modal" onSubmit={save}><div className="modal-header"><div><p>{row?.id||'Nuevo registro'}</p><h2>{mode==='view'?'Detalle de transferencia':mode==='edit'?'Editar transferencia':'Registro de transferencia'}</h2></div><strong className="modal-context-amount">{formatCashCountMoney(type==='EFECTIVO'?cashTotal:parseMoneyValue(amount),currency)}</strong><button type="button" className="icon-button icon-button--danger" disabled={saving} onClick={()=>void closeDraft()}><X size={19}/></button></div>
    <div className="transfer-form-grid"><label className="form-field">ID<input readOnly value={row?.id ?? 'Automatico'}/></label>{isBoss&&<label className="form-field transfer-form-shift">Turno<select disabled={saving||confirmation.uncertain||mode!=='create'} value={shiftId} onChange={(event)=>void switchShift(event.target.value)}>{context.shifts.map((shift)=><option key={shift.id} value={shift.id}>{shift.code} · {shift.cashier} · {shift.branch}</option>)}</select></label>}
      <fieldset className="transfer-segment"><legend>Tipo</legend><button type="button" disabled={readOnly||!isBoss} className={type==='EFECTIVO'?'active':''} onClick={()=>setType('EFECTIVO')}><Banknote size={16}/>Efectivo</button><button type="button" disabled={readOnly||!isBoss} className={type==='DIGITAL'?'active':''} onClick={()=>setType('DIGITAL')}><Landmark size={16}/>Digital</button></fieldset>
      <fieldset className="transfer-segment"><legend>Direccion</legend><button type="button" disabled={readOnly||!isBoss} className={direction==='INGRESO'?'active':''} onClick={()=>setDirection('INGRESO')}>Ingreso</button><button type="button" disabled={readOnly||!isBoss} className={direction==='EGRESO'?'active':''} onClick={()=>setDirection('EGRESO')}>Egreso</button></fieldset>
      <fieldset className="transfer-segment"><legend>Moneda</legend><button type="button" disabled={readOnly} className={currency==='NIO'?'active nio':''} onClick={()=>{setCurrency('NIO');setPiles({});setAccountId('')}}>C$</button><button type="button" disabled={readOnly} className={currency==='USD'?'active usd':''} onClick={()=>{setCurrency('USD');setPiles({});setAccountId('')}}>$</button></fieldset>
      {type==='DIGITAL'&&<label className="form-field transfer-form-account">Cuenta<select disabled={readOnly} required value={accountId} onChange={(event)=>setAccountId(event.target.value)}><option value="">Seleccione una cuenta</option>{accounts.map((account)=><option key={account.id} value={account.id}>{account.alias}</option>)}</select></label>}
      <label className="form-field">Monto<input readOnly={readOnly||type==='EFECTIVO'} inputMode="decimal" value={formatAccountingMoneyInput(amount)} onChange={(event)=>setAmount(normalizeSignedAccountingMoneyRaw(event.target.value))} onKeyDown={handleAmountKeyDown} onFocus={(event)=>placeAccountingMoneyCaretBeforeDecimals(event.currentTarget)} onClick={(event)=>placeAccountingMoneyCaretBeforeDecimals(event.currentTarget)}/></label>
      <label className="form-field transfer-form-description">Descripcion<input readOnly={readOnly} value={description} onChange={(event)=>setDescription(event.target.value)}/></label>
    </div>
    {type==='EFECTIVO'&&<div className="transfer-cash"><TransactionCashCountTable currency={currency} denominations={cashDenominations[currency]} focusScope="transfer-cash" pileDrafts={piles} availablePileDrafts={!isBoss&&direction==='EGRESO'?cashDraftFromShiftCounts(availableCashCounts):undefined} conversionRate={parseExchangeRate(readExchangeRate().buy)} readOnly={readOnly} showConvertedTotal={false} onPileFieldChange={updatePile}/></div>}
    {offer&&<div role="status">Hay una transferencia pendiente de revisión en este turno. Verifique los datos antes de guardar. <button type="button" className="secondary-button" onClick={()=>activateDraft(offer)}>Recuperar</button></div>}
    {status&&<small role="status">{status}</small>}
    {error&&<p className="login-error" role="alert">{error}</p>}<div className="modal-actions"><button type="button" className="secondary-button danger-button" disabled={saving} onClick={()=>void closeDraft()}><X size={17}/>Cancelar</button>{onEdit&&<button type="button" className="secondary-button" onClick={onEdit}><Edit3 size={17}/>Editar</button>}{mode!=='view'&&<button type="submit" className="primary-button" disabled={!ready||saving||!shiftId||!parseMoneyValue(amount)}><Save size={17}/>{saving?'Guardando...':'Guardar'}</button>}</div>
  </form></div>;
}

function directorySearchText(row: DirectoryEntry) {
  return normalizeLookupValue([
    row.id,
    row.name,
    row.observations,
    ...row.identifiers.flatMap((item) => [item.institution, item.type, item.number, item.currency ?? '']),
    ...row.identities.flatMap((item) => [item.number, item.holder]),
    ...row.references,
  ].join(' '));
}

function DirectoryScreen({ currentUser }: { currentUser: AuthUser }) {
  const canManage = ['JEFA', 'CAJERO'].includes(currentUser.roleCode);
  const [rows, setRows] = useState<DirectoryEntry[]>([]);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [showInactive, setShowInactive] = useState(false);
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState('');
  const [sortKey, setSortKey] = useState<'id'|'name'|'type'|'number'|'currency'|'identity'|'reference'>('id');
  const [sortDirection, setSortDirection] = useState<'asc'|'desc'>('desc');
  const [modal, setModal] = useState<{ mode: ModalMode; row?: DirectoryEntry } | null>(null);
  const annulIntents = useRef(new Map<string, DirectoryWriteIntent>());
  const annulBusy = useRef(false);
  const [error, setError] = useState('');

  async function reload() {
    setRows(await apiRequest<DirectoryEntry[]>('/directory'));
  }

  useEffect(() => { void reload().catch((loadError) => setError(loadError instanceof Error ? loadError.message : 'No fue posible cargar el directorio.')); }, [currentUser.id]);
  useOperationalRefresh(reload, !modal, 5000);

  const processed = useMemo(() => {
    const general = normalizeLookupValue(query);
    const valueFor = (row: DirectoryEntry, key: string) => {
      if (key === 'type') return row.identifiers.map((item) => `${item.institution} ${item.type}`).join(' ');
      if (key === 'number') return row.identifiers.map((item) => item.number).join(' ');
      if (key === 'currency') return row.identifiers.map((item) => item.currency ?? '').join(' ');
      if (key === 'identity') return row.identities.map((item) => `${item.number} ${item.holder}`).join(' ');
      if (key === 'reference') return row.references.join(' ');
      return String(row[key as keyof DirectoryEntry] ?? '');
    };
    const filtered = rows
      .filter((row) => showInactive || row.status === 'ACTIVO')
      .filter((row) => !general || directorySearchText(row).includes(general))
      .filter((row) => Object.entries(filters).every(([key, filter]) => !filter || normalizeLookupValue(valueFor(row, key)).includes(normalizeLookupValue(filter))));
    return filtered.sort((first, second) => {
      const firstValue = sortKey === 'id' ? Number(first.id.replace(/\D/g, '')) : normalizeLookupValue(valueFor(first, sortKey));
      const secondValue = sortKey === 'id' ? Number(second.id.replace(/\D/g, '')) : normalizeLookupValue(valueFor(second, sortKey));
      const comparison = typeof firstValue === 'number' && typeof secondValue === 'number'
        ? firstValue - secondValue
        : String(firstValue).localeCompare(String(secondValue), 'es', { numeric: true });
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [filters, query, rows, showInactive, sortDirection, sortKey]);
  const totalPages = Math.max(1, Math.ceil(processed.length / pageSize));
  const pageRows = processed.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => setPage(1), [filters, pageSize, query, showInactive]);
  useEffect(() => { if (page > totalPages) setPage(totalPages); }, [page, totalPages]);

  function header(key: typeof sortKey, label: string) {
    return <th className={filters[key] || sortKey === key ? 'table-header--modified' : undefined}><div className="th-stack"><button type="button" className="th-sort-button" onClick={() => { if (sortKey === key) setSortDirection((current) => current === 'desc' ? 'asc' : 'desc'); else { setSortKey(key); setSortDirection('desc'); } }}>{label}{sortKey === key ? (sortDirection === 'desc' ? <ArrowUpZA size={14}/> : <ArrowDownAZ size={14}/>) : <ArrowUpDown size={14}/>}</button><input name={`directory-filter-${key}`} value={filters[key] ?? ''} onChange={(event) => setFilters((current) => ({ ...current, [key]: event.target.value }))} placeholder="Filtrar" /></div></th>;
  }

  async function annul(row: DirectoryEntry) {
    if (annulBusy.current) return;
    annulBusy.current = true;
    const intent = annulIntents.current.get(row.database_id) ?? new DirectoryWriteIntent(createFinancialRequestId);
    annulIntents.current.set(row.database_id, intent);
    try {
      if (!await requestSystemConfirm(`El destinatario "${row.name}" se conservara en el sistema con estado inactivo.`, { title:'Anular destinatario', confirmLabel:'Anular', tone:'danger' })) return;
      setError('');
      const body=intent.prepare({name:row.name,status:'INACTIVO',observations:row.observations,identifiers:row.identifiers,identities:row.identities,references:row.references,expectedVersion:row.edit_version},window.sessionStorage.getItem(authTokenStorageKey)??'');
      const saved=await apiRequest<DirectoryEntry>(`/directory/${row.database_id}`, { method:'PUT', body });
      if(saved?.database_id!==row.database_id)throw new Error('No se pudo confirmar la respuesta del guardado. Reintente la misma anulacion.');
      intent.complete();annulIntents.current.delete(row.database_id);
      await reload();
      announceOperationalDataChange();
    } catch (annulError) {
      intent.rejected(annulError instanceof ApiRequestError ? annulError.status : undefined);
      setError(annulError instanceof Error ? annulError.message : 'No fue posible anular el registro.');
    } finally { annulBusy.current=false; }
  }

  async function openDetail(row: DirectoryEntry, mode: ModalMode) {
    try { setModal({ mode, row: await apiRequest<DirectoryEntry>(`/directory/${row.database_id}`) }); }
    catch (detailError) { setError(detailError instanceof Error ? detailError.message : 'No fue posible abrir el registro.'); }
  }

  return <section className="screen-stack"><article className="panel">
    <div className="panel__header table-panel-header"><div><p>Cuentas, contratos, cedulas y referencias frecuentes</p><h2>Directorio</h2></div>{canManage && <button type="button" className="primary-button" onClick={() => setModal({ mode: 'create' })}><Plus size={17}/>Agregar</button>}</div>
    <div className="table-toolbar"><label className="search-box"><Search size={17}/><input name="directory-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar nombre, numero, cedula o referencia"/></label><div className="table-toolbar-controls"><label className="switch-control switch-control--small"><input name="directory-show-inactive" type="checkbox" checked={showInactive} onChange={(event) => setShowInactive(event.target.checked)}/><span/>Mostrar inactivos</label></div></div>
    {error && <p className="transaction-save-error" role="alert">{error}</p>}
    <div className="table-wrap"><table className="directory-table"><thead><tr><th className="number-column"><div className="th-stack"><span>N°</span></div></th>{header('id','ID')}{header('name','NOMBRE')}{header('type','TIPO')}{header('number','NUMERO')}{header('currency','MONEDA')}{header('identity','CEDULA')}{header('reference','REFERENCIA')}<th><div className="th-stack"><span>ACCIONES</span></div></th></tr></thead><tbody>
      {pageRows.map((row,index)=><tr key={row.database_id} className={`${row.status === 'INACTIVO' ? 'inactive-row' : ''} ${selected === row.database_id ? 'selected-row' : ''}`} onClick={()=>setSelected(row.database_id)} onDoubleClick={()=>void openDetail(row,'view')} {...touchRowDetail(()=>void openDetail(row,'view'))}>
        <td>{processed.length - ((page-1)*pageSize+index)}</td><td>{row.id}</td><td><strong>{row.name}</strong>{row.observations && <small>{row.observations}</small>}</td>
        <td className="directory-identifiers-cell" colSpan={3}><div className="directory-identifier-list">{row.identifiers.length ? row.identifiers.map((item,index)=><div className="directory-identifier-row" key={`${item.type}-${item.number}-${index}`}><span>{item.institution ? `${item.institution} · ` : ''}{item.type}</span><span className="directory-number">{item.number}</span><span>{item.currency ?? '---'}</span></div>) : <span>---</span>}</div></td>
        <td className="directory-lines">{row.identities.length ? row.identities.map((item,index)=><span key={`${item.number}-${index}`}>{item.number}{item.holder ? <small>{item.holder}</small> : null}</span>) : '---'}</td>
        <td className="directory-lines">{row.references.length ? row.references.map((item,index)=><span key={`${item}-${index}`}>{item}</span>) : '---'}</td>
        <td>{canManage && <div className="directory-row-actions"><button type="button" className="icon-action" title="Editar" onClick={(event)=>{event.stopPropagation();void openDetail(row,'edit')}}><Edit3 size={16}/></button>{row.status === 'ACTIVO' && <button type="button" className="icon-action icon-action--danger" title="Anular" onClick={(event)=>{event.stopPropagation();void annul(row)}}><Ban size={16}/></button>}</div>}</td>
      </tr>)}
      {!pageRows.length && <tr><td colSpan={9} className="empty-table-cell">No hay registros que coincidan con la busqueda.</td></tr>}
    </tbody></table></div>
    <div className="pagination-bar"><span>Mostrando {pageRows.length} de {processed.length} registros</span><div className="action-row"><label className="page-size-control page-size-control--pagination">Registros<select name="directory-page-size" value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>{[10,20,30,50,100].map((size)=><option key={size}>{size}</option>)}</select></label><button type="button" className="icon-button" disabled={page===1} onClick={()=>setPage(1)}><ChevronsLeft size={17}/></button><button type="button" className="icon-button" disabled={page===1} onClick={()=>setPage((value)=>Math.max(1,value-1))}><ChevronLeft size={17}/></button><span>Pagina {page} de {totalPages}</span><button type="button" className="icon-button" disabled={page===totalPages} onClick={()=>setPage((value)=>Math.min(totalPages,value+1))}><ChevronRight size={17}/></button><button type="button" className="icon-button" disabled={page===totalPages} onClick={()=>setPage(totalPages)}><ChevronsRight size={17}/></button></div></div>
  </article>{modal && <DirectoryModal mode={modal.mode} row={modal.row} onClose={()=>setModal(null)} onEdit={modal.mode==='view'&&canManage?()=>setModal({...modal,mode:'edit'}):undefined} onSaved={async()=>{setModal(null);await reload();announceOperationalDataChange()}}/>}</section>;
}

function blankDirectoryIdentifier(): DirectoryIdentifier {
  return { institution: '', type: 'Cuenta bancaria', number: '', currency: null };
}

function moveDirectoryRow<T>(rows: T[], index: number, offset: number): T[] {
  const target = index + offset;
  if (target < 0 || target >= rows.length) return rows;
  const result = [...rows];
  [result[index], result[target]] = [result[target], result[index]];
  return result;
}

function DirectoryOrderButtons({index, count, label, onMove}: {index:number; count:number; label:string; onMove:(offset:number)=>void}) {
  return <span className="directory-order-buttons">
    <button type="button" className="icon-button" title={`Subir ${label}`} aria-label={`Subir ${label}`} disabled={index===0} onClick={()=>onMove(-1)}><ArrowUp size={14}/></button>
    <button type="button" className="icon-button" title={`Bajar ${label}`} aria-label={`Bajar ${label}`} disabled={index===count-1} onClick={()=>onMove(1)}><ArrowDown size={14}/></button>
  </span>;
}

function DirectoryModal({ mode, row, onClose, onEdit, onSaved }: { mode: ModalMode; row?: DirectoryEntry; onClose:()=>void; onEdit?:()=>void; onSaved:()=>Promise<void> }) {
  const readOnly = mode === 'view';
  const [name,setName]=useState(row?.name ?? '');
  const [status,setStatus]=useState<'ACTIVO'|'INACTIVO'>(row?.status ?? 'ACTIVO');
  const [observations,setObservations]=useState(row?.observations ?? '');
  const [identifiers,setIdentifiers]=useState<DirectoryIdentifier[]>(row?.identifiers.length ? row.identifiers : [blankDirectoryIdentifier()]);
  const [identities,setIdentities]=useState<DirectoryIdentity[]>(row?.identities ?? []);
  const [references,setReferences]=useState<string[]>(row?.references ?? []);
  const [saving,setSaving]=useState(false); const [error,setError]=useState('');
  const [uncertain,setUncertain]=useState(false);
  const [intent]=useState(()=>new DirectoryWriteIntent(createFinancialRequestId));
  const busy=useRef(false);
  const modalRef=useAutoFocusFirstField<HTMLFormElement>();

  function updateIdentifier(index:number, patch:Partial<DirectoryIdentifier>){setIdentifiers((current)=>current.map((item,itemIndex)=>itemIndex===index?{...item,...patch}:item));}
  function normalizeIdentityInput(value:string){const compact=value.replace(/[^0-9A-Za-z]/g,'').toUpperCase().slice(0,14);return [compact.slice(0,3),compact.slice(3,9),compact.slice(9)].filter(Boolean).join('-');}
  async function close() {
    if (busy.current) return;
    if (intent.unresolved && !await requestSystemConfirm('El resultado del guardado no esta confirmado. Si cierra, revise el directorio antes de registrar nuevamente. Puede quedarse y reintentar el mismo guardado sin duplicarlo.',{title:'Guardado sin confirmar',confirmLabel:'Cerrar y revisar'})) return;
    onClose();
  }

  async function save(event:FormEvent) {
    event.preventDefault();if(readOnly||busy.current)return;
    busy.current=true;setSaving(true);setError('');
    try {
      const payload={name:name.toUpperCase(),status,observations:observations.toUpperCase(),identifiers:identifiers.filter(item=>item.number.trim()&&item.type.trim()).map(item=>({...item,institution:item.institution.toUpperCase(),type:item.type.toUpperCase(),number:item.number.toUpperCase()})),identities:identities.filter(item=>item.number.trim()).map(item=>({...item,number:item.number.toUpperCase(),holder:item.holder.toUpperCase()})),references:references.filter(item=>item.trim()).map(item=>item.toUpperCase()),...(row?{expectedVersion:row.edit_version}:{})};
      const body=intent.prepare(payload,window.sessionStorage.getItem(authTokenStorageKey)??'');
      const saved=await apiRequest<DirectoryEntry>(row?`/directory/${row.database_id}`:'/directory',{method:row?'PUT':'POST',body});
      if(!saved?.database_id || (row && saved.database_id!==row.database_id))throw new Error('No se pudo confirmar la respuesta del guardado.');
      intent.complete();setUncertain(false);await onSaved();
    } catch(saveError) {
      intent.rejected(saveError instanceof ApiRequestError?saveError.status:undefined);
      setUncertain(intent.unresolved);
      setError(intent.unresolved?'No se pudo confirmar el guardado. Su borrador se conserva. Reintente para confirmar la misma solicitud sin crear un duplicado.':saveError instanceof Error?saveError.message:'No fue posible guardar el registro.');
    } finally {busy.current=false;setSaving(false);}
  }

  return <div className="modal-backdrop" role="dialog" aria-modal="true"><form className="modal-panel directory-modal" onSubmit={save} ref={modalRef}>
    <div className="modal-header"><div><p>{mode==='create'?'Nuevo registro':readOnly?'Vista de registro':'Editar registro'}</p><h2>Destinatario frecuente</h2></div><button type="button" disabled={saving} className="icon-button icon-button--danger" onClick={()=>void close()}><X size={18}/></button></div>
    <fieldset className="directory-write-fields" disabled={saving||uncertain} style={{border:0,padding:0,margin:0,minWidth:0}}>
    <div className="directory-main-fields"><label className="form-field directory-id">ID<input readOnly value={row?.id ?? 'Automatico'}/></label><label className="form-field">Nombre<input readOnly={readOnly} value={name} onChange={(event)=>setName(event.target.value.toUpperCase())} required/></label><label className="form-field directory-status">Estado<select disabled={readOnly} value={status} onChange={(event)=>setStatus(event.target.value as 'ACTIVO'|'INACTIVO')}><option value="ACTIVO">Activo</option><option value="INACTIVO">Inactivo</option></select></label></div>
    <section className="directory-editor-section"><div className="directory-editor-heading"><strong>Numeros y servicios</strong>{!readOnly&&<button type="button" className="icon-button" title="Agregar numero" onClick={()=>setIdentifiers((current)=>[...current,blankDirectoryIdentifier()])}><Plus size={16}/></button>}</div><div className="directory-identifier-grid directory-identifier-grid--header"><span>Institucion</span><span>Tipo</span><span>Numero</span><span>Moneda</span><span/></div>{identifiers.map((item,index)=><div className="directory-identifier-grid" key={index}><input readOnly={readOnly} value={item.institution} onChange={(event)=>updateIdentifier(index,{institution:event.target.value.toUpperCase()})} placeholder="BAC, Claro..."/><input readOnly={readOnly} value={item.type} onChange={(event)=>updateIdentifier(index,{type:event.target.value.toUpperCase()})} placeholder="Cuenta, contrato..."/><input readOnly={readOnly} value={item.number} onChange={(event)=>updateIdentifier(index,{number:event.target.value.toUpperCase()})} placeholder="Numero"/><select disabled={readOnly} value={item.currency ?? ''} onChange={(event)=>updateIdentifier(index,{currency:(event.target.value||null) as CashCurrency|null})}><option value="">---</option><option value="NIO">NIO</option><option value="USD">USD</option></select>{!readOnly&&<div className="directory-row-actions"><DirectoryOrderButtons index={index} count={identifiers.length} label={`numero ${index+1}`} onMove={(offset)=>setIdentifiers((current)=>moveDirectoryRow(current,index,offset))}/><button type="button" className="icon-button icon-button--danger" title="Quitar" onClick={()=>setIdentifiers((current)=>current.filter((_,itemIndex)=>itemIndex!==index))}><Trash2 size={15}/></button></div>}</div>)}</section>
    <div className="directory-secondary-grid"><section className="directory-editor-section"><div className="directory-editor-heading"><strong>Cedulas</strong>{!readOnly&&<button type="button" className="icon-button" onClick={()=>setIdentities((current)=>[...current,{number:'',holder:''}])}><Plus size={16}/></button>}</div>{identities.map((item,index)=><div className="directory-paired-row" key={index}><input readOnly={readOnly} value={item.number} onChange={(event)=>setIdentities((current)=>current.map((entry,itemIndex)=>itemIndex===index?{...entry,number:normalizeIdentityInput(event.target.value)}:entry))} placeholder="000-000000-0000A"/><input readOnly={readOnly} value={item.holder} onChange={(event)=>setIdentities((current)=>current.map((entry,itemIndex)=>itemIndex===index?{...entry,holder:event.target.value.toUpperCase()}:entry))} placeholder="Titular (opcional)"/>{!readOnly&&<div className="directory-row-actions"><DirectoryOrderButtons index={index} count={identities.length} label={`cedula ${index+1}`} onMove={(offset)=>setIdentities((current)=>moveDirectoryRow(current,index,offset))}/><button type="button" className="icon-button icon-button--danger" onClick={()=>setIdentities((current)=>current.filter((_,itemIndex)=>itemIndex!==index))}><Trash2 size={15}/></button></div>}</div>)}</section><section className="directory-editor-section"><div className="directory-editor-heading"><strong>Referencias</strong>{!readOnly&&<button type="button" className="icon-button" onClick={()=>setReferences((current)=>[...current,''])}><Plus size={16}/></button>}</div>{references.map((item,index)=><div className="directory-single-row" key={index}><input readOnly={readOnly} value={item} onChange={(event)=>setReferences((current)=>current.map((entry,itemIndex)=>itemIndex===index?event.target.value.toUpperCase():entry))} placeholder="Referencia"/>{!readOnly&&<button type="button" className="icon-button icon-button--danger" onClick={()=>setReferences((current)=>current.filter((_,itemIndex)=>itemIndex!==index))}><Trash2 size={15}/></button>}</div>)}</section></div>
    <label className="form-field">Observaciones<textarea readOnly={readOnly} value={observations} onChange={(event)=>setObservations(event.target.value.toUpperCase())} rows={2}/></label>
    {row?.sources.length ? <p className="directory-source-note">Origen: {row.sources.map((source)=>`${source.sheet}, fila ${source.row}`).join(' · ')}</p> : null}
    </fieldset>
    {error&&<p className="login-error" role="alert">{error}</p>}<div className="modal-actions"><button type="button" disabled={saving} className="secondary-button danger-button" onClick={()=>void close()}><X size={17}/>Cancelar</button>{onEdit&&<button type="button" className="secondary-button" onClick={onEdit}><Edit3 size={17}/>Editar</button>}{!readOnly&&<button type="submit" className="primary-button" disabled={saving||!name.trim()}><Save size={17}/>{saving?'Guardando...':uncertain?'Reintentar guardado':'Guardar'}</button>}</div>
  </form></div>;
}

function DirectoryLookup({ onClose }: { onClose:()=>void }) {
  const [rows,setRows]=useState<DirectoryEntry[]>([]); const [query,setQuery]=useState(''); const [error,setError]=useState('');
  const [position,setPosition]=useState({x:Math.max(16,window.innerWidth-760),y:120}); const drag=useRef<{x:number;y:number;left:number;top:number}|null>(null);
  useEffect(()=>{void apiRequest<DirectoryEntry[]>('/directory').then(setRows).catch((loadError)=>setError(loadError instanceof Error?loadError.message:'No fue posible cargar el directorio.'));},[]);
  const matches=useMemo(()=>{const term=normalizeLookupValue(query);return rows.filter((row)=>row.status==='ACTIVO'&&(!term||directorySearchText(row).includes(term))).slice(0,30);},[query,rows]);
  function startDrag(event:ReactPointerEvent<HTMLElement>){if((event.target as HTMLElement).closest('button,input'))return;drag.current={x:event.clientX,y:event.clientY,left:position.x,top:position.y};event.currentTarget.setPointerCapture(event.pointerId);}
  function moveDrag(event:ReactPointerEvent<HTMLElement>){if(!drag.current)return;setPosition({x:Math.max(8,Math.min(window.innerWidth-320,drag.current.left+event.clientX-drag.current.x)),y:Math.max(8,Math.min(window.innerHeight-120,drag.current.top+event.clientY-drag.current.y))});}
  return <section className="directory-lookup" style={{left:position.x,top:position.y}} role="dialog" aria-label="Directorio de destinatarios"><header onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={()=>{drag.current=null}}><div><BookUser size={18}/><strong>Directorio</strong></div><button type="button" className="icon-button icon-button--danger" onClick={onClose}><X size={16}/></button></header><label className="search-box"><Search size={16}/><input autoFocus value={query} onChange={(event)=>setQuery(event.target.value)} placeholder="Nombre, cuenta, cedula o referencia"/></label>{error&&<p className="login-error">{error}</p>}<div className="directory-lookup__table"><table><thead><tr><th>Nombre</th><th>Tipo</th><th>Numero</th><th>Cedula / Ref.</th></tr></thead><tbody>{matches.map((row)=><tr key={row.database_id}><td><strong>{row.name}</strong></td><td className="directory-identifiers-cell directory-identifiers-cell--lookup" colSpan={2}><div className="directory-identifier-list">{row.identifiers.length ? row.identifiers.map((item,index)=><div className="directory-identifier-row directory-identifier-row--lookup" key={`${item.type}-${item.number}-${index}`}><span>{item.institution ? `${item.institution} · `:''}{item.type}</span><CopyOnDoubleClick className="directory-number" text={directoryClipboardNumber(item.number)} label="Copiar número sin guiones">{item.number}{item.currency ? ` · ${item.currency}`:''}</CopyOnDoubleClick></div>) : <span>---</span>}</div></td><td className="directory-lines">{row.identities.map((item,index)=><span key={`i-${index}`}><CopyOnDoubleClick text={directoryClipboardNumber(item.number, true)} label="Copiar cédula sin guiones">{item.number}</CopyOnDoubleClick>{item.holder?.trim()&&<small className="directory-lookup__identity-holder">{item.holder.trim()}</small>}</span>)}{row.references.map((item,index)=><span key={`r-${index}`}>Ref. {item}</span>)}</td></tr>)}{!matches.length&&<tr><td colSpan={4} className="empty-table-cell">Sin coincidencias.</td></tr>}</tbody></table></div><footer>Mostrando {matches.length} de {rows.filter((row)=>row.status==='ACTIVO').length}</footer></section>;
}

type PaymentDigital={entity:string;movementCode:string;digitalAmount:string};
type PaymentCash={cashView:'received'|'change';exchangeRate:ExchangeRate;specialExchangeRateEnabled:boolean;changeExchangeRateType:string}
  & Record<typeof countsKeys[number],Record<string,CashPileDraft>>;
type PaymentData={cash?:PaymentCash;digital?:PaymentDigital};
type PaymentTarget={id:string;balance:string;currency:string;type:string};
function paymentTarget(row:PendingApiRow):PaymentTarget{
  return {id:row.database_id,balance:String(row.saldo_pendiente),currency:row.moneda,type:row.tipo};
}

function usePaymentDraft(){
  const session=useRef<{writer:DraftWriter;version:string;requestId:string;data:PaymentData;attempt?:string;token:string|null}|null>(null);
  const generation=useRef(0);
  const [status,setStatus]=useState('');
  useEffect(()=>()=>{generation.current++;session.current?.writer.stop();},[]);
  async function open(method:'INDIVIDUAL'|'EFECTIVO'|'DIGITAL'|'MIXTO',rows:PaymentTarget[]){
    const seq=++generation.current;
    session.current?.writer.stop();session.current=null;setStatus('');
    if(!persistentBatches)return {requestId:createFinancialRequestId(),digital:undefined};
    const token=sessionStorage.getItem(authTokenStorageKey);
    const valid=()=>token&&seq===generation.current&&token===sessionStorage.getItem(authTokenStorageKey);
    const selection={method,rows};
    const call=<T,>(action:string,input?:object)=>apiRequest<T>('/transactions/payment-draft',{method:'POST',body:JSON.stringify({selection,action,input})});
    const remote=await call<{status:string;version:string;shiftId:string;requestId:string;revision:string;draft:PaymentData}>('load');
    if(!valid())return;
    const {version,shiftId}=remote;
    if(!['empty','review'].includes(remote.status)||!version||!shiftId)throw Error('No se pudo comprobar la liquidación.');
    if(remote.status==='review'&&(!await requestSystemConfirm('Hay una liquidación sin terminar. Revise saldos, tasas y efectivo antes de confirmar.',{title:'Borrador de liquidación',confirmLabel:'Recuperar',cancelLabel:'Volver'})||!valid()))return;
    const requestId=remote.requestId??createFinancialRequestId();
    const writer=new DraftWriter(remote.revision??null,async(action,revision,draft)=>{
      if(!valid())throw Error();
      return call(action,{requestId,shiftId,version,revision,draft});
    },setStatus);
    const data=remote.draft??{};
    session.current={writer,requestId,version,data,token};
    if(remote.draft)writer.seed(remote.draft);
    return {requestId,digital:data.digital};
  }
  function digital(next:PaymentDigital){
    const current=session.current;
    if(!current||current.attempt)return;
    const {entity,movementCode,digitalAmount}=next;
    if(current.data.digital&&current.data.digital.digitalAmount!==digitalAmount)delete current.data.cash;
    current.data.digital={entity,movementCode,digitalAmount};
    current.writer.change(current.data);
  }
  function cashProps(row:CrudRow){
    const cash=session.current?.data.cash;
    const recoveryState:TransactionRecoveryState|undefined=cash?{
      drafts:[{...row,changeExchangeRateType:cash.changeExchangeRateType,...Object.fromEntries(countsKeys.map(k=>[k,JSON.stringify(cash[k])]))}],
      activeTabIndex:0,cashView:cash.cashView,selectedSettlementPendingIds:[],
      specialExchangeRateEnabled:cash.specialExchangeRateEnabled,exchangeRate:cash.exchangeRate,
    }:undefined;
    return {recoveryState,draftStatus:status,onRecoveryState:(state:TransactionRecoveryState)=>{
      const current=session.current;
      if(!current||current.attempt)return;
      const first=state.drafts[0];
      if(!first)return;
      const counts=Object.fromEntries(countsKeys.map(k=>[k,readTransactionCashCount(first[k])]));
      if(!current.data.cash&&!state.specialExchangeRateEnabled&&!Object.values(counts).some(v=>Object.keys(v).length))return;
      current.data.cash={...counts,cashView:state.cashView,exchangeRate:state.exchangeRate,
        specialExchangeRateEnabled:state.specialExchangeRateEnabled,changeExchangeRateType:first.changeExchangeRateType} as PaymentCash;
      current.writer.change(current.data);
    }};
  }
  async function cancel(close:()=>void){
    const current=session.current;
    if(current&&(status||current.attempt)){
      if(!await requestSystemConfirm(current.attempt?'El pago podría haberse registrado. Revise la lista antes de repetirlo.':'¿Descartar esta liquidación sin registrar el pago?',{confirmLabel:current.attempt?'Cerrar y revisar':'Descartar'}))return;
      if(!current.attempt)try{await current.writer.discard();}catch{
        if(!await requestSystemConfirm('No se confirmó el descarte. Podría quedar una versión guardada. ¿Cerrar de todos modos?',{confirmLabel:'Cerrar'}))return;
      }
    }
    current?.writer.stop();session.current=null;generation.current++;close();
  }
  async function send(path:string,init:{method:string;body:string}){
    if(!persistentBatches)return apiRequest(path,init);
    const current=session.current;
    const input=JSON.parse(init.body);
    if(!current||current.requestId!==input.requestId||current.token!==sessionStorage.getItem(authTokenStorageKey))throw Error('Vuelva a abrir la liquidación.');
    const body=JSON.stringify({...input,paymentVersion:current.version});
    const retry=!!current.attempt;
    if(retry&&current.attempt!==body)throw Error('La respuesta anterior es incierta. Revise el pago antes de cambiar los datos.');
    if(!retry)await current.writer.flush();
    if(current!==session.current||current.token!==sessionStorage.getItem(authTokenStorageKey))throw Error('La sesión cambió.');
    current.attempt=body;
    try{
      const result=await apiRequest<{estado:string;id?:string;ids?:string[];paymentId?:string;paymentIds?:string[]}>(path,{...init,body});
      const complete=input.pendingIds?result?.ids?.length===input.pendingIds.length&&input.pendingIds.every((id:string)=>result.ids?.includes(id))&&result.paymentIds?.length:
        result?.id&&path.endsWith('/'+result.id+'/pay')&&result.paymentId;
      if(result?.estado!=='PAGADO'||!complete)throw Error('Confirmación incompleta. Revise el pago antes de reintentar.');
      current.writer.stop();session.current=null;
    }catch(error){
      if(!retry&&error instanceof ApiRequestError&&[400,401,403,404,409,413,422,429].includes(error.status??0))current.attempt=undefined;
      throw error;
    }
  }
  return {open,digital,cashProps,send,cancel,status};
}

function PendingScreen({ currentUser, dashboardDay }: { currentUser: AuthUser; dashboardDay?: string }) {
  const [currencyFilter,setCurrencyFilter]=useState<CurrencySelection>(null);
  const [submissionLocked,setSubmissionLocked]=useState(false);
  const paymentDraft=usePaymentDraft();
  const paymentSubmitting=useRef(false);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [showPaid, setShowPaid] = useState(!dashboardDay);
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<keyof PendingApiRow>('fecha_creacion');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ pending: PendingApiRow; row: CrudRow; groupRows?: CrudRow[]; payments?: PendingPaymentDetailApi } | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [paymentModal, setPaymentModal] = useState<{
    requestId: string;
    pending: PendingApiRow;
    row: CrudRow;
  } | null>(null);
  const [selectedPendingIds, setSelectedPendingIds] = useState<string[]>([]);
  const [batchCashModal, setBatchCashModal] = useState<{
    requestId: string;
    pendings: PendingApiRow[];
    row: CrudRow;
    digital?: { entityCode: string; movementCode: string; amount: number };
  } | null>(null);
  const [batchDigitalModal, setBatchDigitalModal] = useState<{
    requestId: string;
    pendings: PendingApiRow[];
    shift: ShiftDetail;
    entity: string;
    movementCode: string;
    method: 'DIGITAL' | 'MIXTO';
    digitalAmount: string;
  } | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>(emptyPeriodFilter);
  const isBoss = currentUser.roleCode === 'JEFA';
  const [availableCashCounts, setAvailableCashCounts] = useState<Partial<Record<CashCurrency, ShiftCashCount>>>();

  const columns = useMemo(() => [
    { key: 'id' as const, label: 'ID' },
    { key: 'fecha_creacion' as const, label: 'FECHA' },
    { key: 'contraparte' as const, label: 'PENDIENTE' },
    { key: 'entidad' as const, label: 'BANCO' },
    { key: 'movimiento' as const, label: 'MOVIMIENTO' },
    { key: 'monto_original' as const, label: 'MONTO' },
    { key: 'estado' as const, label: 'ESTADO' },
    { key: 'cajero' as const, label: isBoss ? 'CAJERO / SUCURSAL' : 'CAJERO' },
  ].filter(column => !dashboardDay || !['id', 'movimiento', 'estado'].includes(column.key)), [isBoss, dashboardDay]);

  type PendingPage = { rows: PendingApiRow[]; total:number; summary: Record<PendingApiRow['tipo'],Record<CashCurrency|'count',number>> };
  const [result,setResult]=useState<{key:string; data:PendingPage|PendingApiRow[]}>();
  const [listError,setListError]=useState('');
  const params=new URLSearchParams({limit:String(pageSize),offset:String((page-1)*pageSize),
    paid:String(showPaid),sort:sortKey,direction:sortDirection});
  if(query.trim())params.set('search',query.trim());
  if(currencyFilter)params.set('currency',currencyFilter);
  if(dashboardDay)params.set('day',dashboardDay);
  for(const [key,value] of Object.entries({...filters,...(isBoss?periodFilter:{})})){
    if(value)params.set(key,value);
  }
  const path='/transactions/pending?'+params.toString();
  const listKey=currentUser.id+'|'+path;
  const typingFilter=Boolean(query.trim()||Object.values(filters).some(value=>value.trim()));
  const data=result?.key===listKey?result.data:undefined;
  const serverPage=Array.isArray(data)?undefined:data;
  const rows=useMemo(()=>Array.isArray(data)?data:[],[data]);
  const flight=useRef<AbortController|null>(null);
  const activeKey=useRef(listKey);
  async function reloadPending(force=false){
    if(activeKey.current!==listKey || (flight.current&&!force))return;
    flight.current?.abort();
    const controller=new AbortController();
    flight.current=controller;
    try{
      const response=await apiRequest<PendingPage|PendingApiRow[]>(path,{signal:controller.signal});
      if(!controller.signal.aborted){
        setResult({key:listKey,data:response});
        setListError('');
      }
    }catch(reason){
      if(!controller.signal.aborted){
        setListError('No se pudieron actualizar los pendientes.');
        throw reason;
      }
    }finally{if(flight.current===controller)flight.current=null;}
  }
  useEffect(()=>{
    activeKey.current=listKey;
    setListError('');
    const timer=window.setTimeout(()=>{void reloadPending().catch(()=>{});},typingFilter?100:0);
    return ()=>{
      window.clearTimeout(timer);
      activeKey.current='';
      flight.current?.abort();
      flight.current=null;
    };
  },[listKey,typingFilter]);

  useEffect(() => {
    if (isBoss) {
      setAvailableCashCounts(undefined);
      return;
    }
    void apiRequest<ShiftDetail | null>('/shifts/current')
      .then((shift) => {setAvailableCashCounts(shift?.cashCounts.ACTUAL);setSubmissionLocked(Boolean(shift?.write_locked));})
      .catch(() => setAvailableCashCounts(undefined));
  }, [isBoss, currentUser.id]);

  useOperationalRefresh(async () => {
    await reloadPending();
    if (!isBoss) {
      const shift = await apiRequest<ShiftDetail | null>('/shifts/current');
      setAvailableCashCounts(shift?.cashCounts.ACTUAL);
      setSubmissionLocked(Boolean(shift?.write_locked));
    }
  }, !detail && !paymentModal && !payingId);

  // Compatibility with the unpaged response during rollout.
  const processedRows = useMemo(() => {
    if(serverPage)return serverPage.rows;
    const normalizedQuery = normalizeLookupValue(query);
    const filtered = rows.filter((row) => {
      if (dashboardDay) {
        const date = new Date(row.fecha_creacion);
        if (Number.isNaN(date.getTime()) || new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Managua', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date) !== dashboardDay || row.estado === 'CANCELADO') return false;
      }
      if(!currencyVisible(currencyFilter,row.moneda))return false;
      if (!showPaid && ['PAGADO', 'CANCELADO'].includes(row.estado)) {
        return false;
      }
      if (isBoss && !matchesPeriodFilter(row.fecha_creacion, periodFilter, true)) return false;
      if (normalizedQuery && !Object.values(row).some((value) => normalizeLookupValue(String(value)).includes(normalizedQuery))) {
        return false;
      }
      return columns.every((column) => {
        const filter = normalizeLookupValue(filters[column.key] ?? '');
        if (!filter) {
          return true;
        }
        const value = column.key === 'cajero'
          ? `${row.cajero} ${row.sucursal}`
          : String(row[column.key] ?? '');
        return normalizeLookupValue(value).includes(filter);
      });
    });
    return [...filtered].sort((first, second) => {
      const firstValue = String(first[sortKey] ?? '');
      const secondValue = String(second[sortKey] ?? '');
      const comparison = firstValue.localeCompare(secondValue, 'es', { numeric: true });
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [serverPage,dashboardDay, currencyFilter, columns, filters, isBoss, periodFilter, query, rows, showPaid, sortDirection, sortKey]);

  const totalRows=serverPage?.total??processedRows.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
  const pageRows = serverPage?.rows??processedRows.slice((page - 1) * pageSize, page * pageSize);
  const pendingSummary = useMemo(() => {
    if(serverPage)return serverPage.summary;
    const summary = {
      POR_COBRAR: { NIO: 0, USD: 0, count: 0 },
      POR_PAGAR: { NIO: 0, USD: 0, count: 0 },
    };
    // Consolida únicamente saldos todavía exigibles dentro de los filtros actuales.
    for (const row of processedRows) {
      if (['PAGADO', 'CANCELADO'].includes(row.estado)) continue;
      summary[row.tipo][row.moneda] += Number(row.saldo_pendiente);
      summary[row.tipo].count += 1;
    }
    return summary;
  }, [processedRows,serverPage]);

  useEffect(() => {
    setPage(1);
    setSelectedPendingIds([]);
  }, [dashboardDay, currencyFilter, filters, pageSize, periodFilter, query, showPaid]);

  useEffect(() => {
    if (data && page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages,data]);

  function cycleSort(key: keyof PendingApiRow) {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDirection('desc');
      return;
    }
    setSortDirection((current) => current === 'desc' ? 'asc' : 'desc');
  }

  async function loadPendingPaymentRow(row: PendingApiRow) {
    const transaction = await apiRequest<TransactionDetailApi>(
      `/transactions/${row.transaction_database_id}/detail`,
    );
    return normalizeTransactionRow({
      ...mapApiTransactionDetail(transaction),
      direction: row.tipo === 'POR_COBRAR' ? 'Ingreso' : 'Salida',
      currency: row.moneda,
      amountValue: row.saldo_pendiente,
      pendingName: row.contraparte,
      cashCountNio: '{}',
      cashCountUsd: '{}',
      changeCashCountNio: '{}',
      changeCashCountUsd: '{}',
      expectedChangeNio: '0',
      expectedChangeUsd: '0',
    });
  }

  async function openPendingDetail(row: PendingApiRow) {
    setError('');
    try {
      const payments = await apiRequest<PendingPaymentDetailApi>(`/transactions/pending/${row.database_id}/payments`);
      const sourceRows = payments.details.map(mapApiTransactionDetail);
      const usedLots = new Set<string>();
      const cashPayments = payments.compensations.filter(payment => payment.id_transaccion === payment.original_transaction_id);
      const groupRows = cashPayments.length ? cashPayments.map(payment => {
        const source = sourceRows.find(item => item.databaseId === payment.original_transaction_id)!;
        const lot = payment.id_lote_liquidacion ?? payment.id_abono!;
        const lines = usedLots.has(lot) ? [] : payments.cash.filter(line => line.id_lote_liquidacion === lot);
        usedLots.add(lot);
        const counts = (currency: CashCurrency, change: boolean) => cashCountApiLinesToDraft(lines
          .filter(line => line.moneda === currency && (line.tipo === 'PENDIENTE_VUELTO') === change)
          .map(line => ({denomination: Number(line.denomination), piles25: Number(line.piles25), loose: Number(line.loose)})), currency);
        return normalizeTransactionRow({...source,
          amountValue: payment.monto, currency: payment.moneda, pendingName: payment.contraparte ?? '',
          exchangeRateBuy: payment.tasa_compra_usada, exchangeRateSell: payment.tasa_venta_usada,
          cashCountNio: counts('NIO', false), cashCountUsd: counts('USD', false),
          changeCashCountNio: counts('NIO', true), changeCashCountUsd: counts('USD', true),
          sharedLegacy: '', digitalSettlement: '',
          cashSettlement: '1',
          liquidationPaymentId: payment.id_abono ?? '',
        });
      }).concat(sourceRows.filter(source => !cashPayments.some(payment => payment.original_transaction_id === source.databaseId))) : sourceRows;
      setDetail({ pending: row,
        row: groupRows.find(item => item.databaseId === row.transaction_database_id) ?? await loadPendingPaymentRow(row),
        ...(groupRows.length ? { groupRows, payments } : {}),
      });
    } catch (detailError) {
      setError(detailError instanceof Error ? detailError.message : 'No fue posible abrir el pendiente.');
    }
  }

  function navigatePendingDetail(offset: -1 | 1) {
    if (!detail) return;
    const index = processedRows.findIndex((pending) => pending.database_id === detail.pending.database_id);
    const target = processedRows[index + offset];
    if (target) void openPendingDetail(target);
    else if(serverPage && index>=0){
      const position=(page-1)*pageSize+index+offset;
      if(position<0||position>=totalRows)return;
      const nextPage=Math.floor(position/pageSize)+1;
      const nextParams=new URLSearchParams(params);
      nextParams.set('offset',String((nextPage-1)*pageSize));
      void apiRequest<PendingPage>('/transactions/pending?'+nextParams).then(next=>{
        if(activeKey.current!==listKey)return;
        const item=next.rows[position%pageSize];
        if(item){setPage(nextPage);void openPendingDetail(item);}
      }).catch(()=>setError('No se pudo consultar el pendiente.'));
    }
  }

  async function openPayment(row: PendingApiRow) {
    if (row.estado === 'PAGADO' || payingId) {
      return;
    }
    setPayingId(row.database_id);
    setError('');
    setMessage('');
    try {
      const base=await loadPendingPaymentRow(row);
      const draft=await paymentDraft.open('INDIVIDUAL',[paymentTarget(row)]);
      if(draft)setPaymentModal({requestId:draft.requestId,pending:row,row:base});
    } catch (payError) {
      setError(payError instanceof Error ? payError.message : 'No fue posible abrir el pago pendiente.');
    } finally {
      setPayingId(null);
    }
  }

  async function correctPayment(row: PendingApiRow) {
    if (payingId || row.estado !== 'PAGADO') return;
    setPayingId(row.database_id);
    setError('');
    setMessage('');
    try {
      const history = await apiRequest<PendingPaymentDetailApi>(`/transactions/pending/${row.database_id}/payments`);
      const administrative=history.compensations.find(p=>p.observaciones?.endsWith('fuera de caja'));
      if(administrative){
        await requestSystemAlert('Este cobro administrativo no tiene movimientos de caja que revertir. Revise el registro en Auditoría.',administrative.observaciones??'Cobro fuera de caja');
        return;
      }
      const names = [...new Set(history.compensations.map(payment => `PEN-${String(payment.codigo_pendiente).padStart(6,'0')} ${payment.contraparte || ''}`))];
      if (!names.length) throw new Error('No se encontro una liquidacion para corregir.');
      const confirmed = await requestSystemConfirm(
        `Se revertira la liquidacion completa de ${names.length} pendiente(s): ${names.join(', ')}. Se revertiran sus movimientos de efectivo y digitales para registrarlos nuevamente.`,
        { title: 'Corregir liquidacion completa', confirmLabel: 'Revertir liquidacion', tone: 'danger' },
      );
      if (!confirmed) return;
      const result = await apiRequest<{ids:string[]}>(`/transactions/pending/${row.database_id}/reopen-batch`, {
        method:'POST',body:JSON.stringify({paymentIds:history.compensations.map(payment=>payment.id_abono)}),
      });
      await reloadPending(true);
      setSelectedPendingIds(result.ids);
      setMessage('La liquidación fue revertida. Seleccione Efectivo, Combinado o Digital para registrarla nuevamente.');
      announceOperationalDataChange();
    } catch (correctionError) {
      setError(correctionError instanceof Error ? correctionError.message : 'No fue posible revertir la liquidación.');
    } finally {
      setPayingId(null);
    }
  }

  async function payPending(transactionRows: CrudRow[]) {
    if (!paymentModal || paymentSubmitting.current) return;
    paymentSubmitting.current=true;
    setPayingId(paymentModal.pending.database_id);
    setError('');
    setMessage('');
    try {
      const payload = buildTransactionBatchPayload(transactionRows);
      await paymentDraft.send(`/transactions/pending/${paymentModal.pending.database_id}/pay`, {
        method: 'POST',
        body: JSON.stringify({
          requestId:paymentModal.requestId,
          rates: payload.rates,
          settlement: payload.settlement,
        }),
      });
      setPaymentModal(null);
      await refreshPaidRows();
      setShowPaid(true);
      setMessage(`El pendiente de ${paymentModal.pending.contraparte} fue marcado como pagado.`);
      announceOperationalDataChange();
    } catch (payError) {
      setError(payError instanceof Error ? payError.message : 'No fue posible marcar el pendiente como pagado.');
    } finally {
      paymentSubmitting.current=false;
      setPayingId(null);
    }
  }

  function selectedPayablePendings() {
    return rows.filter((row) => selectedPendingIds.includes(row.database_id) && !['PAGADO', 'CANCELADO'].includes(row.estado));
  }

  // Un lote puede reunir turnos del mismo dia siempre que comparta sucursal, moneda y direccion.
  const [external,setExternal]=useState<{
    rows:PendingApiRow[];requestId:string;method:'EFECTIVO'|'DEPOSITO';reference:string;attempt?:string;
  }|null>(null);

  async function openExternal(){
    if(!isBoss||payingId||submissionLocked)return;
    setError('');setMessage('');setPayingId('batch');
    try{
      if(selectedPendingIds.length>50){setError('Seleccione hasta 50 pendientes por lote.');return;}
      const selected=await validateBatchSelection(true);
      if(!selected||activeKey.current!==listKey)return;
      if(selected.length!==selectedPendingIds.length||selected.some(r=>r.tipo!=='POR_COBRAR'||r.estado_turno!=='CERRADO')){
        setError('Fuera de caja solo admite pendientes por cobrar de turnos cerrados.');return;
      }
      setExternal({rows:selected,method:'EFECTIVO',reference:'',requestId:createFinancialRequestId()});
    }catch{setError('No se pudo preparar el cobro administrativo. Revise la selección.');}
    finally{setPayingId(null);}
  }

  async function confirmExternal(){
    if(!external||!isBoss||paymentSubmitting.current||submissionLocked)return;
    paymentSubmitting.current=true;
    setPayingId('batch');setError('');
    try{
      const body=external.attempt??JSON.stringify({
        scope:'ADMINISTRACION',confirmed:true,requestId:external.requestId,method:external.method,
        currency:external.rows[0].moneda,reference:external.reference.trim()||undefined,
        items:external.rows.map(r=>({id:r.database_id,transaction:r.transaction_database_id,shift:r.shift_database_id,
          balance:String(r.saldo_pendiente),modified:r.fecha_modificacion})),
      });
      setExternal({...external,attempt:body});
      const response=await apiRequest<{ids:string[];estado:string}>('/transactions/pending/pay-batch',{method:'POST',body});
      if(response.estado!=='PAGADO'||response.ids.length!==external.rows.length||
        !external.rows.every(r=>response.ids.includes(r.database_id)))throw new Error('Revise el resultado antes de registrar otro cobro.');
      setExternal(null);
      await finishBatchPayment(external.rows,external.method==='EFECTIVO'?'efectivo fuera de caja':'depósito fuera de caja');
    }catch(e){setError(e instanceof Error?e.message:'No se pudo confirmar el cobro.');}
    finally{paymentSubmitting.current=false;setPayingId(null);}
  }

  async function validateBatchSelection(outside=false) {
    let selected = selectedPayablePendings();
    if(serverPage){
      selected=[];
      try{
        for(let i=0;i<selectedPendingIds.length;i+=50){
          const ids=selectedPendingIds.slice(i,i+50);
          const response=await apiRequest<PendingPage>('/transactions/pending?limit=50&paid=false&ids='+ids.join(','));
          if(activeKey.current!==listKey)return null;
          if(response.rows.length!==ids.length||response.rows.some(item=>!ids.includes(item.database_id))){
            setError('La selección cambió. Revise los pendientes antes de liquidar.');
            setSelectedPendingIds([]);
            return null;
          }
          selected.push(...response.rows);
        }
      }catch{setError('No se pudo verificar la selección de pendientes.');return null;}
    }
    if (!selected.length) {
      await requestSystemAlert('Seleccione al menos un pendiente disponible.', 'Seleccionar pendientes');
      return null;
    }
    const reference = selected[0];
    const referenceDate = new Date(reference.fecha_creacion).toLocaleDateString('en-CA', { timeZone:'America/Managua' });
    if (selected.some((row) => row.tipo !== reference.tipo || row.moneda !== reference.moneda || row.sucursal !== reference.sucursal || (!outside && new Date(row.fecha_creacion).toLocaleDateString('en-CA', { timeZone:'America/Managua' }) !== referenceDate))) {
      await requestSystemAlert(outside?'Seleccione pendientes por cobrar de la misma sucursal y moneda.':'Los pendientes deben tener el mismo tipo, moneda, sucursal y fecha.', 'Seleccion incompatible');
      return null;
    }
    return selected;
  }

  async function openBatchCashPayment() {
    if (payingId || !data) return;
    setPayingId('batch');
    try {
      const selected = await validateBatchSelection();
      if (!selected || activeKey.current !== listKey) return;
      const baseRow = await loadPendingPaymentRow(selected[0]);
      const total = selected.reduce((sum, row) => sum + Number(row.saldo_pendiente), 0);
      const draft=await paymentDraft.open('EFECTIVO',selected.map(paymentTarget));
      if(!draft)return;
      setBatchCashModal({
        requestId:draft.requestId,
        pendings: selected,
        row: normalizeTransactionRow({
          ...baseRow,
          amountValue: String(total),
          pendingName: `${selected.length} pendientes seleccionados`,
          direction: selected[0].tipo === 'POR_COBRAR' ? 'Ingreso' : 'Salida',
        }),
      });
    } catch (batchError) {
      setError(batchError instanceof Error ? batchError.message : 'No fue posible preparar la liquidacion multiple.');
    } finally {
      setPayingId(null);
    }
  }

  async function openBatchDigitalPayment(method: 'DIGITAL' | 'MIXTO' = 'DIGITAL') {
    if (payingId || !data) return;
    setPayingId('batch');
    try {
      const selected = await validateBatchSelection();
      if (!selected || activeKey.current !== listKey) return;
      const shift = isBoss
        ? await apiRequest<ShiftDetail>(`/shifts/${selected[0].shift_database_id}`)
        : await apiRequest<ShiftDetail | null>('/shifts/current');
      if (!shift) throw new Error('No existe un turno abierto para liquidar los pendientes.');
      const expectedDirection = selected[0].tipo === 'POR_COBRAR' ? 'Ingreso' : 'Salida';
      const movements = shift.availableMovements.filter((movement) => movement.affectsAccount && movement.accountDirection === expectedDirection && movement.currencies.includes(selected[0].moneda));
      const first = movements[0];
      if (!first) {
        await requestSystemAlert(`No hay movimientos digitales de ${expectedDirection.toLowerCase()} configurados para ${selected[0].moneda}.`, 'Movimiento no disponible');
        return;
      }
      const total = selected.reduce((sum, row) => sum + Number(row.saldo_pendiente), 0);
      const draft=await paymentDraft.open(method,selected.map(paymentTarget));
      if(!draft)return;
      const recovered=draft.digital;
      if(recovered&&!movements.some(m=>m.entity===recovered.entity&&m.code===recovered.movementCode)){
        setError('El movimiento digital guardado ya no está disponible. Seleccione otro antes de continuar.');
        recovered.entity=first.entity;
        recovered.movementCode='';
      }
      setBatchDigitalModal({
        requestId:draft.requestId,
        pendings: selected,
        shift,
        entity: recovered?.entity??first.entity,
        movementCode: recovered?.movementCode??first.code,
        method,
        digitalAmount: method === 'DIGITAL' ? String(total) : recovered?.digitalAmount??'',
      });
    } catch (batchError) {
      setError(batchError instanceof Error ? batchError.message : 'No fue posible preparar el pago digital.');
    } finally {
      setPayingId(null);
    }
  }

  useEffect(()=>{if(batchDigitalModal)paymentDraft.digital(batchDigitalModal);},[batchDigitalModal,paymentDraft]);

  async function submitBatchCash(transactionRows: CrudRow[]) {
    if (!batchCashModal || paymentSubmitting.current) return;
    paymentSubmitting.current=true;
    setError('');
    setMessage('');
    setPayingId('batch');
    try {
      const payload = buildTransactionBatchPayload(transactionRows);
      const isMixed = Boolean(batchCashModal.digital);
      await paymentDraft.send('/transactions/pending/pay-batch', {
        method: 'POST',
        body: JSON.stringify({
          requestId:batchCashModal.requestId,
          pendingIds: batchCashModal.pendings.map((row) => row.database_id),
          method: isMixed ? 'MIXTO' : 'EFECTIVO',
          rates: payload.rates,
          settlement: payload.settlement,
          ...(batchCashModal.digital ? { digital: batchCashModal.digital } : {}),
        }),
      });
      setBatchCashModal(null);
      await finishBatchPayment(batchCashModal.pendings, isMixed ? 'efectivo y digital' : 'efectivo');
    } catch (batchError) {
      setError(batchError instanceof Error ? batchError.message : 'No fue posible liquidar los pendientes.');
    } finally {
      paymentSubmitting.current=false;
      setPayingId(null);
    }
  }

  async function submitBatchDigital() {
    if (!batchDigitalModal || paymentSubmitting.current) return;
    paymentSubmitting.current=true;
    setError('');
    setMessage('');
    setPayingId('batch');
    try {
      const rate = readExchangeRate();
      await paymentDraft.send('/transactions/pending/pay-batch', {
        method: 'POST',
        body: JSON.stringify({
          requestId:batchDigitalModal.requestId,
          pendingIds: batchDigitalModal.pendings.map((row) => row.database_id),
          method: 'DIGITAL',
          rates: { buy: parseExchangeRate(rate.buy), sell: parseExchangeRate(rate.sell) },
          digital: { entityCode: batchDigitalModal.entity, movementCode: batchDigitalModal.movementCode },
        }),
      });
      setBatchDigitalModal(null);
      await finishBatchPayment(batchDigitalModal.pendings, 'digital');
    } catch (batchError) {
      setError(batchError instanceof Error ? batchError.message : 'No fue posible liquidar los pendientes.');
    } finally {
      paymentSubmitting.current=false;
      setPayingId(null);
    }
  }

  async function continueBatchMixedPayment() {
    if (!batchDigitalModal || batchDigitalModal.method !== 'MIXTO') return;
    const total = batchDigitalModal.pendings.reduce((sum, row) => sum + Number(row.saldo_pendiente), 0);
    const digitalAmount = parseMoneyValue(batchDigitalModal.digitalAmount);
    if (digitalAmount <= 0 || digitalAmount >= total) {
      setError('El monto digital debe ser mayor que cero y menor que el total pendiente.');
      return;
    }
    setPayingId('batch');
    try {
      // El resto del total pasa al arqueo para registrar las denominaciones efectivamente usadas.
      const baseRow = await loadPendingPaymentRow(batchDigitalModal.pendings[0]);
      setBatchCashModal({
        requestId:batchDigitalModal.requestId,
        pendings: batchDigitalModal.pendings,
        row: normalizeTransactionRow({
          ...baseRow,
          amountValue: String(total - digitalAmount),
          pendingName: `${batchDigitalModal.pendings.length} pendientes seleccionados`,
          direction: batchDigitalModal.pendings[0].tipo === 'POR_COBRAR' ? 'Ingreso' : 'Salida',
        }),
        digital: {
          entityCode: batchDigitalModal.entity,
          movementCode: batchDigitalModal.movementCode,
          amount: digitalAmount,
        },
      });
      setBatchDigitalModal(null);
      setError('');
    } catch (batchError) {
      setError(batchError instanceof Error ? batchError.message : 'No fue posible preparar la parte en efectivo.');
    } finally {
      setPayingId(null);
    }
  }

  async function refreshPaidRows(){
    try{await reloadPending(true);}
    catch{setError('Pago confirmado. No se pudo actualizar la lista. Actualice la pantalla sin repetir el pago.');}
  }

  async function finishBatchPayment(pendings: PendingApiRow[], method: string) {
    await refreshPaidRows();
    setSelectedPendingIds([]);
    setShowPaid(true);
    setMessage(`${pendings.length} pendientes fueron liquidados completamente en ${method}.`);
    announceOperationalDataChange();
  }

  return (
    <section className="screen-stack">
      <article className="panel">
        <div className="panel__header table-panel-header">
          <div>
            <p>Cuentas por cobrar y por pagar</p>
            <h2>Pendientes</h2>
          </div>
          <CurrencyFilter value={currencyFilter} onChange={value=>{setCurrencyFilter(value);setSelectedPendingIds([]);}}/>
        </div>

        <div className="table-consolidation table-consolidation--pending" aria-label="Consolidado y acciones de pendientes">
          {([
            { key: 'POR_COBRAR' as const, label: 'Por cobrar', icon: ArrowDownLeft },
            { key: 'POR_PAGAR' as const, label: 'Por pagar', icon: ArrowUpRight },
          ]).map(({ key, label, icon: SummaryIcon }) => (
            <section className={`table-consolidation__group table-consolidation__group--${key === 'POR_COBRAR' ? 'income' : 'expense'}`} key={key}>
              <header><SummaryIcon size={18}/><div><strong>{label}</strong><span>{data?pendingSummary[key].count+' pendientes abiertos':'…'}</span></div></header>
              <div className="table-consolidation__totals">
                {currencyVisible(currencyFilter,'NIO')&&<strong>{data?formatCashCountMoney(pendingSummary[key].NIO, 'NIO'):'…'}</strong>}
                {currencyVisible(currencyFilter,'USD')&&<strong>{data?formatCashCountMoney(pendingSummary[key].USD, 'USD'):'…'}</strong>}
              </div>
            </section>
          ))}
          <section className="table-consolidation__actions" aria-label="Acciones de liquidacion">
            {isBoss&&!dashboardDay&&<button type="button" className="secondary-button pending-settlement-button" disabled={!data||submissionLocked||!selectedPendingIds.length||!!payingId} onClick={()=>void openExternal()}>Fuera de caja</button>}
            <button type="button" className="secondary-button pending-settlement-button" title="Liquidar en efectivo" disabled={!data||submissionLocked||!selectedPendingIds.length || Boolean(payingId)} onClick={() => void openBatchCashPayment()}>
              <Banknote size={17} /> Efectivo
            </button>
            <button type="button" className="secondary-button pending-settlement-button" title="Liquidar con efectivo y movimiento digital" disabled={!data||submissionLocked||!selectedPendingIds.length || Boolean(payingId)} onClick={() => void openBatchDigitalPayment('MIXTO')}>
              <ArrowRightLeft size={17} /> Combinado
            </button>
            <button type="button" className="primary-button pending-settlement-button" title="Liquidar digitalmente" disabled={!data||submissionLocked||!selectedPendingIds.length || Boolean(payingId)} onClick={() => void openBatchDigitalPayment('DIGITAL')}>
              <Landmark size={17} /> Digital
            </button>
          </section>
        </div>

        {isBoss && !dashboardDay && <PeriodFilterControl value={periodFilter} onChange={setPeriodFilter} includeDates />}
        <div className="table-toolbar">
          <label className="search-box">
            <Search size={17} />
            <input name="pending-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar pendientes" />
          </label>
          <div className="table-toolbar-controls">
            <label className="switch-control switch-control--small">
              <input name="pending-show-paid" checked={showPaid} type="checkbox" onChange={(event) => setShowPaid(event.target.checked)} />
              <span />
              Mostrar pagados
            </label>
          </div>
        </div>

        {message && <p className="pending-screen-message" role="status">{message}</p>}
        {error && <p className="transaction-save-error" role="alert">{error}</p>}

        <div className="table-wrap">
          <table className="pending-table">
            <thead>
              <tr>
                <th className="selection-column">
                  <input
                    name="pending-select-visible" disabled={Boolean(payingId)}
                    type="checkbox"
                    aria-label="Seleccionar pendientes visibles"
                    checked={pageRows.some((row) => !['PAGADO', 'CANCELADO'].includes(row.estado)) && pageRows.filter((row) => !['PAGADO', 'CANCELADO'].includes(row.estado)).every((row) => selectedPendingIds.includes(row.database_id))}
                    onChange={(event) => {
                      const visibleIds = pageRows.filter((row) => !['PAGADO', 'CANCELADO'].includes(row.estado)).map((row) => row.database_id);
                      setSelectedPendingIds((current) => event.target.checked ? [...new Set([...current, ...visibleIds])] : current.filter((id) => !visibleIds.includes(id)));
                    }}
                  />
                </th>
                <th className="number-column"><div className="th-stack"><span>N°</span></div></th>
                {columns.map((column) => (
                  <th key={column.key} className={filters[column.key] || sortKey === column.key ? 'table-header--modified' : undefined}>
                    <div className="th-stack">
                      <button type="button" className="th-sort-button" onClick={() => cycleSort(column.key)}>
                        {column.label}
                        {sortKey === column.key
                          ? sortDirection === 'asc' ? <ArrowDownAZ size={14} /> : <ArrowUpZA size={14} />
                          : <ArrowUpDown size={14} />}
                      </button>
                      <input name={`pending-filter-${column.key}`} value={filters[column.key] ?? ''} onChange={(event) => setFilters((current) => ({ ...current, [column.key]: event.target.value }))} placeholder="Filtrar" />
                    </div>
                  </th>
                ))}
                <th><div className="th-stack"><span>Acciones</span></div></th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row, index) => (
                <tr
                  key={row.database_id}
                  className={`${row.estado === 'PAGADO' ? 'inactive-row' : ''} ${selectedId === row.database_id ? 'selected-row' : ''}`}
                  onClick={() => setSelectedId(row.database_id)}
                  onDoubleClick={() => void openPendingDetail(row)}
                  {...touchRowDetail(() => void openPendingDetail(row))}
                >
                  <td className="selection-column" onClick={(event) => event.stopPropagation()}>
                    <input
                      name={`pending-select-${row.database_id}`}
                      type="checkbox"
                      aria-label={`Seleccionar ${row.id}`}
                      disabled={Boolean(payingId)||['PAGADO', 'CANCELADO'].includes(row.estado)}
                      checked={selectedPendingIds.includes(row.database_id)}
                      onChange={(event) => setSelectedPendingIds((current) => event.target.checked ? [...current, row.database_id] : current.filter((id) => id !== row.database_id))}
                    />
                  </td>
                  <td className="number-column">{totalRows - ((page - 1) * pageSize + index)}</td>
                  {!dashboardDay && <td>{row.id}</td>}
                  <td className="multi-line-cell">{formatTransferDate(row.fecha_creacion)}</td>
                  <td>{row.contraparte}</td>
                  <td>{row.entidad}</td>
                  {!dashboardDay && <td><strong>{row.movimiento}</strong><small className="pending-movement-code">{row.codigo_movimiento}</small></td>}
                  <td className="pending-money-cell">
                    <span
                      className={`transaction-amount transaction-amount--${row.tipo === 'POR_PAGAR' ? 'out' : 'in'}`}
                      title={row.tipo === 'POR_COBRAR' ? 'Por cobrar' : 'Por pagar'}
                      aria-label={`${row.tipo === 'POR_COBRAR' ? 'Por cobrar' : 'Por pagar'} ${formatCashCountMoney(Number(row.monto_original), row.moneda)}`}
                    >
                      {row.tipo === 'POR_PAGAR' ? <ArrowUpRight size={16}/> : <ArrowDownLeft size={16}/>}
                      <span>{formatCashCountMoney(Number(row.monto_original), row.moneda)}</span>
                    </span>
                  </td>
                  {!dashboardDay && <td><span className={`pending-status pending-status--${row.estado.toLowerCase()}`}>{row.estado}</span></td>}
                  <td className="multi-line-cell transaction-operator-cell">{isBoss ? `${row.cajero}\n${row.sucursal}` : row.cajero}</td>
                  <td>
                    <button
                      type="button"
                      className="icon-action pending-pay-button"
                      title={row.estado === 'PAGADO' ? 'Corregir liquidación' : 'Liquidar en efectivo'}
                      disabled={submissionLocked||row.estado === 'CANCELADO' || payingId === row.database_id}
                      onClick={(event) => {
                        event.stopPropagation();
                        if (row.estado === 'PAGADO') void correctPayment(row);
                        else void openPayment(row);
                      }}
                    >
                      {row.estado === 'PAGADO' ? <Edit3 size={17} /> : <Banknote size={17} />}
                    </button>
                  </td>
                </tr>
              ))}
              {pageRows.length === 0 && <tr><td colSpan={columns.length + 3} className="empty-table-cell">{listError||(!data?'Cargando pendientes…':'No hay pendientes para mostrar.')}</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="pagination-bar">
          <span>{listError||(!data?'Cargando pendientes…':'Mostrando '+pageRows.length+' de '+totalRows+' registros')}</span>
          <div className="action-row">
            <label className="page-size-control page-size-control--pagination">
              Registros
              <select name="pending-page-size" value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>
                {[10, 20, 30, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
            <button type="button" className="icon-button" onClick={() => setPage(1)} disabled={page === 1}><ChevronsLeft size={17} /></button>
            <button type="button" className="icon-button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1}><ChevronLeft size={17} /></button>
            <span>Pagina {page} de {totalPages}</span>
            <button type="button" className="icon-button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page === totalPages}><ChevronRight size={17} /></button>
            <button type="button" className="icon-button" onClick={() => setPage(totalPages)} disabled={page === totalPages}><ChevronsRight size={17} /></button>
          </div>
        </div>
      </article>

      {detail && (
        <TransactionModal
          key={`pending-detail-${detail.pending.database_id}`}
          mode="view"
          row={detail.row}
          groupRows={detail.groupRows}
          linkedPayments={detail.payments?.compensations}
          isSaving={false}
          saveError={error}
          onCancel={() => setDetail(null)}
          onSave={async () => undefined}
          onEdit={detail.pending.estado === 'PENDIENTE'
            ? () => {
                setPaymentModal({...detail,requestId:createFinancialRequestId()});
                setDetail(null);
              }
            : undefined}
          navigation={{
            currentIndex: (serverPage?(page-1)*pageSize:0)+processedRows.findIndex((pending) => pending.database_id === detail.pending.database_id),
            total: totalRows,
            onPrevious: () => navigatePendingDetail(-1),
            onNext: () => navigatePendingDetail(1),
          }}
        />
      )}
      {paymentModal && (
        <TransactionModal
          key={`pending-payment-${paymentModal.pending.database_id}`}
          mode="pay"
          row={paymentModal.row}
          {...paymentDraft.cashProps(paymentModal.row)}
          isSaving={payingId === paymentModal.pending.database_id}
          saveError={error}
          availableCashCounts={availableCashCounts}
          onCancel={() => {
            if (!payingId) void paymentDraft.cancel(()=>setPaymentModal(null));
          }}
          onSave={payPending}
        />
      )}
      {isBoss&&external&&(
        <dialog className="modal-panel pending-batch-dialog external-payment" aria-labelledby="external-title"
          ref={node=>{if(node&&!node.open)node.showModal();}}
          onCancel={event=>{event.preventDefault();if(!payingId){setExternal(null);setError('');}}}>
          <header className="modal-header"><div><p>{external.rows[0].sucursal} · {external.rows.length} pendientes</p>
            <h2 id="external-title">Cobro fuera de caja</h2></div>
            <strong>{formatCashCountMoney(external.rows.reduce((n,r)=>n+Number(r.saldo_pendiente),0),external.rows[0].moneda)}</strong>
          </header>
          <div className="system-dialog__content">
            <p>Confirme solo dinero que ya recibió la Administración. Este cobro no modifica arqueos ni saldos bancarios de caja.</p>
            <ul tabIndex={0} aria-label="Pendientes seleccionados">
              {external.rows.map(r=><li key={r.database_id}><span>{r.id} · {new Date(r.fecha_creacion).toLocaleDateString('es-NI',{timeZone:'America/Managua'})} · {r.contraparte}</span>
                <strong>{formatCashCountMoney(Number(r.saldo_pendiente),r.moneda)}</strong></li>)}
            </ul>
            <label className="form-field">Medio recibido
              <select disabled={!!external.attempt||!!payingId} value={external.method} onChange={e=>setExternal({...external,reference:'',method:e.target.value as 'EFECTIVO'|'DEPOSITO'})}>
                <option value="EFECTIVO">Efectivo</option><option value="DEPOSITO">Depósito</option>
              </select>
            </label>
            {external.method==='DEPOSITO'&&<label className="form-field">Referencia del depósito (opcional)
              <input maxLength={80} disabled={!!external.attempt||!!payingId} value={external.reference} onChange={e=>setExternal({...external,reference:e.target.value})}/>
            </label>}
            {error&&<div className="login-error" role="alert">{error} Si hubo una interrupción, reintente aquí con la misma referencia o revise los pagados antes de iniciar otro lote.</div>}
          </div>
          <div className="modal-actions">
            <button type="button" className="secondary-button" disabled={!!payingId} onClick={()=>{setExternal(null);setError('');}}>{external.attempt?'Cerrar':'Cancelar'}</button>
            <button type="button" className="primary-button" disabled={!!payingId||submissionLocked} onClick={()=>void confirmExternal()}>{payingId?'Procesando...':external.attempt?'Reintentar cobro':'Confirmar cobro'}</button>
          </div>
        </dialog>
      )}
      {batchCashModal && (
        <TransactionModal
          key={`pending-batch-cash-${batchCashModal.pendings.map((row) => row.database_id).join('-')}`}
          mode="pay"
          row={batchCashModal.row}
          {...paymentDraft.cashProps(batchCashModal.row)}
          isSaving={payingId === 'batch'}
          saveError={error}
          availableCashCounts={availableCashCounts}
          onCancel={() => { if (!payingId) void paymentDraft.cancel(()=>setBatchCashModal(null)); }}
          onSave={submitBatchCash}
        />
      )}
      {batchDigitalModal && (() => {
        const isMixed = batchDigitalModal.method === 'MIXTO';
        const expectedDirection = batchDigitalModal.pendings[0].tipo === 'POR_COBRAR' ? 'Ingreso' : 'Salida';
        const movements = batchDigitalModal.shift.availableMovements.filter((movement) => movement.affectsAccount && movement.accountDirection === expectedDirection && movement.currencies.includes(batchDigitalModal.pendings[0].moneda));
        const entities = [...new Set(movements.map((movement) => movement.entity))];
        const entityMovements = movements.filter((movement) => movement.entity === batchDigitalModal.entity);
        const total = batchDigitalModal.pendings.reduce((sum, row) => sum + Number(row.saldo_pendiente), 0);
        return (
          <div className="modal-backdrop" role="dialog" aria-modal="true">
            <section className="modal-panel pending-batch-dialog">
              <header className="modal-header"><div><p>Liquidacion multiple</p>
                <h2>{isMixed ? 'Pago combinado' : 'Pago digital'}</h2>
                <span>{batchDigitalModal.pendings.length} pendientes · <strong>{formatCashCountMoney(total, batchDigitalModal.pendings[0].moneda)}</strong></span>
              </div><Landmark size={20}/></header>
              <div className="system-dialog__content">
                {error&&<p className="login-error" role="alert">{error}</p>}
                {paymentDraft.status&&<small role="status">{paymentDraft.status}</small>}
                <label className="form-field">Cuenta bancaria
                  <select value={batchDigitalModal.entity} onChange={(event) => {
                    const entity = event.target.value;
                    const firstMovement = movements.find((movement) => movement.entity === entity);
                    setBatchDigitalModal((current) => current ? { ...current, entity, movementCode: firstMovement?.code ?? '' } : current);
                  }}>{entities.map((entity) => <option key={entity}>{entity}</option>)}</select>
                </label>
                <label className="form-field">Movimiento de {expectedDirection.toLowerCase()}
                  <select value={batchDigitalModal.movementCode} onChange={(event) => setBatchDigitalModal((current) => current ? { ...current, movementCode: event.target.value } : current)}>
                    {!batchDigitalModal.movementCode&&<option value="">Seleccione un movimiento</option>}
                    {entityMovements.map((movement) => <option key={movement.code} value={movement.code}>{movement.code} - {movement.name}</option>)}
                  </select>
                </label>
                {isMixed && (
                  <label className="form-field">Monto digital
                    <input
                      autoFocus
                      inputMode="decimal"
                      value={batchDigitalModal.digitalAmount}
                      onChange={(event) => setBatchDigitalModal((current) => current ? { ...current, digitalAmount: event.target.value } : current)}
                      placeholder="0.00"
                    />
                    <small>El monto restante se completará con el arqueo de efectivo.</small>
                  </label>
                )}
              </div>
              <div className="modal-actions">
                <button type="button" className="secondary-button danger-button" disabled={payingId === 'batch'} onClick={() => void paymentDraft.cancel(()=>setBatchDigitalModal(null))}><X size={17} />Cancelar</button>
                <button
                  type="button"
                  className="primary-button"
                  disabled={payingId === 'batch' || !batchDigitalModal.movementCode || (isMixed && !batchDigitalModal.digitalAmount)}
                  onClick={() => void (isMixed ? continueBatchMixedPayment() : submitBatchDigital())}
                >
                  <CheckCircle2 size={17} />
                  {payingId === 'batch' ? 'Procesando...' : isMixed ? 'Continuar al efectivo' : 'Liquidar'}
                </button>
              </div>
            </section>
          </div>
        );
      })()}
    </section>
  );
}

function ShiftConsolidation({ shift, onSaved, flushRef,locked=false }: { shift: ShiftDetail; onSaved: (shift: ShiftDetail) => void; flushRef?: {current:()=>Promise<void>};locked?:boolean }) {
  const [drafts, setDrafts] = useState<Record<string, ConsolidationBalance>>({});
  const draftsRef = useRef(drafts);
  const writes = useRef(new Map<string, Promise<void>>());
  const queued = useRef(new Map<string, ConsolidationBalance>());
  const activeShift = useRef(shift.database_id);
  const [error, setError] = useState('');
  useEffect(()=>{
    if(flushRef)flushRef.current=async()=>{
      await Promise.all([...writes.current.values()]);
      if(Object.keys(draftsRef.current).length)throw new Error('Hay saldos sin guardar. Revise los campos antes de traspasar.');
    };
  },[flushRef]);
  useEffect(() => {
    activeShift.current = shift.database_id;
    draftsRef.current = {};
    setDrafts({});
    setError('');
    return () => { activeShift.current = ''; };
  }, [shift.database_id]);
  const source = mapApiShiftBalancesToConsolidation(shift.balances);
  const accounts = mapApiShiftBalanceAccounts(shift.balances);
  const balances = Object.fromEntries(Object.entries(source).map(([key, row]) => [key, { ...row, ...drafts[key] }]));
  const readOnly = locked || shift.estado === 'CERRADO';
  function update(currency: CashCurrency, entity: string, field: 'initial' | 'system' | 'systemIncome' | 'systemExpense', value: string) {
    if (readOnly || field === 'initial') return;
    const key = getConsolidationKey(currency, entity);
    const next = { ...draftsRef.current, [key]: { ...draftsRef.current[key], [field]: field === 'system' ? normalizeSignedAccountingMoneyRaw(value) : normalizeAccountingMoneyRaw(value) } };
    draftsRef.current = next;
    setDrafts(next);
  }
  function commit(currency: CashCurrency, entity: string) {
    const key = getConsolidationKey(currency, entity);
    const snapshot = draftsRef.current[key];
    if (readOnly || !snapshot || queued.current.get(key) === snapshot || !accounts[key]) return;
    queued.current.set(key, snapshot);
    const row = { ...source[key], ...snapshot };
    const teledolar = normalizeLookupValue(entity) === 'teledolar';
    const target = shift.database_id;
    const request = (writes.current.get(key) ?? Promise.resolve()).then(async () => {
      if (activeShift.current !== target) return;
      const others = shift.balances.filter(item => item.currency === currency && item.entity === entity && item.account !== accounts[key]);
      const income = parseMoneyValue(row.systemIncome) - others.reduce((sum, item) => sum + Number(item.system_income ?? 0), 0);
      const expense = parseMoneyValue(row.systemExpense) - others.reduce((sum, item) => sum + Number(item.system_expense ?? 0), 0);
      if (teledolar && (income < 0 || expense < 0)) throw new Error('El total es menor que los valores de las otras cuentas de esta entidad. Revise las cuentas antes de guardar.');
      // La celda resume el banco; conserva las otras cuentas al ajustar la primera.
      const amount = teledolar ? income - expense : parseMoneyValue(row.system) - others.reduce((sum, item) => sum + Number(item.system ?? item.calculated ?? item.initial ?? 0), 0);
      const updated = await apiRequest<ShiftDetail>(`/shifts/${target}/account-balances`, { method: 'PUT', body: JSON.stringify({ balances: [{
        account: accounts[key], amount, income: teledolar ? income : undefined, expense: teledolar ? expense : undefined,
      }] }) });
      if (activeShift.current !== target) return;
      onSaved(updated);
      setError('');
      if (draftsRef.current[key] === snapshot) {
        const next = { ...draftsRef.current }; delete next[key];
        draftsRef.current = next; setDrafts(next);
      }
    }).catch(failure => {
      if (activeShift.current === target) setError(failure instanceof Error ? failure.message : 'No fue posible guardar el saldo.');
    }).finally(() => { if (queued.current.get(key) === snapshot) queued.current.delete(key); });
    writes.current.set(key, request);
  }
  return <div className="consolidation-stack cash-workspace-balances">
    {(['NIO', 'USD'] as CashCurrency[]).map(currency => <ConsolidationTable key={currency}
      balances={balances} currency={currency} entities={[...new Set(shift.balances.filter(row => row.currency === currency).map(row => row.entity))]}
      summary={summarizeShiftBalancesByEntity(shift.balances, currency)} title={`Consolidado en ${currency === 'NIO' ? 'Cordobas (NIO)' : 'Dolares (USD)'}`}
      readOnly={readOnly} onBalanceChange={update} onCommit={commit}
      onMoneyInputPaste={(event, money, entity, field) => { event.preventDefault(); update(money, entity, field, event.clipboardData.getData('text')); }}
      onMoneyInputKeyDown={(event, money, entity, field, value) => {
        if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); return; }
        const next = field === 'system' ? getSignedAccountingMoneyKeyValue(event, value) : getAccountingMoneyKeyValue(event, value);
        if (next === undefined) return;
        event.preventDefault();
        if (next !== null) { update(money, entity, field, next); queueAccountingMoneyCaret(event, next); }
      }} />)}
    {error && <p role="alert" className="login-error">{error}</p>}
  </div>;
}

function GeneralConsolidationScreen() {
  const [currencyFilter,setCurrencyFilter]=useState<CurrencySelection>(null);
  const authenticatedUser = readAuthenticatedUser();
  const isCashier = authenticatedUser?.roleCode === 'CAJERO';
  const [currentShiftLoaded, setCurrentShiftLoaded] = useState(false);
  const [movementSummary, setMovementSummary] = useState<Record<CashCurrency, Record<string, { income: number; expense: number }>>>(() => ({
    NIO: {},
    USD: {},
  }));
  const [apiBalances, setApiBalances] = useState<Record<string, ConsolidationBalance>>({});
  const [apiBalanceAccounts, setApiBalanceAccounts] = useState<Record<string, string>>({});
  // Esta vista conserva su propia lista para no reemplazar el historial compartido de Turnos.
  const [shiftRows, setShiftRows] = useState<CrudRow[]>([]);
  const normalizedShifts = useMemo(
    () => shiftRows.map(normalizeShiftRow),
    [shiftRows],
  );
  const openShifts = useMemo(() => normalizedShifts.filter((shift) => shift.status === 'Abierto'), [normalizedShifts]);
  const [historyBranch, setHistoryBranch] = useState('');
  const [historyCashier, setHistoryCashier] = useState('');
  const [historyDate, setHistoryDate] = useState('');
  const historicalMatches = useMemo(
    () => normalizedShifts.filter((shift) =>
      shift.status === 'Cerrado' &&
      (!historyBranch || shift.branch === historyBranch) &&
      (!historyCashier || shift.cashier === historyCashier) &&
      (!historyDate || shift.openedDate === historyDate)),
    [historyBranch, historyCashier, historyDate, normalizedShifts],
  );
  const [selectedShiftId, setSelectedShiftId] = useState(
    () => openShifts[0]?.id || '',
  );
  const selectedShift = !currentShiftLoaded
    ? undefined
    : normalizedShifts.find((shift) => shift.id === selectedShiftId) ||
      openShifts[0] ||
      normalizedShifts[0];
  const accounts = useMemo(
    () => getShiftAccountsForBranch(selectedShift?.branch || ''),
    [selectedShift?.branch],
  );
  const nioEntities = useMemo(
    () => [...new Set([
      ...accounts.filter((account) => account.currency === 'NIO').map((account) => account.entity),
      ...Object.keys(movementSummary.NIO),
    ])],
    [accounts, movementSummary.NIO],
  );
  const usdEntities = useMemo(
    () => [...new Set([
      ...accounts.filter((account) => account.currency === 'USD').map((account) => account.entity),
      ...Object.keys(movementSummary.USD),
    ])],
    [accounts, movementSummary.USD],
  );
  const balances = useMemo(
    () => {
      if (Object.keys(apiBalances).length > 0) {
        return apiBalances;
      }
      return selectedShift
        ? mapShiftBalancesToConsolidation(
            accounts,
            readShiftBankBalances(selectedShift, 'opening'),
            readShiftBankBalances(selectedShift, 'closing'),
          )
        : {};
    },
    [accounts, apiBalances, selectedShift],
  );
  const nioSummary = movementSummary.NIO;
  const usdSummary = movementSummary.USD;

  useEffect(() => {
    if (isCashier) return;
    // El Administrador consulta los turnos abiertos de la API y no datos antiguos del navegador.
    void apiRequest<ShiftDetail[]>('/shifts')
      .then((details) => {
        const rows = details.map(shiftDetailToCrudRow);
        const firstOpen = rows.find((row) => row.status === 'Abierto');
        setShiftRows(rows);
        setSelectedShiftId((current) => rows.some((row) => row.id === current) ? current : firstOpen?.id || '');
      })
      .catch(() => setShiftRows([]))
      .finally(() => setCurrentShiftLoaded(true));
  }, [isCashier]);

  useEffect(() => {
    if (!isCashier) {
      return;
    }
    void apiRequest<ShiftDetail | null>('/shifts/current').then((detail) => {
      if (!detail) {
        setShiftRows([]);
        return;
      }
      const scopedAccounts = getShiftAccountsForBranch(detail.sucursal);
      const openingBalances: ShiftBankBalanceDraft = {};
      const closingBalances: ShiftBankBalanceDraft = {};
      for (const balance of detail.balances) {
        const account = scopedAccounts.find((item) => normalizeLookupValue(item.alias) === normalizeLookupValue(balance.account));
        if (account) {
          openingBalances[account.id] = String(balance.initial ?? '0');
          closingBalances[account.id] = String(balance.system ?? balance.calculated ?? balance.initial ?? '0');
        }
      }
      setMovementSummary({
        NIO: summarizeShiftBalancesByEntity(detail.balances, 'NIO'),
        USD: summarizeShiftBalancesByEntity(detail.balances, 'USD'),
      });
      setApiBalances(mapApiShiftBalancesToConsolidation(detail.balances));
      setApiBalanceAccounts(mapApiShiftBalanceAccounts(detail.balances));
      const row: CrudRow = {
        ...shiftDetailToCrudRow(detail),
        openingBankBalances: serializeShiftBankBalances(openingBalances),
        closingBankBalances: serializeShiftBankBalances(closingBalances),
      };
      setShiftRows([row]);
      setSelectedShiftId(row.id);
    }).catch(() => setShiftRows([])).finally(() => setCurrentShiftLoaded(true));
  }, []);

  useEffect(() => {
    if (isCashier || !selectedShift?.databaseId) {
      return;
    }
    void apiRequest<ShiftDetail>(`/shifts/${selectedShift.databaseId}`).then((detail) => {
      const scopedAccounts = getShiftAccountsForBranch(detail.sucursal);
      const openingBalances: ShiftBankBalanceDraft = {};
      const closingBalances: ShiftBankBalanceDraft = {};
      for (const balance of detail.balances) {
        const account = scopedAccounts.find((item) => normalizeLookupValue(item.alias) === normalizeLookupValue(balance.account));
        if (account) {
          openingBalances[account.id] = String(balance.initial ?? '0');
          closingBalances[account.id] = String(balance.system ?? balance.calculated ?? balance.initial ?? '0');
        }
      }
      setMovementSummary({
        NIO: summarizeShiftBalancesByEntity(detail.balances, 'NIO'),
        USD: summarizeShiftBalancesByEntity(detail.balances, 'USD'),
      });
      setApiBalances(mapApiShiftBalancesToConsolidation(detail.balances));
      setApiBalanceAccounts(mapApiShiftBalanceAccounts(detail.balances));
      setShiftRows((current) => current.map((row) => row.id === selectedShift.id ? {
        ...row,
        openingBankBalances: serializeShiftBankBalances(openingBalances),
        closingBankBalances: serializeShiftBankBalances(closingBalances),
      } : row));
    }).catch(() => setMovementSummary({ NIO: {}, USD: {} }));
  }, [isCashier, selectedShift?.databaseId]);

  useEffect(() => {
    if (selectedShift && selectedShift.id !== selectedShiftId) {
      setSelectedShiftId(selectedShift.id);
    }
  }, [selectedShift, selectedShiftId]);

  useOperationalRefresh(async () => {
    const detail = isCashier
      ? await apiRequest<ShiftDetail | null>('/shifts/current')
      : selectedShift?.databaseId
        ? await apiRequest<ShiftDetail>(`/shifts/${selectedShift.databaseId}`)
        : null;
    if (!detail) {
      setMovementSummary({ NIO: {}, USD: {} });
      setApiBalances({});
      setApiBalanceAccounts({});
      return;
    }
    setMovementSummary({
      NIO: summarizeShiftBalancesByEntity(detail.balances, 'NIO'),
      USD: summarizeShiftBalancesByEntity(detail.balances, 'USD'),
    });
    setApiBalances(mapApiShiftBalancesToConsolidation(detail.balances));
    setApiBalanceAccounts(mapApiShiftBalanceAccounts(detail.balances));
  }, Boolean(isCashier || selectedShift?.databaseId));

  function updateBalance(currency: CashCurrency, entity: string, field: 'initial' | 'system' | 'systemIncome' | 'systemExpense', value: string) {
    if (!selectedShift || selectedShift.status === 'Cerrado' || field === 'initial') {
      return;
    }
    const cleanValue = field === 'system' ? normalizeSignedAccountingMoneyRaw(value) : normalizeAccountingMoneyRaw(value);
    const key = getConsolidationKey(currency, entity);
    const account = getShiftBalanceAccount(accounts, currency, entity);
    const accountAlias = apiBalanceAccounts[key] || account?.alias;
    if (!accountAlias) {
      return;
    }
    const nextBalance = { ...apiBalances[key], [field]: cleanValue };
    const isTeledolar = normalizeLookupValue(entity) === 'teledolar';
    const nextSystemAmount = isTeledolar
      ? parseMoneyValue(nextBalance.systemIncome) - parseMoneyValue(nextBalance.systemExpense)
      : parseMoneyValue(nextBalance.system);
    setApiBalances((current) => ({
      ...current,
      [key]: {
        ...current[key],
        [field]: cleanValue,
      },
    }));
    setShiftRows((currentRows) =>
      currentRows.map((shift) => {
        if (shift.id !== selectedShift.id) {
          return shift;
        }
        const closingBalances = readShiftBankBalances(shift, 'closing');
        return {
          ...shift,
          closingBankBalances: serializeShiftBankBalances({
            ...closingBalances,
            ...(account ? { [account.id]: cleanValue } : {}),
          }),
        };
      }),
    );
    if (selectedShift.databaseId) {
      void apiRequest(`/shifts/${selectedShift.databaseId}/account-balances`, {
        method: 'PUT',
        body: JSON.stringify({ balances: [{
          account: accountAlias,
          amount: nextSystemAmount,
          income: isTeledolar ? parseMoneyValue(nextBalance.systemIncome) : undefined,
          expense: isTeledolar ? parseMoneyValue(nextBalance.systemExpense) : undefined,
        }] }),
      }).catch(() => undefined);
    }
  }

  function handleMoneyInputKeyDown(
    event: KeyboardEvent<HTMLInputElement>,
    currency: CashCurrency,
    entity: string,
    field: 'initial' | 'system' | 'systemIncome' | 'systemExpense',
    currentValue?: string,
  ) {
    const nextValue = field === 'system'
      ? getSignedAccountingMoneyKeyValue(event, currentValue)
      : getAccountingMoneyKeyValue(event, currentValue);
    if (nextValue === undefined) {
      return;
    }
    event.preventDefault();
    if (nextValue !== null) {
      updateBalance(currency, entity, field, nextValue);
      queueAccountingMoneyCaret(event, nextValue);
    }
  }

  function handleMoneyInputPaste(
    event: ClipboardEvent<HTMLInputElement>,
    currency: CashCurrency,
    entity: string,
    field: 'initial' | 'system' | 'systemIncome' | 'systemExpense',
  ) {
    event.preventDefault();
    updateBalance(currency, entity, field, event.clipboardData.getData('text'));
  }

  return (
    <section className="screen-stack">
      <article className="panel">
        <div className="panel__header table-panel-header">
          <div>
            <p>Conciliacion por entidad</p>
            <h2>Consolidado de montos generales</h2>
          </div>
          <CurrencyFilter value={currencyFilter} onChange={setCurrencyFilter}/>
          {!isCashier && <div className="consolidation-shift-groups">
            <label className="consolidation-shift-selector">
              Turnos abiertos
              <select value={openShifts.some((shift) => shift.id === selectedShiftId) ? selectedShiftId : ''} onChange={(event) => setSelectedShiftId(event.target.value)}>
                <option value="">Seleccionar</option>
                {openShifts.map((shift) => (
                <option key={shift.id} value={shift.id}>
                  {shift.id} · {shift.cashier} · {shift.branch} · {shift.status}
                </option>
                ))}
              </select>
            </label>
            <fieldset className="consolidation-history-filters">
              <legend>Turnos históricos</legend>
              <select aria-label="Sucursal histórica" value={historyBranch} onChange={(event) => { setHistoryBranch(event.target.value); setSelectedShiftId(''); }}>
                <option value="">Sucursal</option>
                {[...new Set(normalizedShifts.map((shift) => shift.branch))].map((branch) => <option key={branch}>{branch}</option>)}
              </select>
              <select aria-label="Cajero histórico" value={historyCashier} onChange={(event) => { setHistoryCashier(event.target.value); setSelectedShiftId(''); }}>
                <option value="">Cajero</option>
                {[...new Set(normalizedShifts.filter((shift) => !historyBranch || shift.branch === historyBranch).map((shift) => shift.cashier))].map((cashier) => <option key={cashier}>{cashier}</option>)}
              </select>
              <input aria-label="Día histórico" type="date" value={historyDate} onChange={(event) => { setHistoryDate(event.target.value); setSelectedShiftId(''); }} />
              <select aria-label="Turno histórico" value={historicalMatches.some((shift) => shift.id === selectedShiftId) ? selectedShiftId : ''} onChange={(event) => setSelectedShiftId(event.target.value)}>
                <option value="">{historicalMatches.length ? 'Seleccionar turno' : 'Sin coincidencias'}</option>
                {historicalMatches.map((shift) => <option key={shift.id} value={shift.id}>{shift.id} · {shift.openedAt}</option>)}
              </select>
            </fieldset>
          </div>}
        </div>

        {selectedShift ? (
          <div className="consolidation-stack">
            {currencyVisible(currencyFilter,'NIO')&&<ConsolidationTable
              balances={balances}
              currency="NIO"
              entities={nioEntities}
              summary={nioSummary}
              title="Consolidado en Cordobas (NIO)"
              readOnly={selectedShift.status === 'Cerrado'}
              onMoneyInputKeyDown={handleMoneyInputKeyDown}
              onMoneyInputPaste={handleMoneyInputPaste}
              onBalanceChange={updateBalance}
            />}
            {currencyVisible(currencyFilter,'USD')&&<ConsolidationTable
              balances={balances}
              currency="USD"
              entities={usdEntities}
              summary={usdSummary}
              title="Consolidado en Dolares (USD)"
              readOnly={selectedShift.status === 'Cerrado'}
              onMoneyInputKeyDown={handleMoneyInputKeyDown}
              onMoneyInputPaste={handleMoneyInputPaste}
              onBalanceChange={updateBalance}
            />}
          </div>
        ) : (
          <div className="empty-state">No hay turnos disponibles para mostrar saldos.</div>
        )}
      </article>
    </section>
  );
}

function ConsolidationTable({
  balances,
  currency,
  entities,
  summary,
  title,
  readOnly,
  onBalanceChange,
  onMoneyInputKeyDown,
  onMoneyInputPaste,
  onCommit,
}: {
  balances: Record<string, ConsolidationBalance>;
  currency: CashCurrency;
  entities: string[];
  summary: Record<string, { income: number; expense: number }>;
  title: string;
  readOnly?: boolean;
  onCommit?: (currency: CashCurrency, entity: string) => void;
  onBalanceChange: (currency: CashCurrency, entity: string, field: 'initial' | 'system' | 'systemIncome' | 'systemExpense', value: string) => void;
  onMoneyInputKeyDown: (
    event: KeyboardEvent<HTMLInputElement>,
    currency: CashCurrency,
    entity: string,
    field: 'initial' | 'system' | 'systemIncome' | 'systemExpense',
    currentValue?: string,
  ) => void;
  onMoneyInputPaste: (
    event: ClipboardEvent<HTMLInputElement>,
    currency: CashCurrency,
    entity: string,
    field: 'initial' | 'system' | 'systemIncome' | 'systemExpense',
  ) => void;
}) {
  const [editingField, setEditingField] = useState('');
  function inputValue(key: string, value?: string) {
    return onCommit && editingField === key ? String(value ?? '').replace(/,/g, '') : formatConsolidationInput(value);
  }
  function inputFocus(event: React.FocusEvent<HTMLInputElement>, key: string) {
    // Cambia a texto editable antes de seleccionar; evita mover la seleccion al reformatear.
    if (onCommit) flushSync(() => setEditingField(key));
    event.currentTarget.select();
  }
  function inputBlur(entity: string) {
    setEditingField('');
    onCommit?.(currency, entity);
  }
  function inputKeyDown(event: KeyboardEvent<HTMLInputElement>, entity: string, field: 'system' | 'systemIncome' | 'systemExpense', value?: string) {
    if (!onCommit) { onMoneyInputKeyDown(event, currency, entity, field, value); return; }
    if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur(); }
  }
  const totals = entities.reduce(
    (acc, entity) => {
      const key = getConsolidationKey(currency, entity);
      const rowBalance = balances[key] ?? {};
      const movement = summary[entity] ?? { income: 0, expense: 0 };
      const initial = parseConsolidationValue(rowBalance.initial);
      const isTeledolar = normalizeLookupValue(entity) === 'teledolar';
      const system = isTeledolar
        ? parseConsolidationValue(rowBalance.systemIncome) - parseConsolidationValue(rowBalance.systemExpense)
        : parseConsolidationValue(rowBalance.system);
      const finalBalance = normalizeLookupValue(entity) === 'pex'
        ? initial - movement.income + movement.expense
        : initial + movement.income - movement.expense;
      acc.initial += initial;
      acc.income += movement.income;
      acc.expense += movement.expense;
      acc.finalBalance += finalBalance;
      acc.system += system;
      acc.difference += system - finalBalance;
      return acc;
    },
    { initial: 0, income: 0, expense: 0, finalBalance: 0, system: 0, difference: 0 },
  );

  return (
    <section className={`consolidation-card consolidation-card--${currency.toLowerCase()}`}>
      <div className="consolidation-card__header">
        <h3>{title}</h3>
      </div>

      <div className="table-wrap">
        <table className="consolidation-table">
          <colgroup>
            <col className="consolidation-col-bank" />
            <col className="consolidation-col-money" />
            <col className="consolidation-col-money" />
            <col className="consolidation-col-money" />
            <col className="consolidation-col-money" />
            <col className="consolidation-col-money" />
            <col className="consolidation-col-difference" />
          </colgroup>
          <thead>
            <tr>
              <th>Banco</th>
              <th>Saldo inicial</th>
              <th>Ingresos</th>
              <th>Egresos</th>
              <th>Saldo final</th>
              <th>Saldo sistema</th>
              <th>Diferencia</th>
            </tr>
          </thead>
          <tbody>
            {entities.map((entity) => {
              const key = getConsolidationKey(currency, entity);
              const rowBalance = balances[key] ?? {};
              const movement = summary[entity] ?? { income: 0, expense: 0 };
              const initial = parseConsolidationValue(rowBalance.initial);
              const isTeledolar = normalizeLookupValue(entity) === 'teledolar';
              const systemIncome = parseConsolidationValue(rowBalance.systemIncome);
              const systemExpense = parseConsolidationValue(rowBalance.systemExpense);
              const system = isTeledolar
                ? systemIncome - systemExpense
                : parseConsolidationValue(rowBalance.system);
              const finalBalance = normalizeLookupValue(entity) === 'pex'
                ? initial - movement.income + movement.expense
                : initial + movement.income - movement.expense;
              const difference = system - finalBalance;
              return (
                <tr key={key}>
                  <td className="consolidation-entity-cell">{entity}</td>
                  <td className="consolidation-money-cell">
                    <MoneyAmount currency={currency} value={initial} />
                  </td>
                  <td className="consolidation-money-cell">
                    <MoneyAmount currency={currency} value={movement.income} />
                  </td>
                  <td className="consolidation-money-cell">
                    <MoneyAmount currency={currency} value={movement.expense} />
                  </td>
                  <td className="consolidation-money-cell">
                    <MoneyAmount currency={currency} value={finalBalance} />
                  </td>
                  <td>
                    {isTeledolar ? <div className="teledolar-system-inputs">
                      <label>Pagos
                        <span className="consolidation-input-wrap"><span>{getCurrencySymbol(currency)}</span><input
                          className="consolidation-input" inputMode="decimal"
                          value={inputValue(`${key}:income`, rowBalance.systemIncome)} readOnly={readOnly}
                          onChange={(event) => onBalanceChange(currency, entity, 'systemIncome', event.target.value)}
                          onKeyDown={(event) => inputKeyDown(event, entity, 'systemIncome', rowBalance.systemIncome)}
                          onPaste={(event) => onMoneyInputPaste(event, currency, entity, 'systemIncome')}
                          onFocus={(event) => inputFocus(event, `${key}:income`)}
                          aria-label={`Saldo sistema Pagos ${entity} ${currency}`}
                          onBlur={() => inputBlur(entity)}
                          placeholder="0.00"
                        /></span>
                      </label>
                      <label>Envíos
                        <span className="consolidation-input-wrap"><span>{getCurrencySymbol(currency)}</span><input
                          className="consolidation-input" inputMode="decimal"
                          value={inputValue(`${key}:expense`, rowBalance.systemExpense)} readOnly={readOnly}
                          onChange={(event) => onBalanceChange(currency, entity, 'systemExpense', event.target.value)}
                          onKeyDown={(event) => inputKeyDown(event, entity, 'systemExpense', rowBalance.systemExpense)}
                          onPaste={(event) => onMoneyInputPaste(event, currency, entity, 'systemExpense')}
                          onFocus={(event) => inputFocus(event, `${key}:expense`)}
                          aria-label={`Saldo sistema Envíos ${entity} ${currency}`}
                          onBlur={() => inputBlur(entity)}
                          placeholder="0.00"
                        /></span>
                      </label>
                    </div> : <div className="consolidation-input-wrap">
                      <span>{getCurrencySymbol(currency)}</span>
                      <input
                        className="consolidation-input"
                        inputMode="decimal"
                        aria-label={`Saldo sistema ${entity} ${currency}`}
                        onBlur={() => inputBlur(entity)}
                        value={inputValue(`${key}:system`, rowBalance.system)}
                        readOnly={readOnly}
                        onChange={(event) => onBalanceChange(currency, entity, 'system', event.target.value)}
                        onKeyDown={(event) => inputKeyDown(event, entity, 'system', rowBalance.system)}
                        onPaste={(event) => onMoneyInputPaste(event, currency, entity, 'system')}
                        onFocus={(event) => inputFocus(event, `${key}:system`)}
                        onClick={(event) => { if (!onCommit) event.currentTarget.select(); }}
                        placeholder="0.00"
                      />
                    </div>}
                  </td>
                  <td>{isTeledolar ? <div className="teledolar-differences">
                    <span>{copyableBalanceDifference(systemIncome - movement.income, currency, 'Teledolar Pago')}</span>
                    <span>{copyableBalanceDifference(systemExpense - movement.expense, currency, 'Teledolar Envío')}</span>
                  </div> : copyableBalanceDifference(difference, currency, entity)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              <td><MoneyAmount currency={currency} value={totals.initial} /></td>
              <td><MoneyAmount currency={currency} value={totals.income} /></td>
              <td><MoneyAmount currency={currency} value={totals.expense} /></td>
              <td><MoneyAmount currency={currency} value={totals.finalBalance} /></td>
              <td><MoneyAmount currency={currency} value={totals.system} /></td>
              <td>{copyableBalanceDifference(totals.difference, currency, 'Total')}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

function MoneyAmount({ currency, value }: { currency: CashCurrency; value: number }) {
  return (
    <span className="money-split">
      <span>{getCurrencySymbol(currency)}</span>
      <strong>{formatMoneyNumber(value)}</strong>
    </span>
  );
}

function ExchangeCalculator({ onClose }: { onClose: () => void }) {
  const [rate] = useState<ExchangeRate>(() => readExchangeRate());
  const [rateKind, setRateKind] = useState<ExchangeRateKind>('Compra');
  const [inputCurrency, setInputCurrency] = useState<CashCurrency>('USD');
  const [amount, setAmount] = useState('');
  const panelRef = useRef<HTMLElement>(null);
  const dragOffsetRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const [position, setPosition] = useState(() => ({
    x: Math.max(12, window.innerWidth - 356),
    y: 92,
  }));
  const rateValue = getTransactionRateValue(rate, rateKind);
  const amountValue = parseMoneyValue(amount);
  const resultCurrency: CashCurrency = inputCurrency === 'USD' ? 'NIO' : 'USD';
  const resultValue = inputCurrency === 'USD' ? amountValue * rateValue : amountValue / rateValue;

  function handleAmountKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const nextValue = getAccountingMoneyKeyValue(event, amount);
    if (nextValue === undefined) {
      return;
    }
    event.preventDefault();
    if (nextValue !== null) {
      setAmount(nextValue);
      queueAccountingMoneyCaret(event, nextValue);
    }
  }

  function handleAmountPaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    setAmount(normalizeAccountingMoneyRaw(event.clipboardData.getData('text')));
  }

  function handleDragStart(event: ReactPointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest('button')) {
      return;
    }
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) {
      return;
    }
    dragOffsetRef.current = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      pointerId: event.pointerId,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleDragMove(event: ReactPointerEvent<HTMLDivElement>) {
    const dragOffset = dragOffsetRef.current;
    const panel = panelRef.current;
    if (!dragOffset || dragOffset.pointerId !== event.pointerId || !panel) {
      return;
    }
    const rect = panel.getBoundingClientRect();
    const maxX = Math.max(8, window.innerWidth - rect.width - 8);
    const maxY = Math.max(8, window.innerHeight - rect.height - 8);
    setPosition({
      x: Math.min(maxX, Math.max(8, event.clientX - dragOffset.x)),
      y: Math.min(maxY, Math.max(8, event.clientY - dragOffset.y)),
    });
  }

  function handleDragEnd(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragOffsetRef.current?.pointerId !== event.pointerId) {
      return;
    }
    dragOffsetRef.current = null;
    event.currentTarget.releasePointerCapture(event.pointerId);
  }

  return (
    <section
      className="exchange-calculator"
      ref={panelRef}
      role="dialog"
      aria-label="Calculadora de compra y venta de dolares"
      style={{ left: position.x, top: position.y }}
    >
      <div
        className="exchange-calculator__header"
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onPointerCancel={handleDragEnd}
      >
        <div>
          <GripHorizontal size={16} />
          <strong>Consulta de cambio</strong>
        </div>
        <button type="button" className="icon-button close-button" onClick={onClose} aria-label="Cerrar calculadora">
          <X size={16} />
        </button>
      </div>

      <div className="exchange-calculator__body">
        <div className="exchange-calculator__rate">
          <div>
            <span>Tasa utilizada</span>
            <strong>{rateKind} C$ {formatRateDisplay(String(rateValue))}</strong>
          </div>
          <button
            type="button"
            className="transaction-rate-toggle"
            onClick={() => setRateKind((current) => (current === 'Compra' ? 'Venta' : 'Compra'))}
            aria-label={`Cambiar a tasa de ${rateKind === 'Compra' ? 'Venta' : 'Compra'}`}
            title={`Usar tasa de ${rateKind === 'Compra' ? 'Venta' : 'Compra'}`}
          >
            <RefreshCw size={15} />
          </button>
        </div>

        <div className="currency-filter exchange-calculator__currency" aria-label="Moneda que se digitara">
          <button
            type="button"
            className={`currency-filter__button currency-filter__button--nio ${inputCurrency === 'NIO' ? 'currency-filter__button--active' : ''}`}
            onClick={() => setInputCurrency('NIO')}
          >
            C$
          </button>
          <button
            type="button"
            className={`currency-filter__button currency-filter__button--usd ${inputCurrency === 'USD' ? 'currency-filter__button--active' : ''}`}
            onClick={() => setInputCurrency('USD')}
          >
            $
          </button>
        </div>

        <label className="form-field">
          Cantidad a convertir
          <div className="exchange-calculator__money-field">
            <span>{getCurrencySymbol(inputCurrency)}</span>
            <input
              autoFocus
              inputMode="decimal"
              value={formatAccountingMoneyInput(amount)}
              onChange={(event) => setAmount(normalizeAccountingMoneyRaw(event.target.value))}
              onKeyDown={handleAmountKeyDown}
              onPaste={handleAmountPaste}
              onFocus={(event) => placeAccountingMoneyCaretBeforeDecimals(event.currentTarget)}
              onClick={(event) => placeAccountingMoneyCaretBeforeDecimals(event.currentTarget)}
              placeholder="0.00"
            />
          </div>
        </label>

        <label className="form-field">
          Resultado
          <div className="exchange-calculator__money-field exchange-calculator__money-field--result">
            <span>{getCurrencySymbol(resultCurrency)}</span>
            <input
              value={formatMoneyNumber(Number.isFinite(resultValue) ? resultValue : 0)}
              readOnly
              aria-label={`Resultado en ${resultCurrency}`}
            />
          </div>
        </label>
      </div>
    </section>
  );
}

function evaluateBasicExpression(source: string) {
  const normalizedSource = source.replace(/\s/g, '').replace(/,/g, '.');
  const tokens = normalizedSource.match(/\d+(?:\.\d+)?|[()+\-*/]/g) ?? [];
  if (!tokens.length || tokens.join('') !== normalizedSource) return null;
  let index = 0;
  const parseFactor = (): number | null => {
    const token = tokens[index++];
    if (token === '-') {
      const value = parseFactor();
      return value === null ? null : -value;
    }
    if (token === '(') {
      const value = parseExpression();
      if (tokens[index++] !== ')') return null;
      return value;
    }
    const value = Number(token);
    return Number.isFinite(value) ? value : null;
  };
  const parseTerm = (): number | null => {
    let value = parseFactor();
    while (value !== null && ['*', '/'].includes(tokens[index])) {
      const operator = tokens[index++];
      const right = parseFactor();
      if (right === null || (operator === '/' && right === 0)) return null;
      value = operator === '*' ? value * right : value / right;
    }
    return value;
  };
  const parseExpression = (): number | null => {
    let value = parseTerm();
    while (value !== null && ['+', '-'].includes(tokens[index])) {
      const operator = tokens[index++];
      const right = parseTerm();
      if (right === null) return null;
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  };
  const result = parseExpression();
  return index === tokens.length && result !== null && Number.isFinite(result) ? result : null;
}

type CalculatorHistoryItem = { id: number; expression: string; result: number };

function DigitalCalculator({ onClose }: { onClose: () => void }) {
  const [expression, setExpression] = useState('');
  const [history, setHistory] = useState<CalculatorHistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [error, setError] = useState('');
  const panelRef = useRef<HTMLElement>(null);
  const displayRef = useRef<HTMLInputElement>(null);
  const dragOffsetRef = useRef<{ x:number; y:number; pointerId:number } | null>(null);
  const [position, setPosition] = useState({ x:16, y:92 });

  function calculate(value = expression, historyId?: number) {
    const result = evaluateBasicExpression(value);
    if (result === null) { setError('Revise la operación.'); return; }
    setError('');
    setExpression(String(Number(result.toFixed(8))));
    setHistory((current) => historyId
      ? current.map((item) => item.id === historyId ? { ...item, expression:value, result } : item)
      : [{ id:Date.now(), expression:value, result }, ...current].slice(0, 12));
  }

  function append(value: string) {
    setError('');
    setExpression((current) => `${current}${value}`);
  }

  function handleDragStart(event: ReactPointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest('button')) return;
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragOffsetRef.current = { x:event.clientX-rect.left, y:event.clientY-rect.top, pointerId:event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleDragMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragOffsetRef.current;
    const panel = panelRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !panel) return;
    const rect = panel.getBoundingClientRect();
    setPosition({
      x:Math.max(8, Math.min(window.innerWidth-rect.width-8, event.clientX-drag.x)),
      y:Math.max(8, Math.min(window.innerHeight-rect.height-8, event.clientY-drag.y)),
    });
  }

  function handleDragEnd(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragOffsetRef.current?.pointerId !== event.pointerId) return;
    dragOffsetRef.current = null;
    event.currentTarget.releasePointerCapture(event.pointerId);
  }

  return <section className="digital-calculator" ref={panelRef} role="dialog" aria-label="Calculadora digital" style={{left:position.x,top:position.y}}>
    <div className="exchange-calculator__header" onPointerDown={handleDragStart} onPointerMove={handleDragMove} onPointerUp={handleDragEnd} onPointerCancel={handleDragEnd}>
      <div><GripHorizontal size={16}/><strong>Calculadora</strong></div>
      <div className="digital-calculator__header-actions"><button type="button" className={`icon-button ${showHistory ? 'icon-button--active':''}`} title="Llamar historial" onClick={()=>setShowHistory((current)=>!current)}><RotateCcw size={15}/></button><button type="button" className="icon-button close-button" aria-label="Cerrar calculadora" onClick={onClose}><X size={16}/></button></div>
    </div>
    <div className="digital-calculator__body">
      <label className="digital-calculator__display">Operación<input ref={displayRef} autoFocus value={expression} onChange={(event)=>setExpression(event.target.value.replace(/[^0-9+\-*/().,\s]/g,''))} onKeyDown={(event)=>{if(event.key==='Enter'){event.preventDefault();calculate();}}} placeholder="0"/></label>
      {error && <span className="digital-calculator__error">{error}</span>}
      <div className="digital-calculator__keys" onMouseDown={(event)=>event.preventDefault()} onClickCapture={()=>displayRef.current?.focus()}>
        <button type="button" className="digital-calculator__clear" onClick={()=>{setExpression('');setError('')}}>C</button><button type="button" onClick={()=>setExpression((current)=>current.slice(0,-1))}>⌫</button><button type="button" className="digital-calculator__operator" onClick={()=>append('/')}>÷</button><button type="button" className="digital-calculator__operator" onClick={()=>append('*')}>×</button>
        {['7','8','9','-','4','5','6','+','1','2','3','.'].map((key)=><button type="button" key={key} className={['-','+'].includes(key)?'digital-calculator__operator':''} onClick={()=>append(key)}>{key}</button>)}
        <button type="button" className="digital-calculator__zero" onClick={()=>append('0')}>0</button><button type="button" onClick={()=>append('00')}>00</button><button type="button" className="digital-calculator__equals" onClick={()=>calculate()}>=</button>
      </div>
      {showHistory && <section className="digital-calculator__history"><header><strong>Historial</strong>{history.length>0&&<button type="button" className="icon-button" title="Limpiar historial" onClick={()=>setHistory([])}><Trash2 size={14}/></button>}</header>{history.length ? history.map((item)=><div key={item.id}><input value={item.expression} onChange={(event)=>setHistory((current)=>current.map((entry)=>entry.id===item.id?{...entry,expression:event.target.value}:entry))}/><button type="button" onClick={()=>calculate(item.expression,item.id)}>= {formatMoneyNumber(item.result)}</button><button type="button" className="icon-button" title="Usar resultado" onClick={()=>setExpression(String(item.result))}><ChevronLeft size={14}/></button></div>) : <span>Sin cálculos todavía.</span>}</section>}
    </div>
  </section>;
}

function copyableBalanceDifference(value: number, currency: CashCurrency, entity: string) {
  const description = Math.abs(value) < 0.005 ? '---' : `${value > 0 ? 'Sobra' : 'Falta'} ${formatCashCountMoney(Math.abs(value), currency)}`;
  return <CopyOnDoubleClick text={`En ${entity} *${description}*`} label={`Copiar diferencia de ${entity} ${currency}`}>
    {renderDifference(value, currency)}
  </CopyOnDoubleClick>;
}

function renderDifference(
  value: number,
  currency: CashCurrency,
  {
    positiveLabel = 'Sobra',
    negativeLabel = 'Falta',
    positiveTone = 'surplus',
    negativeTone = 'shortage',
  }: {
    positiveLabel?: string;
    negativeLabel?: string;
    positiveTone?: 'surplus' | 'shortage';
    negativeTone?: 'surplus' | 'shortage';
  } = {},
) {
  if (Math.abs(value) < 0.005) {
    return <span className="difference-badge difference-badge--ok">---</span>;
  }

  const isSurplus = value > 0;
  const label = isSurplus ? positiveLabel : negativeLabel;
  const tone = isSurplus ? positiveTone : negativeTone;
  return (
    <span className={`difference-badge difference-badge--${tone}`}>
      {isSurplus ? <ArrowUpRight size={14} /> : <ArrowDownLeft size={14} />}
      {label ? `${label} ` : ''}
      {formatCashCountMoney(Math.abs(value), currency)}
    </span>
  );
}

function ShiftTable({
  config,
  onOpenShiftClose,
}: {
  config: CrudConfig;
  onOpenShiftClose: (shiftId: string) => Promise<void>;
}) {
  const [currencyFilter,setCurrencyFilter]=useState<CurrencySelection>(null);
  const [rows, setRows] = usePersistentRows(config.storageKey, config.rows);
  const [query, setQuery] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'closed'>('all');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sortKey, setSortKey] = useState<string | null>('openedAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [modal, setModal] = useState<{ mode: 'open' | 'edit' | 'close' | 'view'; row: CrudRow } | null>(null);
  const [branchCatalog, setBranchCatalog] = useState<BranchCatalogRow[]>([]);
  const authenticatedUser = readAuthenticatedUser();
  const isBoss = authenticatedUser?.roleCode === 'JEFA';

  async function reloadShifts() {
    const databaseRows = await apiRequest<ShiftDetail[]>('/shifts');
    setRows(databaseRows.map(shiftDetailToCrudRow));
  }

  useEffect(() => {
    void Promise.all([
      reloadShifts(),
      apiRequest<BranchCatalogRow[]>('/catalogs/sucursales').then(setBranchCatalog),
    ]).catch(() => undefined);
  }, []);

  useOperationalRefresh(reloadShifts, !modal);

  const activeBranchNames = useMemo(
    () => {
      const activeBranches = branchCatalog.filter((branch) => branch.estado === 'ACTIVO');
      const configuredNames = getAvailableBranchNames();
      const configuredActiveNames = configuredNames
        .map((name) =>
          activeBranches.find(
            (branch) => normalizeLookupValue(branch.nombre) === normalizeLookupValue(name),
          )?.nombre,
        )
        .filter((name): name is string => Boolean(name));
      const remainingNames = activeBranches
        .map((branch) => branch.nombre)
        .filter(
          (name) =>
            !configuredActiveNames.some(
              (configuredName) => normalizeLookupValue(configuredName) === normalizeLookupValue(name),
            ),
        );
      return [...configuredActiveNames, ...remainingNames];
    },
    [branchCatalog],
  );

  const columns = useMemo(() => getVisibleColumns(config), [config]);
  const normalizedRows = useMemo(() => rows.map(row=>{
    const normalized=normalizeShiftRow(row);
    return currencyFilter?{...normalized,openingCash:formatCurrencyValue(normalized[currencyFilter==='NIO'?'openingNio':'openingUsd'],currencyFilter),
      closingCash:normalized.closingCash?formatCurrencyValue(normalized[currencyFilter==='NIO'?'closingNio':'closingUsd'],currencyFilter):''}:normalized;
  }), [rows,currencyFilter]);

  const processedRows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const filtered = normalizedRows.filter((row) => {
      const matchesInactive = showInactive || !isInactive(row);
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'open' && row.status !== 'Cerrado') ||
        (statusFilter === 'closed' && row.status === 'Cerrado');
      const matchesQuery =
        !normalizedQuery ||
        Object.values(row).some((value) => String(value).toLowerCase().includes(normalizedQuery));
      const matchesColumnFilters = Object.entries(filters).every(([key, value]) => {
        const column = columns.find((item) => item.key === key);
        const cellValue = column ? getCellValue(row, column) : row[key] ?? '';
        return !value || String(cellValue).toLowerCase().includes(value.toLowerCase());
      });
      return matchesInactive && matchesStatus && matchesQuery && matchesColumnFilters;
    });

    if (!sortKey || !sortDirection) {
      return filtered;
    }

    return [...filtered].sort((a, b) => {
      // Se ordena por la fecha real, no por el texto localizado que se muestra en la tabla.
      if (sortKey === 'openedAt') {
        const firstTimestamp = Number(a.sortTimestamp || 0);
        const secondTimestamp = Number(b.sortTimestamp || 0);
        return sortDirection === 'asc'
          ? firstTimestamp - secondTimestamp
          : secondTimestamp - firstTimestamp;
      }
      const column = columns.find((item) => item.key === sortKey);
      const first = String(column ? getCellValue(a, column) : a[sortKey] ?? '').toLowerCase();
      const second = String(column ? getCellValue(b, column) : b[sortKey] ?? '').toLowerCase();
      return sortDirection === 'asc' ? first.localeCompare(second) : second.localeCompare(first);
    });
  }, [columns, filters, normalizedRows, query, showInactive, sortDirection, sortKey, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(processedRows.length / pageSize));
  const pageRows = processedRows.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [filters, pageSize, query, showInactive, statusFilter]);

  function openCreateModal() {
    const branch = activeBranchNames[0] || getAvailableBranchNames()[0] || 'Tienda principal';
    const branchId = branchCatalog.find(
      (candidate) => normalizeLookupValue(candidate.nombre) === normalizeLookupValue(branch),
    )?.id ?? '';
    const cashier = getDatabaseCashiersForBranch(branchCatalog, branch)[0] || '';
    setModal({
      mode: 'open',
      row: {
        id: nextReadableId(rows, config.idPrefix),
        branchId,
        branch,
        register: getNextShiftRegister(branch, rows),
        cashier,
        openingNio: '',
        openingUsd: '',
        openingCashCountNio: '{}',
        openingCashCountUsd: '{}',
        openingNotes: '',
        status: 'Abierto',
      },
    });
  }

  async function openEditModal(row: CrudRow) {
    if (!row.databaseId) {
      return;
    }
    const detail = await apiRequest<ShiftDetail>(`/shifts/${row.databaseId}`);
    setModal({ mode: 'edit', row: shiftDetailToEditableRow(detail) });
  }

  async function openShiftViewModal(row: CrudRow) {
    if (!row.databaseId) return;
    const detail = await apiRequest<ShiftDetail>(`/shifts/${row.databaseId}`);
    setModal({ mode: 'view', row: shiftDetailToEditableRow(detail) });
  }

  function openCloseModal(row: CrudRow) {
    if (row.databaseId) {
      void onOpenShiftClose(row.databaseId);
    }
  }

  async function saveShift(row: CrudRow, mode: 'open' | 'edit' | 'close', prepared = false) {
    const normalizedRow = normalizeShiftRow(row);
    if (mode === 'open' || mode === 'edit') {
      const openingCounts = {
        NIO: readShiftCashCount(normalizedRow, 'NIO', 'opening'),
        USD: readShiftCashCount(normalizedRow, 'USD', 'opening'),
      };
      const balanceDraft = readShiftBankBalances(normalizedRow, 'opening');
      const accounts = getShiftAccountsForBranch(normalizedRow.branch);
      const selectedBranch = branchCatalog.find(
        (branch) => normalizeLookupValue(branch.nombre) === normalizeLookupValue(normalizedRow.branch),
      );
      if (mode === 'edit' && !normalizedRow.databaseId) {
        throw new Error('El turno no tiene un identificador de base de datos valido.');
      }
      if (mode === 'edit' && normalizedRow.status === 'Cerrado') {
        const closingCounts = {
          NIO: readShiftCashCount(normalizedRow, 'NIO', 'closing'),
          USD: readShiftCashCount(normalizedRow, 'USD', 'closing'),
        };
        const closingBalanceDraft = readShiftBankBalances(normalizedRow, 'closing');
        await apiRequest(`/shifts/${normalizedRow.databaseId}/closed`, {
          method: 'PUT',
          body: JSON.stringify({
            opening: {
              notes: normalizedRow.openingNotes || '',
              counts: {
                NIO: cashCountPayload(openingCounts.NIO).NIO,
                USD: cashCountPayload(openingCounts.USD).USD,
              },
              balances: accounts.map((account) => ({
                account: account.alias,
                amount: parseMoneyValue(balanceDraft[account.id]),
                income: normalizeLookupValue(account.entity) === 'teledolar' ? parseMoneyValue(balanceDraft[`${account.id}:income`]) : undefined,
                expense: normalizeLookupValue(account.entity) === 'teledolar' ? parseMoneyValue(balanceDraft[`${account.id}:expense`]) : undefined,
              })),
            },
            closing: {
              notes: normalizedRow.closingNotes || '',
              changeNio: parseMoneyValue(normalizedRow.changeNio),
              counts: {
                NIO: cashCountPayload(closingCounts.NIO).NIO,
                USD: cashCountPayload(closingCounts.USD).USD,
              },
              balances: accounts.map((account) => {
                const isTeledolar = normalizeLookupValue(account.entity) === 'teledolar';
                const income = parseMoneyValue(closingBalanceDraft[`${account.id}:income`]);
                const expense = parseMoneyValue(closingBalanceDraft[`${account.id}:expense`]);
                return {
                  account: account.alias,
                  amount: isTeledolar ? income - expense : parseMoneyValue(closingBalanceDraft[account.id]),
                  income: isTeledolar ? income : undefined,
                  expense: isTeledolar ? expense : undefined,
                };
              }),
            },
          }),
        });
        await reloadShifts();
        setModal(null);
        announceOperationalDataChange();
        return;
      }
      await apiRequest(mode === 'open' ? '/shifts' : `/shifts/${normalizedRow.databaseId}`, {
        method: mode === 'open' ? 'POST' : 'PUT',
        body: JSON.stringify({
          branchId: selectedBranch?.id || normalizedRow.branchId || undefined,
          branch: normalizedRow.branch,
          register: normalizedRow.register,
          cashier: normalizedRow.cashier,
          notes: normalizedRow.openingNotes || '',
          counts: {
            NIO: cashCountPayload(openingCounts.NIO).NIO,
            USD: cashCountPayload(openingCounts.USD).USD,
          },
          balances: accounts.map((account) => ({
            account: account.alias,
            amount: parseMoneyValue(balanceDraft[account.id]),
            income: normalizeLookupValue(account.entity) === 'teledolar' ? parseMoneyValue(balanceDraft[`${account.id}:income`]) : undefined,
            expense: normalizeLookupValue(account.entity) === 'teledolar' ? parseMoneyValue(balanceDraft[`${account.id}:expense`]) : undefined,
          })),
          prepared: mode === 'open' ? prepared : undefined,
        }),
      });
      await reloadShifts();
      setModal(null);
      announceOperationalDataChange();
      return;
    }
    throw new Error('El cierre debe realizarse desde el formulario unificado.');
  }

  async function openPreparedShift(row: CrudRow) {
    if (!row.databaseId) return;
    await apiRequest(`/shifts/${row.databaseId}/open-prepared`, { method: 'POST' });
    await reloadShifts();
    announceOperationalDataChange();
  }

  function cycleShiftStatusFilter() {
    setStatusFilter((current) => {
      if (current === 'all') {
        return 'open';
      }
      if (current === 'open') {
        return 'closed';
      }
      return 'all';
    });
  }

  function cycleSort(columnKey: string) {
    if (sortKey !== columnKey) {
      setSortKey(columnKey);
      setSortDirection('desc');
      return;
    }
    if (sortDirection === 'desc') {
      setSortDirection('asc');
      return;
    }
    setSortKey(columnKey);
    setSortDirection('desc');
  }

  const filterTitle =
    statusFilter === 'all' ? 'Todos los turnos' : statusFilter === 'open' ? 'Turnos abiertos' : 'Turnos cerrados';

  return (
    <section className="screen-stack">
      <article className="panel">
        <div className="panel__header table-panel-header">
          <div>
            <p>{config.description}</p>
            <h2>{config.title}</h2>
          </div>
          <div className="action-row">
            <CurrencyFilter value={currencyFilter} onChange={value=>{setCurrencyFilter(value);setPage(1);}}/>
            <button type="button" className="secondary-button export-button export-button--excel" title="Exportar Excel" aria-label="Exportar Excel" onClick={() => void exportExcel(config, columns, processedRows)}>
              <FileSpreadsheet size={17} />
            </button>
            <button type="button" className="secondary-button export-button export-button--pdf" title="Exportar PDF" aria-label="Exportar PDF" onClick={() => void exportPdf(config, columns, processedRows)}>
              <FileText size={17} />
            </button>
            {isBoss && (
              <button type="button" className="primary-button" onClick={openCreateModal}>
                <Plus size={17} />
                Agregar
              </button>
            )}
          </div>
        </div>

        <div className="table-toolbar">
          <label className="search-box">
            <Search size={17} />
            <input name="shift-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar turnos" />
          </label>
          <div className="table-toolbar-controls">
            <label className="switch-control switch-control--small">
              <input name="shift-show-inactive" checked={showInactive} type="checkbox" onChange={(event) => setShowInactive(event.target.checked)} />
              <span />
              Mostrar inactivos
            </label>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="number-column">
                  <div className="th-stack">
                    <span>N°</span>
                  </div>
                </th>
                {columns.map((column) => {
                  const isColumnModified = Boolean(filters[column.key]) || sortKey === column.key;
                  return (
                    <th key={column.key} className={isColumnModified ? 'table-header--modified' : undefined}>
                      <div className="th-stack">
                        <button type="button" className="th-sort-button" onClick={() => cycleSort(column.key)}>
                          {column.label}
                          {sortKey === column.key && sortDirection === 'asc' && <ArrowDownAZ size={14} />}
                          {sortKey === column.key && sortDirection === 'desc' && <ArrowUpZA size={14} />}
                          {sortKey !== column.key && <ArrowUpDown size={14} />}
                        </button>
                        <input
                          name={`shift-filter-${column.key}`}
                          value={filters[column.key] ?? ''}
                          onChange={(event) => setFilters((current) => ({ ...current, [column.key]: event.target.value }))}
                          placeholder="Filtrar"
                        />
                      </div>
                    </th>
                  );
                })}
                <th>
                  <div className="th-stack">
                    <span>Acciones</span>
                    <button
                      type="button"
                      className={`status-filter shift-status-filter shift-status-filter--${statusFilter}`}
                      onClick={cycleShiftStatusFilter}
                      title={filterTitle}
                    >
                      <CheckCircle2 size={15} />
                    </button>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row, index) => (
                <tr
                  key={row.id}
                  className={selectedRowId === row.id ? 'selected-row' : undefined}
                  onClick={() => setSelectedRowId(row.id)}
                  onDoubleClick={() => void openShiftViewModal(row)}
                  {...touchRowDetail(() => void openShiftViewModal(row))}
                >
                  <td className="number-column">{processedRows.length - ((page - 1) * pageSize + index)}</td>
                  {columns.map((column) => (
                    <td key={column.key} className="multi-line-cell">
                      {getCellValue(row, column) || 'Pendiente'}
                    </td>
                  ))}
                  <td>
                    <div className="row-actions">
                      {row.status === 'Pendiente de abrir' && !isBoss && (
                        <button type="button" className="icon-action" title="Abrir turno" onClick={(event) => { event.stopPropagation(); void openPreparedShift(row); }}>
                          <LogIn size={16} />
                        </button>
                      )}
                      {isBoss && (
                        <button type="button" className="icon-action" title="Editar" onClick={(event) => { event.stopPropagation(); void openEditModal(row); }}>
                          <Edit3 size={16} />
                        </button>
                      )}
                      <button
                        type="button"
                        className={`icon-action ${!['Abierto','En revisión'].includes(row.status) ? 'icon-action--inactive' : ''}`}
                        title={row.status === 'Cerrado' ? 'Turno cerrado' : row.status === 'Pendiente de abrir' ? 'Pendiente de abrir' : 'Cerrar turno'}
                        onClick={(event) => {
                          event.stopPropagation();
                          if (['Abierto','En revisión'].includes(row.status)) {
                            openCloseModal(row);
                          }
                        }}
                      >
                        {row.status === 'Cerrado' ? <CheckCircle2 size={16} /> : row.status === 'Pendiente de abrir' ? <CalendarDays size={16} /> : <LockKeyhole size={16} />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pagination-bar">
          <span>
            Mostrando {pageRows.length} de {processedRows.length} registros
          </span>
          <div className="action-row">
            <label className="page-size-control page-size-control--pagination">
              Registros
              <select name="shift-page-size" value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>
                {[10, 20, 30, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
            <button type="button" className="icon-button" onClick={() => setPage(1)} disabled={page === 1}>
              <ChevronsLeft size={17} />
            </button>
            <button type="button" className="icon-button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1}>
              <ChevronLeft size={17} />
            </button>
            <span>
              Pagina {page} de {totalPages}
            </span>
            <button type="button" className="icon-button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page === totalPages}>
              <ChevronRight size={17} />
            </button>
            <button type="button" className="icon-button" onClick={() => setPage(totalPages)} disabled={page === totalPages}>
              <ChevronsRight size={17} />
            </button>
          </div>
        </div>
      </article>

      {modal && (
        <ShiftModal
          key={`shift-${modal.mode}-${modal.row.databaseId || modal.row.id}`}
          mode={modal.mode}
          row={modal.row}
          shifts={normalizedRows}
          branchCatalog={branchCatalog}
          branchOptions={activeBranchNames.length > 0 ? activeBranchNames : getAvailableBranchNames()}
          onCancel={() => setModal(null)}
          onSave={(row) => saveShift(row, modal.mode === 'view' ? 'edit' : modal.mode)}
          onPrepare={modal.mode === 'open' ? (row) => saveShift(row, 'open', true) : undefined}
          onEdit={modal.mode === 'view' ? () => setModal({ ...modal, mode: 'edit' }) : undefined}
          navigation={modal.mode === 'view' ? {
            currentIndex: normalizedRows.findIndex((shift) => shift.databaseId === modal.row.databaseId),
            total: normalizedRows.length,
            onPrevious: () => {
              const index = normalizedRows.findIndex((shift) => shift.databaseId === modal.row.databaseId);
              if (index > 0) void openShiftViewModal(normalizedRows[index - 1]);
            },
            onNext: () => {
              const index = normalizedRows.findIndex((shift) => shift.databaseId === modal.row.databaseId);
              if (index >= 0 && index < normalizedRows.length - 1) void openShiftViewModal(normalizedRows[index + 1]);
            },
          } : undefined}
        />
      )}
    </section>
  );
}

function ShiftModal({
  mode,
  row,
  shifts,
  branchCatalog,
  branchOptions: availableBranchOptions,
  onCancel,
  onSave,
  onPrepare,
  onEdit,
  navigation,
}: {
  mode: 'open' | 'edit' | 'close' | 'view';
  row: CrudRow;
  shifts: CrudRow[];
  branchCatalog: BranchCatalogRow[];
  branchOptions: string[];
  onCancel: () => void;
  onSave: (row: CrudRow) => Promise<void>;
  onPrepare?: (row: CrudRow) => Promise<void>;
  onEdit?: () => void;
  navigation?: ModalRecordNavigation;
}) {
  const [draft, setDraft] = useState(() => normalizeShiftRow(row));
  const [openingCashCounts, setOpeningCashCounts] = useState<Record<CashCurrency, Record<string, CashPileDraft>>>(() => ({
    NIO: readShiftCashCount(row, 'NIO', 'opening'),
    USD: readShiftCashCount(row, 'USD', 'opening'),
  }));
  const [closingCashCounts, setClosingCashCounts] = useState<Record<CashCurrency, Record<string, CashPileDraft>>>(() => ({
    NIO: readShiftCashCount(row, 'NIO', 'closing'),
    USD: readShiftCashCount(row, 'USD', 'closing'),
  }));
  const [openingBankBalances, setOpeningBankBalances] = useState<ShiftBankBalanceDraft>(
    () => readShiftBankBalances(row, 'opening'),
  );
  const [closingBankBalances, setClosingBankBalances] = useState<ShiftBankBalanceDraft>(
    () => readShiftBankBalances(row, 'closing'),
  );
  const [copyShiftId, setCopyShiftId] = useState('');
  const [isCopyingShift, setIsCopyingShift] = useState(false);
  const [copyShiftError, setCopyShiftError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [viewPhase, setViewPhase] = useState<'opening' | 'closing'>('opening');
  const modalRef = useAutoFocusFirstField<HTMLElement>();
  const branchOptions = includeCurrentOptions(availableBranchOptions, draft.branch);
  const cashierOptions = getDatabaseCashiersForBranch(branchCatalog, draft.branch, draft.cashier);
  const isCloseMode = mode === 'close';
  const isReadOnly = mode === 'view';
  const isClosedShift = draft.status === 'Cerrado';
  const showsClosedShiftCarousel = isClosedShift && (isReadOnly || mode === 'edit');
  const title = isCloseMode ? 'Cerrar turno' : isReadOnly ? 'Detalle de turno' : mode === 'edit' ? 'Editar turno' : 'Apertura de turno';
  const closingDifference = calculateShiftCashDifference({
    actual:{NIO:parseMoneyValue(draft.closingNio),USD:parseMoneyValue(draft.closingUsd)},
    expected:{NIO:parseMoneyValue(draft.expectedNio),USD:parseMoneyValue(draft.expectedUsd)},
    registeredDifferenceNio:parseMoneyValue(draft.changeNio),buyRate:parseMoneyValue(draft.expectedRate)||36.4,
  });
  const openingTotals = {
    NIO: calculateCashPileTotal(cashDenominations.NIO, openingCashCounts.NIO),
    USD: calculateCashPileTotal(cashDenominations.USD, openingCashCounts.USD),
  };
  const shiftAccounts = useMemo(() => getShiftAccountsForBranch(draft.branch), [draft.branch]);
  // La API ya entrega los cierres desde el mas reciente; se permite reutilizar el mismo cajero.
  const copyCandidates = useMemo(
    () =>
      [...shifts]
        .map(normalizeShiftRow)
        .filter(
          (shift) =>
            shift.id !== draft.id &&
            shift.status === 'Cerrado',
        ),
    [draft.id, shifts],
  );
  const selectedCopyShift = copyCandidates.find((shift) => shift.id === copyShiftId);

  function updateField(key: string, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function updateBranch(branch: string) {
    const nextCashiers = getDatabaseCashiersForBranch(branchCatalog, branch);
    const nextAccountIds = new Set(getShiftAccountsForBranch(branch).map((account) => account.id));
    setOpeningBankBalances((current) =>
      Object.fromEntries(Object.entries(current).filter(([accountId]) => nextAccountIds.has(accountId))),
    );
    setDraft((current) => ({
      ...current,
      branch,
      register: mode === 'open' ? getNextShiftRegister(branch, shifts, current.id) : current.register,
      cashier: nextCashiers.includes(current.cashier) ? current.cashier : nextCashiers[0] || '',
    }));
  }

  function updateOpeningCashCount(
    currency: CashCurrency,
    denominationId: string,
    field: 'groups' | 'loose',
    value: string,
  ) {
    const cleanValue = value.replace(/\D/g, '');
    setOpeningCashCounts((current) => ({
      ...current,
      [currency]: {
        ...current[currency],
        [denominationId]: {
          ...current[currency][denominationId],
          [field]: cleanValue,
        },
      },
    }));
  }

  function updateClosingCashCount(
    currency: CashCurrency,
    denominationId: string,
    field: 'groups' | 'loose',
    value: string,
  ) {
    const cleanValue = value.replace(/\D/g, '');
    setClosingCashCounts((current) => ({
      ...current,
      [currency]: {
        ...current[currency],
        [denominationId]: {
          ...current[currency][denominationId],
          [field]: cleanValue,
        },
      },
    }));
  }

  async function copyClosingCashCount() {
    if (!selectedCopyShift) {
      return;
    }
    if (!selectedCopyShift.databaseId) {
      setCopyShiftError('El turno seleccionado no tiene un identificador valido.');
      return;
    }
    setIsCopyingShift(true);
    setCopyShiftError('');
    try {
      const detail = await apiRequest<ShiftDetail>(`/shifts/${selectedCopyShift.databaseId}`);
      const closingDate = detail.fecha_cierre
        ? new Date(detail.fecha_cierre).toLocaleDateString('en-CA', { timeZone: 'America/Managua' })
        : '';
      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Managua' });
      const carriesDailyTeledolar = closingDate === today;
      const closingCounts = detail.cashCounts.CIERRE_CONTADO ?? detail.cashCounts.ACTUAL;
      const closingDraft = cashDraftFromShiftCounts(closingCounts);
      setOpeningCashCounts({ NIO: closingDraft, USD: closingDraft });

      const copiedBalances: ShiftBankBalanceDraft = {};
      for (const balance of detail.balances) {
        const exactAccount = shiftAccounts.find(
          (account) => normalizeLookupValue(account.alias) === normalizeLookupValue(balance.account),
        );
        const compatibleAccounts = shiftAccounts.filter(
          (account) =>
            normalizeLookupValue(account.entity) === normalizeLookupValue(balance.entity) &&
            normalizeLookupValue(account.currency) === normalizeLookupValue(balance.currency),
        );
        const targetAccount = exactAccount ?? (compatibleAccounts.length === 1 ? compatibleAccounts[0] : undefined);
        if (targetAccount) {
          const isTeledolar = normalizeLookupValue(balance.entity) === 'teledolar';
          copiedBalances[targetAccount.id] = isTeledolar ? '0' : String(balance.system ?? balance.calculated ?? balance.initial ?? '0');
          if (isTeledolar) {
            copiedBalances[`${targetAccount.id}:income`] = carriesDailyTeledolar ? String(balance.system_income ?? '0') : '0';
            copiedBalances[`${targetAccount.id}:expense`] = carriesDailyTeledolar ? String(balance.system_expense ?? '0') : '0';
          }
        }
      }
      setOpeningBankBalances(copiedBalances);
    } catch (error) {
      setCopyShiftError(error instanceof Error ? error.message : 'No fue posible copiar el cierre seleccionado.');
    } finally {
      setIsCopyingShift(false);
    }
  }

  function updateBankBalance(accountId: string, value: string) {
    const cleanValue = normalizeSignedAccountingMoneyRaw(value);
    if (isCloseMode) {
      setClosingBankBalances((current) => ({ ...current, [accountId]: cleanValue }));
      return;
    }
    setOpeningBankBalances((current) => ({ ...current, [accountId]: cleanValue }));
  }

  function updateClosingBankBalance(accountId: string, value: string) {
    setClosingBankBalances((current) => ({ ...current, [accountId]: normalizeSignedAccountingMoneyRaw(value) }));
  }

  async function saveDraft(prepared = false) {
    if (isSaving) return;
    setSaveError('');
    setIsSaving(true);
    try {
      if (isCloseMode && Math.abs(Number(closingDifference.differenceNio.toFixed(2))) > 0 && !await requestSystemConfirm(
        'Queda una diferencia de efectivo de ' + formatCashCountMoney(closingDifference.differenceNio,'NIO') + ' sin registrar. Revise la diferencia o confirme el cierre conservando el faltante o sobrante.',
        {title:'Diferencia sin registrar',confirmLabel:'Cerrar sin registrar',tone:'danger'})) return;
      const completedDraft = {
        ...draft,
        openingNio: openingTotals.NIO.toFixed(2),
        openingUsd: openingTotals.USD.toFixed(2),
        openingCashCountNio: serializeTransactionCashCount(openingCashCounts.NIO),
        openingCashCountUsd: serializeTransactionCashCount(openingCashCounts.USD),
        closingCashCountNio: serializeTransactionCashCount(closingCashCounts.NIO),
        closingCashCountUsd: serializeTransactionCashCount(closingCashCounts.USD),
        openingBankBalances: serializeShiftBankBalances(openingBankBalances),
        closingBankBalances: serializeShiftBankBalances(closingBankBalances),
      };
      if (prepared && onPrepare) {
        await onPrepare(completedDraft);
      } else {
        await onSave(completedDraft);
      }
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'No fue posible guardar el turno.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      {navigation && <ModalRecordNavigator {...navigation} />}
      <section className="modal-panel transaction-modal-panel" ref={modalRef}>
        <div className="modal-header">
          <div>
            <p>{draft.id} · {draft.branch} · {draft.cashier}</p>
            <h2>{title}</h2>
          </div>
          <button type="button" className="icon-button close-button" onClick={onCancel} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="form-grid shift-form-grid">
          <label className="form-field shift-form-id">
            ID
            <input value={draft.id} disabled />
          </label>
          <label className="form-field shift-form-branch">
            Sucursal
            <select value={draft.branch} onChange={(event) => updateBranch(event.target.value)} disabled={isCloseMode || isReadOnly || isClosedShift}>
              {branchOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
          <label className="form-field shift-form-register">
            Caja
            <input value={draft.register} disabled aria-label="Caja asignada automaticamente" />
          </label>
          <label className="form-field shift-form-cashier">
            Cajero
            <select value={draft.cashier} onChange={(event) => updateField('cashier', event.target.value)} disabled={isCloseMode || isReadOnly || isClosedShift}>
              {cashierOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
          {!isCloseMode && !showsClosedShiftCarousel && (
            <section className="shift-opening-cash-section">
              <div className="shift-opening-cash-heading">
                <div>
                  <span>Saldo inicial</span>
                  <h3>Arqueo de apertura</h3>
                </div>
                {mode === 'open' && (
                  <div className="shift-copy-cash">
                    <label>
                      Copiar desde un turno cerrado
                      <select value={copyShiftId} onChange={(event) => setCopyShiftId(event.target.value)}>
                        <option value="">Seleccione un turno</option>
                        {copyCandidates.map((shift) => (
                          <option key={shift.id} value={shift.id}>
                            {shift.id} · {shift.cashier} · {shift.branch} · {shift.closedAt.split('\n')[0]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      className="secondary-button shift-copy-cash__button"
                      disabled={!selectedCopyShift || isCopyingShift}
                      onClick={() => void copyClosingCashCount()}
                    >
                      <Copy size={16} />
                      {isCopyingShift ? 'Copiando...' : 'Copiar cierre'}
                    </button>
                  </div>
                )}
              </div>
              {copyShiftError && <p className="form-submit-error" role="alert">{copyShiftError}</p>}
              {mode === 'open' && copyCandidates.length === 0 && (
                <p className="shift-copy-cash__empty">No hay turnos cerrados de otro cajero disponibles.</p>
              )}
              <div className="shift-opening-cash-grid">
                <TransactionCashCountTable
                  currency="NIO"
                  denominations={cashDenominations.NIO}
                  focusScope="shift-opening"
                  pileDrafts={openingCashCounts.NIO}
                  conversionRate={parseExchangeRate(readExchangeRate().buy)}
                  readOnly={isReadOnly}
                  showConvertedTotal={false}
                  nextFocusSelector={'[data-cash-scope="shift-opening"][data-cash-currency="USD"][data-cash-row="0"][data-cash-column="0"]'}
                  onPileFieldChange={(denominationId, field, value) =>
                    updateOpeningCashCount('NIO', denominationId, field, value)}
                />
                <div className="shift-cash-view-side">
                  <TransactionCashCountTable
                    currency="USD"
                    denominations={cashDenominations.USD}
                    focusScope="shift-opening"
                    pileDrafts={openingCashCounts.USD}
                    conversionRate={parseExchangeRate(readExchangeRate().buy)}
                    readOnly={isReadOnly}
                    showConvertedTotal={false}
                    nextFocusSelector='[data-shift-balance-phase="opening"][data-shift-balance-currency="NIO"][data-shift-balance-row="0"]'
                    onPileFieldChange={(denominationId, field, value) =>
                      updateOpeningCashCount('USD', denominationId, field, value)}
                  />
                </div>
              </div>
              <ShiftBankBalanceTables
                accounts={shiftAccounts}
                balances={openingBankBalances}
                phase="opening"
                readOnly={isReadOnly}
                nextFocusSelectors={{
                  NIO: '[data-shift-balance-phase="opening"][data-shift-balance-currency="USD"][data-shift-balance-row="0"]',
                  USD: '[data-shift-observations="opening"]',
                }}
                onBalanceChange={updateBankBalance}
              />
            </section>
          )}
          {showsClosedShiftCarousel && (
            <section className="shift-view-carousel-section">
              <div className={`shift-view-carousel__track ${viewPhase === 'closing' ? 'shift-view-carousel__track--closing' : ''}`}>
                <div
                  className="shift-view-carousel__slide"
                  aria-hidden={viewPhase !== 'opening'}
                  ref={(element) => {
                    if (!element) return;
                    if (viewPhase !== 'opening') element.setAttribute('inert', '');
                    else element.removeAttribute('inert');
                  }}
                >
                  <div className="shift-opening-cash-heading">
                    <div>
                      <span>Saldo inicial</span>
                      <h3>Arqueo de apertura</h3>
                    </div>
                  </div>
                  <div className="shift-opening-cash-grid">
                    <TransactionCashCountTable
                      currency="NIO"
                      denominations={cashDenominations.NIO}
                      focusScope="shift-view-opening"
                      pileDrafts={openingCashCounts.NIO}
                      conversionRate={parseExchangeRate(readExchangeRate().buy)}
                      readOnly={isReadOnly}
                      showConvertedTotal={false}
                      nextFocusSelector={'[data-cash-scope="shift-view-opening"][data-cash-currency="USD"][data-cash-row="0"][data-cash-column="0"]'}
                      onPileFieldChange={(denominationId, field, value) => updateOpeningCashCount('NIO', denominationId, field, value)}
                    />
                    <div className="shift-cash-view-side">
                      <TransactionCashCountTable
                        currency="USD"
                        denominations={cashDenominations.USD}
                        focusScope="shift-view-opening"
                        pileDrafts={openingCashCounts.USD}
                        conversionRate={parseExchangeRate(readExchangeRate().buy)}
                        readOnly={isReadOnly}
                        showConvertedTotal={false}
                        nextFocusSelector='[data-shift-balance-phase="opening"][data-shift-balance-currency="NIO"][data-shift-balance-row="0"]'
                        onPileFieldChange={(denominationId, field, value) => updateOpeningCashCount('USD', denominationId, field, value)}
                      />
                      <button type="button" className="secondary-button shift-phase-toggle" onClick={() => setViewPhase('closing')}>
                        Cierre
                        <ChevronRight size={18} />
                      </button>
                    </div>
                  </div>
                  <ShiftBankBalanceTables
                    accounts={shiftAccounts}
                    balances={openingBankBalances}
                    phase="opening"
                    readOnly={isReadOnly}
                    nextFocusSelectors={{
                      NIO: '[data-shift-balance-phase="opening"][data-shift-balance-currency="USD"][data-shift-balance-row="0"]',
                      USD: '[data-shift-observations="opening"]',
                    }}
                    onBalanceChange={updateBankBalance}
                  />
                  {isReadOnly ? draft.openingNotes && <p className="shift-view-note">{draft.openingNotes}</p> : (
                    <label className="form-field shift-form-notes">Observaciones de apertura<textarea data-shift-observations="opening" value={draft.openingNotes} rows={2} onChange={(event) => updateField('openingNotes', event.target.value)} /></label>
                  )}
                </div>

                <div
                  className="shift-view-carousel__slide"
                  aria-hidden={viewPhase !== 'closing'}
                  ref={(element) => {
                    if (!element) return;
                    if (viewPhase !== 'closing') element.setAttribute('inert', '');
                    else element.removeAttribute('inert');
                  }}
                >
                  <div className="shift-opening-cash-heading">
                    <div>
                      <span>Saldo final</span>
                      <h3>Arqueo de cierre</h3>
                    </div>
                  </div>
                  <div className="shift-opening-cash-grid">
                    <TransactionCashCountTable
                      currency="NIO"
                      denominations={cashDenominations.NIO}
                      focusScope="shift-view-closing"
                      pileDrafts={closingCashCounts.NIO}
                      conversionRate={parseExchangeRate(readExchangeRate().buy)}
                      readOnly={isReadOnly}
                      showConvertedTotal={false}
                      nextFocusSelector={'[data-cash-scope="shift-view-closing"][data-cash-currency="USD"][data-cash-row="0"][data-cash-column="0"]'}
                      onPileFieldChange={(denominationId, field, value) => updateClosingCashCount('NIO', denominationId, field, value)}
                    />
                    <div className="shift-cash-view-side">
                      <TransactionCashCountTable
                        currency="USD"
                        denominations={cashDenominations.USD}
                        focusScope="shift-view-closing"
                        pileDrafts={closingCashCounts.USD}
                        conversionRate={parseExchangeRate(readExchangeRate().buy)}
                        readOnly={isReadOnly}
                        showConvertedTotal={false}
                        nextFocusSelector='[data-shift-balance-phase="closing"][data-shift-balance-currency="NIO"][data-shift-balance-row="0"]'
                        onPileFieldChange={(denominationId, field, value) => updateClosingCashCount('USD', denominationId, field, value)}
                      />
                      {isReadOnly && <div className="cash-count-adjustments" aria-label="Diferencia final de efectivo">
                        <div data-money-currency="NIO"><strong>Diferencia NIO</strong>{renderDifference(closingDifference.differenceNio, 'NIO', { positiveLabel: '' })}</div>
                        <div data-money-currency="USD"><strong>Diferencia USD</strong>{renderDifference(closingDifference.differenceUsd, 'USD', { positiveLabel: '' })}</div>
                      </div>}
                      <div className="shift-closing-change">
                        <span>Diferencia registrada</span>
                        {isReadOnly ? (
                          <strong>{formatCashCountMoney(Number.parseFloat(draft.changeNio) || 0, 'NIO')}</strong>
                        ) : (
                          <span className="cash-change-entry"><span>C$</span><input value={formatAccountingMoneyInput(draft.changeNio)} inputMode="decimal" onChange={(event) => updateField('changeNio', normalizeSignedAccountingMoneyRaw(event.target.value))} onFocus={(event) => placeAccountingMoneyCaretBeforeDecimals(event.currentTarget)} onClick={(event) => placeAccountingMoneyCaretBeforeDecimals(event.currentTarget)} /></span>
                        )}
                      </div>
                      <div className="shift-purchase-difference"><strong>Diferencia por compra de dólares</strong><span>{formatCashCountMoney(parseMoneyValue(draft.dollarPurchaseDifferenceNio),'NIO')}</span></div>
                      <button type="button" className="secondary-button shift-phase-toggle shift-phase-toggle--opening" onClick={() => setViewPhase('opening')}>
                        <ChevronLeft size={18} />
                        Apertura
                      </button>
                    </div>
                  </div>
                  <ShiftBankBalanceTables
                    accounts={shiftAccounts}
                    balances={closingBankBalances}
                    openingBalances={openingBankBalances}
                    phase="closing"
                    readOnly={isReadOnly}
                    nextFocusSelectors={{
                      NIO: '[data-shift-balance-phase="closing"][data-shift-balance-currency="USD"][data-shift-balance-row="0"]',
                      USD: '[data-shift-observations="closing"]',
                    }}
                    onBalanceChange={updateClosingBankBalance}
                  />
                  {draft.handoverReceiver&&<HandoverIdentity value={{sender:draft.handoverSender,receiver:draft.handoverReceiver,source:draft.handoverSource,destination:draft.handoverDestination,mode:draft.handoverMode,state:draft.handoverState}}/>}
                  {isReadOnly ? draft.closingNotes && <p className="shift-view-note">{draft.closingNotes}</p> : (
                    <label className="form-field shift-form-notes">Observaciones de cierre<textarea data-shift-observations="closing" value={draft.closingNotes} rows={2} onChange={(event) => updateField('closingNotes', event.target.value)} /></label>
                  )}
                </div>
              </div>
            </section>
          )}
          {isCloseMode && (
            <div className="shift-opening-summary">
              <span>Saldo inicial del turno</span>
              <strong>{formatCashCountMoney(Number.parseFloat(draft.openingNio) || 0, 'NIO')}</strong>
              <strong>{formatCashCountMoney(Number.parseFloat(draft.openingUsd) || 0, 'USD')}</strong>
            </div>
          )}
          {isCloseMode && (
            <>
              <label className="form-field">
                Efectivo Final NIO
                <input value={draft.closingNio} inputMode="decimal" onChange={(event) => updateField('closingNio', event.target.value)} />
              </label>
              <label className="form-field">
                Efectivo Final USD
                <input value={draft.closingUsd} inputMode="decimal" onChange={(event) => updateField('closingUsd', event.target.value)} />
              </label>
            </>
          )}
          {isCloseMode && <div className="cash-count-adjustments">
            <div><strong>Diferencia NIO</strong>{renderDifference(closingDifference.differenceNio,'NIO',{positiveLabel:''})}</div>
            <div><strong>Diferencia USD</strong>{renderDifference(closingDifference.differenceUsd,'USD',{positiveLabel:''})}</div>
            <label>Diferencia registrada<input inputMode="decimal" value={draft.changeNio} onChange={event=>updateField('changeNio',normalizeSignedAccountingMoneyRaw(event.target.value))}/></label>
            <div className="shift-purchase-difference"><strong>Diferencia por compra de dólares</strong><span>{formatCashCountMoney(parseMoneyValue(draft.dollarPurchaseDifferenceNio),'NIO')}</span></div>
            <button type="button" className="secondary-button" onClick={()=>updateField('changeNio',formatAccountingMoneyRaw(parseMoneyValue(draft.changeNio)+closingDifference.differenceNio))}>Agregar cambio</button>
          </div>}
          {isCloseMode && (
            <section className="shift-bank-balance-section">
              <div>
                <span>Saldos por banco</span>
                <h3>Cierre del turno</h3>
              </div>
              <ShiftBankBalanceTables
                accounts={shiftAccounts}
                balances={closingBankBalances}
                openingBalances={openingBankBalances}
                phase="closing"
                onBalanceChange={updateBankBalance}
              />
            </section>
          )}
          {isCloseMode && draft.openingNotes && (
            <div className="form-field form-field--wide">
              Observaciones existentes
              <ul className="note-list">
                <li>{draft.openingNotes}</li>
                {draft.closingNotes && <li>{draft.closingNotes}</li>}
              </ul>
            </div>
          )}
          {!showsClosedShiftCarousel && <label className="form-field form-field--wide shift-form-notes">
            Observaciones
            <textarea
              data-shift-observations={isCloseMode ? 'closing' : 'opening'}
              value={isCloseMode ? draft.closingNotes : draft.openingNotes}
              rows={3}
              onChange={(event) => updateField(isCloseMode ? 'closingNotes' : 'openingNotes', event.target.value)}
              disabled={isReadOnly}
            />
          </label>}
        </div>

        <div className="modal-actions">
          {saveError && <p className="form-submit-error" role="alert">{saveError}</p>}
          <button type="button" className="secondary-button danger-button" onClick={onCancel}>
            <X size={17} />
            {isReadOnly ? 'Cerrar' : 'Cancelar'}
          </button>
          {isReadOnly && onEdit && (
            <button type="button" className="primary-button" onClick={onEdit}>
              <Edit3 size={17} />
              Editar
            </button>
          )}
          {!isReadOnly && (
            <>
              {mode === 'open' && onPrepare && (
                <button type="button" className="secondary-button" onClick={() => void saveDraft(true)} disabled={isSaving}>
                  <CalendarDays size={17} />
                  {isSaving ? 'Guardando...' : 'Guardar pendiente'}
                </button>
              )}
              <button type="button" className="primary-button" onClick={() => void saveDraft()} disabled={isSaving}>
                {mode === 'open' ? <LogIn size={17} /> : <Save size={17} />}
                {isSaving ? 'Guardando...' : mode === 'open' ? 'Abrir turno' : 'Guardar'}
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

function ShiftBankBalanceTables({
  accounts,
  balances,
  openingBalances = {},
  phase,
  readOnly = false,
  nextFocusSelectors = {},
  onBalanceChange,
}: {
  accounts: CrudRow[];
  balances: ShiftBankBalanceDraft;
  openingBalances?: ShiftBankBalanceDraft;
  phase: 'opening' | 'closing';
  readOnly?: boolean;
  nextFocusSelectors?: Partial<Record<CashCurrency, string>>;
  onBalanceChange: (accountId: string, value: string) => void;
}) {
  function focusBalanceInput(phaseValue: 'opening' | 'closing', currency: CashCurrency, rowIndex: number) {
    window.setTimeout(() => {
      const input = document.querySelector<HTMLInputElement>(
        `[data-shift-balance-phase="${phaseValue}"][data-shift-balance-currency="${currency}"][data-shift-balance-row="${rowIndex}"]`,
      );
      input?.focus();
      input?.select();
    }, 0);
  }

  function focusNextBalanceSection(currency: CashCurrency) {
    const selector = nextFocusSelectors[currency];
    if (!selector) return false;
    window.setTimeout(() => {
      const input = document.querySelector<HTMLElement>(selector);
      input?.focus();
      if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) input.select();
    }, 0);
    return true;
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>, accountId: string, currency: CashCurrency, rowIndex: number, rowCount: number) {
    const nextValue = getSignedAccountingMoneyKeyValue(event, balances[accountId]);
    if (nextValue !== undefined) {
      event.preventDefault();
      if (nextValue !== null) {
        onBalanceChange(accountId, nextValue);
        queueAccountingMoneyCaret(event, nextValue);
      }
      return;
    }

    const goNext = () => rowIndex < rowCount - 1
      ? (focusBalanceInput(phase, currency, rowIndex + 1), true)
      : focusNextBalanceSection(currency);
    const goPrevious = () => rowIndex > 0 && (focusBalanceInput(phase, currency, rowIndex - 1), true);

    if (event.key === 'Enter' || event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      goNext();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrevious();
    } else if (event.key === 'Tab') {
      const moved = event.shiftKey ? goPrevious() : goNext();
      if (moved) event.preventDefault();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>, accountId: string) {
    event.preventDefault();
    onBalanceChange(accountId, event.clipboardData.getData('text'));
  }

  return (
    <div className="shift-bank-balance-grid">
      {(['NIO', 'USD'] as CashCurrency[]).map((currency) => {
        const currencyAccounts = accounts.filter((account) => account.currency === currency);
        const total = currencyAccounts.reduce(
          (sum, account) => sum + parseConsolidationValue(balances[account.id]),
          0,
        );
        return (
          <section
            className={`shift-bank-balance-card shift-bank-balance-card--${currency.toLowerCase()}`}
            key={currency}
          >
            <div className="shift-bank-balance-card__header">
              <strong>{currency === 'NIO' ? 'Saldos en Cordobas (NIO)' : 'Saldos en Dolares (USD)'}</strong>
              <span>{formatCashCountMoney(total, currency)}</span>
            </div>
            <table className={`shift-bank-balance-table shift-bank-balance-table--${phase}`}>
              <colgroup>
                <col className="shift-bank-balance-col-account" />
                {phase === 'closing' && <col className="shift-bank-balance-col-opening" />}
                <col className="shift-bank-balance-col-value" />
              </colgroup>
              <thead>
                <tr>
                  <th>Banco / Cuenta</th>
                  {phase === 'closing' && <th>Inicial</th>}
                  <th>{phase === 'opening' ? 'Saldo inicial' : 'Saldo cierre'}</th>
                </tr>
              </thead>
              <tbody>
                {currencyAccounts.map((account, rowIndex) => (
                  <tr key={account.id}>
                    <td>
                      <strong>{account.entity}</strong>
                      <small>{account.alias}</small>
                    </td>
                    {phase === 'closing' && (
                      <td className="shift-bank-balance-table__readonly">
                        {formatCashCountMoney(parseConsolidationValue(openingBalances[account.id]), currency)}
                      </td>
                    )}
                    <td>
                      {normalizeLookupValue(account.entity) === 'teledolar' && phase === 'opening' ? <div className="teledolar-opening-summary">
                        <span>Pagos acumulados<strong>{formatCashCountMoney(parseMoneyValue(balances[`${account.id}:income`]), currency)}</strong></span>
                        <span>Envíos acumulados<strong>{formatCashCountMoney(parseMoneyValue(balances[`${account.id}:expense`]), currency)}</strong></span>
                      </div> : phase === 'closing' && normalizeLookupValue(account.entity) === 'teledolar' ? <div className="teledolar-system-inputs">
                        <label>Pagos<span className="consolidation-input-wrap"><span>{getCurrencySymbol(currency)}</span><input
                          value={formatConsolidationInput(balances[`${account.id}:income`])}
                          readOnly={readOnly} inputMode="decimal"
                          onChange={(event) => onBalanceChange(`${account.id}:income`, event.target.value)}
                        /></span></label>
                        <label>Envíos<span className="consolidation-input-wrap"><span>{getCurrencySymbol(currency)}</span><input
                          value={formatConsolidationInput(balances[`${account.id}:expense`])}
                          readOnly={readOnly} inputMode="decimal"
                          onChange={(event) => onBalanceChange(`${account.id}:expense`, event.target.value)}
                        /></span></label>
                      </div> : <div className="consolidation-input-wrap">
                        <span>{getCurrencySymbol(currency)}</span>
                        <input
                          aria-label={`${phase === 'opening' ? 'Saldo inicial' : 'Saldo cierre'} ${account.alias}`}
                          className="consolidation-input"
                          data-shift-balance-currency={currency}
                          data-shift-balance-phase={phase}
                          data-shift-balance-row={rowIndex}
                          inputMode="decimal"
                          value={formatConsolidationInput(balances[account.id])}
                          readOnly={readOnly}
                          onChange={(event) => onBalanceChange(account.id, event.target.value)}
                          onKeyDown={(event) => handleKeyDown(event, account.id, currency, rowIndex, currencyAccounts.length)}
                          onPaste={(event) => handlePaste(event, account.id)}
                          onFocus={(event) => event.currentTarget.select()}
                          onClick={(event) => event.currentTarget.select()}
                          placeholder="0.00"
                        />
                      </div>}
                    </td>
                  </tr>
                ))}
                {currencyAccounts.length === 0 && (
                  <tr>
                    <td colSpan={phase === 'closing' ? 3 : 2} className="shift-bank-balance-table__empty">
                      Sin cuentas asociadas
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={phase === 'closing' ? 2 : 1}>Total</td>
                  <td>{formatCashCountMoney(total, currency)}</td>
                </tr>
              </tfoot>
            </table>
          </section>
        );
      })}
    </div>
  );
}

type TransactionRecovery = { requestId: string; row: CrudRow; state?: TransactionRecoveryState };
type TransactionRecoveryState = { removedIds?:string[]; drafts: CrudRow[]; activeTabIndex: number; cashView: 'received' | 'change'; selectedSettlementPendingIds: string[]; specialExchangeRateEnabled: boolean; exchangeRate: ExchangeRate };
const persistentBatches=(import.meta as ImportMeta & {env?:Record<string,string>}).env?.VITE_BATCH_DRAFTS==='1';
function draftCommand<T>(command:object){
  return apiRequest<T>('/transactions/batch-draft',{method:'POST',body:JSON.stringify(command)});
}
const countsKeys=['cashCountNio','cashCountUsd','changeCashCountNio','changeCashCountUsd'] as const;
function packBatch(state:TransactionRecoveryState){
  return {...state,drafts:state.drafts.map(row=>({
    entity:row.entity,movementCode:row.movementCode,currency:row.currency,amountValue:row.amountValue,
    pendingName:row.pendingName,description:row.description,exchangeRateType:row.exchangeRateType,
    changeExchangeRateType:row.changeExchangeRateType,
    ...Object.fromEntries(countsKeys.map(key=>[key,readTransactionCashCount(row[key])])),
  }))};
}
function unpackBatch(state:TransactionRecoveryState,shift:ShiftDetail){
  return {...state,drafts:state.drafts.map((row,index)=>{
    const movement=shift.availableMovements.find(m=>m.entity===row.entity&&m.code===row.movementCode&&m.currencies.includes(row.currency as CashCurrency));
    if(row.movementCode&&!movement)throw Error('Movimiento no disponible');
    return {...row,id:String(index+1),shiftDatabaseId:shift.database_id,movement:movement?.name??'',
      direction:movement?.direction??'',status:'Registrada',
      ...Object.fromEntries(countsKeys.map(key=>[key,JSON.stringify(row[key])]))};
  })};
}
type GroupDraft={anchor:string;ids:string[];removed:string[];state:TransactionRecoveryState};
function packGroupEdit(state:TransactionRecoveryState,anchor:string){
  const {removedIds,...rest}=state;
  return {anchor,ids:rest.drafts.map(r=>r.databaseId),removed:removedIds??[],state:packBatch(rest)};
}
function recoverGroupEdit(data:GroupDraft,originals:CrudRow[]):TransactionRecoveryState{
  const ids=[...data.ids,...data.removed];
  if(ids.length!==originals.length||!originals.every(r=>ids.includes(r.databaseId)))throw Error('El grupo cambió. Vuelva a consultar.');
  const drafts=data.state.drafts.map((fields,index)=>{
    const original=originals.find(r=>r.databaseId===data.ids[index])!;
    const movement=fields.entity===original.entity&&fields.movementCode===original.movementCode
      ?original.movement:getMovementRowsForEntity(fields.entity).find(r=>r.code===fields.movementCode)?.name;
    if(!movement&&fields.movementCode)throw Error('Movimiento no disponible. Revise el grupo.');
    return {...original,...fields,movement:movement??'',direction:getTransactionMovementDirection(fields.entity,movement??''),
      ...Object.fromEntries(countsKeys.map(k=>[k,JSON.stringify(fields[k])]))};
  });
  return {...data.state,drafts,removedIds:data.removed};
}
const transactionRecovery = new VolatileDraft<TransactionRecovery>();
let sessionInterruptionNotice = false;

function TransactionTable({ config, currentUser }: { config: CrudConfig; currentUser: AuthUser }) {
  const paymentDraft=usePaymentDraft();
  const [rows, setRows] = useState<CrudRow[]>([]);
  const [currentShift, setCurrentShift] = useState<ShiftDetail | null>(null);
  const [transactionShiftId,setTransactionShiftId]=useState(()=>{
    const requested=window.sessionStorage.getItem(openTransactionRequestKey)||'';
    return /^[a-f0-9-]{36}$/i.test(requested)?requested:'';
  });
  const [transactionShifts,setTransactionShifts]=useState<ShiftDetail[]>([]);
  const transactionShiftPath=transactionShiftId?`/shifts/${transactionShiftId}`:'/shifts/current';
  const transactionShiftSelection=useRef(transactionShiftId);transactionShiftSelection.current=transactionShiftId;
  const [query, setQuery] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [currencyFilter, setCurrencyFilter] = useState<'NIO' | 'USD' | null>(null);
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sortKey, setSortKey] = useState<string | null>('id');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [markerMode, setMarkerMode] = useState(false);
  const [markedTransactionIds, setMarkedTransactionIds] = useState<Set<string>>(() => new Set());
  const [groupDetail, setGroupDetail] = useState<TransactionGroupDetailApi | null>(null);
  const detailRequestRef = useRef(0);
  const [modal, setModal] = useState<{ mode: ModalMode | 'view' | 'pay'; row: CrudRow; editVersion?:string;groupRows?: CrudRow[]; payments?: TransactionGroupDetailApi['compensations'] } | null>(null);
  const [showExchangeCalculator, setShowExchangeCalculator] = useState(false);
  const [showDigitalCalculator, setShowDigitalCalculator] = useState(false);
  const [showDirectoryLookup, setShowDirectoryLookup] = useState(false);
  const [isSavingTransactions, setIsSavingTransactions] = useState(false);
  const [transactionsLoading, setTransactionsLoading] = useState(true);
  const [transactionsLoadError, setTransactionsLoadError] = useState('');
  const [recoveredTransaction,setRecoveredTransaction]=useState<TransactionRecoveryState>();
  const writer=useRef<DraftWriter|null>(null);
  const [draftStatus,setDraftStatus]=useState('');
  const editBaseline=useRef('');
  const pendingGroupBody=useRef('');
  const openingDraft=useRef(false);
  const activeDraftShift=useRef('');
  activeDraftShift.current=currentShift?.database_id||'';
  useEffect(()=>()=>{writer.current?.stop();activeDraftShift.current='';},[]);
  const batchConfirmed=useRef(false);
  const batchRequestId=useRef('');
  const batchSubmitting=useRef(false);
  const voidRequestIds=useRef(new Map<string,{requestId:string;expectedVersion:string}>());
  const [transactionSaveError, setTransactionSaveError] = useState('');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>(emptyPeriodFilter);
  const isBoss = currentUser.roleCode === 'JEFA';
  const columns = useMemo(
    () => getVisibleColumns(config).filter((column) => isBoss || column.key !== 'operatorBranch'),
    [config, isBoss],
  );
  const [tableTotal, setTableTotal] = useState<number | null>(null);
  const requestGeneration = useRef(0);
  const tableRequest = useRef<Promise<CrudRow[]> | null>(null);
  const tableAbort = useRef<AbortController | null>(null);
  const tableQuery = useMemo(() => {
    const value: Record<string, string> = {
      limit: String(pageSize), offset: String((page - 1) * pageSize),
      inactive: String(showInactive), sort: sortKey || 'id', direction: sortDirection || 'desc',
    };
    if (query.trim()) value.search = query.trim();
    if (currencyFilter) value.currency = currencyFilter;
    for (const [key, filter] of Object.entries(filters)) if (filter) value[key] = filter;
    for (const [key, filter] of Object.entries(periodFilter)) if (filter && (isBoss || !key.endsWith('Date'))) value[key] = filter;
    return value;
  }, [pageSize, page, showInactive, sortKey, sortDirection, query, currencyFilter, filters, periodFilter, isBoss]);
  const tablePath = `/transactions/table?${new URLSearchParams(tableQuery)}`;
  const tablePathRef = useRef(tablePath); tablePathRef.current = tablePath;
  const tableOwner = useRef(currentUser.id); tableOwner.current = currentUser.id;
  const shiftCashDifference = useMemo(() => {
    if (!currentShift) return null;
    const rate = currentShift.expectedGeneralRate ?? parseExchangeRate(readExchangeRate().buy);
    return calculateShiftCashDifference({
      actual: {
        NIO: currentShift.cashCounts.ACTUAL?.NIO?.total ?? 0,
        USD: currentShift.cashCounts.ACTUAL?.USD?.total ?? 0,
      },
      expected: currentShift.expectedCash,
      registeredDifferenceNio: parseMoneyValue(currentShift.cambio_nio),
      buyRate: rate,
    });
  }, [currentShift]);

  async function reloadTransactions() {
    // Writes wait for an older read, then request fresh data; polling shares the active request.
    if (tableRequest.current) await tableRequest.current.catch(() => undefined);
    return requestTransactionPage(tablePathRef.current);
  }

  function requestTransactionPage(path: string) {
    const generation = ++requestGeneration.current;
    const owner = currentUser.id;
    const token = window.sessionStorage.getItem(authTokenStorageKey);
    tableAbort.current?.abort();
    const abort = new AbortController(); tableAbort.current = abort;
    const pending = apiRequest<TransactionTableResponse>(path, { signal: abort.signal }).then(result => {
      const latest = result.rows.map(mapApiTransactionRow);
      if (generation === requestGeneration.current && path === tablePathRef.current && owner === tableOwner.current
        && token === window.sessionStorage.getItem(authTokenStorageKey)) {
        setRows(latest); setTableTotal(result.total); setTransactionsLoadError('');
        setPage(current => Math.min(current, Math.max(1, Math.ceil(result.total / pageSize))));
      }
      return latest;
    }).catch(error => {
      if (generation === requestGeneration.current && token === window.sessionStorage.getItem(authTokenStorageKey)) {
        setTransactionsLoadError('No fue posible actualizar las transacciones. Se conservan los ultimos datos recibidos y se reintentara automaticamente.');
      }
      throw error;
    }).finally(() => {
      if (generation === requestGeneration.current) { tableRequest.current = null; setTransactionsLoading(false); }
    });
    tableRequest.current = pending;
    return pending;
  }

  useEffect(() => {
    setTransactionsLoading(true); setTransactionsLoadError('');
    const timer = window.setTimeout(() => {
      const generation = requestGeneration.current + 1;
      void requestTransactionPage(tablePath).catch(() => {
        if (generation === requestGeneration.current) setTransactionsLoadError('No fue posible actualizar las transacciones. Se reintentara automaticamente.');
      });
    }, 180);
    return () => {
      window.clearTimeout(timer); requestGeneration.current++; tableAbort.current?.abort(); tableRequest.current = null;
    };
  }, [tablePath, currentUser.id]);

  useEffect(() => {
    setRows([]); setTableTotal(null); setMarkedTransactionIds(new Set()); setSelectedRowId(null);
  }, [currentUser.id]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiRequest<ShiftDetail | null>(transactionShiftPath),
      currentUser.roleCode==='CAJERO'?apiRequest<ShiftDetail[]>('/shifts'):Promise.resolve([]),
    ])
      .then(([shift,shifts]) => {
        if (!cancelled) {
          setCurrentShift(shift);
          setTransactionShifts(shifts.filter(item=>['ABIERTO','PENDIENTE_APROBACION','EN_REVISION'].includes(item.estado)));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCurrentShift(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [currentUser.id,transactionShiftId]);

  useOperationalRefresh(async () => {
    if (tableRequest.current) return;
    const selection = transactionShiftId;
    const [, shift] = await Promise.all([
      requestTransactionPage(tablePathRef.current),
      apiRequest<ShiftDetail | null>(transactionShiftPath),
    ]);
    if (transactionShiftSelection.current !== selection) return;
    setCurrentShift(shift);
  }, !modal && !isSavingTransactions && !transactionsLoading);

  // Mantiene las guias de saldo y efectivo al dia sin cerrar el formulario ni
  // reemplazar los borradores que el cajero esta digitando.
  useOperationalRefresh(async () => {
    const shift = await apiRequest<ShiftDetail | null>(transactionShiftPath);
    if(transactionShiftSelection.current!==transactionShiftId)return;
    setCurrentShift(shift);
  }, Boolean(modal) && !isSavingTransactions, 5000);

  const processedRows = rows;
  const totalPages = Math.max(1, Math.ceil((tableTotal ?? 0) / pageSize));
  const pageRows = rows;
  const visibleMarkedCount = rows.filter(row => markedTransactionIds.has(row.id)).length;

  async function navigateTransactionPage(nextPage: number, edge: 'first' | 'last') {
    const generation = ++detailRequestRef.current;
    const pathBefore = tablePathRef.current;
    const token = window.sessionStorage.getItem(authTokenStorageKey);
    try {
      const path = `/transactions/table?${new URLSearchParams({ ...tableQuery, offset: String((nextPage - 1) * pageSize) })}`;
      const result = await apiRequest<TransactionTableResponse>(path);
      if (generation !== detailRequestRef.current || pathBefore !== tablePathRef.current
        || token !== window.sessionStorage.getItem(authTokenStorageKey)) return;
      const next = result.rows.map(mapApiTransactionRow);
      const row = edge === 'first' ? next[0] : next[next.length - 1];
      if (row) { setPage(nextPage); await openTransactionModal(row, 'view'); }
    } catch { setTransactionSaveError('No fue posible cargar la siguiente pagina.'); }
  }

  function toggleMarkedTransaction(id: string) {
    setMarkedTransactionIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleVisibleTransactions() {
    setMarkedTransactionIds((current) => {
      const next = new Set(current);
      const allMarked = pageRows.length > 0 && pageRows.every((row) => next.has(row.id));
      pageRows.forEach((row) => allMarked ? next.delete(row.id) : next.add(row.id));
      return next;
    });
  }

  useEffect(() => {
    setPage(1);
  }, [currencyFilter, filters, pageSize, query, showInactive, periodFilter, sortKey, sortDirection]);

  function cycleSort(columnKey: string) {
    if (sortKey !== columnKey) {
      setSortKey(columnKey);
      setSortDirection('desc');
      return;
    }
    if (sortDirection === 'desc') {
      setSortDirection('asc');
      return;
    }
    setSortKey(columnKey);
    setSortDirection('desc');
  }

  async function openCreateModal() {
    const entity = [...new Set(currentShift?.availableAccounts.map((account) => account.entity) ?? [])][0] || '';
    if(currentUser.roleCode==='CAJERO'&&(!currentShift||currentShift.estado==='CERRADO'||currentShift.write_locked))return;
    batchConfirmed.current = false;
    let recovered = transactionRecovery.read(currentUser.id + ':' + currentUser.roleCode, currentShift?.database_id || '');
    if(openingDraft.current)return;
    setDraftStatus('');
    writer.current?.stop();writer.current=null;
    if(persistentBatches && currentUser.roleCode==='CAJERO' && currentShift){
      const shiftId=currentShift.database_id;
      const token=window.sessionStorage.getItem(authTokenStorageKey);
      const valid=()=>activeDraftShift.current===shiftId && token===window.sessionStorage.getItem(authTokenStorageKey);
      openingDraft.current=true;
      try{
        const remote=await draftCommand<{status:string;requestId:string;revision:string;draft:TransactionRecoveryState}>({action:'load',shiftId,requestId:recovered?.requestId});
        if(!valid())return;
        if(remote.status==='confirmed'){
          transactionRecovery.clearMatching(currentUser.id+':'+currentUser.roleCode,shiftId,d=>d.requestId===recovered?.requestId);
          setTransactionSaveError('La operación ya fue registrada. Revise la lista antes de iniciar otra.');
          void reloadTransactions();return;
        }
        if(remote.status!=='empty'&&remote.status!=='review')throw Error();
        if(remote.status==='review'){
          if(!await requestSystemConfirm('Hay una transacción sin terminar en este turno. Revise los datos y saldos antes de guardar.',{title:'Borrador disponible',confirmLabel:'Recuperar',cancelLabel:'Volver'} )||!valid())return;
          const state=unpackBatch(remote.draft,currentShift);
          recovered={requestId:remote.requestId,row:state.drafts[0],state};
        }
        const requestId=recovered?.requestId??createFinancialRequestId();
        batchRequestId.current=requestId;
        writer.current=new DraftWriter(remote.revision??null,async(action,revision,draft)=>{
          if(!valid())throw Error();
          return draftCommand({action,input:{shiftId,requestId,revision,draft}});
        },setDraftStatus);
        if(remote.status==='review'&&recovered?.state)writer.current.seed(packBatch(recovered.state));
      }catch{
        setTransactionSaveError('No se pudo consultar el borrador. Vuelva a intentar antes de iniciar otra operación.');
        return;
      }finally{openingDraft.current=false;}
    }
    if (recovered?.state) {
      batchRequestId.current = recovered.requestId;
      setTransactionSaveError('Borrador recuperado. Revise datos y saldos antes de guardar. Si hubo un envio sin confirmar, se conserva su referencia para evitar duplicados.');
      setRecoveredTransaction(recovered.state);
      setModal({mode:'create',row:recovered.row});
      return;
    }
    setRecoveredTransaction(undefined);
    if(!writer.current)batchRequestId.current=createFinancialRequestId();
    setShowExchangeCalculator(false);
    setTransactionSaveError('');
    setModal({
      mode: 'create',
      row: {
        id: nextReadableId(rows, config.idPrefix),
        registeredAt: '',
        entity,
        shiftDatabaseId:currentShift?.database_id||'',
        movementCode: '',
        movement: '',
        direction: '',
        currency: 'NIO',
        amountValue: '',
        pendingName: '',
        description: '',
        cashCountNio: '{}',
        cashCountUsd: '{}',
        changeCashCountNio: '{}',
        changeCashCountUsd: '{}',
        exchangeRateType: 'Compra',
        exchangeRateValue: formatRateDisplay(readExchangeRate().buy),
        changeExchangeRateType: 'Compra',
        changeExchangeRateValue: formatRateDisplay(readExchangeRate().buy),
        status: 'Registrada',
      },
    });
  }

  useEffect(() => {
    const requested=window.sessionStorage.getItem(openTransactionRequestKey);
    if (!currentShift || !requested || (requested!=='1'&&requested!==currentShift.database_id)) return;
    // Consume la solicitud una sola vez para evitar reabrir el formulario al volver a la pantalla.
    window.sessionStorage.removeItem(openTransactionRequestKey);
    openCreateModal();
  }, [currentShift?.database_id]);

  async function openTransactionModal(row: CrudRow, mode: 'edit' | 'view') {
    const request = ++detailRequestRef.current;
    setTransactionSaveError('');
    try {
      if (mode === 'view' || mode === 'edit') {
        const group = await apiRequest<TransactionGroupDetailApi>(`/transactions/${row.databaseId}/group-detail`);
        const sourceId=group.details[0]?.transaction.shift_id;
        if(mode==='edit'&&currentUser.roleCode==='CAJERO'&&sourceId&&sourceId!==currentShift?.database_id&&transactionShifts.some(item=>item.database_id===sourceId)){
          const source=await apiRequest<ShiftDetail>(`/shifts/${sourceId}`);
          if(request!==detailRequestRef.current)return;
          setTransactionShiftId(sourceId);setCurrentShift(source);
        }
        if (request === detailRequestRef.current) {
          {
            const details = group.details.filter(item => mode === 'view' || item.transaction.estado !== 'ANULADA');
            const shared = details.find(item => item.settlement.shared)?.settlement;
            const primaryIndex = shared ? details.findIndex(item => item.transaction.direccion === shared.primaryDirection && item.transaction.estado !== 'ANULADA') : -1;
            const lastIndex = details.reduce((last,item,index) => item.transaction.estado !== 'ANULADA' ? index : last,-1);
            const groupRows = details.map((item,index) => {
              if (!shared) return mapApiTransactionDetail(item);
              return { ...mapApiTransactionDetail({ ...item, settlement: { ...item.settlement,
                primaryCounts: index === primaryIndex ? shared.primaryCounts : {NIO:[],USD:[]},
                changeCounts: index === lastIndex ? shared.changeCounts : {NIO:[],USD:[]},
              }}), sharedLegacy: '1' };
            });
            let selected=groupRows.find(item=>item.databaseId===row.databaseId)??groupRows[0];
            if(mode==='edit'){
              writer.current?.stop();writer.current=null;
              setRecoveredTransaction(undefined);setDraftStatus('');editBaseline.current='';pendingGroupBody.current='';
              batchRequestId.current=createFinancialRequestId();
              if(persistentBatches){
                if(!sourceId||!selected?.transactionGroupId)throw Error('Falta el turno o grupo de la edición.');
                const id=selected.transactionGroupId,version=requireEditVersion(group.editVersion);
                const token=sessionStorage.getItem(authTokenStorageKey);
                const valid=()=>token&&token===sessionStorage.getItem(authTokenStorageKey)&&request===detailRequestRef.current;
                const send=<T,>(command:object)=>apiRequest<T>('/transactions/edit-draft',{method:'POST',body:JSON.stringify({id,version,command})});
                const remote=await send<{status:string;requestId:string;revision:string;draft:GroupDraft}>({action:'load',shiftId:sourceId});
                if(!valid())return;
                if(remote.status!=='empty'&&remote.status!=='review')throw Error('Revise la versión del grupo.');
                if(remote.status==='review'){
                  const removed=remote.draft.removed.length;
                  const warning=removed?' Hay '+removed+' transacciones marcadas para anular al guardar.':'';
                  if(!await requestSystemConfirm('Existe una edición sin terminar. Revise los cambios antes de guardar.'+warning,{title:'Borrador de edición',confirmLabel:'Recuperar',cancelLabel:'Volver'})||!valid())return;
                  const restored=recoverGroupEdit(remote.draft,groupRows);
                  selected=groupRows.find(r=>r.databaseId===remote.draft.anchor)!;
                  setRecoveredTransaction(restored);
                  batchRequestId.current=remote.requestId;
                }
                const requestId=batchRequestId.current;
                writer.current=new DraftWriter(remote.revision??null,async(action,revision,draft)=>{
                  if(!valid())throw Error();
                  return send({action,input:{shiftId:sourceId,requestId,revision,draft}});
                },setDraftStatus);
                if(remote.status==='review')writer.current.seed(remote.draft);
              }
            }
            setModal({mode,row:selected,editVersion:group.editVersion,groupRows,payments:group.compensations});
          }
        }
        return;
      }
      const detail = await apiRequest<TransactionDetailApi>(`/transactions/${row.databaseId}/detail`);
      if (request !== detailRequestRef.current) return;
      setModal({ mode, row: mapApiTransactionDetail(detail),editVersion:detail.editVersion });
    } catch (error) {
      setTransactionSaveError(
        error instanceof Error ? error.message : 'No fue posible cargar la transaccion.',
      );
    }
  }

  async function openPendingPayment(row: CrudRow) {
    setTransactionSaveError('');
    try {
      const detail = await apiRequest<TransactionDetailApi>(`/transactions/${row.databaseId}/detail`);
      const paymentRow = mapApiTransactionDetail(detail);
      if (!isPayableTransaction(paymentRow)) {
        setTransactionSaveError('La transaccion no tiene un pendiente disponible para liquidar.');
        return;
      }
      const draft=await paymentDraft.open('INDIVIDUAL',[{id:paymentRow.pendingDatabaseId,balance:String(paymentRow.pendingBalance),currency:paymentRow.currency,type:paymentRow.pendingType}]);
      if(!draft)return;
      batchRequestId.current=draft.requestId;
      setModal({ mode: 'pay', row: preparePendingPaymentRow(paymentRow) });
    } catch (error) {
      setTransactionSaveError(
        error instanceof Error ? error.message : 'No fue posible abrir la liquidacion del pendiente.',
      );
    }
  }

  async function saveTransactions(transactionRows: CrudRow[], voidIds: string[] = []) {
    const registeredAt = formatTransactionDateTime(new Date());
    const rowsToSave: CrudRow[] = transactionRows.map((row): CrudRow => {
      const normalizedRow = normalizeTransactionRow(row);
      const direction = getTransactionMovementDirection(normalizedRow.entity, normalizedRow.movement);
      return {
        ...normalizedRow,
        direction,
        registeredAt: modal?.mode === 'create' ? registeredAt : normalizedRow.registeredAt,
        amount: formatTransactionMoney({ ...normalizedRow, direction }),
        pendingName: normalizedRow.pendingName.trim().toUpperCase(),
      };
    });

    if (modal?.mode === 'edit' && modal.groupRows) {
      if(batchSubmitting.current)return;
      batchSubmitting.current=true;
      setIsSavingTransactions(true);
      setTransactionSaveError('');
      try {
        const payload = {
          requestId:batchRequestId.current,
          expectedVersion:requireEditVersion(modal.editVersion),
          updates: rowsToSave.map(row => ({ id: row.databaseId, data: {
            entityCode:row.entity,movementCode:row.movementCode,currencyCode:row.currency,amount:parseMoneyValue(row.amountValue),
            pendingName:row.pendingName,description:row.description,rates:{buy:parseMoneyValue(row.exchangeRateBuy),sell:parseMoneyValue(row.exchangeRateSell)},settlement:transactionSettlementPayload(row),
          }})),
          voidIds,preferential:rowsToSave.some(row=>row.specialExchangeRate==='36.55'),
        };
        const body=JSON.stringify(payload);
        const repeating=!!pendingGroupBody.current;
        if(repeating&&pendingGroupBody.current!==body)throw Error('Hay una edición sin confirmar. Revise el registro antes de cambiar los datos.');
        if(!repeating)await writer.current?.flush();
        pendingGroupBody.current=body;
        try{
          const result=await apiRequest<{updated:number;voided:number}>(`/transactions/${modal.row.databaseId}/group`, {method:'PUT',body});
          if(result?.updated!==payload.updates.length||result?.voided!==voidIds.length)
            throw Error('Confirmación incompleta. Revise el registro antes de reintentar.');
        }catch(error){
          if(!repeating&&error instanceof ApiRequestError&&[400,401,403,404,409,413,422,429].includes(error.status??0))pendingGroupBody.current='';
          throw error;
        }
        pendingGroupBody.current='';
        writer.current?.stop();
        await reloadTransactions(); setModal(null); announceOperationalDataChange();
      } catch (error) { setTransactionSaveError(error instanceof Error ? error.message : 'No se pudo guardar el grupo.'); }
      finally { batchSubmitting.current=false;setIsSavingTransactions(false); }
      return;
    }
    if (modal?.mode === 'pay') {
      if(batchSubmitting.current)return;
      const paymentRow = rowsToSave[0];
      if (!paymentRow.pendingDatabaseId) {
        setTransactionSaveError('La transaccion no tiene un pendiente valido para liquidar.');
        return;
      }
      batchSubmitting.current=true;
      setIsSavingTransactions(true);
      setTransactionSaveError('');
      try {
        const payload = buildTransactionBatchPayload(rowsToSave);
        await paymentDraft.send(`/transactions/pending/${paymentRow.pendingDatabaseId}/pay`, {
          method: 'POST',
          body: JSON.stringify({ requestId:batchRequestId.current,rates: payload.rates, settlement: payload.settlement }),
        });
        setModal(null);
        try{await reloadTransactions();}
        catch{setTransactionSaveError('Pago confirmado. Actualice la lista sin repetir el pago.');}
        announceOperationalDataChange();
      } catch (error) {
        setTransactionSaveError(
          error instanceof Error ? error.message : 'No fue posible liquidar el pendiente.',
        );
      } finally {
        batchSubmitting.current=false;
        setIsSavingTransactions(false);
      }
      return;
    }

    if (modal?.mode !== 'create') {
      if(batchSubmitting.current)return;
      const rowToSave = rowsToSave[0];
      if (!rowToSave.databaseId) {
        setTransactionSaveError('La transaccion no tiene un identificador valido para guardar los cambios.');
        return;
      }
      batchSubmitting.current=true;
      setIsSavingTransactions(true);
      setTransactionSaveError('');
      try {
        const batchPayload = buildTransactionBatchPayload(rowsToSave);
        await apiRequest(`/transactions/${rowToSave.databaseId}`, {
          method: 'PUT',
          body: JSON.stringify({
            requestId:batchRequestId.current,
            expectedVersion:requireEditVersion(modal?.editVersion),
            entityCode: rowToSave.entity,
            movementCode: rowToSave.movementCode,
            currencyCode: rowToSave.currency === 'USD' ? 'USD' : 'NIO',
            amount: parseMoneyValue(rowToSave.amountValue),
            pendingName: rowToSave.pendingName,
            description: rowToSave.description,
            rates: batchPayload.rates,
            settlement: batchPayload.settlement,
          }),
        });
        await reloadTransactions();
        setModal(null);
        announceOperationalDataChange();
      } catch (error) {
        setTransactionSaveError(
          error instanceof Error
            ? error.message
            : 'No fue posible actualizar la transaccion.',
        );
      } finally {
        batchSubmitting.current=false;
        setIsSavingTransactions(false);
      }
      return;
    }

    if(batchSubmitting.current)return;
    batchSubmitting.current=true;
    setIsSavingTransactions(true);
    setTransactionSaveError('');
    try {
      await writer.current?.flush();
      const requestId=batchRequestId.current;
      const shiftId=modal.row.shiftDatabaseId||currentShift?.database_id;
      const receipt=await apiRequest<CreatedTransactionBatch>('/transactions/batch', {
        method: 'POST',
        body: JSON.stringify({...buildTransactionBatchPayload(rowsToSave),requestId,shiftId}),
      });
      const validId=(id:unknown)=>typeof id==='string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id);
      if(!validId(receipt?.groupId)||!Array.isArray(receipt.transactions)
        ||receipt.transactions.length!==rowsToSave.length||!receipt.transactions.every(item=>validId(item?.id))
        ||new Set(receipt.transactions.map(item=>item.id.toLowerCase())).size!==rowsToSave.length){
        throw new Error('Confirmación incompleta. Se conserva el borrador. Revise el registro antes de reintentar con la misma referencia.');
      }
      transactionRecovery.clearMatching(currentUser.id+':'+currentUser.roleCode,shiftId||'',draft=>draft.requestId===requestId);
      if(batchRequestId.current!==requestId)return;
      writer.current?.stop();
      batchConfirmed.current=true;
      // Un reenvio confirmado puede referirse a un registro ya corregido o anulado.
      await reloadTransactions();
      setModal(null);
      announceOperationalDataChange();
    } catch (error) {
      setTransactionSaveError(
        error instanceof Error
          ? error.message
          : 'No fue posible guardar las transacciones.',
      );
    } finally {
      batchSubmitting.current=false;
      setIsSavingTransactions(false);
    }
  }

  async function toggleVoid(row: CrudRow) {
    if (row.status === 'Anulada' || batchSubmitting.current) return;
    batchSubmitting.current=true;
    setIsSavingTransactions(true);
    setTransactionSaveError('');
    try {
      if (!await requestSystemConfirm(`La transacción ${row.id} por ${formatTransactionMoney(row)} quedará anulada y sus movimientos serán revertidos.`, { title:'Anular transacción', confirmLabel:'Anular', tone:'danger' })) return;
      if (!row.databaseId) throw new Error('La transacción no tiene un identificador válido para anularse.');
      if(!voidRequestIds.current.has(row.databaseId))voidRequestIds.current.set(row.databaseId,{requestId:createFinancialRequestId(),expectedVersion:requireEditVersion(row.editVersion)});
      const result=await apiRequest<{historical?:boolean}>(`/transactions/${row.databaseId}/void`, { method: 'POST',body:JSON.stringify(voidRequestIds.current.get(row.databaseId)) });
      await reloadTransactions();
      const latest=mapApiTransactionDetail(await apiRequest<TransactionDetailApi>(`/transactions/${row.databaseId}/detail`));
      const shift = await apiRequest<ShiftDetail | null>(transactionShiftPath);
      setCurrentShift(shift);
      voidRequestIds.current.delete(row.databaseId);
      announceOperationalDataChange();
      await requestSystemAlert(latest?.status==='Anulada'
        ? result.historical?`La anulación histórica de ${row.id} fue confirmada. El cierre y sus fondos se conservaron.`:`La transacción ${row.id} fue anulada y sus movimientos fueron revertidos.`
        : latest?`La solicitud de anulación fue aplicada anteriormente. ${row.id} tiene cambios posteriores; revise su estado actual.`
        : 'La anulación fue confirmada, pero el registro ya no está disponible en esta vista. Solicite revisión administrativa.',
      latest?.status==='Anulada'?'Transacción anulada':'Resultado confirmado');
    } catch (error) {
      if(error instanceof ApiRequestError&&error.code==='TRA-VER-409'){
        voidRequestIds.current.delete(row.databaseId);
        await reloadTransactions().catch(()=>undefined);
      }
      setTransactionSaveError(error instanceof Error ? error.message : 'No fue posible anular la transacción.');
    } finally {
      batchSubmitting.current=false;
      setIsSavingTransactions(false);
    }
  }

  return (
    <section className="screen-stack">
      <article className="panel">
        <div className="panel__header table-panel-header">
          <div>
            <p>{config.description}</p>
            <h2>{config.title}</h2>
          </div>
          {shiftCashDifference && (
            <div className="transaction-header-difference" aria-label="Diferencia de efectivo del turno">
              <span>Diferencia de efectivo</span>
              <div>
                <strong>C$</strong>
                {renderDifference(shiftCashDifference.differenceNio, 'NIO')}
              </div>
              <div>
                <strong>$</strong>
                {renderDifference(shiftCashDifference.differenceUsd, 'USD')}
              </div>
            </div>
          )}
          <div className="action-row transaction-header-actions">
            <button type="button" className="secondary-button" onClick={() => setShowDigitalCalculator((current) => !current)}>
              <Calculator size={17} />
              Calculadora
            </button>
            <CurrencyFilter value={currencyFilter} onChange={setCurrencyFilter}/>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setShowExchangeCalculator((current) => !current)}
            >
              <Calculator size={17} />
              Cambio
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setShowDirectoryLookup((current) => !current)}
            >
              <BookUser size={17} />
              Directorio
            </button>
            <button
              type="button"
              className={`secondary-button marker-mode-button ${markerMode ? 'marker-mode-button--active' : ''}`}
              onClick={() => setMarkerMode((current) => !current)}
              title="Marcar visualmente las transacciones ya corroboradas"
            >
              <CheckCircle2 size={17} />
              Modo marcador{markerMode ? ` (${visibleMarkedCount})` : ''}
            </button>
            <button type="button" className="secondary-button export-button export-button--excel transaction-export-icon" title="Exportar Excel" aria-label="Exportar Excel" onClick={() => void exportExcel(config, columns, processedRows, tableQuery)}>
              <FileSpreadsheet size={17} />
            </button>
            <button type="button" className="secondary-button export-button export-button--pdf transaction-export-icon" title="Exportar PDF" aria-label="Exportar PDF" onClick={() => void exportPdf(config, columns, processedRows, tableQuery)}>
              <FileText size={17} />
            </button>
            {currentUser.roleCode==='CAJERO'&&transactionShifts.some(item=>item.estado==='EN_REVISION')&&<label className="form-field">Turno de la transacción<select aria-label="Turno de la transacción" value={transactionShiftId||currentShift?.database_id||''} disabled={Boolean(modal)||isSavingTransactions} onChange={event=>{setCurrentShift(null);setTransactionShiftId(event.target.value);}}>
              {transactionShifts.map(item=><option key={item.database_id} value={item.database_id}>{item.id} · {item.estado==='EN_REVISION'?'En revisión':'Abierto'}</option>)}
            </select></label>}
            <button type="button" className="primary-button transaction-add-button" disabled={currentUser.roleCode==='CAJERO'&&(!currentShift||currentShift.estado==='CERRADO'||currentShift.write_locked)} onClick={openCreateModal}>
              <Plus size={17} />
              Agregar
            </button>
          </div>
        </div>

        <PeriodFilterControl value={periodFilter} onChange={setPeriodFilter} includeDates={isBoss} />
        {transactionsLoading && <p role="status">Cargando transacciones...</p>}
        {transactionsLoadError && <p className="transaction-save-error" role="alert">{transactionsLoadError}</p>}
        {transactionSaveError && !modal && <p className="transaction-save-error" role="alert">{transactionSaveError}</p>}
        <div className="table-toolbar">
          <label className="search-box">
            <Search size={17} />
            <input name="transaction-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar transacciones" />
          </label>
          <div className="table-toolbar-controls">
            <label className="switch-control switch-control--small">
              <input name="transaction-show-inactive" checked={showInactive} type="checkbox" onChange={(event) => setShowInactive(event.target.checked)} />
              <span />
              Mostrar inactivos
            </label>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {markerMode && <th className="marker-column"><input aria-label="Marcar transacciones visibles" type="checkbox" checked={pageRows.length > 0 && pageRows.every((row)=>markedTransactionIds.has(row.id))} onChange={toggleVisibleTransactions}/></th>}
                <th className="number-column">
                  <div className="th-stack">
                    <span>N°</span>
                  </div>
                </th>
                {columns.map((column) => {
                  const isColumnModified = Boolean(filters[column.key]) || sortKey === column.key;
                  return (
                    <th key={column.key} className={isColumnModified ? 'table-header--modified' : undefined}>
                      <div className="th-stack">
                        <button type="button" className="th-sort-button" onClick={() => cycleSort(column.key)}>
                          {column.label}
                          {sortKey === column.key && sortDirection === 'asc' && <ArrowDownAZ size={14} />}
                          {sortKey === column.key && sortDirection === 'desc' && <ArrowUpZA size={14} />}
                          {sortKey !== column.key && <ArrowUpDown size={14} />}
                        </button>
                        <input
                          name={`transaction-filter-${column.key}`}
                          value={filters[column.key] ?? ''}
                          onChange={(event) => setFilters((current) => ({ ...current, [column.key]: event.target.value }))}
                          placeholder="Filtrar"
                        />
                      </div>
                    </th>
                  );
                })}
                <th>
                  <div className="th-stack">
                    <span>Acciones</span>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row, index) => (
                <tr
                  key={row.id}
                  className={`${row.status === 'Anulada' ? 'inactive-row' : ''} ${selectedRowId === row.id ? 'selected-row' : ''} ${markedTransactionIds.has(row.id) ? 'transaction-row--marked' : ''}`}
                  onClick={() => setSelectedRowId(row.id)}
                  onDoubleClick={() => void openTransactionModal(row, 'view')}
                  {...touchRowDetail(() => { if (!markerMode) void openTransactionModal(row, 'view'); })}
                >
                  {markerMode && <td className="marker-column"><input aria-label={`Marcar ${row.id} como revisada`} type="checkbox" checked={markedTransactionIds.has(row.id)} onClick={(event)=>event.stopPropagation()} onChange={()=>toggleMarkedTransaction(row.id)}/></td>}
                  <td className="number-column">{(tableTotal ?? 0) - ((page - 1) * pageSize + index)}</td>
                  <td>{row.id}</td>
                  <td className="multi-line-cell">{formatTransferDate(row.registeredAt)}</td>
                  <td>{row.entity}</td>
                  <td className="multi-line-cell transaction-movement-cell">
                    <strong>{row.movement || 'Movimiento no disponible'}</strong>
                    <small>{row.movementCode || '---'}</small>
                  </td>
                  <td>
                    <span className={`transaction-amount transaction-amount--${row.direction === 'Salida' ? 'out' : 'in'}`}>
                      {row.direction === 'Salida' ? <ArrowUpRight size={16} /> : <ArrowDownLeft size={16} />}
                      <span>{formatTransactionMoney(row)}</span>
                    </span>
                  </td>
                  <td>{row.pendingName || '----'}</td>
                  {isBoss && <td className="multi-line-cell transaction-operator-cell">{row.operatorBranch}</td>}
                  <td>
                    <div className="row-actions">
                      <button type="button" className="icon-action" title="Editar" onClick={(event) => { event.stopPropagation(); void openTransactionModal(row, 'edit'); }}>
                        <Edit3 size={16} />
                      </button>
                      {isPayableTransaction(row) && (
                        <button
                          type="button"
                          className="icon-action pending-pay-button"
                          title="Liquidar pendiente"
                          onClick={(event) => { event.stopPropagation(); void openPendingPayment(row); }}
                        >
                          <CheckCircle2 size={16} />
                        </button>
                      )}
                      <button
                        type="button"
                        className={`icon-action ${row.status === 'Anulada' ? 'icon-action--inactive' : ''}`}
                        title={row.status === 'Anulada' ? 'Transacción anulada' : 'Anular'}
                        disabled={row.status === 'Anulada' || isSavingTransactions}
                        onClick={(event) => { event.stopPropagation(); void toggleVoid(row); }}
                      >
                        <Ban size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pagination-bar">
          <span>
            {tableTotal === null ? (transactionsLoading ? 'Cargando registros...' : 'Registros no disponibles') : `Mostrando ${pageRows.length} de ${tableTotal} registros`}
          </span>
          <div className="action-row">
            <label className="page-size-control page-size-control--pagination">
              Registros
              <select name="transaction-page-size" value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>
                {[10, 20, 30, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
            <button type="button" className="icon-button" onClick={() => setPage(1)} disabled={page === 1}>
              <ChevronsLeft size={17} />
            </button>
            <button type="button" className="icon-button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1}>
              <ChevronLeft size={17} />
            </button>
            <span>
              Pagina {page} de {totalPages}
            </span>
            <button type="button" className="icon-button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page === totalPages}>
              <ChevronRight size={17} />
            </button>
            <button type="button" className="icon-button" onClick={() => setPage(totalPages)} disabled={page === totalPages}>
              <ChevronsRight size={17} />
            </button>
          </div>
        </div>
      </article>

      {groupDetail && <TransactionGroupView detail={groupDetail} onClose={() => setGroupDetail(null)} onEdit={(row) => { setGroupDetail(null); void openTransactionModal(row, 'edit'); }} />}
      {modal && (
        <TransactionModal
          key={`transaction-${modal.mode}-${modal.row.databaseId || modal.row.id}`}
          mode={modal.mode}
          row={modal.row}
          groupRows={modal.groupRows}
          recoveryState={modal.mode==='pay'?paymentDraft.cashProps(modal.row).recoveryState:modal.mode==='view'?undefined:recoveredTransaction}
          onRecoveryState={modal.mode==='pay'?paymentDraft.cashProps(modal.row).onRecoveryState:modal.mode==='create' ? state => {
            if(batchConfirmed.current)return;
            if(state.drafts.some(r=>r.amountValue||r.movementCode||r.description||r.pendingName||countsKeys.some(k=>Object.keys(readTransactionCashCount(r[k])).length))||state.selectedSettlementPendingIds.length||state.drafts.length>1||state.specialExchangeRateEnabled||draftStatus)
              writer.current?.change(packBatch(state));
            transactionRecovery.save(currentUser.id + ':' + currentUser.roleCode, modal.row.shiftDatabaseId || currentShift?.database_id || '', {requestId:batchRequestId.current,row:modal.row,state}); } : modal.mode==='edit'&&writer.current ? state=>{
              const packed=packGroupEdit(state,modal.row.databaseId);
              const json=JSON.stringify(packed);
              editBaseline.current ||= json;
              if(!pendingGroupBody.current&&(draftStatus||json!==editBaseline.current))writer.current?.change(packed);
            }:undefined}
          linkedPayments={modal.payments}
          availableAccounts={currentShift?.availableAccounts ?? []}
          availableMovements={currentShift?.availableMovements ?? []}
          accountBalances={currentShift?.balances ?? []}
          activeBranch={currentShift?.sucursal}
          availableCashCounts={currentShift?.cashCounts.ACTUAL}
          isSaving={isSavingTransactions}
          draftStatus={modal.mode==='pay'?paymentDraft.status:modal.mode==='view'?'':draftStatus}
          saveError={transactionSaveError}
          onCancel={async() => {
            if(modal.mode==='pay'&&!isSavingTransactions)return paymentDraft.cancel(()=>setModal(null));
            if (!isSavingTransactions) {
              if((modal.mode==='create'||modal.mode==='edit')&&writer.current){
                if(modal.mode==='edit'&&pendingGroupBody.current){
                  if(!await requestSystemConfirm('La edición podría estar registrada. Revise el grupo antes de volver a operar.',{confirmLabel:'Cerrar y revisar'}))return;
                  writer.current.stop();setModal(null);return;
                }
                if(draftStatus&&!await requestSystemConfirm('Se descartará este borrador sin registrar movimientos.',{title:'Descartar borrador',confirmLabel:'Descartar'}))return;
                try{await writer.current.discard();}
                catch{
                  setTransactionSaveError('No se confirmó el descarte. Consulte el borrador de nuevo antes de continuar.');
                  if(!await requestSystemConfirm('El servidor podría conservar otra versión. ¿Cerrar y perder los cambios locales?',{title:'Descarte sin confirmar',confirmLabel:'Cerrar'}))return;
                }
                writer.current=null;
              }
              if (modal.mode==='create') transactionRecovery.clearMatching(currentUser.id+':'+currentUser.roleCode,modal.row.shiftDatabaseId||currentShift?.database_id||'',draft=>draft.requestId===batchRequestId.current);
              detailRequestRef.current++;
              setModal(null);
            }
          }}
          onSave={saveTransactions}
          onEdit={modal.mode === 'view' ? (selected) => void openTransactionModal(selected, 'edit') : undefined}
          onPay={modal.mode === 'view' && isPayableTransaction(modal.row)
            ? () => void openPendingPayment(modal.row)
            : undefined}
          navigation={modal.mode === 'view' ? {
            currentIndex: (page - 1) * pageSize + processedRows.findIndex((transaction) => transaction.databaseId === modal.row.databaseId),
            total: tableTotal ?? 0,
            onPrevious: () => {
              const index = processedRows.findIndex((transaction) => transaction.databaseId === modal.row.databaseId);
              if (index > 0) void openTransactionModal(processedRows[index - 1], 'view');
              else if (page > 1) void navigateTransactionPage(page - 1, 'last');
            },
            onNext: () => {
              const index = processedRows.findIndex((transaction) => transaction.databaseId === modal.row.databaseId);
              if (index >= 0 && index < processedRows.length - 1) void openTransactionModal(processedRows[index + 1], 'view');
              else if (page < totalPages) void navigateTransactionPage(page + 1, 'first');
            },
          } : undefined}
        />
      )}

      {showExchangeCalculator && <ExchangeCalculator onClose={() => setShowExchangeCalculator(false)} />}
      {showDigitalCalculator && <DigitalCalculator onClose={() => setShowDigitalCalculator(false)} />}
      {showDirectoryLookup && <DirectoryLookup onClose={() => setShowDirectoryLookup(false)} />}

    </section>
  );
}

function TransactionGroupView({ detail, onClose, onEdit }: { detail: TransactionGroupDetailApi; onClose: () => void; onEdit: (row: CrudRow) => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const escape = (event: globalThis.KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', escape);
    return () => { window.removeEventListener('keydown', escape); previous?.focus(); };
  }, [onClose]);
  const total = (lines: TransactionCashCountApiLine[]) => lines.reduce((sum, line) => sum + (line.piles25 * 25 + line.loose) * Number(line.denomination), 0);
  const cash = (settlement: TransactionDetailApi['settlement'], direction: string) => (
    <div className="group-cash-summary">
      {(['NIO', 'USD'] as const).map(currency => <div key={currency}>
        <strong>{currency === 'NIO' ? 'Córdobas' : 'Dólares'}</strong>
        <span>{direction === 'SALE' ? 'Efectivo entregado' : 'Efectivo recibido'}: <b>{formatCashCountMoney(total(settlement.primaryCounts[currency]), currency)}</b></span>
        <span>Vuelto entregado: <b>{formatCashCountMoney(total(settlement.changeCounts[currency]), currency)}</b></span>
        <details><summary>Denominaciones</summary>
          <table><thead><tr><th>Denominación</th><th>{direction === 'SALE' ? 'Entregado' : 'Recibido'}</th><th>Vuelto</th></tr></thead>
            <tbody>{[...new Set([...settlement.primaryCounts[currency], ...settlement.changeCounts[currency]].map(line => Number(line.denomination)))].sort((a,b) => b-a).map(value => {
              const primary = settlement.primaryCounts[currency].find(line => Number(line.denomination) === value);
              const change = settlement.changeCounts[currency].find(line => Number(line.denomination) === value);
              return <tr key={value}><td>{formatCashCountMoney(value,currency)}</td><td>{primary ? primary.piles25 * 25 + primary.loose : 0}</td><td>{change ? change.piles25 * 25 + change.loose : 0}</td></tr>;
            })}</tbody></table>
        </details>
      </div>)}
    </div>
  );
  return <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="group-detail-title">
    <section className="modal-panel transaction-modal-panel group-detail-panel">
      <div className="modal-header"><div><p>{detail.details.length} transacciones · {detail.details[0]?.transaction.id.replace(/-\d+$/, '')}</p><h2 id="group-detail-title">Detalle de operación múltiple</h2></div>
        <button ref={closeRef} type="button" className="icon-button close-button" aria-label="Cerrar" onClick={onClose}><X size={18}/></button>
      </div>
      {detail.details.map((item, index) => <section className="group-detail-step" key={item.transaction.database_id}>
        <header><strong>{index + 1}. {item.transaction.id} · {item.transaction.entidad}</strong><span>{item.transaction.estado}</span>{item.transaction.estado !== 'ANULADA' && <button className="icon-action" type="button" title="Editar transacción" aria-label={`Editar ${item.transaction.id}`} onClick={() => onEdit(mapApiTransactionDetail(item))}><Edit3 size={16}/></button>}</header>
        <div className="group-detail-movement"><span>{item.transaction.movimiento}</span><strong className={`transaction-amount transaction-amount--${item.transaction.direccion === 'SALE' ? 'out' : 'in'}`}>
          {item.transaction.direccion === 'SALE' ? <ArrowUpRight size={16}/> : <ArrowDownLeft size={16}/>}{formatCashCountMoney(Number(item.transaction.monto), item.transaction.moneda)}
        </strong></div>
        <p>Compra C$ {Number(item.rates.buy).toFixed(2)} · Venta C$ {Number(item.rates.sell).toFixed(2)}</p>
        {item.transaction.pendiente && <p>Pendiente: {item.transaction.pendiente}</p>}
        {item.transaction.descripcion && <p>{item.transaction.descripcion}</p>}
        {!item.settlement.shared && cash(item.settlement, item.transaction.direccion)}
        {!item.settlement.shared && item.transaction.estado !== 'ANULADA' && (item.settlement.expectedChange.NIO > 0 || item.settlement.expectedChange.USD > 0) && <p>Saldo a favor calculado antes del vuelto: {formatCashCountMoney(item.settlement.expectedChange.NIO, 'NIO')} / {formatCashCountMoney(item.settlement.expectedChange.USD, 'USD')} (equivalentes)</p>}
      </section>)}
      {detail.details.some(item => item.settlement.shared) && <section className="group-detail-step"><h3>Arqueo compartido del grupo</h3>{cash(detail.details.find(item => item.settlement.shared)!.settlement, detail.details.find(item => item.settlement.shared)!.settlement.primaryDirection ?? 'ENTRA')}</section>}
      {detail.compensations.length > 0 && <section className="group-detail-step"><h3>Pendientes liquidados con saldo del grupo</h3>{detail.compensations.map((payment,index) => <p key={index}>PEN-{String(payment.codigo_pendiente).padStart(6,'0')} · {formatCashCountMoney(Number(payment.monto),payment.moneda)}</p>)}</section>}
    </section>
  </div>;
}

function SessionExpiryNotice() {
  const [stage,setStage]=useState<ReturnType<typeof sessionWarningStage>>(null);
  useEffect(()=>{
    const check=()=>{
      try {
        const token=window.sessionStorage.getItem(authTokenStorageKey);
        const payload=JSON.parse(atob((token?.split('.')[1]||'').replace(/-/g,'+').replace(/_/g,'/')));
        setStage(sessionWarningStage(payload.exp));
      } catch { setStage(null); }
    };
    check();const timer=window.setInterval(check,15000);return()=>window.clearInterval(timer);
  },[]);
  return stage===null?null:<p className="login-error" role="status" aria-live="assertive">{stage==='early'?'Primer aviso: su sesión vence en 15 minutos o menos.':stage==='final'?'Último aviso: su sesión vence en 5 minutos o menos.':'Su sesión llegó a su hora de vencimiento.'} Termine y guarde cuando sea posible. Ante una interrupción, no recargue ni cierre esta pestaña.</p>;
}

function TransactionModal({
  mode,
  row,
  groupRows,
  linkedPayments = [],
  availableAccounts = [],
  availableMovements = [],
  accountBalances = [],
  activeBranch,
  availableCashCounts,
  isSaving,
  saveError,
  onCancel,
  onSave,
  onEdit,
  onPay,
  navigation,
  recoveryState,
  draftStatus,
  onRecoveryState,
}: {
  mode: ModalMode | 'view' | 'pay';
  row: CrudRow;
  groupRows?: CrudRow[];
  linkedPayments?: TransactionGroupDetailApi['compensations'];
  availableAccounts?: ShiftDetail['availableAccounts'];
  availableMovements?: ShiftDetail['availableMovements'];
  accountBalances?: ShiftDetail['balances'];
  activeBranch?: string;
  availableCashCounts?: Partial<Record<CashCurrency, ShiftCashCount>>;
  isSaving: boolean;
  saveError: string;
  onCancel: () => void;
  onSave: (rows: CrudRow[], voidIds?: string[]) => Promise<void>;
  onEdit?: (row: CrudRow) => void;
  onPay?: () => void;
  navigation?: ModalRecordNavigation;
  recoveryState?: TransactionRecoveryState;
  draftStatus?:string;
  onRecoveryState?: (state: TransactionRecoveryState) => void;
}) {
  const isReadOnly = mode === 'view';
  const isPayment = mode === 'pay';
  const isTransactionLocked = isReadOnly || isPayment;
  const initialDraft = useMemo(() => normalizeTransactionRow(row), [row]);
  const [drafts, setDrafts] = useState<CrudRow[]>(() => recoveryState?.drafts ?? groupRows?.map(normalizeTransactionRow) ?? [initialDraft]);
  const [removedIds, setRemovedIds] = useState<string[]>(recoveryState?.removedIds??[]);
  const groupVoidConfirming=useRef(false);
  const [activeTabIndex, setActiveTabIndex] = useState(() => recoveryState?.activeTabIndex ?? Math.max(0, groupRows?.findIndex(item=>item.databaseId===row.databaseId) ?? 0));
  const draft = drafts[activeTabIndex] ?? drafts[0];
  const transactionGroupIdRef = useRef(
    row.transactionGroupId || `GRP-${Date.now().toString(36).toUpperCase()}`,
  );
  // Cada borrador conserva sus propios arqueos al cambiar entre pestañas.
  const cashCounts: Record<CashCurrency, Record<string, CashPileDraft>> = {
    NIO: readTransactionCashCount(draft.cashCountNio),
    USD: readTransactionCashCount(draft.cashCountUsd),
  };
  const availableCash = cashDraftFromShiftCounts(availableCashCounts);
  const changeCashCounts: Record<CashCurrency, Record<string, CashPileDraft>> = {
    NIO: readTransactionCashCount(draft.changeCashCountNio),
    USD: readTransactionCashCount(draft.changeCashCountUsd),
  };
  const [cashView, setCashView] = useState<'received' | 'change'>(recoveryState?.cashView ?? 'received');
  const [showExchangeCalculator, setShowExchangeCalculator] = useState(false);
  const [showDigitalCalculator, setShowDigitalCalculator] = useState(false);
  const [showDirectoryLookup, setShowDirectoryLookup] = useState(false);
  const [availablePendings, setAvailablePendings] = useState<PendingApiRow[]>([]);
  const [selectedSettlementPendingIds, setSelectedSettlementPendingIds] = useState<string[]>(recoveryState?.selectedSettlementPendingIds ?? []);
  const [showPendingSettlement, setShowPendingSettlement] = useState(false);
  const [pendingSettlementQuery, setPendingSettlementQuery] = useState('');
  const [specialExchangeRateEnabled, setSpecialExchangeRateEnabled] = useState(() => recoveryState?.specialExchangeRateEnabled ?? (mode !== 'create' && mode !== 'pay' && row.exchangeRateBuy === '36.55'));
  const modalRef = useAutoFocusFirstField<HTMLElement>();
  useEffect(() => {
    if (mode !== 'create') return;
    void apiRequest<PendingApiRow[]>('/transactions/pending')
      .then((items) => setAvailablePendings(items.filter((item) =>
        item.tipo === 'POR_COBRAR' &&
        !['PAGADO', 'CANCELADO'].includes(item.estado) &&
        (!activeBranch || normalizeLookupValue(item.sucursal) === normalizeLookupValue(activeBranch)),
      )))
      .catch(() => setAvailablePendings([]));
  }, [activeBranch, mode]);
  const restrictToShiftAccounts = mode === 'create';
  const entityOptions = restrictToShiftAccounts
    ? [...new Set(availableAccounts.map((account) => account.entity))]
    : includeCurrentOptions(getActiveEntities(), draft.entity);
  const entityCurrencies = new Set(
    availableAccounts
      .filter((account) => normalizeLookupValue(account.entity) === normalizeLookupValue(draft.entity))
      .map((account) => account.currency),
  );
  const movementRows = (restrictToShiftAccounts
    ? availableMovements
        .filter((movement) => normalizeLookupValue(movement.entity) === normalizeLookupValue(draft.entity))
        .map((movement) => ({
          id: `${movement.entity}-${movement.code}`,
          code: movement.code,
          name: movement.name,
          direction: movement.direction,
          banks: movement.entity,
          currencies: movement.currencies.join(', '),
          status: 'Activo',
        }))
    : getMovementRowsForEntity(draft.entity)
  ).filter((movement) =>
    !restrictToShiftAccounts ||
    getMovementCurrencies(movement).some((currency) => entityCurrencies.has(currency)),
  );
  const movementOptions = movementRows.map((movement) => movement.name).filter(Boolean);
  const movementCodeQuery = draft.movementCode.trim().toUpperCase();
  const movementCodeSuggestions = movementRows.filter((movement) =>
    !movementCodeQuery || movement.code.toUpperCase().includes(movementCodeQuery),
  );
  // El codigo es la referencia estable; el nombre se usa como respaldo para registros antiguos.
  const selectedMovement = movementRows.find(
    (movement) => normalizeLookupValue(movement.code) === normalizeLookupValue(draft.movementCode),
  ) ?? movementRows.find(
    (movement) => normalizeLookupValue(movement.name) === normalizeLookupValue(draft.movement),
  );
  const allowedCurrencies = getMovementCurrencies(selectedMovement).filter(
    (currency) => !restrictToShiftAccounts || entityCurrencies.has(currency),
  );
  const selectedAccount = availableAccounts.find(
    (account) =>
      normalizeLookupValue(account.entity) === normalizeLookupValue(draft.entity) &&
      account.currency === draft.currency,
  );
  const selectedAccountBalance = selectedAccount
    ? accountBalances.find((balance) => balance.account_id === selectedAccount.account_id)
    : undefined;
  const selectedAccountFinalBalance = selectedAccountBalance
    ? parseMoneyValue(
        selectedAccountBalance.system ??
        selectedAccountBalance.calculated ??
        selectedAccountBalance.initial,
      )
    : null;
  const exceedsDigitalBalance = draft.direction === 'Ingreso' && selectedAccountFinalBalance !== null
    && Math.round(parseMoneyValue(draft.amountValue) * 100) > Math.round(selectedAccountFinalBalance * 100);
  const hasIncompleteTransactions = drafts.some(
    (transactionDraft) =>
      !transactionDraft.movement ||
      !transactionDraft.direction ||
      parseMoneyValue(transactionDraft.amountValue) <= 0,
  );
  const [exchangeRate] = useState<ExchangeRate>(() => {
    if (recoveryState) return recoveryState.exchangeRate;
    const current = readExchangeRate();
    return {
      buy: row.exchangeRateBuy === '36.55' ? current.buy : row.exchangeRateBuy || current.buy,
      sell: row.exchangeRateSell || current.sell,
    };
  });
  useEffect(() => {
    onRecoveryState?.({...(mode==='edit'?{removedIds}:{}),drafts, activeTabIndex, cashView, selectedSettlementPendingIds, specialExchangeRateEnabled, exchangeRate});
  }, [drafts, activeTabIndex, cashView, selectedSettlementPendingIds, specialExchangeRateEnabled, exchangeRate, onRecoveryState,mode,removedIds]);
  const transactionExchangeRate: ExchangeRate = specialExchangeRateEnabled
    ? { ...exchangeRate, buy: '36.55' }
    : exchangeRate;
  const cashTotals = {
    NIO: calculateCashPileTotal(cashDenominations.NIO, cashCounts.NIO),
    USD: calculateCashPileTotal(cashDenominations.USD, cashCounts.USD),
  };
  const selectedSettlementPendings = availablePendings.filter((pending) =>
    selectedSettlementPendingIds.includes(pending.database_id),
  );
  const normalizedPendingSettlementQuery = normalizeLookupValue(pendingSettlementQuery);
  const visibleSettlementPendings = availablePendings.filter((pending) =>
    !normalizedPendingSettlementQuery || normalizeLookupValue([
      pending.id,
      pending.contraparte,
      pending.saldo_pendiente,
      pending.moneda,
      pending.entidad,
      pending.codigo_movimiento,
      pending.movimiento,
      pending.cajero,
      pending.sucursal,
      pending.estado,
      pending.fecha_creacion,
    ].join(' ')).includes(normalizedPendingSettlementQuery),
  );
  const selectedCompensation = selectedSettlementPendings.reduce<Record<CashCurrency, number>>((totals, pending) => {
    totals[pending.moneda] += Number(pending.saldo_pendiente);
    return totals;
  }, { NIO: 0, USD: 0 });
  // Al liquidar, el nombre identifica el pendiente pero el monto sí debe participar en el balance físico.
  const balanceDrafts = isPayment
    ? drafts.map((transactionDraft) => ({ ...transactionDraft, pendingName: '' }))
    : drafts.map(item => item.status === 'Anulada' || item.digitalSettlement === '1' ? {...item,pendingName:'SIN EFECTIVO',amountValue:'0',cashCountNio:'{}',cashCountUsd:'{}',changeCashCountNio:'{}',changeCashCountUsd:'{}'} : item.cashSettlement === '1' ? {...item,pendingName:''} : item);
  const recordedCompensation = linkedPayments.reduce<Partial<Record<CashCurrency, number>>>((totals, payment) => {
    if (payment.observaciones === 'Compensación con saldo a favor de una transacción en curso') {
      totals[payment.moneda] = (totals[payment.moneda] || 0) + Number(payment.monto);
    }
    return totals;
  }, { ...selectedCompensation });
  const customerBalanceSteps = calculateTransactionCustomerBalanceSteps(balanceDrafts, transactionExchangeRate, undefined, recordedCompensation);
  const activeBalanceStep = customerBalanceSteps[activeTabIndex];
  const activeRate = activeBalanceStep?.changeRateValue || activeBalanceStep?.rateValue || 1;
  const activeBalanceBeforeChangeNio = activeBalanceStep?.balanceBeforeChangeNio || 0;
  const activeBalanceBeforeChangeUsd = activeBalanceStep?.balanceBeforeChangeUsd || 0;
  const activeBalanceEquivalentNio = activeBalanceBeforeChangeNio + activeBalanceBeforeChangeUsd * activeRate;
  const transactionDifference = {
    differenceNio: activeBalanceEquivalentNio,
    differenceUsd: activeBalanceBeforeChangeUsd + activeBalanceBeforeChangeNio / activeRate,
    rateKind: activeBalanceStep?.changeRateKind || activeBalanceStep?.rateKind || 'Compra' as ExchangeRateKind,
    rateValue: activeRate,
  };
  const changeRateKind = activeBalanceStep?.changeRateKind || transactionDifference.rateKind;
  const changeRateValue = getTransactionRateValue(transactionExchangeRate, changeRateKind);
  const hasPositiveChange = draft.direction === 'Ingreso' && transactionDifference.differenceNio > 0.005;
  const expectedChange = {
    NIO: Math.max(0, transactionDifference.differenceNio),
    USD: Math.max(0, transactionDifference.differenceUsd),
  };
  const finalBalanceStep = customerBalanceSteps[customerBalanceSteps.length - 1];
  // Presenta ambas equivalencias con la tasa que produjo el saldo final del grupo.
  const groupDisplayRate = finalBalanceStep?.changeRateValue || finalBalanceStep?.rateValue || 1;
  const totalGroupBalanceNio = (finalBalanceStep?.balanceNio || 0) + (finalBalanceStep?.balanceUsd || 0) * groupDisplayRate;
  const totalGroupBalanceUsd = (finalBalanceStep?.balanceUsd || 0) + (finalBalanceStep?.balanceNio || 0) / groupDisplayRate;
  const customerBalanceTone = totalGroupBalanceNio > 0.005
    ? 'deliver'
    : totalGroupBalanceNio < -0.005
      ? 'receive'
      : 'settled';
  const customerBalanceLabel = customerBalanceTone === 'deliver'
    ? 'Pendiente por entregar al cliente'
    : customerBalanceTone === 'receive'
      ? 'Pendiente por recibir del cliente'
      : 'Cuenta del cliente equilibrada';
  const changeCashTotals = {
    NIO: calculateCashPileTotal(cashDenominations.NIO, changeCashCounts.NIO),
    USD: calculateCashPileTotal(cashDenominations.USD, changeCashCounts.USD),
  };
  const changeDifference = calculateChangeCashDifference({
    cashTotals: changeCashTotals,
    expectedChange,
    rateValue: changeRateValue,
  });

  useEffect(() => {
    if (!hasPositiveChange && cashView === 'change') {
      setCashView('received');
    }
  }, [cashView, hasPositiveChange]);

  function setDraft(updater: (current: CrudRow) => CrudRow) {
    setDrafts((currentDrafts) =>
      currentDrafts.map((currentDraft, index) =>
        index === activeTabIndex ? updater(currentDraft) : currentDraft,
      ),
    );
  }

  function addTransactionTab() {
    const nextIndex = drafts.length;
    let idOffset = 1;
    while (drafts.some((transactionDraft) => transactionDraft.id === offsetReadableId(initialDraft.id, idOffset))) {
      idOffset += 1;
    }
    const currentRate = readExchangeRate();
    const initialRateKind = getTransactionExchangeRateKind('Ingreso', 'NIO');
    const nextDraft = normalizeTransactionRow({
      id: offsetReadableId(initialDraft.id, idOffset),
      registeredAt: '',
      entity: entityOptions[0] || '',
      movementCode: '',
      movement: '',
      direction: '',
      currency: 'NIO',
      amountValue: '',
      pendingName: draft.pendingName || '',
      description: '',
      cashCountNio: '{}',
      cashCountUsd: '{}',
      changeCashCountNio: '{}',
      changeCashCountUsd: '{}',
      exchangeRateType: initialRateKind,
      exchangeRateValue: formatRateDisplay(
        getTransactionRateValue(currentRate, initialRateKind).toString(),
      ),
      changeExchangeRateType: initialRateKind,
      changeExchangeRateValue: formatRateDisplay(
        getTransactionRateValue(currentRate, initialRateKind).toString(),
      ),
      status: 'Registrada',
    });
    setDrafts((currentDrafts) => [...currentDrafts, nextDraft]);
    setActiveTabIndex(nextIndex);
    setCashView('received');
    window.setTimeout(() => {
      document.querySelector<HTMLSelectElement>('.transaction-form-bank select')?.focus();
    }, 0);
  }

  async function removeTransactionTab(indexToRemove: number) {
    if (mode === 'edit' && groupRows) {
      if (!await requestSystemConfirm(`Se anulara ${drafts[indexToRemove].id}. Sus efectos se revertiran al guardar el grupo.`, {title:'Anular transaccion',confirmLabel:'Anular',tone:'danger'})) return;
      const ids = [...removedIds, drafts[indexToRemove].databaseId];
      if (drafts.length === 1) { await onSave([], ids); return; }
      setRemovedIds(ids);
    }
    if (drafts.length === 1) {
      return;
    }
    setDrafts((currentDrafts) => currentDrafts.filter((_, index) => index !== indexToRemove));
    setActiveTabIndex((currentIndex) => {
      if (currentIndex > indexToRemove) {
        return currentIndex - 1;
      }
      if (currentIndex === indexToRemove) {
        return Math.max(0, currentIndex - 1);
      }
      return currentIndex;
    });
    setCashView('received');
  }

  async function toggleSpecialExchangeRate() {
    if (specialExchangeRateEnabled) {
      setSpecialExchangeRateEnabled(false);
      return;
    }
    const confirmed = await requestSystemConfirm(
      'Se aplicará la tasa especial D de C$ 36.55 para convertir dólares a córdobas únicamente para este cliente en este registro. La compra de dólares conserva su tasa normal.',
      { title: 'Aplicar tasa especial', confirmLabel: 'Confirmar' },
    );
    if (confirmed) setSpecialExchangeRateEnabled(true);
  }

  function updateField(key: string, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function updateEntity(value: string) {
    const availableEntityCurrencies = availableAccounts
      .filter((account) => normalizeLookupValue(account.entity) === normalizeLookupValue(value))
      .map((account) => account.currency);
    setDraft((current) => {
      // Conserva la moneda de una edicion si el nuevo banco tambien dispone de esa cuenta.
      const currentCurrency: CashCurrency = current.currency === 'USD' ? 'USD' : 'NIO';
      const currency: CashCurrency = availableEntityCurrencies.includes(currentCurrency)
        ? currentCurrency
        : availableEntityCurrencies.includes('NIO')
          ? 'NIO'
          : availableEntityCurrencies[0] ?? 'NIO';
      return {
        ...current,
        entity: value,
        movementCode: '',
        movement: '',
        direction: '',
        currency,
        changeExchangeRateType: getTransactionExchangeRateKind('Ingreso', currency),
      };
    });
  }

  function updateMovement(value: string) {
    const movementRow = movementRows.find(
      (movement) => normalizeLookupValue(movement.name) === normalizeLookupValue(value),
    );
    const direction = movementRow?.direction === 'Salida' ? 'Salida' : movementRow ? 'Ingreso' : '';
    const movementCurrencies = getMovementCurrencies(movementRow).filter(
      (currency) => !restrictToShiftAccounts || entityCurrencies.has(currency),
    );
    setDraft((current) => {
      // Cambiar el movimiento no debe convertir silenciosamente una transaccion USD a NIO.
      const currentCurrency: CashCurrency = current.currency === 'USD' ? 'USD' : 'NIO';
      const currency: CashCurrency = movementCurrencies.includes(currentCurrency)
        ? currentCurrency
        : movementCurrencies.includes('NIO')
          ? 'NIO'
          : movementCurrencies[0] ?? 'NIO';
      return {
        ...current,
        movement: value,
        movementCode: movementRow?.code || '',
        direction,
        currency,
        changeExchangeRateType: getTransactionExchangeRateKind(direction || 'Ingreso', currency),
      };
    });
  }

  function updateMovementCode(value: string) {
    const movementCode = value.trim().toUpperCase();
    const movementRow = movementRows.find(
      (movement) => normalizeLookupValue(movement.code) === normalizeLookupValue(movementCode),
    );
    const direction = movementRow?.direction === 'Salida' ? 'Salida' : movementRow ? 'Ingreso' : '';
    const movementCurrencies = getMovementCurrencies(movementRow).filter(
      (currency) => !restrictToShiftAccounts || entityCurrencies.has(currency),
    );
    setDraft((current) => {
      // La seleccion por codigo aplica la misma preservacion de moneda que el combobox.
      const currentCurrency: CashCurrency = current.currency === 'USD' ? 'USD' : 'NIO';
      const currency: CashCurrency = movementCurrencies.includes(currentCurrency)
        ? currentCurrency
        : movementCurrencies.includes('NIO')
          ? 'NIO'
          : movementCurrencies[0] ?? 'NIO';
      return {
        ...current,
        movementCode,
        movement: movementRow?.name || '',
        direction,
        currency,
        changeExchangeRateType: getTransactionExchangeRateKind(direction || 'Ingreso', currency),
      };
    });
  }

  function updateCurrency(currency: CashCurrency) {
    if (!selectedMovement || !allowedCurrencies.includes(currency)) {
      return;
    }
    const nextChangeRateKind = getTransactionExchangeRateKind(draft.direction || 'Ingreso', currency);
    setDraft((current) => ({ ...current, currency, changeExchangeRateType: nextChangeRateKind }));
  }

  function handleCurrencyKeyDown(event: KeyboardEvent<HTMLButtonElement>, currency: CashCurrency) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    const availableCurrencies = (['NIO', 'USD'] as CashCurrency[]).filter((item) => allowedCurrencies.includes(item));
    if (availableCurrencies.length < 2) return;
    event.preventDefault();
    // Las flechas recorren únicamente las monedas habilitadas para el movimiento seleccionado.
    const currentIndex = availableCurrencies.indexOf(currency);
    const direction = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
    const nextCurrency = availableCurrencies[(currentIndex + direction + availableCurrencies.length) % availableCurrencies.length];
    updateCurrency(nextCurrency);
    window.setTimeout(() => {
      document.querySelector<HTMLButtonElement>(`[data-transaction-currency="${nextCurrency}"]`)?.focus();
    }, 0);
  }

  function focusTransactionAmount() {
    window.setTimeout(() => document.querySelector<HTMLInputElement>('[data-transaction-amount]')?.focus(), 0);
  }

  function handleMovementCodeKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Tab' || event.shiftKey || !draft.movementCode.trim() || !selectedMovement) return;
    event.preventDefault();
    if (allowedCurrencies.length === 1) {
      focusTransactionAmount();
      return;
    }
    window.setTimeout(() => {
      document.querySelector<HTMLButtonElement>(`[data-transaction-currency="${draft.currency}"]:not(:disabled)`)?.focus();
    }, 0);
  }

  function handleMovementKeyDown(event: KeyboardEvent<HTMLSelectElement>) {
    if (event.key !== 'Tab' || event.shiftKey || !selectedMovement || allowedCurrencies.length !== 1) return;
    event.preventDefault();
    focusTransactionAmount();
  }

  function updateCashCount(currency: CashCurrency, denominationId: string, field: 'groups' | 'loose', value: string) {
    const cleanValue = value.replace(/\D/g, '');
    setDraft((current) => {
      const key = currency === 'NIO' ? 'cashCountNio' : 'cashCountUsd';
      const currentCounts = readTransactionCashCount(current[key]);
      currentCounts[denominationId] = {
        ...currentCounts[denominationId],
        [field]: cleanValue ? String(Number(cleanValue)) : '',
      };
      return { ...current, [key]: serializeTransactionCashCount(currentCounts) };
    });
  }

  function updateChangeCashCount(currency: CashCurrency, denominationId: string, field: 'groups' | 'loose', value: string) {
    const cleanValue = value.replace(/\D/g, '');
    setDraft((current) => {
      const key = currency === 'NIO' ? 'changeCashCountNio' : 'changeCashCountUsd';
      const currentCounts = readTransactionCashCount(current[key]);
      currentCounts[denominationId] = {
        ...currentCounts[denominationId],
        [field]: cleanValue ? String(Number(cleanValue)) : '',
      };
      return { ...current, [key]: serializeTransactionCashCount(currentCounts) };
    });
  }

  function handleTransactionAmountKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    const nextValue = getAccountingMoneyKeyValue(event, draft.amountValue);
    if (nextValue === undefined) {
      return;
    }
    event.preventDefault();
    if (nextValue !== null) {
      updateField('amountValue', nextValue);
      queueAccountingMoneyCaret(event, nextValue);
    }
  }

  function handleTransactionAmountPaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    updateField('amountValue', normalizeAccountingMoneyRaw(event.clipboardData.getData('text')));
  }

  async function saveWithCashCount() {
    if (isReadOnly) return;
    if(selectedSettlementPendingIds.length!==selectedSettlementPendings.length){
      await requestSystemAlert('Revise los pendientes seleccionados. Alguno ya no está disponible.','Pendientes sin confirmar');
      return;
    }
    const hasPending = drafts.some((transactionDraft) => transactionDraft.pendingName.trim());
    const hasEnteredCash = cashTotals.NIO > 0 || cashTotals.USD > 0 || changeCashTotals.NIO > 0 || changeCashTotals.USD > 0;
    if (!isPayment && hasPending && hasEnteredCash) {
      await requestSystemAlert(
        'Un pendiente se registra por el monto total y no debe incluir billetes recibidos, entregados ni vuelto. Limpie el arqueo antes de guardar.',
        'Pendiente sin efectivo',
      );
      return;
    }
    const customerBalanceSteps = calculateTransactionCustomerBalanceSteps(balanceDrafts, transactionExchangeRate, undefined, recordedCompensation);
    onSave(
      drafts.map((transactionDraft, index) => {
        const currency: CashCurrency = transactionDraft.currency === 'USD' ? 'USD' : 'NIO';
        const exchangeRateType = getTransactionExchangeRateKind(
          transactionDraft.direction || 'Ingreso',
          currency,
        );
        const exchangeRateValue = getTransactionRateValue(transactionExchangeRate, exchangeRateType);
        const rowBalanceStep = customerBalanceSteps[index];
        const rowChangeKind = rowBalanceStep?.changeRateKind || 'Compra';
        const rowChangeRate = rowBalanceStep?.changeRateValue || 1;
        return {
          ...transactionDraft,
          settledPendingIds: JSON.stringify(selectedSettlementPendingIds),
          specialExchangeRate: specialExchangeRateEnabled ? '36.55' : '',
          exchangeRateBuy: transactionExchangeRate.buy,
          exchangeRateSell: transactionExchangeRate.sell,
          cashCountNio: transactionDraft.cashCountNio,
          cashCountUsd: transactionDraft.cashCountUsd,
          changeCashCountNio: transactionDraft.changeCashCountNio,
          changeCashCountUsd: transactionDraft.changeCashCountUsd,
          exchangeRateType,
          exchangeRateValue: formatRateDisplay(String(exchangeRateValue)),
          changeExchangeRateType: rowChangeKind,
          changeExchangeRateValue: formatRateDisplay(String(rowChangeRate)),
          settlementExchangeRateType: rowBalanceStep?.rateKind || exchangeRateType,
          settlementExchangeRateValue: formatRateDisplay(
            String(rowBalanceStep?.rateValue || exchangeRateValue),
          ),
          expectedChangeNio: String(Math.max(0,
            (rowBalanceStep?.balanceBeforeChangeNio || 0)
            + (rowBalanceStep?.balanceBeforeChangeUsd || 0) * rowChangeRate,
          )),
          expectedChangeUsd: String(Math.max(0,
            (rowBalanceStep?.balanceBeforeChangeUsd || 0)
            + (rowBalanceStep?.balanceBeforeChangeNio || 0) / rowChangeRate,
          )),
          transactionGroupId: transactionGroupIdRef.current,
          transactionGroupOrder: String(index + 1),
        };
      }),
      removedIds,
    );
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      {navigation && <ModalRecordNavigator {...navigation} />}
      <section className={`modal-panel transaction-modal-panel ${isReadOnly ? 'transaction-modal-panel--readonly' : ''}`} ref={modalRef}>
        <div className="modal-top">
        <div className={`modal-header transaction-balance-header ${draft.digitalSettlement !== '1' ? `transaction-balance-header--${customerBalanceTone}` : ''}`}>
          <div>
            <p>{mode === 'create' ? 'Nuevo registro' : mode === 'edit' ? 'Editar registro' : mode === 'pay' ? 'Pago de pendiente' : 'Consulta de registro'}</p>
            <h2>{isReadOnly ? 'Detalle de transaccion' : isPayment ? 'Liquidar pendiente' : 'Registro de transaccion'}</h2>
            {!isReadOnly && <SessionExpiryNotice />}
          </div>
          {draft.digitalSettlement !== '1' && <div
            className={`transaction-group-change-summary transaction-group-change-summary--${customerBalanceTone}`}
            role="status"
            aria-live="polite"
            aria-atomic="true"
            aria-label={customerBalanceLabel}
            title={customerBalanceLabel}
          >
            <span>{customerBalanceTone === 'deliver' ? 'Pendiente por entregar' : customerBalanceTone === 'receive' ? 'Pendiente por recibir' : 'Cuenta equilibrada'}</span>
            <strong>{formatCashCountMoney(Math.abs(totalGroupBalanceNio), 'NIO')}</strong>
            <strong>{formatCashCountMoney(Math.abs(totalGroupBalanceUsd), 'USD')}</strong>
          </div>}
          <div className="modal-header__actions">
            {!isReadOnly && (
              <>
                <button
                  type="button"
                  className="secondary-button secondary-button--compact"
                  onClick={() => setShowDigitalCalculator((current) => !current)}
                >
                  <Calculator size={16} />
                  Calculadora
                </button>
                <button
                  type="button"
                  className="secondary-button secondary-button--compact"
                  onClick={() => setShowExchangeCalculator((current) => !current)}
                >
                  <Calculator size={16} />
                  Cambio
                </button>
                <button
                  type="button"
                  className="secondary-button secondary-button--compact"
                  onClick={() => setShowDirectoryLookup((current) => !current)}
                >
                  <BookUser size={16} />
                  Directorio
                </button>
              </>
            )}
            <button type="button" className="icon-button close-button" onClick={onCancel} aria-label="Cerrar">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="transaction-tabs" role="tablist" aria-label="Transacciones del cliente">
          {drafts.map((transactionDraft, index) => (
            <div
              className={`transaction-tab ${activeTabIndex === index ? 'transaction-tab--active' : ''} ${
                !transactionDraft.movement || parseMoneyValue(transactionDraft.amountValue) <= 0
                  ? 'transaction-tab--incomplete'
                  : ''
              }`}
              key={transactionDraft.liquidationPaymentId || transactionDraft.id}
            >
              <button
                type="button"
                className="transaction-tab__select"
                role="tab"
                aria-selected={activeTabIndex === index}
                title={transactionDraft.movement || 'Sin movimiento'}
                onClick={() => {
                  setActiveTabIndex(index);
                  setCashView('received');
                }}
              >
                <span>Transaccion {index + 1}</span>
                <small>{transactionDraft.entity || 'Sin banco'}{transactionDraft.movementCode ? ` · ${transactionDraft.movementCode}` : ''}</small>
                <strong className="transaction-tab__amount">{formatTransactionMoney(transactionDraft)}</strong>
              </button>
              {((mode === 'create' && drafts.length > 1) || (mode === 'edit' && groupRows)) && (
                <button
                  type="button"
                  className="transaction-tab__close"
                  onClick={() => void removeTransactionTab(index)}
                  aria-label={`Cerrar transaccion ${index + 1}`}
                  title="Quitar transaccion"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          ))}
          {mode === 'create' && (
            <button
              type="button"
              className="transaction-tabs__add"
              onClick={addTransactionTab}
              aria-label="Agregar otra transaccion"
              title="Agregar otra transaccion"
            >
              <Plus size={17} />
            </button>
          )}
        </div>

        </div>
        {draft.closedShift === '1' && <p role="status">Turno cerrado: esta correccion modifica el registro historico, sin cambiar saldos, arqueos ni pendientes del cierre.</p>}
        {draft.sharedLegacy === '1' && <p role="status">Arqueo original compartido: el efectivo se muestra una sola vez, en la primera operacion de su direccion; el vuelto, en la ultima. La distribucion original por pestana no fue registrada.</p>}
        {draft.digitalSettlement === '1' && <p role="status">Liquidacion digital: no registra efectivo. Al cambiar el monto se recalcula el saldo del pendiente vinculado.</p>}
        {linkedPayments.length > 0 && <section className="group-detail-step"><strong>Pendientes liquidados en este grupo</strong>{linkedPayments.map((payment,index)=><p key={index}>PEN-{String(payment.codigo_pendiente).padStart(6,'0')} · {payment.contraparte} · {formatCashCountMoney(Number(payment.monto),payment.moneda)}</p>)}</section>}
        <div className="form-grid transaction-form-grid">
          <label className="form-field transaction-form-id">
            ID
            <input value={draft.id} disabled />
          </label>
          <label className="form-field transaction-form-bank">
            Banco
            <select value={draft.entity} onChange={(event) => updateEntity(event.target.value)} disabled={isTransactionLocked || !entityOptions.length}>
              {!entityOptions.length && <option value="">Sin cuentas disponibles</option>}
              {entityOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
          <label className="form-field transaction-form-code">
            Codigo
            <input
              list="transaction-movement-codes"
              value={draft.movementCode}
              onChange={(event) => updateMovementCode(event.target.value)}
              onKeyDown={handleMovementCodeKeyDown}
              placeholder="---"
              autoComplete="off"
              disabled={isTransactionLocked || !movementRows.length}
            />
            <datalist id="transaction-movement-codes">
              {movementCodeSuggestions.map((movement) => (
                <option key={`${movement.id}-${movement.code}`} value={movement.code}>
                  {movement.name}
                </option>
              ))}
            </datalist>
          </label>
          <label className="form-field transaction-form-movement">
            Movimiento
            <select value={selectedMovement?.name ?? draft.movement} onChange={(event) => updateMovement(event.target.value)} onKeyDown={handleMovementKeyDown} disabled={isTransactionLocked || !movementOptions.length}>
              <option value="">{movementOptions.length ? '---' : 'Sin movimientos activos'}</option>
              {movementOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
          <div className="transaction-form-meta">
            <div className="transaction-direction-field">
              <span>Direccion</span>
              <strong
                className={`transaction-direction-badge ${
                  draft.direction === 'Salida'
                    ? 'transaction-direction-badge--out'
                    : draft.direction === 'Ingreso'
                      ? 'transaction-direction-badge--in'
                      : 'transaction-direction-badge--neutral'
                }`}
              >
                {draft.direction === 'Salida' && <ArrowUpRight size={15} />}
                {draft.direction === 'Ingreso' && <ArrowDownLeft size={15} />}
                {draft.direction || '---'}
              </strong>
            </div>
            <div className="transaction-currency-field">
              <span>Moneda</span>
              <div className="currency-filter currency-filter--form" aria-label="Seleccionar moneda">
                <button
                  type="button"
                  data-transaction-currency="NIO"
                  className={`currency-filter__button currency-filter__button--nio ${draft.currency === 'NIO' ? 'currency-filter__button--active' : ''}`}
                  onClick={() => updateCurrency('NIO')}
                  onKeyDown={(event) => handleCurrencyKeyDown(event, 'NIO')}
                  disabled={isTransactionLocked || !selectedMovement || !allowedCurrencies.includes('NIO')}
                  title={selectedMovement && !allowedCurrencies.includes('NIO') ? 'No disponible para este movimiento' : 'Cordobas'}
                >
                  C$
                </button>
                <button
                  type="button"
                  data-transaction-currency="USD"
                  className={`currency-filter__button currency-filter__button--usd ${draft.currency === 'USD' ? 'currency-filter__button--active' : ''}`}
                  onClick={() => updateCurrency('USD')}
                  onKeyDown={(event) => handleCurrencyKeyDown(event, 'USD')}
                  disabled={isTransactionLocked || !selectedMovement || !allowedCurrencies.includes('USD')}
                  title={selectedMovement && !allowedCurrencies.includes('USD') ? 'No disponible para este movimiento' : 'Dolares'}
                >
                  $
                </button>
              </div>
            </div>
          </div>
          <label className="form-field transaction-form-amount">
            <span className="transaction-form-amount__label">
              <span>Monto</span>
              {draft.direction === 'Ingreso' && selectedAccountFinalBalance !== null && (
                <small title={`Saldo digital de ${selectedAccountBalance?.account ?? draft.entity}`}>
                  Saldo digital: {formatCashCountMoney(selectedAccountFinalBalance, draft.currency === 'USD' ? 'USD' : 'NIO')}
                </small>
              )}
            </span>
            <input
              data-transaction-amount
              className={exceedsDigitalBalance ? 'transaction-amount--insufficient' : undefined}
              title={exceedsDigitalBalance ? 'El monto supera el saldo digital disponible.' : undefined}
              value={formatAccountingMoneyInput(draft.amountValue)}
              inputMode="decimal"
              onChange={(event) => updateField('amountValue', normalizeAccountingMoneyRaw(event.target.value))}
              onKeyDown={handleTransactionAmountKeyDown}
              onPaste={handleTransactionAmountPaste}
              onFocus={(event) => placeAccountingMoneyCaretBeforeDecimals(event.currentTarget)}
              onClick={(event) => placeAccountingMoneyCaretBeforeDecimals(event.currentTarget)}
              placeholder="0.00"
              readOnly={isTransactionLocked}
            />
          </label>
          <label className="form-field transaction-form-pending">
            Pendiente
            <input value={draft.pendingName} placeholder="Nombre Pendiente" onChange={(event) => updateField('pendingName', event.target.value.toUpperCase())} readOnly={isTransactionLocked} />
          </label>
          {mode === 'create' && availablePendings.length > 0 && (
            <div className="transaction-form-pending-action">
              <button
                type="button"
                className={`icon-button ${showPendingSettlement || selectedSettlementPendingIds.length ? 'icon-button--active' : ''}`}
                title={showPendingSettlement ? 'Ocultar pendientes' : 'Liquidar pendientes'}
                aria-label={showPendingSettlement ? 'Ocultar pendientes' : 'Liquidar pendientes'}
                aria-expanded={showPendingSettlement}
                onClick={() => setShowPendingSettlement((current) => !current)}
              >
                <ReceiptText size={18} />
                {selectedSettlementPendingIds.length > 0 && <span>{selectedSettlementPendingIds.length}</span>}
              </button>
            </div>
          )}
          <label className="form-field transaction-form-description">
            Descripcion
            <textarea value={draft.description} rows={1} onChange={(event) => updateField('description', event.target.value)} readOnly={isTransactionLocked} />
          </label>
          {mode === 'create' && showPendingSettlement && availablePendings.length > 0 && (
            <fieldset className="transaction-pending-settlement">
              <legend>Aplicar saldo a pendientes</legend>
              <label className="search-box transaction-pending-settlement__search">
                <Search size={16} />
                <input
                  value={pendingSettlementQuery}
                  onChange={(event) => setPendingSettlementQuery(event.target.value)}
                  placeholder="Buscar pendiente"
                />
              </label>
              <div className="transaction-pending-settlement__list">
                {visibleSettlementPendings.map((pending) => {
                  const checked = selectedSettlementPendingIds.includes(pending.database_id);
                  return <label key={pending.database_id}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(event) => setSelectedSettlementPendingIds((current) =>
                        event.target.checked
                          ? [...current, pending.database_id]
                          : current.filter((id) => id !== pending.database_id),
                      )}
                    />
                    <span><strong>{pending.contraparte}</strong><small>{pending.id} · {formatCashCountMoney(Number(pending.saldo_pendiente), pending.moneda)}</small></span>
                  </label>;
                })}
                {!visibleSettlementPendings.length && <p className="transaction-pending-settlement__empty">No hay pendientes que coincidan con la búsqueda.</p>}
              </div>
              {selectedSettlementPendings.length > 0 && <p>
                Se liquidarán {(['NIO', 'USD'] as const).filter(currency => selectedCompensation[currency] > 0)
                  .map(currency => formatCashCountMoney(selectedCompensation[currency], currency)).join(' y ')} del saldo a favor.
                Si hace falta convertir: córdobas a dólares a Venta C$ {transactionExchangeRate.sell}; dólares a córdobas a Compra C$ {transactionExchangeRate.buy}.
                Sólo se convierte lo necesario. El saldo global muestra el restante; no se agrega efectivo ni movimiento bancario.
              </p>}
              {selectedSettlementPendings.length > 0 && customerBalanceSteps.some(step => step.conversions.length > 0) && <div className="transaction-pending-conversions">
                <strong>Conversiones del grupo</strong>
                {customerBalanceSteps.flatMap(step => step.conversions).map((conversion, index) => <p key={index}>
                  {formatCashCountMoney(conversion.amount, conversion.from)} → {formatCashCountMoney(conversion.converted, conversion.to)}
                  {' · '}{conversion.kind} C$ {formatRateDisplay(String(conversion.rate))}
                </p>)}
              </div>}
            </fieldset>
          )}
          {draft.digitalSettlement !== '1' && <div className="transaction-cash-count-section">
            <div className="transaction-cash-carousel">
              <div className={`transaction-cash-carousel__track ${cashView === 'change' ? 'transaction-cash-carousel__track--change' : ''}`}>
                <div
                  className="transaction-cash-slide transaction-cash-slide--received"
                  aria-hidden={cashView !== 'received'}
                  ref={(element) => {
                    if (!element) return;
                    if (cashView !== 'received') element.setAttribute('inert', '');
                    else element.removeAttribute('inert');
                  }}
                >
                  <div className="transaction-cash-count-heading">
                    <div>
                      <span>{drafts.length > 1 ? `Arqueo de transaccion ${activeTabIndex + 1}` : 'Arqueo de transaccion'}</span>
                      <strong>Conteo fisico {draft.direction === 'Salida' ? 'entregado' : 'recibido'}</strong>
                    </div>
                    <div className="transaction-rate-actions">
                      <div className="transaction-rate-chip" aria-label="Tasa de cambio utilizada">
                        <span>Tasa de cambio utilizada</span>
                        <strong>{transactionDifference.rateKind} C$ {formatRateDisplay(String(transactionDifference.rateValue))}</strong>
                      </div>
                      {(mode === 'create' || mode === 'edit') && (
                        <button
                          type="button"
                          className={`transaction-special-rate-button ${specialExchangeRateEnabled ? 'transaction-special-rate-button--active' : ''}`}
                          aria-pressed={specialExchangeRateEnabled}
                          title="Tasa especial D C$ 36.55"
                          onClick={() => void toggleSpecialExchangeRate()}
                        >D</button>
                      )}
                    </div>
                  </div>
                  <div className="transaction-cash-count-grid">
                <TransactionCashCountTable
                  currency="NIO"
                  denominations={cashDenominations.NIO}
                  focusScope="received"
                  pileDrafts={cashCounts.NIO}
                  availablePileDrafts={availableCash}
                  conversionRate={transactionDifference.rateValue}
                  readOnly={isReadOnly}
                  nextFocusSelector={'[data-cash-scope="received"][data-cash-currency="USD"][data-cash-row="0"][data-cash-column="0"]'}
                  onPileFieldChange={(denominationId, field, value) => updateCashCount('NIO', denominationId, field, value)}
                />
              <div className="transaction-cash-right-stack">
                <TransactionCashCountTable
                  currency="USD"
                  denominations={cashDenominations.USD}
                  focusScope="received"
                  pileDrafts={cashCounts.USD}
                  availablePileDrafts={availableCash}
                  conversionRate={transactionDifference.rateValue}
                  readOnly={isReadOnly}
                  onPileFieldChange={(denominationId, field, value) => updateCashCount('USD', denominationId, field, value)}
                />
                <div className="transaction-difference-row">
                  <div className="transaction-difference-row__arrow-slot">
                    {hasPositiveChange && (
                      <TransactionArrowButton
                        ariaLabel="Ir al arqueo de vuelto"
                        direction="right"
                        label="Vuelto"
                        onClick={() => setCashView('change')}
                      />
                    )}
                  </div>
                  <TransactionCashDifferenceSummary
                    differenceNio={transactionDifference.differenceNio}
                    differenceUsd={transactionDifference.differenceUsd}
                    mode="balance"
                    title="Saldo global hasta esta transaccion"
                  />
                </div>
              </div>
                  </div>
                </div>

                <div
                  className="transaction-cash-slide transaction-cash-slide--change"
                  aria-hidden={cashView !== 'change'}
                  ref={(element) => {
                    if (!element) return;
                    if (cashView !== 'change') element.setAttribute('inert', '');
                    else element.removeAttribute('inert');
                  }}
                >
                  <div className="transaction-cash-count-heading transaction-cash-count-heading--change">
                    <div>
                      <span>Arqueo de Vuelto</span>
                      <strong>Conteo fisico a entregar</strong>
                    </div>
                    <div className="transaction-change-target" aria-label="Arqueo de Vuelto">
                      <span>Arqueo de Vuelto</span>
                      <MoneyAmount currency="NIO" value={expectedChange.NIO} />
                      <MoneyAmount currency="USD" value={expectedChange.USD} />
                    </div>
                    <div className="transaction-rate-chip" aria-label="Tasa de cambio utilizada para vuelto">
                      <span>Tasa de cambio utilizada</span>
                      <strong>{changeRateKind} C$ {formatRateDisplay(String(changeRateValue))}</strong>
                    </div>
                  </div>
                  <div className="transaction-cash-count-grid">
                    <TransactionCashCountTable
                      currency="NIO"
                      denominations={cashDenominations.NIO}
                      focusScope="change"
                      pileDrafts={changeCashCounts.NIO}
                      availablePileDrafts={availableCash}
                      conversionRate={changeRateValue}
                      readOnly={isReadOnly}
                      nextFocusSelector={'[data-cash-scope="change"][data-cash-currency="USD"][data-cash-row="0"][data-cash-column="0"]'}
                      onPileFieldChange={(denominationId, field, value) => updateChangeCashCount('NIO', denominationId, field, value)}
                    />
                    <div className="transaction-cash-right-stack">
                      <TransactionCashCountTable
                        currency="USD"
                        denominations={cashDenominations.USD}
                        focusScope="change"
                        pileDrafts={changeCashCounts.USD}
                        availablePileDrafts={availableCash}
                        conversionRate={changeRateValue}
                        readOnly={isReadOnly}
                        onPileFieldChange={(denominationId, field, value) => updateChangeCashCount('USD', denominationId, field, value)}
                      />
                      <div className="transaction-difference-row">
                        <div className="transaction-difference-row__arrow-slot">
                          <TransactionArrowButton
                            ariaLabel="Regresar al arqueo recibido"
                            direction="left"
                            label="Recibido"
                            onClick={() => setCashView('received')}
                          />
                        </div>
                        <TransactionCashDifferenceSummary
                          differenceNio={changeDifference.differenceNio}
                          differenceUsd={changeDifference.differenceUsd}
                          mode="change"
                          title="Diferencia Contra Vuelto"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>}
        </div>

        <div className="modal-actions">
          {draftStatus && <small role="status">{draftStatus}</small>}
          {saveError && (
            <p className="transaction-save-error" role="alert">
              {saveError}
            </p>
          )}
          <button type="button" className="secondary-button danger-button" onClick={onCancel} disabled={isSaving}>
            <X size={17} />
            {isReadOnly ? 'Cerrar' : 'Cancelar'}
          </button>
          {isReadOnly && onEdit && draft.status !== 'Anulada' && (
            <button type="button" className="secondary-button" onClick={() => onEdit(draft)}>
              <Edit3 size={17} />
              Editar
            </button>
          )}
          {isReadOnly && onPay && (
            <button type="button" className="primary-button" onClick={onPay}>
              <CheckCircle2 size={17} />
              Pagar transaccion
            </button>
          )}
          {mode === 'edit' && groupRows && <button type="button" className="secondary-button danger-button" disabled={isSaving} onClick={async () => {
            if(groupVoidConfirming.current)return;
            groupVoidConfirming.current=true;
            try{
              if (await requestSystemConfirm(`Se anularan las ${groupRows.length} transacciones del grupo.`,{title:'Anular grupo completo',confirmLabel:'Anular grupo',tone:'danger'})) await onSave([],groupRows.map(item=>item.databaseId));
            }finally{groupVoidConfirming.current=false;}
          }}><Ban size={17}/>Anular {groupRows.length} transacciones</button>}
          {removedIds.length > 0 && <span>Se anularan {removedIds.length} transacciones</span>}
          {!isReadOnly && (
            <button
              type="button"
              className="primary-button"
              onClick={saveWithCashCount}
              disabled={hasIncompleteTransactions || (isPayment && cashTotals.NIO <= 0 && cashTotals.USD <= 0) || isSaving}
              title={
                hasIncompleteTransactions
                  ? 'Complete movimiento y monto en todas las transacciones'
                  : isPayment && cashTotals.NIO <= 0 && cashTotals.USD <= 0
                    ? 'Complete el conteo fisico del pago'
                    : isPayment
                      ? 'Registrar pago pendiente'
                      : 'Guardar transacciones'
              }
            >
              <Save size={17} />
              {isSaving
                ? 'Guardando...'
                : drafts.length > 1
                  ? `Guardar ${drafts.length} transacciones`
                  : isPayment
                    ? 'Marcar como pagado'
                    : 'Guardar'}
            </button>
          )}
        </div>
        {showExchangeCalculator && <ExchangeCalculator onClose={() => setShowExchangeCalculator(false)} />}
        {showDigitalCalculator && <DigitalCalculator onClose={() => setShowDigitalCalculator(false)} />}
        {showDirectoryLookup && <DirectoryLookup onClose={() => setShowDirectoryLookup(false)} />}
      </section>
    </div>
  );
}

function TransactionArrowButton({
  ariaLabel,
  direction,
  label,
  onClick,
}: {
  ariaLabel: string;
  direction: 'left' | 'right';
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`transaction-arrow-button transaction-arrow-button--${direction}`}
      onClick={onClick}
      aria-label={ariaLabel}
    >
      <svg className="transaction-arrow-button__shape" viewBox="0 0 132 88" aria-hidden="true" focusable="false">
        <g className="transaction-arrow-button__direction">
          <path
            d="M11 76 C18 44 50 25 84 25 L85 13 C86 5 95 2 101 8 L124 32 C131 39 131 48 124 56 L101 80 C95 86 86 83 85 74 L84 62 C53 62 30 71 12 85 C8 88 9 80 11 76 Z"
          />
        </g>
        <text x="61" y="50">{label}</text>
      </svg>
    </button>
  );
}

function TransactionCashCountTable({
  currency,
  denominations,
  focusScope,
  pileDrafts,
  availablePileDrafts,
  conversionRate,
  readOnly = false,
  showConvertedTotal = true,
  nextFocusSelector,
  onPileFieldChange,
}: {
  currency: CashCurrency;
  denominations: CashDenomination[];
  focusScope: string;
  pileDrafts: Record<string, CashPileDraft>;
  availablePileDrafts?: Record<string, CashPileDraft>;
  conversionRate: number;
  readOnly?: boolean;
  showConvertedTotal?: boolean;
  nextFocusSelector?: string;
  onPileFieldChange: (denominationId: string, field: 'groups' | 'loose', value: string) => void;
}) {
  const total = calculateCashPileTotal(denominations, pileDrafts);
  const convertedCurrency: CashCurrency = currency === 'NIO' ? 'USD' : 'NIO';
  const convertedTotal = currency === 'NIO' ? total / conversionRate : total * conversionRate;

  function focusCashEntry(rowIndex: number, columnIndex: number) {
    window.setTimeout(() => {
      const nextInput = document.querySelector<HTMLInputElement>(
        `[data-cash-scope="${focusScope}"][data-cash-currency="${currency}"][data-cash-row="${rowIndex}"][data-cash-column="${columnIndex}"]`,
      );
      nextInput?.focus();
      nextInput?.select();
    }, 0);
  }

  function focusNextSection() {
    if (!nextFocusSelector) return false;
    window.setTimeout(() => {
      const nextInput = document.querySelector<HTMLElement>(nextFocusSelector);
      nextInput?.focus();
      if (nextInput instanceof HTMLInputElement) nextInput.select();
    }, 0);
    return true;
  }

  function moveCashEntry(rowIndex: number, columnIndex: number, rowStep: number, columnStep = 0) {
    const lastRow = denominations.length - 1;
    const lastColumn = 1;
    const nextRow = rowIndex + rowStep;
    const nextColumn = columnIndex + columnStep;

    if (nextRow >= 0 && nextRow <= lastRow && nextColumn >= 0 && nextColumn <= lastColumn) {
      focusCashEntry(nextRow, nextColumn);
    }
  }

  function moveToNextCashEntry(rowIndex: number, columnIndex: number) {
    if (columnIndex < 1) {
      focusCashEntry(rowIndex, columnIndex + 1);
      return true;
    }

    if (rowIndex < denominations.length - 1) {
      focusCashEntry(rowIndex + 1, 0);
      return true;
    }

    return focusNextSection();
  }

  function moveToPreviousCashEntry(rowIndex: number, columnIndex: number) {
    if (columnIndex > 0) {
      focusCashEntry(rowIndex, columnIndex - 1);
      return true;
    }

    if (rowIndex > 0) {
      focusCashEntry(rowIndex - 1, 1);
      return true;
    }

    focusCashEntry(denominations.length - 1, 1);
    return true;
  }

  function moveDownOrNext(rowIndex: number, columnIndex: number) {
    if (rowIndex < denominations.length - 1) {
      focusCashEntry(rowIndex + 1, columnIndex);
      return true;
    }
    return focusNextSection();
  }

  function handleCashEntryKeyDown(event: KeyboardEvent<HTMLInputElement>, rowIndex: number, columnIndex: number) {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (event.shiftKey) moveCashEntry(rowIndex, columnIndex, -1);
      else moveDownOrNext(rowIndex, columnIndex);
      return;
    }

    if (event.key === 'Tab') {
      const moved = event.shiftKey
        ? moveToPreviousCashEntry(rowIndex, columnIndex)
        : moveToNextCashEntry(rowIndex, columnIndex);
      if (moved) event.preventDefault();
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveDownOrNext(rowIndex, columnIndex);
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveCashEntry(rowIndex, columnIndex, -1);
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      if (columnIndex === 1 && rowIndex === denominations.length - 1) focusNextSection();
      else moveCashEntry(rowIndex, columnIndex, 0, 1);
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      moveCashEntry(rowIndex, columnIndex, 0, -1);
    }
  }

  return (
    <section className={`transaction-cash-card transaction-cash-card--${currency.toLowerCase()}`}>
      <div className="transaction-cash-card__header">
        <strong>{currency === 'NIO' ? 'Cordobas (NIO)' : 'Dolares (USD)'}</strong>
        <span className="transaction-cash-card__total">{formatCashCountMoney(total, currency)}</span>
      </div>
      <div className="transaction-cash-table" role="table">
        <div className="transaction-cash-table__header-row" role="row">
          <span role="columnheader">X25</span>
          <span role="columnheader">Sueltos</span>
          <span role="columnheader">Cantidad</span>
          <span role="columnheader">Denominacion</span>
          <span role="columnheader">Monto</span>
        </div>
        <div className="transaction-cash-table__body" role="rowgroup">
          {denominations.map((denomination, rowIndex) => {
            const pile = pileDrafts[denomination.id] ?? {};
            const availablePile = availablePileDrafts?.[denomination.id] ?? {};
            const quantity = calculatePileQuantity(pile);
            const amount = quantity * denomination.value;
            return (
              <div
                className={`transaction-cash-table__row ${
                  quantity > 0 ? 'transaction-cash-table__row--filled' : 'transaction-cash-table__row--empty'
                }`}
                role="row"
                key={denomination.id}
              >
                <div role="cell">
                  <div className="transaction-cash-entry-wrap">
                    <input
                      aria-label={`Montones de 25 para ${denomination.label}`}
                      className="transaction-cash-entry"
                      data-cash-column="0"
                      data-cash-currency={currency}
                      data-cash-row={rowIndex}
                      data-cash-scope={focusScope}
                      inputMode="numeric"
                      type="text"
                      value={pile.groups ?? ''}
                      readOnly={readOnly}
                      onKeyDown={(event) => handleCashEntryKeyDown(event, rowIndex, 0)}
                      onChange={(event) => onPileFieldChange(denomination.id, 'groups', event.target.value)}
                      placeholder="0"
                    />
                    {availablePileDrafts && Number(availablePile.groups) > 0 && <small title="Montones de 25 disponibles en el arqueo actual">{availablePile.groups}</small>}
                  </div>
                </div>
                <div role="cell">
                  <div className="transaction-cash-entry-wrap">
                    <input
                      aria-label={`Sueltos para ${denomination.label}`}
                      className="transaction-cash-entry"
                      data-cash-column="1"
                      data-cash-currency={currency}
                      data-cash-row={rowIndex}
                      data-cash-scope={focusScope}
                      inputMode="numeric"
                      type="text"
                      value={pile.loose ?? ''}
                      readOnly={readOnly}
                      onKeyDown={(event) => handleCashEntryKeyDown(event, rowIndex, 1)}
                      onChange={(event) => onPileFieldChange(denomination.id, 'loose', event.target.value)}
                      placeholder="0"
                    />
                    {availablePileDrafts && Number(availablePile.loose) > 0 && <small title="Unidades sueltas disponibles en el arqueo actual">{availablePile.loose}</small>}
                  </div>
                </div>
                <div className="transaction-cash-quantity" role="cell">{quantity}</div>
                <div className="transaction-cash-denomination" role="cell">{denomination.label}</div>
                <div className="transaction-cash-amount" role="cell">{formatCashCountMoney(amount, currency)}</div>
              </div>
            );
          })}
        </div>
        <div className="transaction-cash-table__footer" role="rowgroup">
          <div className="transaction-cash-table__footer-row transaction-cash-table__footer-row--total" role="row">
            <span role="cell">Total contado</span>
            <strong role="cell">{formatCashCountMoney(total, currency)}</strong>
          </div>
          {showConvertedTotal && (
            <div className="transaction-cash-table__footer-row" role="row">
              <span role="cell">Equivalente {convertedCurrency}</span>
              <strong role="cell">{formatCashCountMoney(convertedTotal, convertedCurrency)}</strong>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function TransactionCashDifferenceSummary({
  differenceNio,
  differenceUsd,
  mode,
  direction = 'Ingreso',
  title,
}: {
  differenceNio: number;
  differenceUsd: number;
  mode: 'transaction' | 'change' | 'balance';
  direction?: 'Ingreso' | 'Salida';
  title: string;
}) {
  const differenceOptions =
    mode === 'balance'
      ? {
          positiveLabel: 'Por entregar',
          negativeLabel: 'Por recibir',
          positiveTone: 'surplus' as const,
          negativeTone: 'shortage' as const,
        }
      : mode === 'change'
      ? {
          positiveLabel: 'De más',
          negativeLabel: 'Vuelto',
          positiveTone: 'shortage' as const,
          negativeTone: 'surplus' as const,
        }
      : direction === 'Salida'
        ? {
            positiveLabel: 'De más',
            negativeLabel: '',
            positiveTone: 'shortage' as const,
            negativeTone: 'surplus' as const,
          }
        : {
            positiveLabel: '',
            negativeLabel: 'Falta',
            positiveTone: 'surplus' as const,
            negativeTone: 'shortage' as const,
          };

  return (
    <section className="transaction-cash-difference-summary" aria-label="Diferencia agrupada de arqueo">
      <div className="transaction-cash-difference-summary__header">
        <strong>{title}</strong>
      </div>
      <table>
        <tbody>
          <tr>
            <td>C$</td>
            <td>{renderDifference(differenceNio, 'NIO', differenceOptions)}</td>
          </tr>
          <tr>
            <td>$</td>
            <td>{renderDifference(differenceUsd, 'USD', differenceOptions)}</td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}

function CrudTable({
  config,
  onRowClick,
  onRowsChange,
}: {
  config: CrudConfig;
  onRowClick?: (row: CrudRow) => void;
  onRowsChange?: (rows: CrudRow[]) => void;
}) {
  const [currencyFilter,setCurrencyFilter]=useState<CurrencySelection>(null);
  const hasCurrency=config.columns.some(column=>column.key==='currency');
  const [rows, setRows] = usePersistentRows(config.storageKey, config.rows);
  const [query, setQuery] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sortKey, setSortKey] = useState<string | null>('id');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [modal, setModal] = useState<{ mode: ModalMode; row: CrudRow; columns: CrudColumn[] } | null>(null);
  const [passwordResetRow, setPasswordResetRow] = useState<CrudRow | null>(null);
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [catalogSaveError, setCatalogSaveError] = useState('');
  const [catalogSuccess, setCatalogSuccess] = useState('');

  const visibleColumns = useMemo(() => getVisibleColumns(config), [config]);

  // Notifica cambios al padre cuando otra vista necesita reaccionar a la tabla.
  useEffect(() => {
    onRowsChange?.(rows);
  }, [onRowsChange, rows]);

  // Aplica busqueda global, filtros por columna, visibilidad de inactivos y ordenamiento.
  const processedRows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const filtered = rows.filter((row) => {
      if(hasCurrency&&!currencyVisible(currencyFilter,row.currency))return false;
      const matchesInactive = showInactive || !isInactive(row);
      const matchesStatusFilter =
        !showInactive ||
        statusFilter === 'all' ||
        (statusFilter === 'active' && !isInactive(row)) ||
        (statusFilter === 'inactive' && isInactive(row));
      const matchesQuery =
        !normalizedQuery ||
        Object.values(row).some((value) => String(value).toLowerCase().includes(normalizedQuery));
      const matchesColumnFilters = Object.entries(filters).every(([key, value]) => {
        const column = visibleColumns.find((item) => item.key === key);
        const cellValue = column ? getCellValue(row, column) : row[key] ?? '';
        return !value || String(cellValue).toLowerCase().includes(value.toLowerCase());
      });
      return matchesInactive && matchesStatusFilter && matchesQuery && matchesColumnFilters;
    });

    if (!sortKey || !sortDirection) {
      return filtered;
    }

    return [...filtered].sort((a, b) => {
      const column = visibleColumns.find((item) => item.key === sortKey);
      const first = String(column ? getCellValue(a, column) : a[sortKey] ?? '').toLowerCase();
      const second = String(column ? getCellValue(b, column) : b[sortKey] ?? '').toLowerCase();
      return sortDirection === 'asc' ? first.localeCompare(second) : second.localeCompare(first);
    });
  }, [currencyFilter, hasCurrency, filters, query, rows, showInactive, sortDirection, sortKey, statusFilter, visibleColumns]);

  const totalPages = Math.max(1, Math.ceil(processedRows.length / pageSize));
  const pageRows = processedRows.slice((page - 1) * pageSize, page * pageSize);

  // Reinicia la pagina cuando cambian filtros o cantidad de registros por pagina.
  useEffect(() => {
    setPage(1);
  }, [currencyFilter, query, showInactive, pageSize, filters, statusFilter]);

  // Apaga el filtro de estado cuando se ocultan los inactivos.
  useEffect(() => {
    if (!showInactive) {
      setStatusFilter('all');
    }
  }, [showInactive]);

  // Ajusta columnas de formulario cuando una pantalla necesita opciones calculadas en tiempo real.
  function getFormColumns(currentRow?: CrudRow) {
    return config.columns.map((column) => {
      if (config.storageKey === 'commissions' && column.key === 'movement') {
        return {
          ...column,
          inputKind: 'select' as InputKind,
          options: getAvailableCommissionMovements(rows, currentRow),
        };
      }
      if (config.storageKey === 'users' && column.key === 'role') {
        return { ...column, options: getAvailableRoleNames(currentRow?.role) };
      }
      if (config.storageKey === 'branches' && column.key === 'cashiers') {
        return { ...column, options: getAvailableUserNames() };
      }
      if (config.storageKey === 'branches' && column.key === 'accounts') {
        return { ...column, options: getAvailableAccountAliases() };
      }
      if (config.storageKey === 'accounts' && column.key === 'scope') {
        return { ...column, options: getAvailableBranchNames() };
      }
      if (config.storageKey === 'accounts' && column.key === 'entity') {
        return { ...column, options: includeCurrentOptions(getActiveEntities(), currentRow?.entity) };
      }
      if (config.storageKey === 'accounts' && column.key === 'currency') {
        return { ...column, options: getAvailableCurrencyCodes(currentRow?.currency) };
      }
      if (config.storageKey === 'movements' && column.key === 'banks') {
        return { ...column, options: includeCurrentOptions(getActiveEntities(), currentRow?.banks) };
      }
      if (config.storageKey === 'movements' && column.key === 'currencies') {
        return { ...column, options: getAvailableCurrencyCodes(currentRow?.currencies) };
      }
      if ((config.storageKey === 'commissions' || config.storageKey === 'commission-reports') && column.key === 'entity') {
        return { ...column, options: includeCurrentOptions(getActiveEntities(), currentRow?.entity) };
      }
      if (
        (config.storageKey === 'commissions' || config.storageKey === 'commission-reports') &&
        (column.key === 'currency' || column.key === 'commissionCurrency')
      ) {
        return { ...column, options: getAvailableCurrencyCodes(currentRow?.[column.key]) };
      }
      return column;
    });
  }

  // Abre el modal con un registro vacio listo para guardar.
  function openCreateModal() {
    if (config.storageKey === 'audit') return;
    setCatalogSaveError('');
    setCatalogSuccess('');
    const formColumns = getFormColumns();
    const baseRow = formColumns.reduce<CrudRow>((acc, column) => {
      acc[column.key] = column.key === 'id' ? nextReadableId(rows, config.idPrefix) : getDefaultColumnValue(column);
      return acc;
    }, {});
    if (config.storageKey === 'accounts') {
      baseRow.alias = buildAccountAlias(rows, baseRow.entity, baseRow.currency);
    }
    setModal({ mode: 'create', row: normalizeRowDefaults(baseRow, formColumns), columns: formColumns });
  }

  // Abre el modal de edicion con una copia del registro seleccionado.
  function openEditModal(row: CrudRow) {
    if (config.storageKey === 'audit') return;
    setCatalogSaveError('');
    setCatalogSuccess('');
    const editableRow = config.storageKey === 'users' ? normalizeUserRow(row) : row;
    const formColumns = getFormColumns(editableRow);
    setModal({ mode: 'edit', row: normalizeRowDefaults(editableRow, formColumns), columns: formColumns });
  }

  // El doble clic usa el mismo formulario de edicion, inicialmente bloqueado.
  function openViewModal(row: CrudRow) {
    setCatalogSaveError('');
    setCatalogSuccess('');
    const viewableRow = config.storageKey === 'users' ? normalizeUserRow(row) : row;
    const formColumns = getFormColumns(viewableRow);
    setModal({ mode: 'view', row: normalizeRowDefaults(viewableRow, formColumns), columns: formColumns });
    if (config.storageKey === 'audit') {
      const detailColumn: CrudColumn = { key: 'changes', label: 'Cambios registrados', inputKind: 'textarea', readOnly: true };
      setModal({ mode: 'view', row: { ...viewableRow, changes: 'Cargando...' }, columns: [...formColumns, detailColumn] });
      void apiRequest<{ hasBefore: boolean; hasAfter: boolean; changes: { field: string; before: string; after: string }[] }>(`/catalogs/auditoria/${row.databaseId}`)
        .then((detail) => {
          const coverage = `Antes: ${detail.hasBefore ? 'registrado (puede ser parcial)' : 'no registrado'}. Despues: ${detail.hasAfter ? 'registrado (puede ser parcial)' : 'no registrado'}.`;
          const text = detail.changes.length
            ? detail.changes.map((change) => `${change.field}\nAntes: ${change.before}\nDespues: ${change.after}`).join('\n\n')
            : 'Sin diferencias disponibles en los campos habilitados. Esto no significa que no hubo cambios.';
          setModal((current) => current?.row.databaseId === row.databaseId ? { ...current, row: { ...current.row, changes: `${coverage}\n\n${text}` } } : current);
        })
        .catch(() => setModal((current) => current?.row.databaseId === row.databaseId ? { ...current, row: { ...current.row, changes: 'No se pudo cargar el detalle. Cierre y vuelva a abrir el registro para reintentar.' } } : current));
    }
  }

  // Guarda altas y ediciones en memoria local del navegador.
  async function saveRow(row: CrudRow) {
    const normalizedRow = normalizeRowDefaults(row, modal?.columns ?? config.columns);
    const previousRow = rows.find((item) => item.id === normalizedRow.id);
    const visibleRow =
      config.storageKey === 'accounts'
        ? {
            ...normalizedRow,
            alias: buildAccountAlias(
              rows,
              normalizedRow.entity,
              normalizedRow.currency,
              modal?.mode === 'edit' ? normalizedRow.id : undefined,
            ),
          }
        : normalizedRow;
    const rowToSave = attachInternalCatalogIds(config.storageKey, visibleRow);
    if (writableCatalogStorageKeys.has(config.storageKey)) {
      setCatalogSaveError('');
      try {
        const databaseId = rowToSave.databaseId || previousRow?.databaseId;
        await apiRequest(`/catalogs/${config.storageKey}${databaseId ? `/${databaseId}` : ''}`, {
          method: databaseId ? 'PUT' : 'POST',
          body: JSON.stringify(rowToSave),
        });
        const databaseRows = await loadCatalogRows(config.storageKey, config);
        setRows(databaseRows);
        if (config.storageKey === 'branches') {
          await loadCatalogRows('accounts', crudConfigs.accounts[0]);
        } else if (config.storageKey === 'accounts') {
          await loadCatalogRows('branches', crudConfigs.branches[0]);
        }
        announceOperationalDataChange();
        setModal(null);
      } catch (error) {
        setCatalogSaveError(error instanceof Error ? error.message : 'No fue posible guardar el catalogo.');
      }
      return;
    }
    if (modal?.mode === 'create') {
      setRows((currentRows) => [...currentRows, rowToSave]);
    } else {
      setRows((currentRows) => currentRows.map((item) => (item.id === normalizedRow.id ? rowToSave : item)));
    }
    if (config.storageKey === 'branches') {
      syncAccountsFromBranch(previousRow, rowToSave);
    }
    if (config.storageKey === 'accounts') {
      syncBranchesFromAccount(previousRow, rowToSave);
    }
    setModal(null);
  }

  // Inactiva o reactiva un registro sin eliminar historial.
  function toggleInactive(row: CrudRow) {
    if (writableCatalogStorageKeys.has(config.storageKey)) {
      const nextRow: CrudRow = { ...row, status: isInactive(row) ? 'Activo' : 'Inactivo' };
      const databaseId = nextRow.databaseId;
      if (!databaseId) return;
      void apiRequest(`/catalogs/${config.storageKey}/${databaseId}`, {
        method: 'PUT',
        body: JSON.stringify(attachInternalCatalogIds(config.storageKey, nextRow)),
      })
        .then(() => loadCatalogRows(config.storageKey, config))
        .then(setRows)
        .catch((error) => setCatalogSaveError(error instanceof Error ? error.message : 'No fue posible cambiar el estado.'));
      return;
    }
    setRows((currentRows) =>
      currentRows.map((item) =>
        item.id === row.id ? { ...item, status: isInactive(item) ? 'Activo' : 'Inactivo' } : item,
      ),
    );
  }

  // Envía la clave temporal elegida por el Administrador y actualiza el estado visible de la tabla.
  async function resetCashierPassword(temporaryPassword: string) {
    if (!passwordResetRow?.databaseId) return;
    setCatalogSaveError('');
    setCatalogSuccess('');
    await apiRequest(`/catalogs/usuarios/${passwordResetRow.databaseId}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ temporaryPassword }),
    });
    setPasswordResetRow(null);
    setCatalogSuccess(`Contraseña temporal asignada a ${passwordResetRow.username}. Deberá cambiarla al ingresar.`);
  }

  async function revokeUserSessions(row: CrudRow) {
    if (!row.databaseId || !await requestSystemConfirm(`Se cerraran todas las sesiones de ${row.username}. Tendrá que iniciar sesion nuevamente. Los datos sin guardar pueden quedar pendientes.`,
      { title: 'Cerrar sesiones', confirmLabel: 'Cerrar sesiones', tone: 'danger' })) return;
    setCatalogSaveError(''); setCatalogSuccess('');
    try {
      await apiRequest(`/catalogs/usuarios/${row.databaseId}/revoke-sessions`, { method: 'POST' });
      setCatalogSuccess(`Sesiones revocadas para ${row.username}.`);
    } catch (error) { setCatalogSaveError(error instanceof Error ? error.message : 'No se pudieron cerrar las sesiones.'); }
  }

  // Cambia el ordenamiento en ciclo: sin orden, ascendente, descendente.
  function cycleSort(columnKey: string) {
    if (sortKey !== columnKey) {
      setSortKey(columnKey);
      setSortDirection('desc');
      return;
    }
    if (sortDirection === 'desc') {
      setSortDirection('asc');
      return;
    }
    setSortKey(columnKey);
    setSortDirection('desc');
  }

  // Cambia el filtro visual de estado: todos, activos o inactivos.
  function cycleStatusFilter() {
    setStatusFilter((current) => {
      if (current === 'all') {
        return 'inactive';
      }
      if (current === 'inactive') {
        return 'active';
      }
      return 'all';
    });
  }

  return (
    <article className="panel">
      {/* Encabezado de tabla con acciones principales e iconos intuitivos. */}
      <div className="panel__header table-panel-header">
        <div>
          <p>{config.description}</p>
          <h2>{config.title}</h2>
        </div>
        <div className="action-row">
          {hasCurrency&&<CurrencyFilter value={currencyFilter} onChange={setCurrencyFilter}/>}
          <button type="button" disabled={!catalogEndpointByStorageKey[config.storageKey]} className="secondary-button export-button export-button--excel" title="Exportar Excel" aria-label="Exportar Excel" onClick={() => void exportExcel(config, visibleColumns, processedRows)}>
            <FileSpreadsheet size={17} />
          </button>
          <button type="button" disabled={!catalogEndpointByStorageKey[config.storageKey]} className="secondary-button export-button export-button--pdf" title="Exportar PDF" aria-label="Exportar PDF" onClick={() => void exportPdf(config, visibleColumns, processedRows)}>
            <FileText size={17} />
          </button>
          {config.storageKey !== 'audit' && <button type="button" className="primary-button" onClick={openCreateModal}>
            <Plus size={17} />
            Agregar
          </button>}
        </div>
      </div>

      {config.storageKey==='audit'&&<AuditCaptureStatus request={apiRequest}/>}

      {/* Barra de busqueda, visibilidad de inactivos y tamano de pagina. */}
      <div className="table-toolbar">
        <label className="search-box">
          <Search size={17} />
          <input name={`${config.storageKey}-search`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar en toda la tabla" />
        </label>
        <div className="table-toolbar-controls">
          <label className="switch-control switch-control--small">
            <input name={`${config.storageKey}-show-inactive`} checked={showInactive} type="checkbox" onChange={(event) => setShowInactive(event.target.checked)} />
            <span />
            Mostrar inactivos
          </label>
        </div>
      </div>

      {/* Mensajes propios de la tabla para confirmar o reportar acciones administrativas. */}
      {catalogSuccess && <p className="catalog-feedback catalog-feedback--success" role="status">{catalogSuccess}</p>}
      {catalogSaveError && !modal && <p className="catalog-feedback catalog-feedback--error" role="alert">{catalogSaveError}</p>}

      {/* Tabla con filtros por encabezado, ordenamiento y acciones por fila. */}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th className="number-column">
                <div className="th-stack">
                  <span>N°</span>
                </div>
              </th>
              {visibleColumns.map((column) => {
                const isColumnModified = Boolean(filters[column.key]) || sortKey === column.key;
                return (
                <th key={column.key} className={isColumnModified ? 'table-header--modified' : undefined}>
                  <div className="th-stack">
                    <button type="button" className="th-sort-button" onClick={() => cycleSort(column.key)}>
                      {column.label}
                      {sortKey === column.key && sortDirection === 'asc' && <ArrowDownAZ size={14} />}
                      {sortKey === column.key && sortDirection === 'desc' && <ArrowUpZA size={14} />}
                      {sortKey !== column.key && <ArrowUpDown size={14} />}
                    </button>
                    <input
                      name={`${config.storageKey}-filter-${column.key}`}
                      value={filters[column.key] ?? ''}
                      onChange={(event) => setFilters((current) => ({ ...current, [column.key]: event.target.value }))}
                      placeholder="Filtrar"
                    />
                  </div>
                </th>
                );
              })}
              <th>
                <div className="th-stack">
                  <span>Acciones</span>
                  {showInactive && (
                    <button
                      type="button"
                      className={`status-filter status-filter--${statusFilter}`}
                      onClick={cycleStatusFilter}
                      title="Filtrar por estado"
                    >
                      <Ban size={15} />
                    </button>
                  )}
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row, index) => {
              const rowIdentity = row.databaseId || row.id;
              return (
                <tr
                  key={rowIdentity}
                  className={`${onRowClick ? 'clickable-row' : ''} ${isInactive(row) ? 'inactive-row' : ''} ${selectedRowId === rowIdentity ? 'selected-row' : ''}`}
                  onClick={() => {
                    setSelectedRowId(rowIdentity);
                    onRowClick?.(row);
                  }}
                  onDoubleClick={() => openViewModal(row)}
                  {...touchRowDetail(() => openViewModal(row))}
                >
                  <td className="number-column">{processedRows.length - ((page - 1) * pageSize + index)}</td>
                  {visibleColumns.map((column) => {
                    const value = getCellValue(row, column);
                    if (config.storageKey === 'audit' && column.key === 'record') {
                      const [label, identifier] = String(value).split('\n');
                      return <td key={column.key} className="multi-line-cell"><span>{label}</span><small>{identifier || 'Sin registro asociado'}</small></td>;
                    }
                    const isDateTime = /fecha|date|At$/i.test(column.key) && /\d.*[:T ]/.test(String(value));
                    return <td key={column.key} className={isDateTime ? 'multi-line-cell' : undefined}>{config.storageKey === 'audit' && column.key === 'date' ? <><span>{new Date(String(value)).toLocaleDateString('es-NI', { timeZone: 'America/Managua' })}</span><small>{new Date(String(value)).toLocaleTimeString('es-NI', { timeZone: 'America/Managua', hour: '2-digit', minute: '2-digit' })}</small></> : isDateTime ? formatTransferDate(String(value)) : value}</td>;
                  })}
                  <td>
                    <div className="row-actions" style={config.storageKey === 'audit' ? { display: 'none' } : undefined}>
                      <button type="button" className="icon-action" title="Editar" hidden={config.storageKey === 'audit'} disabled={config.storageKey === 'audit'} onClick={(event) => { event.stopPropagation(); openEditModal(row); }}>
                        <Edit3 size={16} />
                      </button>
                      <button
                        type="button"
                        className={`icon-action ${isInactive(row) ? 'icon-action--inactive' : ''}`}
                        title={isInactive(row) ? 'Reactivar' : 'Inactivar'}
                        hidden={config.storageKey === 'audit'}
                        disabled={config.storageKey === 'audit'}
                        onClick={(event) => { event.stopPropagation(); toggleInactive(row); }}
                      >
                        {isInactive(row) ? <RotateCcw size={16} /> : <Ban size={16} />}
                      </button>
                      {config.storageKey === 'users' && normalizeLookupValue(row.role) === 'cajero' && !isInactive(row) && (
                        <button
                          type="button"
                          className="icon-action"
                          title="Restablecer contraseña"
                          aria-label={`Restablecer contraseña de ${row.username}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            setCatalogSaveError('');
                            setCatalogSuccess('');
                            setPasswordResetRow(row);
                          }}
                        >
                          <KeyRound size={16} />
                        </button>
                      )}
                      {config.storageKey === 'users' && row.databaseId && (
                        <button type="button" className="icon-action" title="Cerrar sesiones" aria-label={`Cerrar sesiones de ${row.username}`}
                          onClick={(event) => { event.stopPropagation(); void revokeUserSessions(row); }}><LogOut size={16} /></button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Controles de paginacion para ir pagina a pagina o hasta los extremos. */}
      <div className="pagination-bar">
        <span>
          Mostrando {pageRows.length} de {processedRows.length} registros
        </span>
        <div className="action-row">
          <label className="page-size-control page-size-control--pagination">
            Registros
            <select name={`${config.storageKey}-page-size`} value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>
              {[10, 20, 30, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
          </label>
          <button type="button" className="icon-button" onClick={() => setPage(1)} disabled={page === 1}>
            <ChevronsLeft size={17} />
          </button>
          <button type="button" className="icon-button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1}>
            <ChevronLeft size={17} />
          </button>
          <span>
            Pagina {page} de {totalPages}
          </span>
          <button type="button" className="icon-button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page === totalPages}>
            <ChevronRight size={17} />
          </button>
          <button type="button" className="icon-button" onClick={() => setPage(totalPages)} disabled={page === totalPages}>
            <ChevronsRight size={17} />
          </button>
        </div>
      </div>

      {/* Modal superpuesto para agregar o editar registros. */}
      {modal && (
        <CrudModal
          key={`catalog-${modal.mode}-${modal.row.databaseId || modal.row.id}`}
          columns={modal.columns}
          mode={modal.mode}
          row={modal.row}
          rows={rows}
          storageKey={config.storageKey}
          title={config.title}
          onCancel={() => setModal(null)}
          onSave={saveRow}
          onEdit={modal.mode === 'view' && config.storageKey !== 'audit' ? () => setModal({ ...modal, mode: 'edit' }) : undefined}
          navigation={modal.mode === 'view' ? {
            currentIndex: processedRows.findIndex((catalogRow) => (catalogRow.databaseId || catalogRow.id) === (modal.row.databaseId || modal.row.id)),
            total: processedRows.length,
            onPrevious: () => {
              const index = processedRows.findIndex((catalogRow) => (catalogRow.databaseId || catalogRow.id) === (modal.row.databaseId || modal.row.id));
              if (index > 0) openViewModal(processedRows[index - 1]);
            },
            onNext: () => {
              const index = processedRows.findIndex((catalogRow) => (catalogRow.databaseId || catalogRow.id) === (modal.row.databaseId || modal.row.id));
              if (index >= 0 && index < processedRows.length - 1) openViewModal(processedRows[index + 1]);
            },
          } : undefined}
          saveError={catalogSaveError}
        />
      )}
      {/* Ventana administrativa separada para no mezclar credenciales con datos personales. */}
      {passwordResetRow && (
        <ResetCashierPasswordDialog
          cashierName={`${passwordResetRow.firstName} ${passwordResetRow.lastName}`.trim()}
          username={passwordResetRow.username}
          onCancel={() => setPasswordResetRow(null)}
          onReset={resetCashierPassword}
        />
      )}
    </article>
  );
}

type ModalRecordNavigation = {
  currentIndex: number;
  total: number;
  onPrevious: () => void;
  onNext: () => void;
};

function createEasyTemporaryPassword() {
  return createTemporaryPassword();
}

function ResetCashierPasswordDialog({
  cashierName,
  username,
  onCancel,
  onReset,
}: {
  cashierName: string;
  username: string;
  onCancel: () => void;
  onReset: (temporaryPassword: string) => Promise<void>;
}) {
  const [temporaryPassword, setTemporaryPassword] = useState(createEasyTemporaryPassword);
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Confirma que el Administrador transcribió correctamente la clave antes de invalidar sesiones.
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (temporaryPassword !== confirmation) {
      setError('La confirmación no coincide con la contraseña temporal.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onReset(temporaryPassword);
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : 'No fue posible restablecer la contraseña.');
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop profile-password-backdrop" role="dialog" aria-modal="true" aria-labelledby="reset-password-title">
      <section className="modal-panel profile-password-modal">
        {/* Encabezado que identifica al cajero antes de aplicar una acción sensible. */}
        <header className="modal-header">
          <div><p>{cashierName} · {username}</p><h2 id="reset-password-title">Restablecer contraseña</h2></div>
          <button type="button" className="icon-button danger-button" onClick={onCancel} aria-label="Cancelar"><X size={19} /></button>
        </header>
        {/* La contraseña se muestra para que el Administrador pueda entregársela temporalmente al cajero. */}
        <form className="profile-password-form" onSubmit={submit}>
          <p className="muted-copy">El cajero deberá cambiar esta contraseña inmediatamente después de ingresar.</p>
          <label className="form-field">Contraseña temporal<input value={temporaryPassword} onChange={(event) => setTemporaryPassword(event.target.value)} minLength={10} required /></label>
          <button type="button" className="secondary-button reset-password-generate" onClick={() => { setTemporaryPassword(createEasyTemporaryPassword()); setConfirmation(''); }}><RefreshCw size={17} />Generar otra contraseña</button>
          <label className="form-field">Confirmar contraseña<input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} minLength={10} required /></label>
          {error && <p className="login-error" role="alert">{error}</p>}
          <footer className="modal-actions">
            <button type="button" className="secondary-button danger-button" onClick={onCancel}><X size={17} />Cancelar</button>
            <button type="submit" className="primary-button" disabled={saving}><KeyRound size={18} />{saving ? 'Restableciendo...' : 'Restablecer'}</button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function ModalRecordNavigator({ currentIndex, total, onPrevious, onNext }: ModalRecordNavigation) {
  const canMovePrevious = currentIndex > 0;
  const canMoveNext = currentIndex >= 0 && currentIndex < total - 1;

  return (
    <div className="modal-record-navigator" aria-label="Navegacion entre registros">
      <button
        type="button"
        className="modal-record-navigator__button modal-record-navigator__button--previous"
        onClick={onPrevious}
        disabled={!canMovePrevious}
        aria-label="Registro anterior"
        title="Registro anterior"
      >
        <ChevronLeft size={24} />
      </button>
      <button
        type="button"
        className="modal-record-navigator__button modal-record-navigator__button--next"
        onClick={onNext}
        disabled={!canMoveNext}
        aria-label="Registro siguiente"
        title="Registro siguiente"
      >
        <ChevronRight size={24} />
      </button>
    </div>
  );
}

function getCrudModalFieldClass(column: CrudColumn) {
  if (column.inputKind === 'textarea' || column.inputKind === 'multiselect') {
    return 'form-field form-field--wide';
  }
  if (column.key === 'id' || /^id[A-Z]/.test(column.key)) {
    return 'form-field crud-modal-field--id';
  }
  if (['code', 'movementCode'].includes(column.key)) {
    return 'form-field crud-modal-field--code';
  }
  if (['direction', 'currency', 'status', 'commissionCurrency'].includes(column.key)) {
    return 'form-field crud-modal-field--compact';
  }
  if (['name', 'alias', 'movement', 'entity'].includes(column.key)) {
    return 'form-field crud-modal-field--name';
  }
  return 'form-field crud-modal-field--standard';
}

function CrudModal({
  columns,
  mode,
  row,
  rows,
  storageKey,
  title,
  onCancel,
  onSave,
  onEdit,
  navigation,
  saveError,
}: {
  columns: CrudColumn[];
  mode: ModalMode;
  row: CrudRow;
  rows: CrudRow[];
  storageKey: string;
  title: string;
  onCancel: () => void;
  onSave: (row: CrudRow) => void | Promise<void>;
  onEdit?: () => void;
  navigation?: ModalRecordNavigation;
  saveError: string;
}) {
  const [draft, setDraft] = useState(() => normalizeRowDefaults(row, columns));
  const modalRef = useAutoFocusFirstField<HTMLElement>();
  const fields = columns.filter((column) => !column.hiddenInForm
    && !(storageKey === 'users' && mode !== 'create' && column.key === 'password'));
  const hasPercentage = Boolean(normalizePercentage(draft.percentage));
  const hasFixedAmount = Boolean(String(draft.fixed ?? '').trim());
  const isReadOnly = mode === 'view';

  // Actualiza un campo del formulario sin mutar el registro original.
  function updateField(key: string, value: string) {
    setDraft((current) => {
      const cleanValue = storageKey === 'commissions' && key === 'percentage' ? normalizePercentage(value) : value;
      const next = { ...current, [key]: cleanValue };
      if (storageKey === 'accounts' && (key === 'entity' || key === 'currency')) {
        next.alias = buildAccountAlias(rows, next.entity, next.currency, mode === 'edit' ? next.id : undefined);
      }
      if (storageKey === 'commissions' && (key === 'entity' || key === 'currency')) {
        next.movement = '';
      }
      return next;
    });
  }

  function toggleMultiValue(key: string, option: string) {
    setDraft((current) => {
      const values = parseMultiValue(current[key]);
      const nextValues = values.includes(option) ? values.filter((value) => value !== option) : [...values, option];
      return { ...current, [key]: nextValues.join(', ') };
    });
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      {navigation && <ModalRecordNavigator {...navigation} />}
      <section className="modal-panel modal-panel--compact" ref={modalRef}>
        {/* Encabezado del modal con cierre explicito. */}
        <div className="modal-header">
          <div>
            <p>{mode === 'create' ? 'Nuevo registro' : isReadOnly ? 'Vista de registro' : 'Editar registro'}</p>
            <h2>{title}</h2>
          </div>
          <button type="button" className="icon-button close-button" onClick={onCancel} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        {/* Campos dinamicos segun la configuracion de la tabla. */}
        <div className="form-grid">
          {fields.map((column) => {
            const isCommissionPercentage = storageKey === 'commissions' && column.key === 'percentage';
            const isCommissionCurrency = storageKey === 'commissions' && column.key === 'commissionCurrency';
            const isCommissionFixed = storageKey === 'commissions' && column.key === 'fixed';
            const disabledByCommissionRule =
              (isCommissionPercentage && hasFixedAmount) || ((isCommissionCurrency || isCommissionFixed) && hasPercentage);
            const fieldDisabled = isReadOnly || column.readOnly || disabledByCommissionRule;
            const fieldOptions =
              storageKey === 'commissions' && column.key === 'movement'
                ? includeCurrentOptions(
                    getMovementRows()
                      .filter(
                        (movement) =>
                          !isInactive(movement) &&
                          parseMultiValue(movement.banks).some(
                            (bank) => normalizeLookupValue(bank) === normalizeLookupValue(draft.entity),
                          ) &&
                          parseMultiValue(movement.currencies).some(
                            (currency) => normalizeLookupValue(currency) === normalizeLookupValue(draft.currency),
                          ),
                      )
                      .map((movement) => movement.name)
                      .filter(Boolean),
                    draft.movement,
                  )
                : column.options;

            return (
              <label key={column.key} className={getCrudModalFieldClass(column)}>
                {column.label}
                {column.inputKind === 'textarea' ? (
                  <textarea value={draft[column.key] ?? ''} rows={3} onChange={(event) => updateField(column.key, event.target.value)} disabled={fieldDisabled} />
                ) : column.inputKind === 'select' ? (
                  <select value={draft[column.key] || ''} onChange={(event) => updateField(column.key, event.target.value)} disabled={fieldDisabled || !fieldOptions?.length}>
                    {!draft[column.key] && <option value="">{fieldOptions?.length ? '---' : 'Sin opciones disponibles'}</option>}
                    {fieldOptions?.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                ) : column.inputKind === 'multiselect' ? (
                  <div className="multi-select-list">
                    {fieldOptions?.map((option) => {
                      const checked = parseMultiValue(draft[column.key]).includes(option);
                      return (
                        <label key={option} className="multi-select-option">
                          <input
                            checked={checked}
                            type="checkbox"
                            onChange={() => toggleMultiValue(column.key, option)}
                            disabled={fieldDisabled}
                          />
                          <span>{option}</span>
                        </label>
                      );
                    })}
                  </div>
                ) : isCommissionPercentage ? (
                  <div className="input-affix">
                    <input
                      value={normalizePercentage(draft[column.key])}
                      inputMode="decimal"
                      type="text"
                      onChange={(event) => updateField(column.key, event.target.value)}
                      disabled={fieldDisabled}
                    />
                    <span>%</span>
                  </div>
                ) : column.inputKind === 'password' ? (
                  <PasswordInput
                    value={draft[column.key] ?? ''}
                    onChange={(event) => updateField(column.key, event.target.value)}
                    disabled={fieldDisabled}
                  />
                ) : (
                  <input
                    value={draft[column.key] ?? ''}
                    type="text"
                    onChange={(event) => updateField(column.key, event.target.value)}
                    disabled={fieldDisabled}
                  />
                )}
              </label>
            );
          })}
        </div>

        {/* Acciones del modal: cancelar descarta, guardar confirma el cambio. */}
        <div className="modal-actions">
          {saveError && <p className="transaction-save-error" role="alert">{saveError}</p>}
          <button type="button" className="secondary-button danger-button" onClick={onCancel}>
            <X size={17} />
            {isReadOnly ? 'Cerrar' : 'Cancelar'}
          </button>
          {isReadOnly && onEdit && (
            <button type="button" className="primary-button" onClick={onEdit}>
              <Edit3 size={17} />
              Editar
            </button>
          )}
          {!isReadOnly && (
            <button type="button" className="primary-button" onClick={() => void onSave(draft)}>
              <Save size={17} />
              Guardar
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

function RolePermissionsScreen() {
  const permissionConfig: CrudConfig = {
    storageKey: 'permissions',
    title: 'Permisos',
    description: 'Catalogo de permisos por funcion y pantalla.',
    idPrefix: 'PER',
    columns: [
      { key: 'id', label: 'IdPermiso', readOnly: true },
      { key: 'code', label: 'Detalle nombre clave' },
      { key: 'name', label: 'Nombre visible' },
      { key: 'description', label: 'Descripcion', inputKind: 'textarea' },
      { key: 'status', label: 'Estado', inputKind: 'select', options: ['Activo', 'Inactivo'] },
    ],
    rows: basePermissions,
  };

  const [permissionRows, setPermissionRows] = useState<CrudRow[]>(() => {
    const stored = operationalCache.getItem(`temo:${permissionConfig.storageKey}`);
    return stored ? (JSON.parse(stored) as CrudRow[]) : permissionConfig.rows;
  });
  const [selectedRole, setSelectedRole] = useState<CrudRow | null>(null);

  return (
    <section className="screen-stack">
      {/* La tabla de roles abre el modal de permisos al hacer click sobre una fila. */}
      <CrudTable config={roleCatalogConfig} onRowClick={setSelectedRole} />

      {/* Los permisos tambien son un catalogo CRUD para registrar nuevas funciones del sistema. */}
      <CrudTable config={permissionConfig} onRowsChange={setPermissionRows} />

      {/* Modal especializado para activar o desactivar permisos por rol. */}
      {selectedRole && <RolePermissionModal role={selectedRole} permissions={permissionRows} onClose={() => setSelectedRole(null)} />}
    </section>
  );
}

function RolePermissionModal({
  role,
  permissions,
  onClose,
}: {
  role: CrudRow;
  permissions: CrudRow[];
  onClose: () => void;
}) {
  const storageKey = `temo:role-permissions:${role.id}`;
  const [enabledPermissions, setEnabledPermissions] = useState<Record<string, boolean>>(() => {
    const stored = window.localStorage.getItem(storageKey);
    if (stored) {
      return JSON.parse(stored) as Record<string, boolean>;
    }
    return permissions.reduce<Record<string, boolean>>((acc, permission) => {
      acc[permission.id] = role.code === 'JEFA' || ['REGISTRAR_TRANSACCIONES', 'ANULAR_TRANSACCIONES', 'EXPORTAR_REPORTES'].includes(permission.code);
      return acc;
    }, {});
  });

  // Persiste los switches de permisos del rol seleccionado.
  useEffect(() => {
    window.localStorage.setItem(storageKey, JSON.stringify(enabledPermissions));
  }, [enabledPermissions, storageKey]);

  // Cambia el permiso individual sin cerrar el modal.
  function togglePermission(permissionId: string) {
    setEnabledPermissions((current) => ({ ...current, [permissionId]: !current[permissionId] }));
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <section className="modal-panel modal-panel--wide">
        {/* Encabezado del modal de permisos por rol. */}
        <div className="modal-header">
          <div>
            <p>Permisos asignados</p>
            <h2>{role.code}</h2>
          </div>
          <button type="button" className="icon-button close-button" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        {/* Lista todos los permisos con interruptor de activacion para el rol. */}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>N°</th>
                <th>Nombre clave</th>
                <th>Descripcion</th>
                <th>Activo para este rol</th>
              </tr>
            </thead>
            <tbody>
              {permissions.map((permission, index) => (
                <tr key={permission.id}>
                  <td>{index + 1}</td>
                  <td>{permission.code}</td>
                  <td>{permission.description}</td>
                  <td>
                    <label className="switch-control switch-control--compact">
                      <input
                        checked={Boolean(enabledPermissions[permission.id])}
                        type="checkbox"
                        onChange={() => togglePermission(permission.id)}
                      />
                      <span />
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Boton de cierre porque cada switch queda guardado de inmediato en esta maqueta. */}
        <div className="modal-actions">
          <button type="button" className="primary-button" onClick={onClose}>
            <Save size={17} />
            Guardar
          </button>
        </div>
      </section>
    </div>
  );
}

function FormFieldControl({ field }: { field: ProcessField }) {
  if (field.kind === 'textarea') {
    return (
      <label className="form-field form-field--wide">
        {field.label}
        {/* Textarea para observaciones largas o detalles del proceso. */}
        <textarea placeholder={field.placeholder} rows={3} />
      </label>
    );
  }

  if (field.kind === 'select') {
    return (
      <label className="form-field">
        {field.label}
        {/* Select temporal con opciones base mientras se conecta a catalogos. */}
        <select defaultValue={field.options?.[0]}>
          {field.options?.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <label className="form-field">
      {field.label}
      {/* Input generico para montos, fechas, nombres, usuarios y codigos. */}
      <input placeholder={field.placeholder} type={field.kind === 'password' ? 'password' : 'text'} />
    </label>
  );
}

// Exporta la tabla filtrada como archivo compatible con Excel.
const activeExports = new Set<string>();

async function loadExportRows(config: CrudConfig, rows: CrudRow[], format: 'EXCEL' | 'PDF', transactionQuery?: Record<string, string>) {
  const token = window.sessionStorage.getItem(authTokenStorageKey);
  if (!token) throw new Error('Inicie sesion nuevamente antes de exportar.');
  if (transactionQuery && config.storageKey === 'transactions') {
    const result = await apiRequest<TransactionApiRow[]>('/transactions/export-filtered', {
      method: 'POST', body: JSON.stringify({ format, query: transactionQuery }),
    });
    if (token !== window.sessionStorage.getItem(authTokenStorageKey)) throw new Error('La sesion cambio; vuelva a solicitar la exportacion.');
    return result.map(mapApiTransactionRow);
  }
  const ids = rows.map(row => row.databaseId);
  if (rows.length > 5000 || ids.some(id => !id)) throw new Error('Actualice la tabla y seleccione hasta 5000 registros por archivo.');
  const path = config.storageKey === 'transactions' ? '/transactions/export' : config.storageKey === 'shifts'
    ? '/shifts/export' : `/catalogs/export/${encodeURIComponent(config.storageKey)}`;
  const result = await apiRequest<CatalogApiRow[]>(path, { method: 'POST', body: JSON.stringify({ format, ids }) });
  if (token !== window.sessionStorage.getItem(authTokenStorageKey)) throw new Error('La sesion cambio; vuelva a solicitar la exportacion.');
  if (config.storageKey === 'transactions') return (result as unknown as TransactionApiRow[]).map(mapApiTransactionRow);
  if (config.storageKey === 'shifts') return (result as unknown as ShiftDetail[]).map(shiftDetailToCrudRow);
  const mapped = mapCatalogApiRows(config.storageKey, result, config);
  const visibleIds = new Map(rows.map(row => [row.databaseId, row.id]));
  return mapped.map(row => ({ ...row, id: visibleIds.get(row.databaseId) ?? row.id }));
}

async function exportExcel(config: CrudConfig, columns: TableColumn[], rows: CrudRow[], transactionQuery?: Record<string, string>) {
  if (activeExports.has(config.storageKey)) return;
  activeExports.add(config.storageKey);
  try {
    const verified = await loadExportRows(config, rows, 'EXCEL', transactionQuery);
    const tableHtml = buildExportTable(config.title, columns, verified, true);
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"></head><body>${tableHtml}</body></html>`;
    downloadExport(new Blob(['\uFEFF', html], { type: 'application/vnd.ms-excel;charset=utf-8' }), exportFilename(config.title, 'xls'));
  } catch (error) {
    await requestSystemAlert(error instanceof Error ? error.message : 'No se pudo exportar el archivo.', 'Exportacion no disponible');
  } finally { activeExports.delete(config.storageKey); }
}

// Abre una vista imprimible para que el usuario guarde el resultado como PDF.
async function exportPdf(config: CrudConfig, columns: TableColumn[], rows: CrudRow[], transactionQuery?: Record<string, string>) {
  if (activeExports.has(config.storageKey)) return;
  const printable = window.open('', '_blank', 'width=1000,height=720');
  if (!printable) {
    await requestSystemAlert('Permita abrir la ventana de impresion en su navegador.', 'Exportacion PDF');
    return;
  }
  printable.opener = null;
  activeExports.add(config.storageKey);
  try {
    const verified = await loadExportRows(config, rows, 'PDF', transactionQuery);
    if (printable.closed) return;
    printable.document.write(`
    <!DOCTYPE html><html lang="es">
      <head>
        <meta charset="utf-8">
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
        <title>${escapeExportHtml(config.title)}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #17212b; }
          table { border-collapse: collapse; width: 100%; }
          th, td { border: 1px solid #dce4e2; padding: 8px; text-align: left; }
          th { background: #f4f7f6; }
        </style>
      </head>
      <body>${buildExportTable(config.title, columns, verified)}</body>
    </html>
  `);
    printable.document.close();
    printable.print();
  } catch (error) {
    printable.close();
    await requestSystemAlert(error instanceof Error ? error.message : 'No se pudo exportar el PDF.', 'Exportacion no disponible');
  } finally { activeExports.delete(config.storageKey); }
}

// Construye una tabla HTML reutilizada por las exportaciones a Excel y PDF.
function buildExportTable(title: string, columns: TableColumn[], rows: CrudRow[], spreadsheet = false) {
  return buildSafeExportTable(title, columns.map((column) => column.label),
    rows.map((row) => columns.map((column) => getCellValue(row, column))), spreadsheet);
}
