-- ============================================================
-- TecBus Backend - Datos Iniciales (Seed)
-- Ejecutar despues de schema.sql
-- ============================================================

-- 1. RUTAS
INSERT INTO public.rutas (id, nombre, zona, turno, dias, hora_salida, tipo_bus)
VALUES
  ('RT-ESTE-M-01', 'AV. AVIACIÓN - J. PRADO – CAMPUS', 'este', 'manana', 'Lunes a Viernes', '06:55', 'campus'),
  ('RT-ESTE-M-02', 'PUENTE NUEVO - CAMPUS', 'este', 'manana', 'Lunes a Viernes', '07:00', 'campus'),
  ('RT-OESTE-T-01', 'CAMPUS - AV. J. PRADO - ÓVALO LA PERLA', 'oeste', 'tarde', 'Lunes a Viernes', '18:10', 'salida'),
  ('RT-ESTE-T-01', 'CAMPUS - CHACLACAYO', 'este', 'tarde', 'Lunes a Viernes', '18:10', 'salida'),
  ('RT-SUR-T-01', 'CAMPUS - PUENTE ATOCONGO', 'sur', 'tarde', 'Lunes a Viernes', '18:10', 'salida'),
  ('RT-NORTE-T-01', 'CAMPUS - MEGA PLAZA (DIRECTO)', 'norte', 'tarde', 'Lunes a Viernes', '18:10', 'salida'),
  ('RT-NORTE-T-02', 'CAMPUS - MEGA PLAZA (PARADAS)', 'norte', 'tarde', 'Lunes a Viernes', '18:10', 'salida'),
  ('RT-NORTE-N-01', 'CAMPUS - AV. J. PRADO - MEGA PLAZA', 'norte', 'noche', 'Lunes a Viernes', '22:20', 'salida')
ON CONFLICT (id) DO UPDATE SET
  nombre = EXCLUDED.nombre,
  zona = EXCLUDED.zona,
  turno = EXCLUDED.turno,
  dias = EXCLUDED.dias,
  hora_salida = EXCLUDED.hora_salida,
  tipo_bus = EXCLUDED.tipo_bus;

-- 2. PARADEROS
INSERT INTO public.paraderos (ruta_id, codigo, orden, nombre, especificacion, latitud, longitud)
VALUES
  -- RT-ESTE-M-01: AV. AVIACIÓN - J. PRADO – CAMPUS
  ('RT-ESTE-M-01', 'P1', 1, 'Altura Cine Star Aviación', 'A una cuadra de Av. Javier Prado', -12.0877000, -77.0016000),
  ('RT-ESTE-M-01', 'P2', 2, 'Av. Javier Prado con Ca. Velásquez', 'A 1 cuadra de San Luis', -12.0855000, -76.9945000),
  ('RT-ESTE-M-01', 'P3', 3, 'Campus TECSUP', 'Av. Cascanueces 2221, Santa Anita', -12.0441000, -76.9529000),

  -- RT-ESTE-M-02: PUENTE NUEVO - CAMPUS
  ('RT-ESTE-M-02', 'P1', 1, 'Puente Nuevo', 'Altura grifo Repsol', -12.0407000, -76.9959000),
  ('RT-ESTE-M-02', 'P2', 2, 'Campus TECSUP', 'Av. Cascanueces 2221, Santa Anita', -12.0441000, -76.9529000),

  -- RT-OESTE-T-01: CAMPUS - AV. J. PRADO - ÓVALO LA PERLA
  ('RT-OESTE-T-01', 'P0', 0, 'Campus TECSUP', 'Av. Cascanueces 2221, Santa Anita', -12.0441000, -76.9529000),
  ('RT-OESTE-T-01', 'P1', 1, 'Av. Frutales con Av. Javier Prado', '', -12.0735000, -76.9649000),
  ('RT-OESTE-T-01', 'P2', 2, 'U. de Lima (J. Prado)', 'Por la vía auxiliar', -12.0837000, -76.9710000),
  ('RT-OESTE-T-01', 'P3', 3, 'Av. J. Prado con Av. Agustín de la Rosa', '', -12.0847000, -76.9902000),
  ('RT-OESTE-T-01', 'P4', 4, 'Av. J. Prado con Av. San Luis', '', -12.0854000, -76.9933000),
  ('RT-OESTE-T-01', 'P5', 5, 'Av. J. Prado con Av. Aviación', '', -12.0863000, -77.0016000),
  ('RT-OESTE-T-01', 'P6', 6, 'Ricardo Palma (J. Prado)', '', -12.0911000, -77.0229000),
  ('RT-OESTE-T-01', 'P7', 7, 'Av. J. Prado con Calle Las Orquídeas', 'Antes de la Clínica Javier Prado', -12.0906000, -77.0258000),
  ('RT-OESTE-T-01', 'P8', 8, 'Av. J. Prado con Av. Petit Thouars', '', -12.0899000, -77.0322000),
  ('RT-OESTE-T-01', 'P9', 9, 'Av. J. Prado con Av. Las Palmeras', '', -12.0891000, -77.0425000),
  ('RT-OESTE-T-01', 'P10', 10, 'Av. J. Prado con Av. Los Álamos', '', -12.0886000, -77.0463000),
  ('RT-OESTE-T-01', 'P11', 11, 'Av. J. Prado con Av. Las Flores', '', -12.0881000, -77.0488000),
  ('RT-OESTE-T-01', 'P12', 12, 'Av. J. Prado con Calle Roma', 'Antes de Salaverry', -12.0877000, -77.0519000),
  ('RT-OESTE-T-01', 'P13', 13, 'San Felipe (Av. Gregorio Escobedo)', 'Con Av. Sánchez Carrión', -12.0831000, -77.0543000),
  ('RT-OESTE-T-01', 'P14', 14, 'Av. La Marina con Av. Sucre', '', -12.0784000, -77.0654000),
  ('RT-OESTE-T-01', 'P15', 15, 'Av. La Marina con Av. Universitaria', '', -12.0781000, -77.0768000),
  ('RT-OESTE-T-01', 'P16', 16, 'Av. La Marina con Av. Rafael Escardó', 'Hiraoka', -12.0776000, -77.0881000),
  ('RT-OESTE-T-01', 'P17', 17, 'Av. La Marina con Av. Faucett', '', -12.0747000, -77.0931000),
  ('RT-OESTE-T-01', 'P18', 18, 'Óvalo La Perla', '', -12.0664000, -77.1085000),

  -- RT-ESTE-T-01: CAMPUS - CHACLACAYO
  ('RT-ESTE-T-01', 'P0', 0, 'Campus TECSUP', 'Av. Cascanueces 2221, Santa Anita', -12.0441000, -76.9529000),
  ('RT-ESTE-T-01', 'P1', 1, 'Estadio Vitarte', 'Hospital de Emergencia Vitarte', -12.0298000, -76.9205000),
  ('RT-ESTE-T-01', 'P2', 2, 'Paradero Santa Clara', 'Costado Real Plaza', -12.0163000, -76.8856000),
  ('RT-ESTE-T-01', 'P3', 3, 'Horacio', '', -12.0076000, -76.8504000),
  ('RT-ESTE-T-01', 'P4', 4, 'Huaycán', '', -11.9961000, -76.8242000),
  ('RT-ESTE-T-01', 'P5', 5, 'Ñaña', '', -11.9902000, -76.8049000),
  ('RT-ESTE-T-01', 'P6', 6, 'El Cuadro', '', -11.9866000, -76.7821000),
  ('RT-ESTE-T-01', 'P7', 7, 'Los Álamos', '', -11.9851000, -76.7698000),
  ('RT-ESTE-T-01', 'P8', 8, 'Plaza Chaclacayo', '', -11.9818000, -76.7656000),

  -- RT-SUR-T-01: CAMPUS - PUENTE ATOCONGO
  ('RT-SUR-T-01', 'P0', 0, 'Campus TECSUP', 'Av. Cascanueces 2221, Santa Anita', -12.0441000, -76.9529000),
  ('RT-SUR-T-01', 'P1', 1, 'Evitamiento', 'Trébol', -12.0818000, -76.9811000),
  ('RT-SUR-T-01', 'P2', 2, 'Pte. Primavera', 'Costado Real Plaza', -12.1121000, -76.9856000),
  ('RT-SUR-T-01', 'P3', 3, 'Prosegur', '', -12.1228000, -76.9829000),
  ('RT-SUR-T-01', 'P4', 4, 'Pte. Benavides', 'Abajo', -12.1305000, -76.9816000),
  ('RT-SUR-T-01', 'P5', 5, 'Tottus', 'Mall Atocongo', -12.1399000, -76.9824000),
  ('RT-SUR-T-01', 'P6', 6, 'Pte. Atocongo', 'Abajo', -12.1466000, -76.9821000),

  -- RT-NORTE-T-01: CAMPUS - MEGA PLAZA (DIRECTO)
  ('RT-NORTE-T-01', 'P0', 0, 'Campus TECSUP', 'Av. Cascanueces 2221, Santa Anita', -12.0441000, -76.9529000),
  ('RT-NORTE-T-01', 'P1', 1, 'Los Ficus', '', -12.0355000, -76.9749000),
  ('RT-NORTE-T-01', 'P2', 2, 'Puente Nuevo', '', -12.0407000, -76.9959000),
  ('RT-NORTE-T-01', 'P3', 3, 'Puente Trujillo', '', -12.0422000, -77.0306000),
  ('RT-NORTE-T-01', 'P4', 4, 'Caquetá', '', -12.0323000, -77.0424000),
  ('RT-NORTE-T-01', 'P5', 5, 'Habich', '', -12.0164000, -77.0506000),
  ('RT-NORTE-T-01', 'P6', 6, '2da. de Palao', '', -12.0075000, -77.0544000),
  ('RT-NORTE-T-01', 'P7', 7, 'Jardines', '', -11.9961000, -77.0583000),
  ('RT-NORTE-T-01', 'P8', 8, 'Plaza Norte', '', -11.9918000, -77.0577000),
  ('RT-NORTE-T-01', 'P9', 9, 'Mega Plaza', '', -11.9842000, -77.0605000),

  -- RT-NORTE-T-02: CAMPUS - MEGA PLAZA (PARADAS)
  ('RT-NORTE-T-02', 'P0', 0, 'Campus TECSUP', 'Av. Cascanueces 2221, Santa Anita', -12.0441000, -76.9529000),
  ('RT-NORTE-T-02', 'P1', 1, 'Puente Trujillo', '', -12.0422000, -77.0306000),
  ('RT-NORTE-T-02', 'P2', 2, 'Caquetá', '', -12.0323000, -77.0424000),
  ('RT-NORTE-T-02', 'P3', 3, 'Habich', '', -12.0164000, -77.0506000),
  ('RT-NORTE-T-02', 'P4', 4, '2da. de Palao', '', -12.0075000, -77.0544000),
  ('RT-NORTE-T-02', 'P5', 5, 'Jardines', '', -11.9961000, -77.0583000),
  ('RT-NORTE-T-02', 'P6', 6, 'Plaza Norte', '', -11.9918000, -77.0577000),
  ('RT-NORTE-T-02', 'P7', 7, 'Mega Plaza', '', -11.9842000, -77.0605000),

  -- RT-NORTE-N-01: CAMPUS - AV. J. PRADO - MEGA PLAZA
  ('RT-NORTE-N-01', 'P0', 0, 'Campus TECSUP', 'Av. Cascanueces 2221, Santa Anita', -12.0441000, -76.9529000),
  ('RT-NORTE-N-01', 'P1', 1, 'Av. Frutales con Av. Javier Prado', '', -12.0735000, -76.9649000),
  ('RT-NORTE-N-01', 'P2', 2, 'El Trébol - Javier Prado', '', -12.0818000, -76.9811000),
  ('RT-NORTE-N-01', 'P3', 3, 'Los Ficus', '', -12.0355000, -76.9749000),
  ('RT-NORTE-N-01', 'P4', 4, 'Puente Nuevo', '', -12.0407000, -76.9959000),
  ('RT-NORTE-N-01', 'P5', 5, 'Puente Trujillo', '', -12.0422000, -77.0306000),
  ('RT-NORTE-N-01', 'P6', 6, 'Caquetá', '', -12.0323000, -77.0424000),
  ('RT-NORTE-N-01', 'P7', 7, 'Habich', '', -12.0164000, -77.0506000),
  ('RT-NORTE-N-01', 'P8', 8, '2da. de Palao', '', -12.0075000, -77.0544000),
  ('RT-NORTE-N-01', 'P9', 9, 'Jardines', '', -11.9961000, -77.0583000),
  ('RT-NORTE-N-01', 'P10', 10, 'Plaza Norte', '', -11.9918000, -77.0577000),
  ('RT-NORTE-N-01', 'P11', 11, 'Mega Plaza', '', -11.9842000, -77.0605000)
ON CONFLICT DO NOTHING;

-- 3. USUARIOS
INSERT INTO public.usuarios (uid, nombre, email, foto_url, rol, ultimo_login)
VALUES
  ('qtYCrOD1z8P5lOhMSIexekqKn8o2', 'Carlos Mendoza Torres',  'conductor01@tecsup.edu.pe', NULL, 'conductor', '2026-05-30 20:15:00+00'),
  ('86UXtE8m8RSltBscmPhUeDz68k52', 'Sunmi Casano Suarez',    'sunmi.casano@tecsup.edu.pe', NULL, 'pasajero', '2026-06-09 19:09:25+00'),
  ('ljt2AWvh0SS8jSO8xW2iHUhoXR93', 'Naudy Domi Noa Laura', 'naudy.noa@tecsup.edu.pe', 'https://lh3.googleusercontent.com/a/ACg8ocKMzhQv4BfadO-DeoS=s96-c', 'pasajero', '2026-06-03 23:29:02+00')
ON CONFLICT (uid) DO UPDATE SET
  nombre       = EXCLUDED.nombre,
  email        = EXCLUDED.email,
  foto_url     = EXCLUDED.foto_url,
  rol          = EXCLUDED.rol,
  ultimo_login = EXCLUDED.ultimo_login;

-- 4. BUSES
INSERT INTO public.buses (
  id, patente_o_placa, capacidad_maxima, aforo_actual,
  latitud, longitud, status, numero_ruta, nombre_ruta,
  conductor_nombre, conductor_uid
)
VALUES
  ('BUS-001', 'ABC-789', 40, 0, -12.0441000, -76.9529000, 'en_ruta', 'RT-NORTE-T-01', 'CAMPUS - MEGA PLAZA (DIRECTO)', 'Carlos Mendoza Torres', 'qtYCrOD1z8P5lOhMSIexekqKn8o2'),
  ('BUS-002', 'DEF-456', 40, 0, -12.0407000, -76.9959000, 'en_ruta', 'RT-ESTE-M-02', 'PUENTE NUEVO - CAMPUS', 'Miguel Rodriguez', 'driver_uid_002'),
  ('BUS-003', 'GHI-123', 45, 0, -12.0441000, -76.9529000, 'en_ruta', 'RT-OESTE-T-01', 'CAMPUS - AV. J. PRADO - ÓVALO LA PERLA', 'Roberto Sanchez', 'driver_uid_003'),
  ('BUS-004', 'JKL-321', 40, 0, -12.0441000, -76.9529000, 'en_ruta', 'RT-ESTE-T-01', 'CAMPUS - CHACLACAYO', 'Pedro Castillo', 'driver_uid_004'),
  ('BUS-005', 'MNO-654', 40, 0, -12.0441000, -76.9529000, 'en_ruta', 'RT-SUR-T-01', 'CAMPUS - PUENTE ATOCONGO', 'Eduardo Vega', 'driver_uid_005'),
  ('BUS-006', 'PQR-852', 45, 0, -12.0441000, -76.9529000, 'en_ruta', 'RT-NORTE-T-01', 'CAMPUS - MEGA PLAZA (DIRECTO)', 'Luis Herrera', 'driver_uid_006'),
  ('BUS-007', 'STU-963', 45, 0, -12.0441000, -76.9529000, 'en_ruta', 'RT-NORTE-T-02', 'CAMPUS - MEGA PLAZA (PARADAS)', 'Jorge Ramirez', 'driver_uid_007'),
  ('BUS-008', 'VWX-741', 45, 0, -12.0441000, -76.9529000, 'standby', 'RT-NORTE-N-01', 'CAMPUS - AV. J. PRADO - MEGA PLAZA', 'Fernando Rojas', 'driver_uid_008')
ON CONFLICT (id) DO UPDATE SET
  patente_o_placa = EXCLUDED.patente_o_placa,
  status = EXCLUDED.status,
  numero_ruta = EXCLUDED.numero_ruta,
  conductor_uid = EXCLUDED.conductor_uid;

-- 5. VIAJES ACTIVOS DEMO
INSERT INTO public.viajes_activos (
  ruta_id, bus_id, conductor_uid, fecha, hora_salida, estado, iniciado_en
)
SELECT
  b.numero_ruta,
  b.id,
  b.conductor_uid,
  current_date,
  r.hora_salida,
  CASE WHEN b.status = 'en_ruta' THEN 'en_ruta' ELSE 'programado' END,
  CASE WHEN b.status = 'en_ruta' THEN now() ELSE NULL END
FROM public.buses b
JOIN public.rutas r ON r.id = b.numero_ruta
ON CONFLICT DO NOTHING;

-- 6. TRACKING GPS
INSERT INTO public.buses_activos (
  id, viaje_activo_id, ruta_id, latitude, longitude, latitud, longitud,
  numero_ruta, aforo_actual, capacidad_maxima, status, velocidad_kmh,
  ultimo_paradero_codigo, siguiente_paradero_codigo
)
SELECT
  b.id,
  v.id,
  v.ruta_id,
  b.latitud::double precision,
  b.longitud::double precision,
  b.latitud,
  b.longitud,
  v.ruta_id,
  b.aforo_actual,
  b.capacidad_maxima,
  b.status,
  CASE WHEN b.status = 'en_ruta' THEN 30.0 ELSE 0 END,
  'P0',
  'P1'
FROM public.buses b
JOIN public.viajes_activos v
  ON v.bus_id = b.id
  AND v.ruta_id = b.numero_ruta
  AND v.fecha = current_date
ON CONFLICT DO NOTHING;
