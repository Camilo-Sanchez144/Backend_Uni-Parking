import http from 'k6/http';
import execution from 'k6/execution';
import { check, fail } from 'k6';
const token = 'eyJhbGciOiJSUzI1NiIsImtpZCI6IjgxODA1ZTc2ZmQ1ZmEyZmQ5MWMyYmIzOWU0YjdlZjA1NDY5YmRkY2UiLCJ0eXAiOiJKV1QifQ.eyJyb2xJZCI6NCwiaXNzIjoiaHR0cHM6Ly9zZWN1cmV0b2tlbi5nb29nbGUuY29tL3VuaXBhcmtpbmctZGV2IiwiYXVkIjoidW5pcGFya2luZy1kZXYiLCJhdXRoX3RpbWUiOjE3OTY3ODc5MTUsInVzZXJfaWQiOiJDdGoxVzJYRWNLVk54S3Q3c2VhZTh4dlI4ZlIyIiwic3ViIjoiQ3RqMVcyWEVjS1ZOeEt0N3NlYWU4eHZSOGZSMiIsImlhdCI6MTc5Njc4NzkxNSwiZXhwIjoxNzk2NzkxNTE1LCJlbWFpbCI6InRlc3RAdGVzdC5jb20iLCJlbWFpbF92ZXJpZmllZCI6ZmFsc2UsImZpcmViYXNlIjp7ImlkZW50aXRpZXMiOnsiZW1haWwiOlsidGVzdEB0ZXN0LmNvbSJdfSwic2lnbl9pbl9wcm92aWRlciI6InBhc3N3b3JkIn19.R5fMdzqlrw3tuI3EwZWWZ0DnBDAftAVLo1d_3CcbRLBEQDPCIoxgxS7NaHaW6Cfax84CQPaKzPOra54ar6GaXv0c0sjsZ_4IoYegVMNwNn3jfxH9DFdK0Rrzp0fx13M2Notujpf9-IsC9Xki54Goa9EJfhNAiNQxYPjbTSFBTaFaXkYcvj9wLRCAc1IY3jvpu3FbCjWfShWZOwA9Fl0KLIWl_JjOzOLTYyLnefswtfUumliPQ8poQWshvY83IVNIMFYmGoAZ6nTVTsuCkLy-sSTUwdHqgU93f1cDB-25-WdobYV49YBodJn-1ZYILJ3oo_J3Tq7_Mfj98d0Hkkgprw';

const baseUrl = __ENV.BASE_URL || 'http://localhost:3000';
const rate = Number(__ENV.RPS || 30);

if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(baseUrl)) {
  throw new Error('BASE_URL debe apuntar a la API local.');
}
if (!Number.isInteger(rate) || rate < 1 || rate > 200) {
  throw new Error('RPS debe ser un entero entre 1 y 200.');
}

const params = {
  headers: { Authorization: `Bearer ${token}` },
  redirects: 0,
  timeout: '5s',
};

// El nombre de cada endpoint se usa como etiqueta en k6 y en los umbrales
const names = [
  'vehicles', 'vehicles_deauthorized', 'vehicle_by_plate',
  'users', 'users_unactive', 'user_by_id',
  'visitors', 'visitor_by_id',
  'incidents', 'incident_by_id',
  'records_open', 'historical', 'status',
  'parking_zones', 'zone_by_type',
];

const thresholds: Record<string, string[]> = { dropped_iterations: ['count==0'] };
for (const name of names) {
  thresholds[`http_req_duration{endpoint:${name}}`] = ['p(95)<500'];
  thresholds[`http_req_failed{endpoint:${name}}`] = ['rate<0.01'];
}

export const options = {
  discardResponseBodies: true,
  scenarios: {
    read_all: {
      executor: 'constant-arrival-rate',
      rate,
      timeUnit: '1s',
      duration: __ENV.DURATION || '60s',
      preAllocatedVUs: 30,
      maxVUs: 100,
    },
  },
  thresholds,
};

function firstOf(path: string) {
  const res = http.get(baseUrl + path, { ...params, responseType: 'text' });
  if (res.status !== 200) fail(`GET ${path}: HTTP ${res.status} antes de iniciar la carga.`);
  const body = res.json();
  return Array.isArray(body) ? body[0] : undefined;
}

export function setup() {
  if (!token.trim()) fail('Falta TOKEN. Defínelo con $env:TOKEN antes de correr k6.');

  const vehicle: any = firstOf('/vehicles');
  const user: any = firstOf('/users');
  const visitor: any = firstOf('/visitors');
  const incident: any = firstOf('/incidents');
  const zone: any = firstOf('/parkingZone');

  // Se pueden fijar a mano con variables de entorno si la detección falla
  const plate = __ENV.PLATE || (vehicle && (vehicle.plate || vehicle.plate_vehicle));
  const userId = __ENV.USER_ID || (user && (user.id || user.id_user));
  const visitorId = __ENV.VISITOR_ID || (visitor && (visitor.id || visitor.id_visitor));
  const incidentId = __ENV.INCIDENT_ID || (incident && (incident.id_incidencia || incident.id));
  const zoneType = __ENV.ZONE_TYPE || (zone && (zone.vehicleType || zone.vehicle_type_parking_zone));

  const missing = [];
  if (!plate) missing.push('PLATE');
  if (!userId) missing.push('USER_ID');
  if (!visitorId) missing.push('VISITOR_ID');
  if (!incidentId) missing.push('INCIDENT_ID');
  if (!zoneType) missing.push('ZONE_TYPE');
  if (missing.length) {
    fail(`Sin datos para: ${missing.join(', ')}. Crea al menos un registro de cada uno o pásalo por variable de entorno.`);
  }

  const targets = [
    { name: 'vehicles', path: '/vehicles' },
    { name: 'vehicles_deauthorized', path: '/vehicles/deauthorized' },
    { name: 'vehicle_by_plate', path: `/vehicles/${encodeURIComponent(plate)}` },
    { name: 'users', path: '/users' },
    { name: 'users_unactive', path: '/users/unactive' },
    { name: 'user_by_id', path: `/users/${encodeURIComponent(userId)}` },
    { name: 'visitors', path: '/visitors' },
    { name: 'visitor_by_id', path: `/visitors/${encodeURIComponent(visitorId)}` },
    { name: 'incidents', path: '/incidents' },
    { name: 'incident_by_id', path: `/incidents/${encodeURIComponent(incidentId)}` },
    { name: 'records_open', path: '/parking/records/open' },
    { name: 'historical', path: `/parking/historical/${encodeURIComponent(plate)}` },
    { name: 'status', path: `/parking/status/${encodeURIComponent(plate)}` },
    { name: 'parking_zones', path: '/parkingZone' },
    { name: 'zone_by_type', path: `/parkingZone/${encodeURIComponent(zoneType)}` },
  ];

  // Ninguna ruta debe fallar antes de empezar la carga
  for (const t of targets) {
    const res = http.get(baseUrl + t.path, params);
    if (res.status < 200 || res.status >= 300) fail(`GET ${t.path}: HTTP ${res.status} antes de iniciar la carga.`);
    if (res.status !== 200) console.warn(`GET ${t.path} respondió ${res.status} (se esperaba 200)`);
  }
  return { targets };
}

export default function (data: any) {
  const target = data.targets[execution.scenario.iterationInTest % data.targets.length];
  const res = http.get(baseUrl + target.path, {
    ...params,
    tags: { endpoint: target.name, name: target.name },
  });
    check(res, { 'HTTP 2xx': (r) => r.status >= 200 && r.status < 300 }, { endpoint: target.name });
}