# TecBus 🚍 — Sistema Integral de Transporte Institucional (TECSUP)

**TecBus** es una plataforma integral para el **monitoreo en tiempo real, control de acceso biométrico, gestión de flota y optimización del transporte institucional** de TECSUP.

El sistema está compuesto por **cuatro piezas conectadas**:
1. **Aplicación Móvil Multiplataforma (`mobile/`)** en **Flutter** (Módulo de **Conductor** y Módulo de **Pasajero**).
2. **Panel Web Administrativo (`web/frontend/`)** en **React + TypeScript + Vite**.
3. **API Backend Web (`web/backend/`)** en **Node.js + Express + TypeScript**.
4. **API Backend Móvil (`mobile/backend/`)** en **Node.js + Express**, con reconocimiento facial, biometría y telemetría en tiempo real.

---

## 🧩 Módulos del Sistema

### 1. 🌐 Panel Web Administrativo (`web/frontend`)
Aplicación web orientada al equipo administrador de transporte para supervisar y operar todo el servicio:

* **Dashboard (`/dashboard`)**: KPIs globales del sistema en tiempo real, estado de flota y actividad operativa.
* **Control y Despacho de Viajes (`/viajes`)**:
  * **Gestión de Viajes (En vivo + Historial)**: creación de salidas extraordinarias, generación automática de jornada desde la malla horaria, seguimiento de unidades en ruta, porcentaje de ocupación, alertas de aforo crítico ($\ge 90\%$) y detalle/auditoría de pasajeros abordados.
  * **Malla Horaria Maestra**: programación de reglas recurrentes por ruta, días, turno, hora de salida y unidad/conductor titular.
* **Gestión de Flota / Buses (`/buses`)**: registro y edición de unidades con capacidad, placa, estado, ruta asignada y **selector interactivo en mapa (Leaflet)** para ubicar coordenadas GPS (`latitud` / `longitud`).
* **Rutas y Paraderos (`/rutas`)**: administración de rutas institucionales, zonas, turnos y paraderos ordenados.
* **Gestión de Pasajeros (`/pasajeros`)**:
  * **Importación masiva del padrón** mediante archivo Excel/CSV (`nombre`, `email`, `codigo_institucional`, `tipo_institucional`, `telefono`, `autorizado_transporte`).
  * **Habilitación / Inhabilitación de acceso al transporte** con motivo y registro sincronizado.
  * **Gestión de Sanciones**: aplicación y levantamiento de sanciones temporales o permanentes con notificación automática al pasajero.
  * **Ficha y Biometría**: consulta de historial y estado biométrico del pasajero.
* **Conductores (`/conductores`)**: administración de conductores, licencias y asignación a unidades.
* **Incidencias (`/incidencias`)**: visualización y resolución de alertas o incidencias reportadas en ruta.
* **Reportes (`/reportes`)**: métricas por periodo (`hoy`, `semana`, `mes`), gráficos interactivos (**Recharts**), promedio real de ocupación por zona y exportación a **Excel / PDF**.
* **Autenticación y Perfil (`/login`, `/forgot-password`, `/set-password`, `/perfil`, `/configuracion`)**: acceso protegido por sesión y roles mediante **Firebase Auth**.

---

### 2. 📱 Aplicación Móvil (`mobile`) — Flutter
Aplicativo único con enrutamiento por rol (`auth/`, `driver/`, `passenger/`):

#### 👨‍✈️ Módulo del Conductor (`mobile/lib/driver`)
* **Autenticación segura** con Firebase Authentication.
* **Gestión de Viajes**: inicio y finalización de recorridos asignados, control de paraderos y estado del servicio.
* **Telemetría GPS en tiempo real**: envío continuo de coordenadas (`lat`, `lng`), velocidad y último/siguiente paradero.
* **Escaneo y Reconocimiento Facial (`facial_scan_screen.dart`)**:
  * Detección facial con **Google ML Kit (`google_mlkit_face_detection`)** y extracción de embeddings con **TensorFlow Lite (`tflite_flutter`)**.
  * Validación de identidad contra la base biométrica en PostgreSQL.
  * **Control de acceso en tiempo real**: si el pasajero está **inhabilitado** o tiene una **sanción activa**, muestra alerta inmediata con el motivo de la restricción; si está habilitado, registra el abordaje en `historial_viajes` y actualiza el aforo del bus.
* **Reporte de Incidencias**: envío de novedades o emergencias ocurridas durante el trayecto.

#### 👤 Módulo del Pasajero (`mobile/lib/passenger`)
* **Autenticación** con Firebase Auth / Google Sign-In.
* **Seguimiento en Mapa en Tiempo Real**: visualización de rutas, paraderos y ubicación en vivo de los buses (`flutter_map` + `latlong2`).
* **Consulta de Rutas y Horarios**: detalle de paraderos, turnos y frecuencias maestras.
* **Notificaciones en Tiempo Real (`notifications_provider.dart`)**:
  * Sincronización mediante **Supabase Realtime** (`incidencias`, `sanciones_pasajeros`, `notificaciones_pasajeros`, `pasajeros`) y sondeo de respaldo cada `5s`.
  * Recepción inmediata de alertas cuando el administrador **inhabilita**, **habilita**, **aplica una sanción** o **levanta una sanción**, además de incidencias de ruta.

---

## 🛠️ Stack Tecnológico

| Capa | Tecnologías y Librerías |
| :--- | :--- |
| **App Móvil** | Flutter (Dart `>=3.0.0 <4.0.0`), Riverpod (`flutter_riverpod`), `flutter_map`, `latlong2`, `camera`, `google_mlkit_face_detection`, `tflite_flutter`, `supabase_flutter`, `firebase_core`, `firebase_auth`, `cloud_firestore`, `firebase_database`, `google_sign_in` |
| **Panel Web** | React 19, TypeScript, Vite 8, React Router 7, Leaflet + `react-leaflet`, Recharts 3, Lucide React, `@supabase/supabase-js`, Firebase SDK |
| **Backend Web** | Node.js, Express 4, TypeScript 5, `pg` (PostgreSQL), `firebase-admin`, `@supabase/supabase-js`, `cors`, `dotenv` |
| **Backend Móvil** | Node.js, Express 4, `pg` (PostgreSQL), `firebase-admin`, `cors`, `dotenv` |
| **Base de Datos y Realtime** | PostgreSQL (`tecbus_db` / Supabase PostgreSQL), Supabase Realtime, Firebase Authentication |

---

## 🏗️ Arquitectura del Sistema

```mermaid
graph TD
    subgraph Clientes
        A["App Conductor (Flutter)"]
        B["App Pasajero (Flutter)"]
        W["Panel Web Admin (React + Vite)"]
    end

    subgraph Backends["APIs REST (Node.js + Express)"]
        BW["Backend Web (web/backend - TS)"]
        BM["Backend Móvil (mobile/backend - JS)"]
    end

    subgraph Datos["Datos, Auth y Tiempo Real"]
        PG[("PostgreSQL (tecbus_db)")]
        SB["Supabase Realtime"]
        FB["Firebase Auth / Admin SDK"]
    end

    A -->|GPS, Viajes, Biometría Facial| BM
    B -->|Consultas, Notificaciones| BM
    B <-->|Suscripción en vivo| SB
    W -->|API REST /api/pg| BW
    BW -->|Consultas SQL| PG
    BM -->|Consultas SQL| PG
    W -->|Autenticación| FB
    A -->|Autenticación| FB
    B -->|Autenticación| FB
    BW -->|Verificación de Token y Roles| FB
```

### Tablas principales en PostgreSQL (`tecbus_db`)
* `usuarios`, `pasajeros`, `conductores`
* `buses`, `buses_activos`
* `rutas`, `paraderos`
* `programaciones_rutas` (malla horaria maestra)
* `viajes_activos`, `historial_viajes`
* `incidencias`
* `sanciones_pasajeros`, `notificaciones_pasajeros`
* `biometria_facial`

---

## 📂 Estructura del Repositorio

```text
tfc-2026-01-grupo-grupo32/
├── docs/
│   ├── manual_administrador_web.md   # Manual del panel administrativo
│   └── manual_usuario_movil.md       # Manual de la aplicación móvil
├── mobile/
│   ├── assets/
│   │   ├── icons/                    # Íconos de la app
│   │   ├── images/                   # Recursos gráficos y onboarding
│   │   └── models/                   # Modelos TFLite de biometría facial
│   ├── backend/
│   │   └── src/
│   │       ├── app.js                # Servidor Express API Móvil
│   │       ├── config/               # Conexión PostgreSQL
│   │       └── routes/               # /api/pg/*, /api/viajes, /api/biometria-facial
│   ├── lib/
│   │   ├── auth/                     # Login, splash, onboarding y sesión
│   │   ├── core/                     # Temas, constantes y utilidades
│   │   ├── data/                     # Modelos, servicios API y repositorios
│   │   ├── driver/                   # Pantallas conductor y escaneo facial
│   │   ├── passenger/                # Pantallas pasajero, mapa y notificaciones
│   │   ├── routes/                   # Rutas de navegación Flutter
│   │   └── shared/                   # Componentes reutilizables
│   └── pubspec.yaml
├── web/
│   ├── backend/
│   │   └── src/
│   │       ├── index.ts              # Servidor Express API Web Admin
│   │       ├── config/               # Firebase Admin y PostgreSQL pool
│   │       ├── middleware/           # verifyToken, verifyTokenOptional, requireRole
│   │       └── routes/               # postgres.ts y rutas Firebase
│   └── frontend/
│       └── src/
│           ├── components/           # Layout, Toast, ErrorBoundary, modales
│           ├── contexts/             # AuthContext
│           ├── lib/                  # postgresService.ts y clientes Supabase/Firebase
│           ├── pages/                # Dashboard, Buses, Rutas, Pasajeros, Conductores, Viajes, Incidencias, Reportes, Configuracion, Perfil
│           └── routes/               # AppRoutes.tsx
└── README.md
```

---

## 🚀 Puesta en Marcha

### Prerrequisitos
* **Node.js** `>= 18` y **npm**
* **PostgreSQL** (local o instancia Supabase) con la base `tecbus_db`
* **Flutter SDK** (`>=3.0.0 <4.0.0`) y Android Studio / emulador o dispositivo físico
* Credenciales configuradas en archivos `.env` / `.env.local` (PostgreSQL, Supabase, Firebase)

---

### 1. Backend Web Administrativo (`web/backend`)
```bash
cd web/backend
npm install
npm run build      # Compila TypeScript a dist/
npm run dev        # Modo desarrollo (ts-node-dev) o `npm start` en producción
```
* Por defecto escucha en `http://localhost:3000` (o el puerto definido en `PORT`).
* Health check: `GET /api/health`.

### 2. Panel Web Frontend (`web/frontend`)
```bash
cd web/frontend
npm install
npm run dev        # Inicia servidor Vite de desarrollo
```
* Para compilar a producción: `npm run build`.

### 3. Backend Móvil (`mobile/backend`)
```bash
cd mobile/backend
npm install
npm run dev        # Modo desarrollo con nodemon (o `npm start`)
```
* Escucha en `0.0.0.0:3000` (configurable con `PORT` en `mobile/backend/.env`) e imprime en consola la IP local WiFi para conectar el dispositivo Flutter.
* Health check: `GET /api/health`.

### 4. Aplicación Móvil Flutter (`mobile`)
```bash
cd mobile
flutter pub get
flutter run
```

---

## 📖 Documentación Adicional
* [Manual del Administrador Web](docs/manual_administrador_web.md)
* [Manual de Usuario Móvil](docs/manual_usuario_movil.md)
