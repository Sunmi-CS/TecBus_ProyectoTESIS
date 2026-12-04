-- ============================================================
-- TecBus Backend - Estructura de Base de Datos (Esquema)
-- Ejecutar en la base tecbus_db ANTES de seed.sql
-- ============================================================

DROP TABLE IF EXISTS public.incidencias CASCADE;
DROP TABLE IF EXISTS public.historial_viajes CASCADE;
DROP TABLE IF EXISTS public.buses_activos CASCADE;
DROP TABLE IF EXISTS public.viajes_activos CASCADE;
DROP TABLE IF EXISTS public.biometria_facial CASCADE;
DROP TABLE IF EXISTS public.paraderos CASCADE;
DROP TABLE IF EXISTS public.rutas CASCADE;
DROP TABLE IF EXISTS public.pasajeros CASCADE;
DROP TABLE IF EXISTS public.usuarios CASCADE;
DROP TABLE IF EXISTS public.buses CASCADE;

CREATE TABLE public.rutas (
  id text PRIMARY KEY,
  nombre text NOT NULL,
  zona text NOT NULL CHECK (zona IN ('norte', 'sur', 'este', 'oeste')),
  turno text NOT NULL CHECK (turno IN ('manana', 'tarde', 'noche')),
  dias text NOT NULL DEFAULT 'Lunes a Viernes',
  hora_salida time NOT NULL,
  tipo_bus text NOT NULL CHECK (tipo_bus IN ('campus', 'salida')),
  activa boolean NOT NULL DEFAULT true,
  creado_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.paraderos (
  id bigserial PRIMARY KEY,
  ruta_id text NOT NULL REFERENCES public.rutas(id) ON UPDATE CASCADE ON DELETE CASCADE,
  codigo text NOT NULL,
  orden integer NOT NULL,
  nombre text NOT NULL,
  especificacion text DEFAULT '',
  latitud numeric(10, 7),
  longitud numeric(10, 7),
  UNIQUE (ruta_id, codigo),
  UNIQUE (ruta_id, orden)
);

CREATE TABLE public.buses (
  id text PRIMARY KEY,
  patente_o_placa text NOT NULL,
  placa text GENERATED ALWAYS AS (patente_o_placa) STORED,
  capacidad_maxima integer NOT NULL DEFAULT 40,
  aforo_actual integer NOT NULL DEFAULT 0,
  latitud numeric(10, 7),
  longitud numeric(10, 7),
  status text NOT NULL DEFAULT 'standby'
    CHECK (status IN ('standby', 'en_ruta', 'fuera_de_servicio', 'mantenimiento')),
  numero_ruta text,
  nombre_ruta text,
  conductor_nombre text,
  conductor_uid text,
  creado_en timestamptz NOT NULL DEFAULT now(),

  CHECK (capacidad_maxima > 0),
  CHECK (aforo_actual >= 0),
  CHECK (aforo_actual <= capacidad_maxima)
);

CREATE TABLE public.usuarios (
  uid          text PRIMARY KEY,        
  nombre       text NOT NULL,           
  email        text NOT NULL,
  foto_url     text,                    
  rol          text NOT NULL DEFAULT 'pasajero'
               CHECK (rol IN ('pasajero', 'conductor')),
  ultimo_login timestamptz,             
  creado_en    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.biometria_facial (
  pasajero_uid text PRIMARY KEY,
  embedding double precision[] NOT NULL,
  dimension integer NOT NULL,
  modelo text NOT NULL,
  activo boolean NOT NULL DEFAULT true,
  creado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_biometria_facial_dimension
    CHECK (dimension > 0 AND array_length(embedding, 1) = dimension)
);

CREATE TABLE public.viajes_activos (
  id bigserial PRIMARY KEY,
  ruta_id text NOT NULL REFERENCES public.rutas(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  bus_id text NOT NULL REFERENCES public.buses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  conductor_uid text NOT NULL,
  fecha date NOT NULL DEFAULT current_date,
  hora_salida time NOT NULL,
  estado text NOT NULL DEFAULT 'programado'
    CHECK (estado IN ('programado', 'en_ruta', 'finalizado', 'cancelado')),
  iniciado_en timestamptz,
  finalizado_en timestamptz,
  creado_en timestamptz NOT NULL DEFAULT now(),

  UNIQUE (ruta_id, bus_id, fecha, hora_salida)
);

CREATE TABLE public.buses_activos (
  id text PRIMARY KEY REFERENCES public.buses(id) ON UPDATE CASCADE ON DELETE CASCADE,
  bus_id text GENERATED ALWAYS AS (id) STORED,
  viaje_activo_id bigint REFERENCES public.viajes_activos(id) ON UPDATE CASCADE ON DELETE SET NULL,
  ruta_id text REFERENCES public.rutas(id) ON UPDATE CASCADE ON DELETE SET NULL,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  latitud numeric(10, 7),
  longitud numeric(10, 7),
  numero_ruta text NOT NULL,
  aforo_actual integer NOT NULL DEFAULT 0,
  capacidad_maxima integer NOT NULL DEFAULT 40,
  status text NOT NULL DEFAULT 'en_ruta'
    CHECK (status IN ('en_ruta', 'standby', 'fuera_de_servicio')),
  velocidad_kmh double precision NOT NULL DEFAULT 0,
  ultimo_paradero_codigo text,
  siguiente_paradero_codigo text,
  last_update timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.historial_viajes (
  id bigserial PRIMARY KEY,
  viaje_activo_id bigint REFERENCES public.viajes_activos(id) ON UPDATE CASCADE ON DELETE SET NULL,
  bus_id text NOT NULL REFERENCES public.buses(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  pasajero_uid text NOT NULL,
  creado_en timestamptz NOT NULL DEFAULT now(),
  "timestamp" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.incidencias (
  id            bigserial PRIMARY KEY,
  viaje_activo_id bigint REFERENCES public.viajes_activos(id)
                  ON UPDATE CASCADE ON DELETE SET NULL,
  bus_id        text REFERENCES public.buses(id)
                  ON UPDATE CASCADE ON DELETE CASCADE,
  conductor_uid text NOT NULL,
  tipo          text NOT NULL
                  CHECK (tipo IN (
                    'Tráfico', 'Accidente', 'Falla mecánica',
                    'Emergencia', 'Desvío de ruta', 'Otro'
                  )),
  prioridad     text NOT NULL DEFAULT 'medium'
                  CHECK (prioridad IN ('low', 'medium', 'high')),
  estado        text NOT NULL DEFAULT 'open'
                  CHECK (estado IN ('open', 'in_progress', 'resolved')),
  descripcion   text NOT NULL DEFAULT '',
  latitud       numeric(10, 7),
  longitud      numeric(10, 7),
  foto_base64   text,
  resuelto_en   timestamptz,
  creado_en     timestamptz NOT NULL DEFAULT now()
);

-- Indices
CREATE INDEX idx_rutas_zona ON public.rutas(zona);
CREATE INDEX idx_rutas_turno ON public.rutas(turno);
CREATE INDEX idx_paraderos_ruta_id ON public.paraderos(ruta_id);
CREATE INDEX idx_buses_status ON public.buses(status);
CREATE INDEX idx_viajes_activos_ruta_estado ON public.viajes_activos(ruta_id, estado);
CREATE INDEX idx_viajes_activos_bus_estado ON public.viajes_activos(bus_id, estado);
CREATE INDEX idx_buses_activos_ruta_status ON public.buses_activos(ruta_id, status);
CREATE INDEX idx_historial_pasajero_uid ON public.historial_viajes(pasajero_uid);
CREATE INDEX idx_usuarios_rol ON public.usuarios(rol);
CREATE INDEX idx_usuarios_email ON public.usuarios(email);
CREATE INDEX idx_biometria_facial_activo_dimension ON public.biometria_facial(activo, dimension);
CREATE INDEX idx_historial_viaje_pasajero ON public.historial_viajes(viaje_activo_id, pasajero_uid);
CREATE INDEX idx_incidencias_bus_id ON public.incidencias(bus_id);
CREATE INDEX idx_incidencias_conductor_uid ON public.incidencias(conductor_uid);
CREATE INDEX idx_incidencias_estado ON public.incidencias(estado);
CREATE INDEX idx_incidencias_creado_en ON public.incidencias(creado_en DESC);

-- Funciones y Triggers
CREATE OR REPLACE FUNCTION public.fn_actualizar_aforo_por_abordaje()
RETURNS TRIGGER AS $aforo$
DECLARE
    v_capacidad_max int;
    v_aforo_actual int;
BEGIN
    SELECT capacidad_maxima, aforo_actual
    INTO v_capacidad_max, v_aforo_actual
    FROM public.buses
    WHERE id = NEW.bus_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Bus % no encontrado.', NEW.bus_id
          USING ERRCODE = 'P0001';
    END IF;

    IF v_aforo_actual >= v_capacidad_max THEN
        RAISE EXCEPTION 'Capacidad maxima alcanzada en el bus %. No se permiten mas abordajes.', NEW.bus_id
          USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.buses
    SET aforo_actual = aforo_actual + 1
    WHERE id = NEW.bus_id;

    UPDATE public.buses_activos
    SET aforo_actual = aforo_actual + 1,
        last_update = now()
    WHERE id = NEW.bus_id;

    RETURN NEW;
END;
$aforo$ LANGUAGE plpgsql;

CREATE TRIGGER trg_despues_insertar_abordaje
BEFORE INSERT ON public.historial_viajes
FOR EACH ROW
EXECUTE FUNCTION public.fn_actualizar_aforo_por_abordaje();

CREATE OR REPLACE VIEW public.vw_seguimiento_buses AS
SELECT
  ba.id AS bus_id,
  ba.ruta_id,
  r.nombre AS ruta_nombre,
  r.zona,
  r.turno,
  r.hora_salida,
  b.patente_o_placa,
  b.conductor_nombre,
  b.conductor_uid,
  ba.latitude,
  ba.longitude,
  ba.aforo_actual,
  ba.capacidad_maxima,
  ba.status,
  ba.velocidad_kmh,
  ba.ultimo_paradero_codigo,
  ba.siguiente_paradero_codigo,
  ba.last_update,
  va.id AS viaje_activo_id,
  va.estado AS viaje_estado
FROM public.buses_activos ba
JOIN public.buses b ON b.id = ba.id
LEFT JOIN public.rutas r ON r.id = ba.ruta_id
LEFT JOIN public.viajes_activos va ON va.id = ba.viaje_activo_id;

CREATE OR REPLACE VIEW public.vw_incidencias_detalle AS
SELECT
  i.id,
  i.viaje_activo_id,
  i.bus_id,
  b.patente_o_placa AS bus_placa,
  b.nombre_ruta,
  i.conductor_uid,
  u.nombre AS conductor_nombre,
  i.tipo,
  i.prioridad,
  i.estado,
  i.descripcion,
  i.latitud,
  i.longitud,
  i.foto_base64,
  i.resuelto_en,
  i.creado_en,
  va.ruta_id,
  r.nombre AS ruta_nombre
FROM public.incidencias i
LEFT JOIN public.buses b ON b.id = i.bus_id
LEFT JOIN public.usuarios u ON u.uid = i.conductor_uid
LEFT JOIN public.viajes_activos va ON va.id = i.viaje_activo_id
LEFT JOIN public.rutas r ON r.id = va.ruta_id;

CREATE OR REPLACE FUNCTION public.fn_incidencia_resuelta()
RETURNS TRIGGER AS $inc$
BEGIN
  IF NEW.estado = 'resolved' AND OLD.estado != 'resolved' THEN
    NEW.resuelto_en = now();
  END IF;
  RETURN NEW;
END;
$inc$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_incidencia_resuelta ON public.incidencias;

CREATE TRIGGER trg_incidencia_resuelta
BEFORE UPDATE ON public.incidencias
FOR EACH ROW
EXECUTE FUNCTION public.fn_incidencia_resuelta();
