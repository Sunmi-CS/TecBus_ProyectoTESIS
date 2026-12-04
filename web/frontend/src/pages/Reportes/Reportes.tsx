import React, { useState, useEffect } from 'react';
import AdminLayout from '../../components/layout/AdminLayout';
import PageHeader from '../../components/common/PageHeader';
import { showToast } from '../../components/common/Toast';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar, PieChart, Pie, Cell, Legend } from 'recharts';
import { Download, FileText, TrendingUp, Users, AlertTriangle, RefreshCw } from 'lucide-react';
import { postgresService } from '../../lib/postgresService';

const Reportes = () => {
  const [periodo, setPeriodo] = useState<'hoy' | 'semana' | 'mes'>('mes');
  const [loading, setLoading] = useState(true);
  const [reportData, setReportData] = useState<{
    viajesPorDia: Array<{ dia: string; viajes: number }>;
    ocupacionPorRuta: Array<{ ruta: string; ocupacion: number }>;
    incidenciasPorTipo: Array<{ name: string; value: number; color: string }>;
    resumenRutas: Array<{ ruta: string; viajes: number; pasajeros: number; incidencias: number; ocupacion?: string }>;
  }>({
    viajesPorDia: [],
    ocupacionPorRuta: [],
    incidenciasPorTipo: [],
    resumenRutas: []
  });

  const loadData = async (selectedPeriodo: 'hoy' | 'semana' | 'mes') => {
    try {
      setLoading(true);
      const res = await postgresService.getReportes(selectedPeriodo);
      if (res && res.data) {
        setReportData(res.data);
      }
    } catch (err: any) {
      showToast('Error al cargar reportes desde la base de datos', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(periodo);
  }, [periodo]);

  // Totales calculados con datos reales
  const totalViajes = reportData.resumenRutas.reduce((acc, curr) => acc + (Number(curr.viajes) || 0), 0);
  const totalPasajeros = reportData.resumenRutas.reduce((acc, curr) => acc + (Number(curr.pasajeros) || 0), 0);
  const totalIncidencias = reportData.incidenciasPorTipo.reduce((acc, curr) => acc + (Number(curr.value) || 0), 0);
  const promOcupacion = reportData.ocupacionPorRuta.length > 0
    ? Math.round(reportData.ocupacionPorRuta.reduce((acc, curr) => acc + (Number(curr.ocupacion) || 0), 0) / reportData.ocupacionPorRuta.length)
    : 0;

  const periodoLabel = periodo === 'hoy' ? 'Hoy' : periodo === 'semana' ? 'Esta semana' : 'Este mes';

  const escapeHtml = (val: unknown) =>
    String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const exportExcel = () => {
    const fecha = new Date().toISOString().slice(0, 10);
    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:x="urn:schemas-microsoft-com:office:excel"
            xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="UTF-8" />
        <style>
          body { font-family: Arial, sans-serif; }
          h2 { color: #182B5C; }
          table { border-collapse: collapse; margin-bottom: 18px; width: 100%; }
          th { background-color: #182B5C; color: #FFFFFF; font-weight: bold; padding: 8px; border: 1px solid #CBD5E1; text-align: left; }
          td { padding: 7px 8px; border: 1px solid #CBD5E1; }
        </style>
      </head>
      <body>
        <h2>TecBus — Reporte Operativo (${escapeHtml(periodoLabel)})</h2>
        <p>Generado el: ${escapeHtml(new Date().toLocaleString())}</p>

        <table>
          <tr><th colspan="2">Indicadores Generales</th></tr>
          <tr><td>Viajes realizados</td><td>${totalViajes}</td></tr>
          <tr><td>Pasajeros transportados</td><td>${totalPasajeros}</td></tr>
          <tr><td>Promedio de ocupación</td><td>${promOcupacion}%</td></tr>
          <tr><td>Incidencias registradas</td><td>${totalIncidencias}</td></tr>
        </table>

        <table>
          <tr><th>Ruta</th><th>Viajes</th><th>Pasajeros</th><th>Incidencias</th></tr>
          ${reportData.resumenRutas.length === 0
            ? '<tr><td colspan="4">Sin registros en este período</td></tr>'
            : reportData.resumenRutas
                .map(
                  (r) =>
                    `<tr><td>${escapeHtml(r.ruta)}</td><td>${Number(r.viajes) || 0}</td><td>${Number(r.pasajeros) || 0}</td><td>${Number(r.incidencias) || 0}</td></tr>`
                )
                .join('')}
        </table>

        <table>
          <tr><th>Día</th><th>Viajes</th></tr>
          ${reportData.viajesPorDia.length === 0
            ? '<tr><td colspan="2">Sin viajes registrados</td></tr>'
            : reportData.viajesPorDia
                .map((v) => `<tr><td>${escapeHtml(v.dia)}</td><td>${Number(v.viajes) || 0}</td></tr>`)
                .join('')}
        </table>

        <table>
          <tr><th>Tipo de Incidencia</th><th>Cantidad</th></tr>
          ${reportData.incidenciasPorTipo.length === 0
            ? '<tr><td colspan="2">Sin incidencias registradas</td></tr>'
            : reportData.incidenciasPorTipo
                .map((inc) => `<tr><td>${escapeHtml(inc.name)}</td><td>${Number(inc.value) || 0}</td></tr>`)
                .join('')}
        </table>
      </body>
      </html>
    `;

    const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `TecBus_Reporte_${periodo}_${fecha}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Reporte Excel descargado correctamente', 'success');
  };

  const exportPDF = () => {
    const win = window.open('', '_blank', 'width=960,height=720');
    if (!win) {
      showToast('Permite las ventanas emergentes para generar el PDF', 'error');
      return;
    }

    const html = `
      <!doctype html>
      <html lang="es">
      <head>
        <meta charset="UTF-8" />
        <title>TecBus - Reporte Operativo (${escapeHtml(periodoLabel)})</title>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; color: #1E293B; padding: 32px; margin: 0; }
          .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #182B5C; padding-bottom: 14px; margin-bottom: 24px; }
          .header h1 { margin: 0; color: #182B5C; font-size: 22px; }
          .header p { margin: 4px 0 0; color: #64748B; font-size: 13px; }
          .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
          .kpi { border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px 14px; background: #F8FAFC; }
          .kpi-label { font-size: 11px; text-transform: uppercase; color: #64748B; font-weight: 700; }
          .kpi-val { font-size: 22px; font-weight: 800; color: #182B5C; margin-top: 4px; }
          h2 { font-size: 15px; color: #182B5C; margin: 20px 0 8px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 13px; }
          th { background: #182B5C; color: #FFFFFF; text-align: left; padding: 9px 10px; }
          td { padding: 8px 10px; border-bottom: 1px solid #E2E8F0; }
          tr:nth-child(even) td { background: #F8FAFC; }
          @media print { body { padding: 16px; } }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h1>TecBus — Reporte Operativo</h1>
            <p>Período: ${escapeHtml(periodoLabel)} · Fuente: PostgreSQL</p>
          </div>
          <div style="font-size: 12px; color: #64748B;">
            Emitido: ${escapeHtml(new Date().toLocaleString())}
          </div>
        </div>

        <div class="kpis">
          <div class="kpi"><div class="kpi-label">Viajes realizados</div><div class="kpi-val">${totalViajes}</div></div>
          <div class="kpi"><div class="kpi-label">Pasajeros</div><div class="kpi-val">${totalPasajeros}</div></div>
          <div class="kpi"><div class="kpi-label">Ocupación prom.</div><div class="kpi-val">${promOcupacion}%</div></div>
          <div class="kpi"><div class="kpi-label">Incidencias</div><div class="kpi-val">${totalIncidencias}</div></div>
        </div>

        <h2>Resumen por Ruta</h2>
        <table>
          <thead><tr><th>Ruta</th><th>Viajes</th><th>Pasajeros</th><th>Incidencias</th></tr></thead>
          <tbody>
            ${reportData.resumenRutas.length === 0
              ? '<tr><td colspan="4">Sin registros en este período</td></tr>'
              : reportData.resumenRutas
                  .map(
                    (r) =>
                      `<tr><td><strong>${escapeHtml(r.ruta)}</strong></td><td>${Number(r.viajes) || 0}</td><td>${Number(r.pasajeros) || 0}</td><td>${Number(r.incidencias) || 0}</td></tr>`
                  )
                  .join('')}
          </tbody>
        </table>

        <h2>Incidencias por Tipo</h2>
        <table>
          <thead><tr><th>Tipo</th><th>Cantidad</th></tr></thead>
          <tbody>
            ${reportData.incidenciasPorTipo.length === 0
              ? '<tr><td colspan="2">Sin incidencias registradas</td></tr>'
              : reportData.incidenciasPorTipo
                  .map((inc) => `<tr><td>${escapeHtml(inc.name)}</td><td>${Number(inc.value) || 0}</td></tr>`)
                  .join('')}
          </tbody>
        </table>
      </body>
      </html>
    `;

    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
    }, 300);
    showToast('Vista PDF lista para guardar o imprimir', 'success');
  };

  const handleExport = (formato: 'PDF' | 'Excel') => {
    if (formato === 'Excel') {
      exportExcel();
    } else {
      exportPDF();
    }
  };

  return (
    <AdminLayout>
      <PageHeader
        title="Reportes"
        subtitle="Consulta indicadores y comportamiento de la operación desde PostgreSQL."
        extraActions={
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <select
              className="filter-select"
              value={periodo}
              onChange={e => setPeriodo(e.target.value as 'hoy' | 'semana' | 'mes')}
              style={{ padding: '9px 14px', fontSize: '0.85rem' }}
            >
              <option value="hoy">Período: Hoy</option>
              <option value="semana">Período: Esta semana</option>
              <option value="mes">Período: Este mes</option>
            </select>

            <button
              className="secondary-btn"
              onClick={() => loadData(periodo)}
              title="Recargar datos"
              disabled={loading}
              style={{ padding: '8px 12px' }}
            >
              <RefreshCw size={16} className={loading ? 'spin' : ''} />
            </button>

            <button className="primary-btn" onClick={() => handleExport('PDF')}>
              <Download size={16} /> Exportar reporte
            </button>
          </div>
        }
      />

      {/* INDICATORS OPERATIVOS */}
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-title">VIAJES REALIZADOS</span>
          <div className="stat-content">
            <div className="stat-icon"><FileText size={22} /></div>
            <div>
              <div className="stat-value">{totalViajes}</div>
              <div className="stat-subtitle">Servicios ejecutados</div>
            </div>
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-title">PASAJEROS TRANSPORTADOS</span>
          <div className="stat-content">
            <div className="stat-icon" style={{ backgroundColor: 'rgba(0, 180, 216, 0.1)', color: 'var(--secondary-cyan)' }}>
              <Users size={22} />
            </div>
            <div>
              <div className="stat-value" style={{ color: 'var(--secondary-cyan)' }}>{totalPasajeros.toLocaleString()}</div>
              <div className="stat-subtitle">Usuarios atendidos</div>
            </div>
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-title">PROMEDIO DE OCUPACIÓN</span>
          <div className="stat-content">
            <div className="stat-icon" style={{ backgroundColor: 'rgba(46, 204, 113, 0.1)', color: 'var(--success)' }}>
              <TrendingUp size={22} />
            </div>
            <div>
              <div className="stat-value" style={{ color: 'var(--success)' }}>{promOcupacion}%</div>
              <div className="stat-subtitle">Eficiencia de aforo</div>
            </div>
          </div>
        </div>

        <div className="stat-card">
          <span className="stat-title">INCIDENCIAS REGISTRADAS</span>
          <div className="stat-content">
            <div className="stat-icon" style={{ backgroundColor: 'rgba(231, 76, 60, 0.1)', color: 'var(--danger)' }}>
              <AlertTriangle size={22} />
            </div>
            <div>
              <div className="stat-value" style={{ color: 'var(--danger)' }}>{totalIncidencias}</div>
              <div className="stat-subtitle">Reportes en el período</div>
            </div>
          </div>
        </div>
      </div>

      {/* CHARTS GRID */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.3fr', gap: '20px', marginBottom: '25px' }}>
        {/* VIAJES POR DIA (LINE CHART) */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Viajes por día</h3>
              <p className="card-subtitle">Evolución del servicio en los últimos 7 días</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 260 }}>
            {reportData.viajesPorDia.length === 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                Sin viajes registrados en este período
              </div>
            ) : (
              <ResponsiveContainer>
                <LineChart data={reportData.viajesPorDia}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="dia" stroke="#888" fontSize={12} />
                  <YAxis stroke="#888" fontSize={12} allowDecimals={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="viajes" stroke="var(--primary-blue)" strokeWidth={3} dot={{ r: 5 }} activeDot={{ r: 7 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* INCIDENCIAS POR TIPO (PIE CHART) */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Incidencias por tipo</h3>
              <p className="card-subtitle">Distribución operativa de reportes</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 260 }}>
            {reportData.incidenciasPorTipo.length === 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                Sin incidencias registradas en este período
              </div>
            ) : (
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={reportData.incidenciasPorTipo} cx="50%" cy="50%" innerRadius={55} outerRadius={85} dataKey="value">
                    {reportData.incidenciasPorTipo.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend layout="horizontal" verticalAlign="bottom" align="center" wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* SECOND CHARTS ROW & TABLE */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 2fr', gap: '20px', marginBottom: '25px' }}>
        {/* NIVEL DE OCUPACION (BAR CHART) */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Nivel de Ocupación por Zona</h3>
              <p className="card-subtitle">Aforo promedio de las unidades</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 240 }}>
            {reportData.ocupacionPorRuta.length === 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                Sin datos de ocupación para el período
              </div>
            ) : (
              <ResponsiveContainer>
                <BarChart data={reportData.ocupacionPorRuta}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="ruta" stroke="#888" fontSize={12} />
                  <YAxis stroke="#888" fontSize={12} domain={[0, 'auto']} />
                  <Tooltip formatter={(val) => [`${val} pasajeros`, 'Aforo']} />
                  <Bar dataKey="ocupacion" fill="var(--secondary-cyan)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* RESUMEN DE RUTAS TABLE */}
        <div className="card" style={{ padding: 0 }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--primary-blue)' }}>Resumen de rutas</h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>Balance operativo consolidado en base de datos</p>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button className="secondary-btn" style={{ fontSize: '0.75rem', padding: '5px 10px' }} onClick={() => handleExport('PDF')}>
                PDF
              </button>
              <button className="secondary-btn" style={{ fontSize: '0.75rem', padding: '5px 10px' }} onClick={() => handleExport('Excel')}>
                Excel
              </button>
            </div>
          </div>

          <div className="trips-table-container">
            <table className="trips-table">
              <thead>
                <tr>
                  <th>Ruta</th>
                  <th>Viajes</th>
                  <th>Pasajeros</th>
                  <th>Incidencias</th>
                </tr>
              </thead>
              <tbody>
                {reportData.resumenRutas.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                      No hay registros operativos para el período seleccionado
                    </td>
                  </tr>
                ) : (
                  reportData.resumenRutas.map((r, i) => (
                    <tr key={i}>
                      <td><strong style={{ color: 'var(--primary-blue)' }}>{r.ruta}</strong></td>
                      <td>{r.viajes}</td>
                      <td>{r.pasajeros}</td>
                      <td>
                        <span className={`badge ${Number(r.incidencias) > 0 ? 'badge-warning' : 'badge-success'}`}>
                          {r.incidencias}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default Reportes;
