# TecBus 🚍 - Sistema de Transporte Institucional Tecsup

TecBus es una solución integral enfocada en el monitoreo en tiempo real, control de acceso y optimización del transporte institucional para Tecsup. 

El proyecto cuenta con dos módulos principales:
1. **Módulo del Conductor:** Implementación funcional completa (Frontend, Backend y Sincronización en tiempo real).
2. **Módulo del Pasajero:** Propuesta visual e interactiva en desarrollo Frontend (Aplicación móvil).

---

## 🛠️ Tecnologías Seleccionadas e Implementadas

### 👨‍✈️ Módulo del Conductor (Implementación Funcional)
El componente principal y completamente funcional del sistema TecBus. Integra una aplicación móvil multiplataforma conectada a servicios en la nube para procesamiento y transmisión de datos en tiempo real.

| Componente | Tecnologías & Herramientas |
| :--- | :--- |
| **Frontend Móvil** | ![Dart](https://img.shields.io/badge/Dart-0175C2?style=flat&logo=dart&logoColor=white) ![Flutter](https://img.shields.io/badge/Flutter-02569B?style=flat&logo=flutter&logoColor=white) ![Google Maps SDK](https://img.shields.io/badge/Google%20Maps%20SDK-4285F4?style=flat&logo=googlemaps&logoColor=white) ![Material Design](https://img.shields.io/badge/Material%20Design-757575?style=flat&logo=materialdesign&logoColor=white) |
| **Backend & Cloud** | ![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat&logo=nodedotjs&logoColor=white) ![Express.js](https://img.shields.io/badge/Express.js-000000?style=flat&logo=express&logoColor=white) ![Firebase Auth](https://img.shields.io/badge/Firebase%20Auth-FFCA28?style=flat&logo=firebase&logoColor=black) ![Cloud Firestore](https://img.shields.io/badge/Cloud%20Firestore-FFCA28?style=flat&logo=firebase&logoColor=black) ![Cloud Messaging (FCM)](https://img.shields.io/badge/FCM-FFCA28?style=flat&logo=firebase&logoColor=black) ![GCP](https://img.shields.io/badge/GCP-4285F4?style=flat&logo=googlecloud&logoColor=white) |
| **Base de Datos** | ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat&logo=postgresql&logoColor=white) |
| **Desarrollo & Control** | ![VS Code](https://img.shields.io/badge/VS%20Code-007ACC?style=flat&logo=visualstudiocode&logoColor=white) ![Git](https://img.shields.io/badge/Git-F05032?style=flat&logo=git&logoColor=white) ![GitHub](https://img.shields.io/badge/GitHub-181717?style=flat&logo=github&logoColor=white) |

#### ✨ Funcionalidades Implementadas:
* **Autenticación:** Inicio de sesión seguro para el conductor mediante Firebase Authentication.
* **Geolocalización:** Visualización de rutas institucionales y monitoreo GPS en tiempo real.
* **Sincronización:** Transmisión, envío y recepción de la ubicación del bus en tiempo real.
* **Control de Pasajeros:** Gestión de incidencias, horarios, paraderos y control de acceso.
* **Reconocimiento Facial:** Validación de identidad y registro automático de abordaje de pasajeros mediante escaneo facial.

---

### 👤 Módulo del Pasajero (Frontend & Propuesta Visual)
Este módulo representa de manera visual e interactiva la experiencia del pasajero para realizar consultas y dar seguimiento al transporte.

| Componente | Tecnologías & Herramientas |
| :--- | :--- |
| **Frontend Móvil** | ![Dart](https://img.shields.io/badge/Dart-0175C2?style=flat&logo=dart&logoColor=white) ![Flutter](https://img.shields.io/badge/Flutter-02569B?style=flat&logo=flutter&logoColor=white) ![Google Maps SDK](https://img.shields.io/badge/Google%20Maps%20SDK-4285F4?style=flat&logo=googlemaps&logoColor=white) ![Material Design](https://img.shields.io/badge/Material%20Design-757575?style=flat&logo=materialdesign&logoColor=white) |

#### ✨ Interfaces Desarrolladas:
* Visualización gráfica de rutas y paraderos del servicio.
* Consulta interactiva de horarios y frecuencias.
* Monitoreo visual interactivo en mapa para el seguimiento de buses.
* Interfaz de acceso para el usuario.

---

## 🏗️ Arquitectura del Sistema
El sistema se rige bajo un modelo **Cliente-Servidor** altamente acoplado a servicios en la nube para garantizar alta disponibilidad y sincronización instantánea:

```mermaid
graph TD
    subgraph Clientes (Móvil)
        A[App Conductor - Flutter]
        B[App Pasajero - Flutter]
    end

    subgraph Backend & Servicios Cloud
        C[Firebase Auth & Firestore]
        D[Servidor Backend - Node.js + Express]
        E[Base de Datos Relacional - PostgreSQL]
        F[Google Cloud Platform & Firebase Cloud Messaging]
    end

    A -->|Sincronización GPS & Reconocimiento Facial| C
    A -->|API REST| D
    B -->|Visualización en Mapa & Consultas| C
    D -->|Persistencia transaccional| E
    D -->|Notificaciones Push| F
```

---

## 📂 Estructura del Código Fuente
La estructura de carpetas en `lib/` está organizada por módulos para garantizar mantenibilidad:

```text
lib/
├── admin/          # Gestión administrativa del sistema
├── auth/           # Módulos de autenticación, splash y onboarding
├── core/           # Configuración base, temas, estilos y constantes
├── data/           # Repositorios, fuentes de datos y modelos de datos
├── driver/         # Pantallas y lógica del módulo del conductor
├── passenger/      # Pantallas, widgets, proveedores y lógica del módulo del pasajero
├── routes/         # Definición centralizada de rutas del aplicativo
└── shared/         # Widgets, botones y componentes reutilizables
```

---

## 🚀 Empezar con el Proyecto (Frontend Flutter)

### Prerrequisitos
* [Flutter SDK](https://docs.flutter.dev/get-started/install) instalado (compatibilidad con SDK `>=3.0.0 <4.0.0`).
* Un dispositivo físico o emulador Android/iOS.

### Configuración e Instalación
1. Clonar el repositorio.
2. Descargar las dependencias del proyecto:
   ```bash
   flutter pub get
   ```
3. Ejecutar la aplicación:
   ```bash
   flutter run
   ```
