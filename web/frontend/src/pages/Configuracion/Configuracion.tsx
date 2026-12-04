import React, { useState, useEffect } from 'react';
import AdminLayout from '../../components/layout/AdminLayout';
import PageHeader from '../../components/common/PageHeader';
import { showToast } from '../../components/common/Toast';
import { User, Lock, Bell, Sliders, Shield, Save, Edit3 } from 'lucide-react';

interface AdminConfig {
  nombre: string;
  correo: string;
  telefono: string;
  rol: string;
}

const DEFAULT_ADMIN: AdminConfig = {
  nombre: 'Administrador TecBus',
  correo: 'admin@tecbus.com',
  telefono: '999 999 999',
  rol: 'Administrador del Sistema'
};

const Configuracion = () => {
  const [activeTab, setActiveTab] = useState<'perfil' | 'seguridad' | 'operacion' | 'notificaciones' | 'sistema'>('perfil');
  const [profile, setProfile] = useState<AdminConfig>(() => {
    const saved = localStorage.getItem('tecbus_admin_profile');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return DEFAULT_ADMIN;
      }
    }
    return DEFAULT_ADMIN;
  });

  // Edit form state
  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [infoForm, setInfoForm] = useState({
    nombre: profile.nombre,
    correo: profile.correo,
    telefono: profile.telefono
  });

  // Password state
  const [passwords, setPasswords] = useState({
    current: '',
    newPass: '',
    confirmPass: ''
  });

  // Notification toggles
  const [notifications, setNotifications] = useState(() => {
    const saved = localStorage.getItem('tecbus_notifications');
    if (saved) {
      try { return JSON.parse(saved); } catch { /* ignore */ }
    }
    return {
      incidencias: true,
      retrasos: true,
      cambiosRuta: false,
      problemasBuses: true
    };
  });

  // Operation parameters state
  const [opParams, setOpParams] = useState(() => {
    const saved = localStorage.getItem('tecbus_op_params');
    if (saved) {
      try { return JSON.parse(saved); } catch { /* ignore */ }
    }
    return {
      aforoMaximo: 100,
      alertaCapacidad: 85,
      tiempoTolerancia: 10
    };
  });

  const handleInfoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = { ...profile, ...infoForm };
    setProfile(updated);
    localStorage.setItem('tecbus_admin_profile', JSON.stringify(updated));
    setIsEditingInfo(false);
    showToast('Información personal actualizada con éxito', 'success');
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwords.newPass !== passwords.confirmPass) {
      showToast('Las contraseñas no coinciden', 'error');
      return;
    }
    if (passwords.newPass.length < 6) {
      showToast('La nueva contraseña debe tener al menos 6 caracteres', 'error');
      return;
    }
    showToast('Contraseña actualizada correctamente', 'success');
    setPasswords({ current: '', newPass: '', confirmPass: '' });
  };

  const handleSaveOpParams = () => {
    localStorage.setItem('tecbus_op_params', JSON.stringify(opParams));
    showToast('Parámetros de operación guardados correctamente', 'success');
  };

  const handleSaveNotifications = () => {
    localStorage.setItem('tecbus_notifications', JSON.stringify(notifications));
    showToast('Preferencias de notificaciones guardadas', 'success');
  };

  return (
    <AdminLayout>
      <PageHeader
        title="Configuración"
        subtitle="Administra las preferencias y parámetros de TecBus."
      />

      {/* INTERNAL NAVIGATION TABS */}
      <div className="tab-navigation">
        <button className={`tab-item ${activeTab === 'perfil' ? 'active' : ''}`} onClick={() => setActiveTab('perfil')}>
          <User size={16} style={{ display: 'inline', marginRight: '6px' }} /> Información Personal
        </button>
        <button className={`tab-item ${activeTab === 'seguridad' ? 'active' : ''}`} onClick={() => setActiveTab('seguridad')}>
          <Lock size={16} style={{ display: 'inline', marginRight: '6px' }} /> Seguridad
        </button>
        <button className={`tab-item ${activeTab === 'operacion' ? 'active' : ''}`} onClick={() => setActiveTab('operacion')}>
          <Sliders size={16} style={{ display: 'inline', marginRight: '6px' }} /> Operación
        </button>
        <button className={`tab-item ${activeTab === 'notificaciones' ? 'active' : ''}`} onClick={() => setActiveTab('notificaciones')}>
          <Bell size={16} style={{ display: 'inline', marginRight: '6px' }} /> Notificaciones
        </button>
        <button className={`tab-item ${activeTab === 'sistema' ? 'active' : ''}`} onClick={() => setActiveTab('sistema')}>
          <Shield size={16} style={{ display: 'inline', marginRight: '6px' }} /> Sistema y Permisos
        </button>
      </div>

      {/* TAB 1: INFORMACIÓN PERSONAL */}
      {activeTab === 'perfil' && (
        <div className="card" style={{ maxWidth: '650px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px', paddingBottom: '20px', borderBottom: '1px solid var(--border-color)', marginBottom: '20px' }}>
            <div style={{ width: '70px', height: '70px', borderRadius: '50%', backgroundColor: 'var(--primary-blue)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', fontWeight: 700 }}>
              {profile.nombre.charAt(0)}
            </div>
            <div>
              <h2 style={{ fontSize: '1.2rem', color: 'var(--primary-blue)' }}>{profile.nombre}</h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{profile.rol}</p>
            </div>
          </div>

          {!isEditingInfo ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', fontSize: '0.9rem' }}>
              <div><strong>Nombre:</strong> {profile.nombre}</div>
              <div><strong>Correo electrónico:</strong> {profile.correo}</div>
              <div><strong>Teléfono:</strong> {profile.telefono}</div>
              <div><strong>Rol asignado:</strong> {profile.rol}</div>

              <div style={{ marginTop: '15px' }}>
                <button className="primary-btn" onClick={() => {
                  setInfoForm({ nombre: profile.nombre, correo: profile.correo, telefono: profile.telefono });
                  setIsEditingInfo(true);
                }}>
                  <Edit3 size={16} /> Editar información
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleInfoSubmit} className="form-grid">
              <div className="form-group full-width">
                <label>Nombre Completo</label>
                <input type="text" required value={infoForm.nombre} onChange={e => setInfoForm({ ...infoForm, nombre: e.target.value })} />
              </div>
              <div className="form-group full-width">
                <label>Correo Electrónico</label>
                <input type="email" required value={infoForm.correo} onChange={e => setInfoForm({ ...infoForm, correo: e.target.value })} />
              </div>
              <div className="form-group full-width">
                <label>Teléfono</label>
                <input type="text" required value={infoForm.telefono} onChange={e => setInfoForm({ ...infoForm, telefono: e.target.value })} />
              </div>

              <div className="form-group full-width" style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                <button type="submit" className="primary-btn">Guardar cambios</button>
                <button type="button" className="secondary-btn" onClick={() => setIsEditingInfo(false)}>Cancelar</button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 2: SEGURIDAD */}
      {activeTab === 'seguridad' && (
        <div className="card" style={{ maxWidth: '550px' }}>
          <h3 style={{ fontSize: '1.1rem', color: 'var(--primary-blue)', marginBottom: '15px' }}>Cambiar Contraseña</h3>
          <form onSubmit={handlePasswordSubmit} className="form-grid">
            <div className="form-group full-width">
              <label>Contraseña actual</label>
              <input type="password" required value={passwords.current} onChange={e => setPasswords({ ...passwords, current: e.target.value })} />
            </div>
            <div className="form-group full-width">
              <label>Nueva contraseña</label>
              <input type="password" required value={passwords.newPass} onChange={e => setPasswords({ ...passwords, newPass: e.target.value })} />
            </div>
            <div className="form-group full-width">
              <label>Confirmar contraseña</label>
              <input type="password" required value={passwords.confirmPass} onChange={e => setPasswords({ ...passwords, confirmPass: e.target.value })} />
            </div>

            <div className="form-group full-width" style={{ marginTop: '10px' }}>
              <button type="submit" className="primary-btn">
                <Save size={16} /> Actualizar contraseña
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: OPERACIÓN */}
      {activeTab === 'operacion' && (
        <div className="card" style={{ maxWidth: '650px' }}>
          <h3 style={{ fontSize: '1.1rem', color: 'var(--primary-blue)', marginBottom: '15px' }}>Parámetros Operativos de Flota</h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div className="form-group">
              <label>Aforo máximo permitido (% del bus)</label>
              <input type="number" min={50} max={100} value={opParams.aforoMaximo} onChange={e => setOpParams({ ...opParams, aforoMaximo: Number(e.target.value) })} />
            </div>

            <div className="form-group">
              <label>Umbral de alerta de sobreaforo (%)</label>
              <input type="number" min={50} max={100} value={opParams.alertaCapacidad} onChange={e => setOpParams({ ...opParams, alertaCapacidad: Number(e.target.value) })} />
            </div>

            <div className="form-group">
              <label>Tolerancia de retraso en paraderos (minutos)</label>
              <input type="number" min={1} max={60} value={opParams.tiempoTolerancia} onChange={e => setOpParams({ ...opParams, tiempoTolerancia: Number(e.target.value) })} />
            </div>

            <div>
              <button className="primary-btn" onClick={handleSaveOpParams}>
                Guardar parámetros
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: NOTIFICACIONES */}
      {activeTab === 'notificaciones' && (
        <div className="card" style={{ maxWidth: '600px' }}>
          <h3 style={{ fontSize: '1.1rem', color: 'var(--primary-blue)', marginBottom: '15px' }}>Alertas y Notificaciones</h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '12px', borderBottom: '1px solid var(--bg-light)' }}>
              <div>
                <strong style={{ fontSize: '0.9rem', color: 'var(--primary-blue)' }}>Notificar nuevas incidencias</strong>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Recibe alerta inmediata cuando un chofer reporte un evento.</p>
              </div>
              <label className="switch">
                <input type="checkbox" checked={notifications.incidencias} onChange={e => setNotifications({ ...notifications, incidencias: e.target.checked })} />
                <span className="slider" />
              </label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '12px', borderBottom: '1px solid var(--bg-light)' }}>
              <div>
                <strong style={{ fontSize: '0.9rem', color: 'var(--primary-blue)' }}>Notificar retrasos de ruta</strong>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Alerta cuando una unidad supere el tiempo estimado.</p>
              </div>
              <label className="switch">
                <input type="checkbox" checked={notifications.retrasos} onChange={e => setNotifications({ ...notifications, retrasos: e.target.checked })} />
                <span className="slider" />
              </label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '12px', borderBottom: '1px solid var(--bg-light)' }}>
              <div>
                <strong style={{ fontSize: '0.9rem', color: 'var(--primary-blue)' }}>Notificar cambios de ruta</strong>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Aviso en caso de desvíos aprobados.</p>
              </div>
              <label className="switch">
                <input type="checkbox" checked={notifications.cambiosRuta} onChange={e => setNotifications({ ...notifications, cambiosRuta: e.target.checked })} />
                <span className="slider" />
              </label>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <strong style={{ fontSize: '0.9rem', color: 'var(--primary-blue)' }}>Notificar problemas de buses</strong>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Mantenimientos preventivos o fallas mecánicas.</p>
              </div>
              <label className="switch">
                <input type="checkbox" checked={notifications.problemasBuses} onChange={e => setNotifications({ ...notifications, problemasBuses: e.target.checked })} />
                <span className="slider" />
              </label>
            </div>

            <div style={{ marginTop: '10px' }}>
              <button className="primary-btn" onClick={handleSaveNotifications}>
                Guardar preferencias
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: SISTEMA */}
      {activeTab === 'sistema' && (
        <div className="card" style={{ maxWidth: '650px' }}>
          <h3 style={{ fontSize: '1.1rem', color: 'var(--primary-blue)', marginBottom: '15px' }}>Usuarios Administradores y Registro de Actividad</h3>

          <div className="trips-table-container">
            <table className="trips-table">
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Rol</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>{profile.nombre}</strong> ({profile.correo})</td>
                  <td>{profile.rol}</td>
                  <td><span className="badge badge-success">Activo</span></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default Configuracion;
