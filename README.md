# Uni Parking — Backend API

API REST para la gestión integral de parqueaderos universitarios (**Uni Parking**), orientada al control de acceso de vehículos de la comunidad institucional (`@uniempresarial.edu.co`) y visitantes, administración de zonas de parqueo con reserva atómica de cupos, gestión de usuarios mediante control de acceso basado en roles (RBAC) y registro de incidencias.

- **Clasificación:** Backend (API REST)
- **Especificación OpenAPI:** `3.0.3` ([`backend/openapi.yaml`](backend/openapi.yaml))
- **Documentación interactiva (Swagger UI):** Disponible en `/docs` al iniciar el servidor

---

## Stack Tecnológico

| Categoría | Tecnología / Librería | Versión (`package.json`) | Propósito |
| :--- | :--- | :--- | :--- |
| **Lenguaje** | TypeScript | `^5.7.3` | Tipado estático (`target: ES2020`, `module: CommonJS`) |
| **Runtime** | Node.js | `[Por confirmar]` (`@types/node ^22.20.2`) | Entorno de ejecución del servidor |
| **Framework Web** | Express | `^5.2.1` | Enrutamiento HTTP, middlewares y API REST |
| **Base de Datos** | PostgreSQL (`pg`) | `^8.23.0` | Motor de base de datos relacional |
| **ORM** | TypeORM | `^1.1.1` | Mapeo entidad-relación y acceso a datos |
| **Autenticación** | Firebase Admin SDK (`firebase-admin`) | `^14.4.0` | Verificación de tokens JWT y gestión de custom claims (`rolId`) |
| **Validación** | Joi / `class-validator` / `class-transformer` | `^18.2.9` / `^0.15.1` / `^0.5.1` | Validación de esquemas de entrada y DTOs |
| **Seguridad / HTTP** | `cors` / `morgan` | `^2.8.6` / `^1.12.0` | Políticas CORS y registro de peticiones HTTP |
| **Documentación API** | `swagger-ui-express` / `swagger-jsdoc` / `yaml` | `^5.0.1` / `^6.3.0` / `^2.9.1` | Exposición de `openapi.yaml` en `/docs` |
| **Configuración / Async** | `dotenv` / `rxjs` / `reflect-metadata` | `^18.0.3` / `^7.8.2` / `^0.2.2` | Carga de variables de entorno y metadatos de decoradores |
| **Pruebas** | Vitest / Supertest | `^5.1.2` / `^7.3.2` | Pruebas unitarias y de rutas HTTP |
| **Herramientas Dev** | `ts-node` / `nodemon` / `@types/k6` | `^10.9.2` / `^3.1.14` / `^2.4.1` | Ejecución TypeScript directa y tipado para script k6 |

---

## Arquitectura y Estructura del Proyecto

### Patrón Arquitectónico y Flujo de Datos

El backend sigue una **arquitectura modular con enfoque Hexagonal (Puertos y Adaptadores)** dentro de `backend/src/modules/`:

1. **Capa de Dominio (`domain/`):** Contiene las entidades de negocio puras (`entities/`) y las interfaces/puertos de persistencia (`ports/`), desacopladas del framework y del ORM.
2. **Capa de Aplicación (`application/`):** Implementa los casos de uso (`use-cases/`) y objetos de transferencia (`dto/`). Orquesta reglas de negocio como la reserva atómica de puestos al registrar un ingreso (`RegisterEntryUseCase`) o las restricciones jerárquicas para cambio de rol (`ChangeUserRoleUseCase`).
3. **Capa de Infraestructura (`infraestructure/`):** Implementa los adaptadores de repositorio con TypeORM (`adapters/`, `persistence/`), validadores Joi (`validations/`), controladores Express con inyección manual de dependencias (`controllers/`) y definición de rutas (`routes/`).
4. **Núcleo compartido (`shared/`) y Arranque (`bootstrap/`, `web/`):**
   - Al arrancar (`src/index.ts` → `src/web/server.ts`), se inicializa `AppDataSource` (PostgreSQL) y se ejecuta `seedPermissions`, el cual sincroniza de forma idempotente los 4 roles y las 32 asignaciones de permisos en la base de datos.
   - En cada solicitud protegida, el middleware `authorize` verifica el token Bearer mediante `firebase-admin`, lee el claim numérico `rolId` del token decodificado y valida en PostgreSQL (`ValidatePermissionUseCase`) si ese rol posee el permiso requerido por la ruta.

### Diagrama de Arquitectura y Flujo de Petición

```mermaid
flowchart LR
    Client["Cliente (Web / Móvil / Swagger)"] -->|HTTP + Bearer JWT| Express["Express App (bootstrap/app.ts)"]
    Express -->|/health| Health["Health Check (SELECT 1)"]
    Express -->|/docs| Swagger["Swagger UI (openapi.yaml)"]
    Express -->|Rutas públicas| PublicCtrl["POST /users · POST /visitors"]
    Express -->|Rutas protegidas| AuthMW["Middleware authorize()"]

    AuthMW -->|verifyIdToken| Firebase["Firebase Authentication"]
    AuthMW -->|ValidatePermissionUseCase| RoleRepo["RoleRepository (PostgreSQL)"]
    AuthMW -->|Autorizado| Controllers["Controllers (infraestructure)"]

    PublicCtrl --> Firebase
    Controllers --> UseCases["Use Cases (application)"]
    UseCases --> Ports["Domain Ports & Entities (domain)"]
    Ports --> Adapters["TypeORM Repositories (adapters)"]
    Adapters --> Postgres[("PostgreSQL (AppDataSource)")]
```

### Estructura de Directorios

```text
Backend_Uni-Parking/
├── backend/
│   ├── docs/                          # Carpeta reservada para documentación adicional (actualmente vacía)
│   ├── src/
│   │   ├── bootstrap/
│   │   │   └── app.ts                 # Configuración de Express, CORS, montaje de rutas, /health y /docs
│   │   ├── modules/                   # Módulos de dominio bajo arquitectura Hexagonal
│   │   │   ├── Incidents/             # Gestión y reporte de incidencias (domain, application, infraestructure)
│   │   │   ├── Parking/               # Control de ingresos/salidas (AccessRecord) y zonas (ParkingZone)
│   │   │   ├── Role/                  # Entidades de roles/permisos y caso de uso ValidatePermissionUseCase
│   │   │   ├── User/                  # Registro institucional, consulta, baja/reactivación y cambio de rol
│   │   │   ├── Vehicle/               # Registro, consulta, actualización y autorización de vehículos
│   │   │   └── Visitors/              # Registro y consulta de visitantes
│   │   ├── scripts/                   # Scripts CLI operativos y de prueba (setRol, seeddemousers, etc.)
│   │   ├── shared/
│   │   │   ├── auth/                  # Verificación de tokens ID de Firebase (verifyFirebaseToken.ts)
│   │   │   ├── config/                # Conexión TypeORM, Firebase Admin, Swagger y seed de roles/permisos
│   │   │   ├── middleware/            # Middleware RBAC authorize()
│   │   │   ├── testing/               # Suites de pruebas Vitest y script de carga k6 (read-baseline.ts)
│   │   │   ├── types/                 # Declaraciones de tipos locales
│   │   │   ├── utils/                 # Utilidades transversales (env.ts, mapperVehicle.ts)
│   │   │   └── validations/           # Validaciones Joi compartidas
│   │   ├── web/
│   │   │   └── server.ts              # Inicialización de BD, seedPermissions y arranque del servidor HTTP
│   │   └── index.ts                   # Punto de entrada principal (reflect-metadata + dotenv + server)
│   ├── .gitignore                     # Ignora node_modules/, dist/ y .env
│   ├── openapi.yaml                   # Especificación OpenAPI 3.0.3 de la API
│   ├── package.json                   # Scripts y dependencias del backend
│   ├── tsconfig.json                  # Configuración del compilador TypeScript
│   └── vitest.config.mts              # Configuración de Vitest (carga .env.test y desactiva paralelismo)
├── nginx/
│   └── health-proxy/
│       └── templates/                 # Directorio para plantillas de proxy Nginx (actualmente vacío)
└── README.md                          # Documentación principal del repositorio
```

---

## Requisitos Previos

Antes de instalar y ejecutar el proyecto, asegúrate de contar con:

- **Node.js** (`[Por confirmar]` versión mínima exacta; se recomienda Node.js 22 LTS acorde con `@types/node ^22.20.2`) y **npm**.
- **PostgreSQL** en ejecución (local o remoto) con una base de datos creada para la aplicación.
- **Proyecto de Firebase** con **Firebase Authentication** habilitado y credenciales de cuenta de servicio (*Service Account*: `project_id`, `client_email` y `private_key`).
- **Git** para clonar el repositorio.
- *(Opcional)* **k6** instalado si se requiere ejecutar el script de pruebas de carga [`backend/src/shared/testing/read-baseline.ts`](backend/src/shared/testing/read-baseline.ts).

> **Nota:** El repositorio no incluye archivos `Dockerfile`, `docker-compose.yml` ni plantillas `.env.example`.

---

## Guía de Descarga e Instalación

### 1. Clonar el repositorio

```bash
git clone https://github.com/Camilo-Sanchez144/Backend_Uni-Parking.git
cd Backend_Uni-Parking/backend
```

### 2. Instalar dependencias

```bash
npm install
```

### 3. Configurar variables de entorno

Crea un archivo `.env` dentro de la carpeta `backend/` (al mismo nivel que `package.json`). Si vas a ejecutar la suite de pruebas con Vitest, crea también `backend/.env.test`, ya que [`backend/vitest.config.mts`](backend/vitest.config.mts) carga explícitamente el entorno `test`.

#### Variables requeridas y opcionales

| Variable | Obligatoria | Descripción | Valor por defecto |
| :--- | :---: | :--- | :--- |
| `DB_HOST` | Sí | Host del servidor PostgreSQL | — |
| `DB_PORT` | Sí | Puerto de PostgreSQL (ej. `5432`) | — |
| `DB_USERNAME` | Sí | Usuario de la base de datos | — |
| `DB_PASSWORD` | Sí | Contraseña del usuario de base de datos | — |
| `DB_NAME` | Sí | Nombre de la base de datos PostgreSQL | — |
| `FIREBASE_PROJECT_ID` | Sí | ID del proyecto en Firebase | — |
| `FIREBASE_CLIENT_EMAIL` | Sí | Correo de la cuenta de servicio de Firebase Admin | — |
| `FIREBASE_PRIVATE_KEY` | Sí | Llave privada de Firebase Admin (admite `\n` escapados) | — |
| `PORT` | No | Puerto HTTP en el que escucha Express | `3000` |
| `NODE_ENV` | No | Entorno de ejecución; en `"production"` desactiva `synchronize` en TypeORM | — |
| `DB_SSL` | No | Si es `"true"`, habilita conexión SSL con `rejectUnauthorized: false` | `false` |
| `DEMO_PASSWORD` | No | Contraseña usada por el script `src/scripts/seeddemousers.ts` | `"Demo2026!"` |
| `SUPERADMIN_EMAIL` | No | Presente en configuración de pruebas locales (`.env.test`); uso en código `[Por confirmar]` | — |

Ejemplo de plantilla para `backend/.env`:

```env
PORT=3000
NODE_ENV=development

DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=tu_usuario
DB_PASSWORD=tu_password
DB_NAME=uniparking
DB_SSL=false

FIREBASE_PROJECT_ID=tu-proyecto-firebase
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@tu-proyecto-firebase.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

---

## Manual de Ejecución

Todos los comandos deben ejecutarse dentro del directorio `backend/`.

### Entorno de desarrollo local

Levanta el servidor directamente con `ts-node` (el puerto por defecto es `3000` si no se define `PORT`):

```bash
npm run dev
```

Al iniciar correctamente:
1. Conecta con PostgreSQL (`AppDataSource.initialize()`).
2. Ejecuta `seedPermissions` para sincronizar roles y permisos.
3. Expone la API en `http://localhost:3000` y Swagger UI en `http://localhost:3000/docs`.

> **Sobre Docker:** No existe configuración de contenedores (`Dockerfile` / `docker-compose`) en el repositorio actual.

### Compilación y ejecución en producción

1. Compila el código TypeScript hacia `backend/dist/`:

```bash
npm run build
```

2. Inicia el servidor compilado:

```bash
npm start
```

> **Nota de producción:** Cuando `NODE_ENV=production`, `TypeORM` desactiva `synchronize` (`database.ts`). El proyecto no define scripts de migraciones en `package.json`; el manejo de migraciones de esquema en producción queda `[Por confirmar]`.

### Pruebas y calidad de código

- **Ejecutar pruebas unitarias y de rutas (Vitest + Supertest):**

```bash
npm test
```

- **Ejecutar pruebas en modo observador (watch):**

```bash
npm run test:watch
```

> **Nota sobre pruebas:** Las pruebas actuales en `backend/src/shared/testing/*.test.ts` utilizan mocks para Firebase y entidades de TypeORM y corren secuencialmente (`fileParallelism: false`). No existen scripts de linter ni formateador configurados en `backend/package.json`.

### Scripts administrativos auxiliares

Ubicados en `backend/src/scripts/` (ejecutar desde `backend/`):

- **Asignar rol a un usuario registrado** (`1`: `userEstandar`, `2`: `vigilante`, `3`: `administrador`, `4`: `superadmin`):

```bash
npx ts-node --transpile-only src/scripts/setRol.ts <correo> <rolId>
```

- **Crear o actualizar usuarios de demostración** (`userEstandar`, `vigilante` y `administrador`):

```bash
npx ts-node --transpile-only src/scripts/seeddemousers.ts
```

---

## Endpoints y Módulos Principales (Resumen)

Las rutas protegidas requieren cabecera `Authorization: Bearer <Firebase_ID_Token>` con el custom claim `rolId` válido y el permiso correspondiente definido en [`backend/src/shared/config/seedPermission.ts`](backend/src/shared/config/seedPermission.ts).

### Roles del Sistema

| `rolId` | Nombre | Alcance principal |
| :---: | :--- | :--- |
| `1` | `userEstandar` | Consultar zonas, ocupación general, registrar su vehículo y consultar su perfil/historial propio |
| `2` | `vigilante` | Control de ingresos/salidas de vehículos y visitantes, consulta de vehículos/visitantes y reporte de incidencias |
| `3` | `administrador` | Gestión completa de vehículos, zonas, incidencias, usuarios y asignación de roles `1` y `2` |
| `4` | `superadmin` | Acceso total al sistema, incluida la asignación de cualquier rol |

### Rutas de la API

| Módulo / Base | Método y Ruta | Permiso requerido | Descripción |
| :--- | :--- | :--- | :--- |
| **Sistema** | `GET /health` | Pública | Verifica conexión a PostgreSQL (`SELECT 1`) |
| **Docs** | `GET /docs` | Pública | Interfaz interactiva Swagger UI (`openapi.yaml`) |
| **Users** (`/users`) | `POST /users` | Token Firebase (`@uniempresarial.edu.co`) | Registra usuario con rol `userEstandar` y sincroniza claim `rolId` |
| | `GET /users` | `user:read` | Lista usuarios activos |
| | `GET /users/unactive` | `user:read-inactive` | Lista usuarios dados de baja |
| | `GET /users/:userId` | `user:read-one` | Consulta un usuario y sus vehículos |
| | `PATCH /users/:userId/role` | `user:change-role` | Cambia el rol en Firebase y PostgreSQL |
| | `PUT /users/:userId` | `user:restore` | Reactiva un usuario dado de baja |
| | `DELETE /users/:userId` | `user:deactivate` | Da de baja lógica a un usuario |
| **Vehicles** (`/vehicles`) | `GET /vehicles` | `vehicle:read` | Lista vehículos autorizados |
| | `GET /vehicles/deauthorized` | `vehicle:read-deauthorized` | Lista vehículos sin autorización |
| | `GET /vehicles/:plate` | `vehicle:read-one` | Consulta un vehículo autorizado por placa |
| | `POST /vehicles` | `vehicle:create` | Registra un vehículo |
| | `PUT /vehicles/:plate` | `vehicle:update` | Actualiza datos de un vehículo autorizado |
| | `PATCH /vehicles/:plate` | `vehicle:authorize` | Autoriza el ingreso de un vehículo |
| | `DELETE /vehicles/:plate` | `vehicle:deauthorize` | Retira la autorización de un vehículo |
| **Visitors** (`/visitors`) | `POST /visitors` | Pública | Registra un visitante sin cuenta (para generación de QR) |
| | `GET /visitors` | `visitor:read` | Lista los visitantes |
| | `GET /visitors/:id` | `visitor:read-one` | Consulta un visitante por su ID |
| | `PATCH /visitors/:id/exit` | `visitor:exit` | Marca salida de visitante *(ruta heredada anterior al módulo Parking)* |
| **Parking** (`/parking`) | `GET /parking/records/open` | `access-record:read-open` | Lista registros de ingreso sin salida |
| | `GET /parking/records/open/count` | `access-record:read-open-count` | Devuelve el conteo de vehículos dentro sin exponer placas |
| | `GET /parking/historical/:plate` | `access-record:historical` | Historial de ingresos y salidas por placa |
| | `GET /parking/status/:plate` | `vehicle:status` | Verifica si un vehículo está dentro del parqueadero |
| | `POST /parking/entry/:plate` | `access-record:entry` | Registra ingreso de vehículo autorizado y ocupa cupo |
| | `PATCH /parking/exit/:plate` | `access-record:exit` | Registra salida de vehículo y libera cupo |
| | `POST /parking/entry/visitor/:visitorId` | `access-record:visitor-entry` | Registra ingreso de visitante por ID/QR y ocupa cupo |
| | `PATCH /parking/exit/visitor/:visitorId` | `access-record:visitor-exit` | Registra salida de visitante y libera cupo |
| **ParkingZones** (`/parkingZone`) | `GET /parkingZone` | `parking-zone:read` | Lista todas las zonas de parqueo y cupos libres |
| | `GET /parkingZone/:typeVehicle` | `parking-zone:read-by-type` | Consulta la zona correspondiente a un tipo de vehículo |
| | `POST /parkingZone` | `parking-zone:create` | Crea una zona de parqueo |
| | `PATCH /parkingZone/:idParkingZone` | `parking-zone:update` | Actualiza una zona de parqueo |
| **Incidents** (`/incidents`) | `GET /incidents` | `incident:read` | Lista las incidencias registradas |
| | `GET /incidents/:id` | `incident:read-one` | Consulta una incidencia por ID |
| | `POST /incidents` | `incident:create` | Crea un reporte de incidencia |
| | `PUT /incidents/:id` | `incident:update` | Actualiza una incidencia |
| | `DELETE /incidents/:id` | `incident:delete` | Elimina una incidencia |
