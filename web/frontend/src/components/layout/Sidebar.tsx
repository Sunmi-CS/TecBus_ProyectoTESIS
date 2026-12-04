import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Bus, Map, Users, Contact, MapPin, Settings, LogOut, AlertTriangle, FileText } from 'lucide-react';

const Sidebar = () => {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('tecbus_admin_session');
    navigate('/login');
  };

  const menuSections = [
    {
      category: 'INICIO',
      items: [
        { path: '/dashboard', icon: <LayoutDashboard size={18} />, label: 'Dashboard' }
      ]
    },
    {
      category: 'OPERACIÓN',
      items: [
        { path: '/buses', icon: <Bus size={18} />, label: 'Buses' },
        { path: '/rutas', icon: <Map size={18} />, label: 'Rutas' },
        { path: '/pasajeros', icon: <Users size={18} />, label: 'Pasajeros' },
        { path: '/conductores', icon: <Contact size={18} />, label: 'Conductores' },
        { path: '/viajes', icon: <MapPin size={18} />, label: 'Viajes' }
      ]
    },
    {
      category: 'SUPERVISIÓN',
      items: [
        { path: '/incidencias', icon: <AlertTriangle size={18} />, label: 'Incidencias' },
        { path: '/reportes', icon: <FileText size={18} />, label: 'Reportes' }
      ]
    },
    {
      category: 'SISTEMA',
      items: [
        { path: '/configuracion', icon: <Settings size={18} />, label: 'Configuración' }
      ]
    }
  ];

  return (
    <div className='sidebar'>
      <div className='sidebar-header'>
        <div className='sidebar-logo'>
          <img src='/tecsup-logo.png' alt='Tecsup Logo' style={{ width: 140, filter: 'brightness(0) invert(1)' }} />
          <span style={{ marginTop: 4, color: 'rgba(255,255,255,0.7)', fontSize: '0.65rem', letterSpacing: 1.5, textTransform: 'uppercase', fontWeight: 700 }}>TECBUS ADMIN</span>
        </div>
      </div>
      <div className='sidebar-menu'>
        {menuSections.map((section, idx) => (
          <div key={idx} style={{ marginBottom: 12 }}>
            <div style={{ padding: '6px 25px', fontSize: '0.65rem', fontWeight: 700, color: 'rgba(255,255,255,0.4)', letterSpacing: 1 }}>
              {section.category}
            </div>
            {section.items.map((item, index) => (
              <NavLink
                key={index}
                to={item.path}
                className={({ isActive }) => 'sidebar-item' + (isActive ? ' active' : '')}
              >
                {item.icon}
                {item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </div>
      <div className='sidebar-footer'>
        <button className='logout-btn' onClick={handleLogout}>
          <LogOut size={18} /> Cerrar Sesión
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
