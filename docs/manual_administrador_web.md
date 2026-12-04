# Manual del sistema web TecBus Admin

**Perfil:** Administrador  
**Versión del documento:** 1.0  
**Proyecto:** `tfc-2026-01-grupo-grupo32`  
**Módulo:** `web/tecbus-admin-web`

## 1. Descripción del sistema

TecBus Admin es el portal web de supervisión y administración del transporte institucional. Reúne vistas para consultar el estado general, gestionar la información de buses, rutas, pasajeros y conductores, revisar viajes e incidencias, y configurar preferencias del sistema.

La interfaz del proyecto está implementada como una aplicación web adaptable a distintos tamaños de pantalla. En la versión revisada, la mayor parte de la información administrativa se obtiene de datos de demostración y los formularios modifican el estado visual de la aplicación. Los cambios no se guardan en una base de datos ni se sincronizan con el backend. Use este manual como guía de navegación y operación del prototipo.

## 2. Ingreso y cierre de sesión

1. Abra el portal TecBus Admin desde el navegador.
2. En **Portal de Administración**, introduzca el usuario y la contraseña habilitados para el entorno.
3. Pulse **Iniciar sesión**. Si los datos de acceso son aceptados, se abrirá el Dashboard.
4. Para ver u ocultar la contraseña mientras la escribe, use el icono del campo.
5. Para salir, elija **Cerrar Sesión** en la barra lateral o abra el menú del administrador en la esquina superior derecha y seleccione **Cerrar Sesión**.

En esta versión, el acceso se valida dentro de la interfaz y la sesión se guarda en el almacenamiento local del navegador. **Continuar con Google** muestra un aviso de que la función no está disponible. **¿Olvidaste tu contraseña?** conduce a una pantalla de recuperación de demostración; no envía un correo ni restablece una contraseña real. Por ello, no use este acceso de prototipo como mecanismo de seguridad para un sistema desplegado.

## 3. Navegación general

La barra lateral agrupa las pantallas de la siguiente manera:

| Sección | Opciones |
| --- | --- |
| Inicio | Dashboard |
| Operación | Buses, Rutas, Pasajeros, Conductores y Viajes |
| Supervisión | Incidencias y Reportes |
| Sistema | Configuración |

En la parte superior, el encabezado muestra el perfil **Administrador**, un icono de notificaciones y un menú con acceso a **Mi Perfil** y **Cerrar Sesión**. El contador de notificaciones visible es ilustrativo en esta versión.

## 4. Dashboard

El Dashboard ofrece un resumen visual del transporte:

- **Tarjetas de indicadores:** cifras generales del servicio.
- **Viajes en tiempo real:** representación cartográfica de la operación.
- **Estado de la flota:** resumen por estado de los vehículos.
- **Aforo actual:** ocupación presentada para las unidades.
- **Incidencias recientes:** una selección de incidencias.
- **Viajes de hoy:** tabla de viajes y estados.

Los controles o etiquetas de estado que aparecen en el resumen ayudan a interpretar la información mostrada. Las tarjetas y gráficos de esta pantalla se alimentan con datos estáticos de demostración, así que no deben tomarse como telemetría vigente ni como registro oficial.

## 5. Módulo Operación

### 5.1 Buses

La pantalla **Buses** presenta una tabla de unidades con datos como código, placa, modelo, capacidad, ruta asignada y estado. Use el buscador para localizar por placa, código o modelo. Los filtros permiten acotar por estado, ruta y tipo de vehículo; la paginación cambia el grupo de resultados visible.

En el menú de acciones de una fila puede abrir el detalle, editar información, consultar la ubicación indicada por la interfaz o cambiar el estado de la unidad. El botón para registrar un bus abre un formulario con código, placa, modelo, capacidad, tipo de vehículo y estado inicial. Complete los campos y seleccione **Guardar bus**. Para modificar una unidad, abra su edición, ajuste los datos y pulse **Actualizar información**.

Los cambios de alta, edición y estado solo se mantienen en el estado de la página mientras la aplicación sigue abierta. La ubicación presentada proviene del registro de muestra, y la acción no consulta un GPS real.

### 5.2 Rutas

La pantalla **Rutas** muestra un catálogo y el detalle de la ruta seleccionada, incluyendo origen, destino, distancia, tiempo estimado y paraderos. Use la búsqueda para encontrar una ruta y selecciónela para ver su información.

- **Crear ruta:** registra en la vista un nombre, origen, destino, distancia y tiempo estimado.
- **Editar ruta:** permite actualizar los datos principales de la ruta seleccionada.
- **Agregar paradero:** añade un nombre y una hora estimada de paso.
- **Asignación de buses:** el botón muestra un aviso informativo; no completa una asignación operativa.

El recuadro del recorrido es una representación visual de muestra, no una cartografía que verifique el trayecto. Las altas, ediciones y paraderos añadidos no se persisten en el backend.

### 5.3 Pasajeros

La pantalla **Pasajeros** lista perfiles con información institucional, ruta asignada y estado. Busque por nombre, DNI o código institucional y filtre por estado, ruta o tipo de usuario. Use la paginación para recorrer el listado.

Desde las acciones de cada fila se puede consultar el perfil, editar los datos disponibles o alternar el estado de acceso entre activo e inactivo. **Registrar pasajero** abre un formulario con nombre, DNI, código institucional, tipo de usuario y ruta asignada. Guarde el formulario para agregar el registro a la vista.

El listado y las modificaciones son demostrativos y temporales: no crean cuentas reales ni revocan credenciales del sistema móvil.

### 5.4 Conductores

La pantalla **Conductores** permite consultar el listado de conductores, buscar y filtrar por estado, licencia y ruta, y recorrer resultados paginados. Las acciones disponibles incluyen abrir el detalle y editar la ficha. **Registrar conductor** solicita datos como nombre, DNI, licencia, bus asignado, ruta, estado, teléfono y experiencia.

El registro o la edición actualizan la lista local y muestran un mensaje de confirmación. No crean una cuenta de autenticación ni sincronizan la información con el módulo móvil.

### 5.5 Viajes

La pantalla **Viajes** muestra viajes con su ruta, unidad, conductor, hora y estado. Seleccione un viaje para consultar su panel de detalle. Los filtros disponibles permiten limitar la lista por ruta y estado.

Pulse **Programar viaje** para elegir ruta, bus, conductor y hora de salida; luego confirme la programación. Para un viaje que permita finalizarse, use **Finalizar viaje** y confirme en el diálogo. La vista cambia el estado del viaje y presenta un aviso, pero los datos iniciales y la programación son de demostración. El mapa del detalle es una representación visual, no un seguimiento GPS en vivo.

## 6. Módulo Supervisión

### 6.1 Incidencias

La pantalla **Incidencias** lista reportes y permite filtrar por tipo, estado y ruta. Use la paginación para revisar todos los registros que coincidan.

Para registrar una incidencia, pulse el botón de registro, seleccione el tipo, la prioridad, el bus y la ruta, describa lo ocurrido y guarde el formulario. Desde las acciones del registro puede consultar sus detalles, usar la acción de asignación de responsable o cambiar el estado a **En atención** o **Resuelto**.

La opción de asignar responsable actualmente solo presenta un aviso. Los registros iniciales y los cambios de estado se guardan en memoria de la pantalla, no en la base de datos. El registro manual del portal es independiente de los reportes que puedan enviarse desde la aplicación del conductor.

### 6.2 Reportes

La pantalla **Reportes** reúne gráficos y resúmenes de viajes por día, ocupación por ruta, incidencias por tipo y resumen de rutas. Use el selector de periodo para cambiar el periodo mostrado.

Los botones **PDF** y **Excel** presentan un mensaje de generación, pero esta versión no crea ni descarga archivos. Los gráficos y cifras están definidos como datos de muestra, no como resultados calculados desde los registros operativos.

## 7. Sistema y perfil del administrador

### 7.1 Configuración

La pantalla **Configuración** se organiza en pestañas:

- **Perfil:** permite editar nombre, correo y teléfono del perfil presentado.
- **Seguridad:** muestra campos para contraseña actual, nueva contraseña y confirmación. La interfaz valida que las dos nuevas contraseñas coincidan.
- **Operación:** contiene parámetros de aforo máximo, umbral de alerta de sobreaforo y tolerancia de retraso.
- **Notificaciones:** permite activar o desactivar preferencias para incidencias, retrasos, cambios de ruta y problemas de buses.
- **Sistema:** muestra una tabla ilustrativa de usuarios administradores, roles y estados.

Los botones de guardado muestran confirmaciones, pero los datos de configuración no se aplican a reglas operativas ni se guardan en un servicio remoto. El formulario de seguridad tampoco realiza un cambio de contraseña real.

### 7.2 Mi Perfil

Abra **Mi Perfil** desde el menú del encabezado. La pantalla presenta información personal, rol, actividad reciente y datos ilustrativos de sesión y dispositivo. Desde allí puede abrir **Editar perfil**, **Cambiar contraseña** o **Cerrar sesión**.

Editar perfil cambia los datos mostrados durante la sesión del componente. El formulario de contraseña comprueba que la nueva clave y su confirmación coincidan, pero no verifica la contraseña actual contra un servidor ni cambia credenciales reales. La actividad reciente y los datos de dispositivo o ubicación son de demostración.

## 8. Mensajes y recomendaciones

- Los avisos emergentes confirman acciones de interfaz; en el prototipo no necesariamente indican una escritura en base de datos.
- Si un filtro no devuelve resultados, restablezca sus opciones a **Todos** o **Todas** y revise el texto de búsqueda.
- Si necesita conservar una cifra o un cambio, no lo trate como registro oficial hasta confirmar que la instalación utilizada tiene persistencia conectada.
- Cierre sesión al terminar, especialmente si comparte el equipo. El estado de acceso de este prototipo reside en el navegador.
- Para decisiones de operación, confirme los horarios, la ubicación de buses, las asignaciones y los reportes por los canales oficiales del área de transporte.

## 9. Alcance de esta guía

Este manual describe el portal que se encuentra en `web/tecbus-admin-web` dentro del proyecto. Distingue las acciones disponibles en la interfaz de las funciones que tienen conexión o persistencia real. Si se integra el portal con servicios de autenticación, base de datos, GPS o exportación, será necesario actualizar las instrucciones y validar el comportamiento del entorno desplegado.
