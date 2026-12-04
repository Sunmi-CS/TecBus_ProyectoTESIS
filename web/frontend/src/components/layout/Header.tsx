import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Bell, User, LogOut, UserCheck, AlertTriangle, Clock, ChevronRight, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { postgresService, PgIncidencia } from '../../lib/postgresService';
import { supabase } from '../../lib/supabase';

const formatTimeAgo = (iso?: string) => {
  if (!iso) return 'Reciente';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Ahora mismo';
  if (mins < 60) return `Hace ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Hace ${hrs} h`;
  return `Hace ${Math.floor(hrs / 24)} d`;
};

const Header = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [showDropdown, setShowDropdown] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [notifications, setNotifications] = useState<PgIncidencia[]>([]);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    try {
      const all = await postgresService.getIncidencias();
      const active = all.filter((i) => i.estado !== 'resolved');
      setNotifications(active);
    } catch {
      // Silenciar error temporal de red
    }
  }, []);

  useEffect(() => {
    loadNotifications();

    const interval = setInterval(loadNotifications, 10000);
    const channel = supabase
      .channel('admin-incidencias-header')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'incidencias' },
        () => {
          loadNotifications();
        }
      )
      .subscribe();

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [loadNotifications]);

  const [profile, setProfile] = useState<{ nombre?: string; foto?: string }>(() => {
    try {
      const saved = localStorage.getItem('tecbus_admin_profile');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    if (user) {
      setProfile((prev) => ({
        ...prev,
        nombre: user.displayName || user.email?.split('@')[0] || prev.nombre || 'Administrador',
        foto: user.photoURL || prev.foto,
      }));
    }
  }, [user]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotifs(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    try {
      await signOut();
    } catch {
      localStorage.removeItem('tecbus_admin_session');
      localStorage.removeItem('tecbus_admin_profile');
    }
    navigate('/login');
  };

  return (
    <div className="header">
      <div className="header-actions">
        <div style={{ position: 'relative' }} ref={notifRef}>
          <button
            className="notification-btn"
            title="Notificaciones de incidencias"
            onClick={() => {
              setShowNotifs((prev) => !prev);
              setShowDropdown(false);
              loadNotifications();
            }}
          >
            <Bell size={20} />
            {notifications.length > 0 && (
              <span className="notification-badge">{notifications.length}</span>
            )}
          </button>

          {showNotifs && (
            <div
              style={{
                position: 'absolute',
                right: 0,
                top: '45px',
                width: '350px',
                maxWidth: '90vw',
                backgroundColor: '#FFFFFF',
                borderRadius: '12px',
                boxShadow: '0 10px 30px rgba(15, 23, 42, 0.16)',
                border: '1px solid var(--border-color)',
                zIndex: 1100,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  padding: '12px 16px',
                  borderBottom: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: '#F8FAFC',
                }}
              >
                <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--primary-blue)' }}>
                  Notificaciones
                </span>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    padding: '2px 8px',
                    borderRadius: '999px',
                    backgroundColor: notifications.length > 0 ? '#FEE2E2' : '#DCFCE7',
                    color: notifications.length > 0 ? '#DC2626' : '#16A34A',
                  }}
                >
                  {notifications.length > 0 ? `${notifications.length} pendientes` : 'Al día'}
                </span>
              </div>

              <div style={{ maxHeight: '320px', overflowY: 'auto' }}>
                {notifications.length === 0 ? (
                  <div style={{ padding: '28px 16px', textAlign: 'center', color: '#64748B' }}>
                    <CheckCircle2 size={28} style={{ color: '#10B981', margin: '0 auto 8px' }} />
                    <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>Sin incidencias pendientes</div>
                    <div style={{ fontSize: '0.75rem', marginTop: '2px' }}>
                      Las alertas enviadas por los conductores aparecerán aquí en tiempo real.
                    </div>
                  </div>
                ) : (
                  notifications.slice(0, 8).map((inc) => {
                    const isHigh = inc.prioridad === 'high';
                    const isMed = inc.prioridad === 'medium';
                    const prioColor = isHigh ? '#DC2626' : isMed ? '#D97706' : '#059669';
                    const prioBg = isHigh ? '#FEE2E2' : isMed ? '#FEF3C7' : '#D1FAE5';
                    return (
                      <button
                        key={inc.id}
                        type="button"
                        onClick={() => {
                          setShowNotifs(false);
                          navigate('/incidencias');
                        }}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '12px 16px',
                          borderBottom: '1px solid #F1F5F9',
                          backgroundColor: '#FFFFFF',
                          cursor: 'pointer',
                          display: 'flex',
                          gap: '10px',
                          alignItems: 'flex-start',
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#F8FAFC')}
                        onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#FFFFFF')}
                      >
                        <div
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '8px',
                            backgroundColor: prioBg,
                            color: prioColor,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            marginTop: '2px',
                          }}
                        >
                          <AlertTriangle size={16} />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                            <span style={{ fontWeight: 700, fontSize: '0.82rem', color: '#1E293B' }}>
                              {inc.tipo}
                            </span>
                            <span
                              style={{
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                color: prioColor,
                                backgroundColor: prioBg,
                                padding: '1px 6px',
                                borderRadius: '4px',
                                textTransform: 'uppercase',
                              }}
                            >
                              {isHigh ? 'Alta' : isMed ? 'Media' : 'Baja'}
                            </span>
                          </div>
                          <div
                            style={{
                              fontSize: '0.78rem',
                              color: '#475569',
                              marginTop: '3px',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {inc.descripcion}
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                              marginTop: '5px',
                              fontSize: '0.7rem',
                              color: '#94A3B8',
                            }}
                          >
                            <span>{inc.conductor_nombre || 'Conductor'}</span>
                            <span>•</span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                              <Clock size={11} /> {formatTimeAgo(inc.creado_en)}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowNotifs(false);
                  navigate('/incidencias');
                }}
                style={{
                  width: '100%',
                  padding: '10px 16px',
                  backgroundColor: '#F8FAFC',
                  borderTop: '1px solid var(--border-color)',
                  color: 'var(--primary-blue)',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <span>Ver módulo de Incidencias</span>
                <ChevronRight size={15} />
              </button>
            </div>
          )}
        </div>
        
        <div className="user-profile-container" style={{ position: 'relative' }} ref={dropdownRef}>
          <div 
            className="user-profile" 
            onClick={() => setShowDropdown(!showDropdown)} 
            style={{ cursor: 'pointer', userSelect: 'none' }}
          >
            {profile.foto ? (
              <img
                src={profile.foto}
                alt="Avatar"
                style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover' }}
              />
            ) : (
              <div className="avatar" style={{ backgroundColor: 'var(--primary-blue)', color: 'white' }}>
                <User size={18} />
              </div>
            )}
            <span className="user-name">{profile.nombre || 'Administrador'}</span>
          </div>

          {showDropdown && (
            <div 
              className="user-dropdown"
              style={{
                position: 'absolute',
                right: 0,
                top: '45px',
                width: '180px',
                backgroundColor: 'white',
                borderRadius: '8px',
                boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
                border: '1px solid var(--border-color)',
                zIndex: 1000,
                padding: '6px 0',
                display: 'flex',
                flexDirection: 'column'
              }}
            >
              <button 
                onClick={() => { setShowDropdown(false); navigate('/perfil'); }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '10px 16px',
                  fontSize: '0.85rem',
                  color: 'var(--text-main)',
                  width: '100%',
                  textAlign: 'left'
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-light)'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
              >
                <UserCheck size={16} /> Mi Perfil
              </button>
              
              <div style={{ height: '1px', backgroundColor: 'var(--border-color)', margin: '4px 0' }} />
              
              <button 
                onClick={handleLogout}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '10px 16px',
                  fontSize: '0.85rem',
                  color: 'var(--danger)',
                  width: '100%',
                  textAlign: 'left'
                }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-light)'}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
              >
                <LogOut size={16} /> Cerrar Sesión
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Header;
