import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from '../../components/layout/AdminLayout';
import PageHeader from '../../components/common/PageHeader';
import Modal from '../../components/common/Modal';
import { showToast } from '../../components/common/Toast';
import { Shield, Clock, MapPin, Laptop, Edit3, Lock, LogOut, CheckCircle2 } from 'lucide-react';

interface AdminData {
  nombre: string;
  correo: string;
  telefono: string;
  rol: string;
  fechaRegistro: string;
  ultimoAcceso: string;
  dispositivo: string;
  ubicacion: string;
  actividades: Array<{ id: string; texto: string; fecha: string }>;
}

const DEFAULT_ADMIN: AdminData = {
  nombre: 'Administrador TecBus',
  correo: 'admin@tecbus.com',
  telefono: '999 999 999',
  rol: 'Administrador del Sistema',
  fechaRegistro: '15/01/2025',
  ultimoAcceso: 'Hoy ' + new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
  dispositivo: 'Navegador Web · Windows',
  ubicacion: 'Lima, Perú',
  actividades: [
    { id: 'a1', texto: 'Supervisión de flota y rutas activas', fecha: 'Hoy' },
    { id: 'a2', texto: 'Verificación de telemetría y aforo en tiempo real', fecha: 'Hoy' },
    { id: 'a3', texto: 'Gestión y control del sistema TecBus', fecha: 'Ayer' }
  ]
};

const Perfil = () => {
  const navigate = useNavigate();
  const [admin, setAdmin] = useState<AdminData>(() => {
    const saved = localStorage.getItem('tecbus_admin_profile');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return { ...DEFAULT_ADMIN, ...parsed };
      } catch {
        return DEFAULT_ADMIN;
      }
    }
    return DEFAULT_ADMIN;
  });

  // Modals
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isChangePassOpen, setIsChangePassOpen] = useState(false);

  // Edit form
  const [editForm, setEditForm] = useState({
    nombre: admin.nombre,
    correo: admin.correo,
    telefono: admin.telefono
  });

  const [passForm, setPassForm] = useState({
    current: '',
    newPass: '',
    confirmPass: ''
  });

  const handleLogout = () => {
    localStorage.removeItem('tecbus_admin_session');
    navigate('/login');
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = { ...admin, ...editForm };
    setAdmin(updated);
    localStorage.setItem('tecbus_admin_profile', JSON.stringify({
      nombre: updated.nombre,
      correo: updated.correo,
      telefono: updated.telefono,
      rol: updated.rol
    }));
    setIsEditProfileOpen(false);
    showToast('Perfil actualizado correctamente', 'success');
  };

  const handlePassSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (passForm.newPass !== passForm.confirmPass) {
      showToast('Las contraseñas no coinciden', 'error');
      return;
    }
    if (passForm.newPass.length < 6) {
      showToast('La nueva contraseña debe tener al menos 6 caracteres', 'error');
      return;
    }
    setIsChangePassOpen(false);
    setPassForm({ current: '', newPass: '', confirmPass: '' });
    showToast('Contraseña de administrador actualizada', 'success');
  };

  return (
    <AdminLayout>
      <PageHeader
        title="Perfil del Administrador"
        subtitle="Consulta y edita tu información personal y datos de seguridad."
      />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.8fr', gap: '20px' }}>
        {/* LEFT CARD: AVATAR & PERSONAL INFO */}
        <div className="card">
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', paddingBottom: '20px', borderBottom: '1px solid var(--border-color)' }}>
            <div style={{
              width: '90px',
              height: '90px',
              borderRadius: '50%',
              backgroundColor: 'var(--primary-blue)',
              color: 'white',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '2.5rem',
              fontWeight: 'bold',
              boxShadow: '0 4px 15px rgba(24, 43, 92, 0.25)',
              marginBottom: '15px'
            }}>
              {admin.nombre.charAt(0)}
            </div>

            <h2 style={{ fontSize: '1.3rem', color: 'var(--primary-blue)' }}>{admin.nombre}</h2>
            <span className="badge badge-light-blue" style={{ marginTop: '6px' }}>{admin.rol}</span>
          </div>

          <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.85rem' }}>
            <h4 style={{ color: 'var(--primary-blue)', borderBottom: '1px solid var(--bg-light)', paddingBottom: '6px' }}>Información Personal</h4>
            <div><strong>Nombre:</strong> {admin.nombre}</div>
            <div><strong>Correo electrónico:</strong> {admin.correo}</div>
            <div><strong>Teléfono:</strong> {admin.telefono}</div>
            <div><strong>Rol:</strong> {admin.rol}</div>
            <div><strong>Fecha de registro:</strong> {admin.fechaRegistro}</div>
          </div>

          <div style={{ marginTop: '25px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button className="primary-btn" onClick={() => {
              setEditForm({ nombre: admin.nombre, correo: admin.correo, telefono: admin.telefono });
              setIsEditProfileOpen(true);
            }}>
              <Edit3 size={16} /> Editar perfil
            </button>
            <button className="secondary-btn" onClick={() => setIsChangePassOpen(true)}>
              <Lock size={16} /> Cambiar contraseña
            </button>
            <button className="danger-btn" onClick={handleLogout} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
              <LogOut size={16} /> Cerrar sesión
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: RECENT ACTIVITY & SECURITY LOG */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* ACTIVIDAD RECIENTE */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title"><Clock size={18} /> Actividad reciente</h3>
                <p className="card-subtitle">Acciones administrativas en la plataforma</p>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {admin.actividades.map((act) => (
                <div key={act.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', backgroundColor: 'var(--bg-light)', borderRadius: '6px' }}>
                  <div style={{ color: 'var(--secondary-cyan)' }}>
                    <CheckCircle2 size={18} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-main)' }}>{act.texto}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>{act.fecha}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* SEGURIDAD & SESIÓN */}
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title"><Shield size={18} /> Seguridad y Sesión Activa</h3>
                <p className="card-subtitle">Detalles de inicio de sesión y dispositivo</p>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '15px', fontSize: '0.85rem', backgroundColor: 'var(--bg-light)', padding: '15px', borderRadius: '6px' }}>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>ÚLTIMO ACCESO</span>
                <strong style={{ color: 'var(--primary-blue)' }}>{admin.ultimoAcceso}</strong>
              </div>

              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>DISPOSITIVO</span>
                <strong style={{ color: 'var(--primary-blue)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Laptop size={14} /> {admin.dispositivo}
                </strong>
              </div>

              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>UBICACIÓN</span>
                <strong style={{ color: 'var(--primary-blue)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <MapPin size={14} /> {admin.ubicacion}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* EDIT PROFILE MODAL */}
      <Modal
        isOpen={isEditProfileOpen}
        onClose={() => setIsEditProfileOpen(false)}
        title="Editar Perfil de Administrador"
        footer={
          <>
            <button className="secondary-btn" onClick={() => setIsEditProfileOpen(false)}>Cancelar</button>
            <button className="primary-btn" onClick={handleEditSubmit}>Guardar Cambios</button>
          </>
        }
      >
        <form onSubmit={handleEditSubmit} className="form-grid">
          <div className="form-group full-width">
            <label>Nombre Completo</label>
            <input type="text" required value={editForm.nombre} onChange={e => setEditForm({ ...editForm, nombre: e.target.value })} />
          </div>
          <div className="form-group full-width">
            <label>Correo Electrónico</label>
            <input type="email" required value={editForm.correo} onChange={e => setEditForm({ ...editForm, correo: e.target.value })} />
          </div>
          <div className="form-group full-width">
            <label>Teléfono de Contacto</label>
            <input type="text" required value={editForm.telefono} onChange={e => setEditForm({ ...editForm, telefono: e.target.value })} />
          </div>
        </form>
      </Modal>

      {/* CHANGE PASSWORD MODAL */}
      <Modal
        isOpen={isChangePassOpen}
        onClose={() => setIsChangePassOpen(false)}
        title="Cambiar Contraseña"
        footer={
          <>
            <button className="secondary-btn" onClick={() => setIsChangePassOpen(false)}>Cancelar</button>
            <button className="primary-btn" onClick={handlePassSubmit}>Actualizar Contraseña</button>
          </>
        }
      >
        <form onSubmit={handlePassSubmit} className="form-grid">
          <div className="form-group full-width">
            <label>Contraseña Actual</label>
            <input type="password" required value={passForm.current} onChange={e => setPassForm({ ...passForm, current: e.target.value })} />
          </div>
          <div className="form-group full-width">
            <label>Nueva Contraseña</label>
            <input type="password" required value={passForm.newPass} onChange={e => setPassForm({ ...passForm, newPass: e.target.value })} />
          </div>
          <div className="form-group full-width">
            <label>Confirmar Nueva Contraseña</label>
            <input type="password" required value={passForm.confirmPass} onChange={e => setPassForm({ ...passForm, confirmPass: e.target.value })} />
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
};

export default Perfil;
