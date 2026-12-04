# Manual de usuario de TecBus para móvil

**Perfiles:** usuario general (pasajero) y conductor  
**Versión del documento:** 1.0  
**Proyecto:** `tfc-2026-01-grupo-grupo32`

## 1. Presentación

TecBus es una aplicación móvil para consultar el transporte institucional Tecsup y apoyar la operación de sus buses. Este manual describe cómo recorrer las pantallas disponibles para los dos perfiles incluidos en la aplicación.

El perfil se determina al iniciar sesión con la cuenta autorizada. El pasajero accede a las pantallas de consulta y el conductor a herramientas de operación. Algunas partes del módulo pasajero son una propuesta interactiva con información de muestra; en las instrucciones se señala cuándo una opción es informativa o de demostración.

## 2. Requisitos de uso

- Un teléfono Android o iOS compatible con la aplicación.
- Conexión a Internet para iniciar sesión y consultar o enviar información sincronizada.
- Una cuenta habilitada para TecBus. Para el conductor, las credenciales deben estar asociadas al rol de conductor.
- Permiso de cámara cuando el conductor utilice la pantalla de abordaje. El acceso a la ubicación y la conectividad son necesarios para las funciones de mapa y seguimiento.

La aplicación está diseñada para usarse en orientación vertical. Los nombres de algunos controles pueden variar con el idioma configurado.

## 3. Acceso a la aplicación

1. Abra TecBus y espere a que aparezca la pantalla de bienvenida.
2. Pulse **TECSUP** para ingresar o **Acerca de Tecsup Transportes** para revisar la introducción de la aplicación.
3. En la pantalla de inicio de sesión, elija **Continuar con Google** o escriba su correo y contraseña y pulse el botón de ingreso.
4. La aplicación valida la cuenta y abre el módulo que corresponde al rol registrado.

Si no puede ingresar, revise el correo, la contraseña y la conexión. Los avisos de credenciales incorrectas, cuenta inexistente, demasiados intentos o tiempo de espera aparecen en la misma pantalla. El acceso depende de que la cuenta esté configurada en los servicios de autenticación.

## 4. Usuario general (pasajero)

La barra inferior permite cambiar entre **Inicio**, **Rutas**, **Mapa**, **Acceso** y **Cuenta**. El botón circular de ubicación del centro también abre el mapa.

### 4.1 Inicio

La pantalla de inicio reúne accesos rápidos a la información del transporte:

- Use el campo de búsqueda para encontrar rutas o nombres de paraderos.
- Seleccione una zona (norte, sur, este u oeste) para filtrar la lista. Seleccione la opción de todas las zonas para quitar el filtro.
- Revise las rutas asociadas al turno que se muestra y abra una tarjeta para consultar su detalle.
- Pulse el icono de notificaciones para revisar los avisos disponibles.

Los datos de rutas y turnos mostrados en este módulo proceden de información de demostración definida en la aplicación. Considérelos una referencia visual, no una confirmación de horario o servicio en operación.

### 4.2 Rutas y detalle

En **Rutas** se presenta el catálogo de recorridos. Puede buscar por nombre de ruta o paradero y filtrar por zona. Pulse una ruta para abrir su ficha.

En el detalle se muestra información del recorrido y su secuencia de paraderos. Desde allí puede solicitar ver esa ruta en el mapa; la aplicación cambia a la pestaña **Mapa** y la selecciona. Si la pantalla ofrece configurar un recordatorio o guardar una ruta, esas preferencias se mantienen en el estado local de la aplicación y no equivalen a una notificación garantizada ni a una suscripción persistente en una cuenta.

### 4.3 Mapa

La pantalla de mapa muestra el recorrido y sus paraderos, además del estado de ubicación del bus cuando hay datos disponibles en el servicio conectado. Los controles del mapa permiten encuadrar el recorrido. El nombre del paradero actual y del siguiente se calcula a partir de la ubicación recibida.

Si no hay conexión o no se recibe una ubicación, el mapa puede mostrar un estado de carga o error. La presencia de una ruta dibujada no garantiza por sí sola que el bus se encuentre circulando. En el prototipo, la ruta activa compartida está configurada como **Campus–Mega Plaza**.

### 4.4 Acceso al campus

Esta pantalla presenta una credencial digital con el nombre y código del usuario disponible en su sesión, y las instrucciones previstas para el abordaje y el ingreso peatonal. El indicador de reconocimiento facial que aparece aquí es informativo: esta pantalla no escanea el rostro ni abre torniquetes. La validación de abordaje se realiza desde la aplicación del conductor cuando está disponible.

### 4.5 Cuenta

En **Cuenta** se puede consultar la información del perfil y acceder a las opciones de edición, rutas guardadas, idioma, ayuda y privacidad. Use **Cerrar sesión** y confirme la acción para volver al acceso. Algunas opciones son pantallas de interfaz y pueden no guardar cambios en un servicio remoto.

## 5. Usuario conductor

La navegación inferior del conductor contiene **Panel**, **Rutas**, **GPS**, **Abordaje** y **Perfil**. El botón central de ubicación abre directamente el seguimiento GPS. En las pantallas internas, use la flecha superior o el botón de regreso del teléfono para volver.

### 5.1 Panel principal

El panel presenta información del conductor y del recorrido, una tarjeta de ruta, el aforo y accesos rápidos a abordaje, incidencias, historial y GPS. Si la ruta no carga, use **Reintentar** cuando se muestre.

El contador de aforo indica pasajeros registrados respecto a la capacidad configurada. El registro se actualiza mediante el flujo de escaneo de abordaje; no representa un conteo manual independiente. Los datos personales, estadísticas y algunas tarjetas del panel pueden provenir de registros de demostración.

### 5.2 Rutas

La pantalla **Rutas** presenta el recorrido y su progreso mediante una lista cronológica de paraderos. Permite distinguir los paraderos completados, el actual y los siguientes, además de consultar la hora de salida prevista. Si la información no carga, pulse **Reintentar**.

### 5.3 Seguimiento GPS

Abra **GPS** para ver el mapa, el trazado del recorrido, el vehículo y los paraderos, así como el estado y el progreso del trayecto. En el prototipo, la ruta operativa está fijada como **Campus–Mega Plaza (Directo)**, y la ubicación publicada se genera como una trayectoria simulada sobre ese recorrido. El sistema envía actualizaciones periódicas a Firebase mientras la pantalla está activa; no debe interpretarse como lectura garantizada de la ubicación real del teléfono.

El control de inicio o detención de ruta cambia el estado de publicación del seguimiento. Al detenerla, la aplicación intenta retirar la ubicación compartida para que deje de mostrarse como un bus iniciado. Para compartir una ubicación vigente, mantenga la aplicación conectada y permita el acceso a Internet.

### 5.4 Abordaje por reconocimiento facial

1. Abra **Abordaje** desde la barra inferior o desde el acceso rápido del panel.
2. Acepte el permiso de cámara si el sistema operativo lo solicita y espere a que se active la vista previa.
3. Mantenga el rostro del pasajero dentro del encuadre para que el flujo automático intente identificarlo.
4. Revise la identificación y el resultado presentado. El abordaje reconocido se agrega al historial visible y actualiza el aforo cuando el registro se confirma.
5. Si la unidad alcanzó su capacidad, la aplicación informa el sobreaforo y no permite registrar otro abordaje.

Si la cámara no inicia, compruebe los permisos del teléfono y cierre otras aplicaciones que puedan estar usando la cámara. Si falla la conexión con el servicio de validación, el escaneo no debe considerarse confirmado. El módulo requiere cámara, conexión y acceso al servicio backend configurado.

### 5.5 Incidencias

Desde el acceso **Incidencias**, el conductor puede reportar una situación y consultar los reportes registrados. Para crear un reporte, seleccione el tipo y la prioridad, complete la información solicitada y adjunte una imagen si corresponde; luego envíelo y espere el mensaje de resultado.

Al abrir una incidencia se puede revisar su descripción, estado, prioridad, fotografía o ubicación cuando estén disponibles. Según el estado, la pantalla ofrece marcarla como **En progreso** o **Resuelta**. Si no hay conexión, compruebe el mensaje de error antes de asumir que el reporte o el cambio de estado se guardó.

### 5.6 Notificaciones e historial

El icono de notificaciones abre los avisos del módulo conductor. El acceso **Historial** permite revisar viajes y, en las pantallas correspondientes, aplicar filtros y consultar el detalle de un recorrido.

Parte del historial y de las notificaciones visibles se genera con datos de demostración. Úselos como información de interfaz, no como comprobante oficial del servicio.

### 5.7 Perfil y soporte

En **Perfil** se presentan datos del conductor, vehículo y licencia. Desde sus opciones se accede a:

- **Mis Datos Personales:** consulta y edición de los datos presentados.
- **Información del Vehículo:** consulta de los datos asignados a la unidad.
- **Historial de Recorridos:** listado, filtros y detalle de viajes.
- **Configuración:** preferencias disponibles en la aplicación.
- **Soporte Técnico:** preguntas frecuentes, información de TecBus, contacto y reporte de problemas.

Los datos de perfil y vehículo mostrados por el prototipo pueden ser datos de muestra. Verifique con la institución cualquier dato operativo antes de usarlo como registro oficial. En **Cerrar sesión**, confirme **Salir** para regresar a la pantalla de acceso.

## 6. Recomendaciones y solución de problemas

- Mantenga una conexión estable durante el inicio de sesión, la consulta del mapa, el envío de ubicación y el registro de incidencias o abordajes.
- Si una pantalla queda cargando, espere unos segundos y use **Reintentar** cuando esté disponible. Compruebe la conexión antes de volver a enviar un registro para evitar duplicados.
- Si el mapa no carga, revise la conexión a Internet. Si no aparece un vehículo, es posible que no se esté publicando una ubicación activa.
- Si el escáner no muestra la cámara, habilite el permiso de cámara en los ajustes del teléfono y vuelva a entrar a **Abordaje**.
- Cierre sesión cuando utilice un dispositivo compartido.
- Para emergencias o cambios de servicio, siga los canales oficiales de Tecsup; la aplicación de demostración no sustituye esas comunicaciones.

## 7. Alcance de esta guía

Este manual se elaboró a partir de las pantallas y la lógica móvil presentes en el proyecto. El módulo pasajero se describe como una propuesta visual e interactiva; el módulo conductor combina funciones conectadas con datos, estados y recorridos de demostración. Las opciones, datos disponibles y servicios pueden cambiar según la configuración desplegada.
