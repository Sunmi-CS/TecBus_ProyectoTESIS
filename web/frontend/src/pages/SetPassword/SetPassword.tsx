import React, { useState, useEffect, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, CheckCircle2, AlertTriangle, Eye, EyeOff, Smartphone } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import '../../styles/login.css';

const SetPassword = () => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [hasValidSession, setHasValidSession] = useState<boolean | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    // 1. Revisar si la URL trajo un error de Supabase
    const hash = window.location.hash;
    if (hash.includes('error=')) {
      const params = new URLSearchParams(hash.replace('#', '?'));
      const desc = params.get('error_description') || 'El enlace de invitación o recuperación no es válido o ha expirado.';
      setError(desc.replace(/\+/g, ' '));
      setHasValidSession(false);
      return;
    }

    // 2. Verificar sesión actual o captura automática del token por Supabase
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setHasValidSession(true);
        setUserEmail(session.user.email ?? null);
      } else {
        // Suscribirse a cambios de estado en caso de que tarde unos milisegundos en procesar el hash
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
          if (session?.user) {
            setHasValidSession(true);
            setUserEmail(session.user.email ?? null);
          } else if (event === 'SIGNED_OUT') {
            setHasValidSession(false);
          }
        });

        // Timeout preventivo si no hay token en la URL
        const timer = setTimeout(() => {
          if (hasValidSession === null) {
            setHasValidSession(false);
          }
        }, 2000);

        return () => {
          subscription.unsubscribe();
          clearTimeout(timer);
        };
      }
    };

    checkSession();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!password || password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: password,
      });

      if (updateError) {
        throw updateError;
      }

      setIsSuccess(true);
    } catch (err: any) {
      console.error('Error al actualizar contraseña:', err);
      setError(err.message || 'No se pudo actualizar la contraseña. Por favor intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      {/* PANEL IZQUIERDO */}
      <div className="login-left">
        <div className="login-left-top-logo">
          <img src="/tecsup-isotipo.png" alt="Tecsup Isotipo" className="isotipo-img" />
        </div>
        <div className="login-left-content">
          <div className="brand-motto">
            <div className="brand-motto-line"></div>
            <span>Transporte institucional, simple y controlado</span>
          </div>
        </div>
      </div>

      {/* PANEL DERECHO */}
      <div className="login-right">
        <div className="login-form-wrapper">
          <div className="logo-tecsup-wrapper">
            <img src="/tecsup-logo.png" alt="Tecsup Logo" className="tecsup-logo-img" />
          </div>

          <h2 className="login-title">Activación de Cuenta de Conductor</h2>
          <p style={{ color: '#64748b', fontSize: '14px', marginBottom: '24px', textAlign: 'center' }}>
            {userEmail ? (
              <>Configurando acceso para: <strong>{userEmail}</strong></>
            ) : (
              'Define una contraseña segura para acceder a la aplicación móvil TecBus.'
            )}
          </p>

          {isSuccess ? (
            <div style={{ textAlign: 'center', padding: '16px 0' }}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                background: '#dcfce7',
                color: '#16a34a',
                marginBottom: '16px'
              }}>
                <CheckCircle2 size={36} />
              </div>
              <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', marginBottom: '8px' }}>
                ¡Contraseña creada con éxito!
              </h3>
              <p style={{ fontSize: '14px', color: '#475569', lineHeight: 1.5, marginBottom: '24px' }}>
                Tu cuenta de conductor está lista y activa en el sistema. Ahora ya puedes iniciar sesión
                en la aplicación móvil de TecBus con tu correo y tu nueva contraseña.
              </p>

              <div style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                textAlign: 'left',
                marginBottom: '24px'
              }}>
                <Smartphone size={28} color="#00a6d6" style={{ flexShrink: 0 }} />
                <span style={{ fontSize: '13px', color: '#334155' }}>
                  Abre la app <strong>TecBus Conductor</strong> en tu smartphone para comenzar tu jornada.
                </span>
              </div>

              <Link to="/login" className="btn-primary" style={{ display: 'inline-block', textAlign: 'center', textDecoration: 'none' }}>
                Ir al inicio
              </Link>
            </div>
          ) : hasValidSession === false ? (
            <div style={{ textAlign: 'center', padding: '16px 0' }}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                background: '#fee2e2',
                color: '#dc2626',
                marginBottom: '16px'
              }}>
                <AlertTriangle size={36} />
              </div>
              <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#991b1b', marginBottom: '8px' }}>
                Enlace no válido o expirado
              </h3>
              <p style={{ fontSize: '14px', color: '#64748b', lineHeight: 1.5, marginBottom: '24px' }}>
                {error || 'El enlace de invitación ha caducado o ya ha sido utilizado. Solicita al administrador de transporte que reenvíe tu invitación.'}
              </p>
              <Link to="/login" className="btn-primary" style={{ display: 'inline-block', textAlign: 'center', textDecoration: 'none' }}>
                Volver al inicio
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ width: '100%' }}>
              {error && (
                <div style={{
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#b91c1c',
                  padding: '12px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  marginBottom: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <AlertTriangle size={16} />
                  <span>{error}</span>
                </div>
              )}

              <div className="form-group">
                <label>Nueva contraseña</label>
                <div className="input-wrapper" style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Mínimo 6 caracteres"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    required
                    style={{ paddingRight: '40px' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: '#94a3b8'
                    }}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label>Confirmar contraseña</label>
                <div className="input-wrapper">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Repite tu contraseña"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={loading}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="btn-primary"
                disabled={loading}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginTop: '16px' }}
              >
                <KeyRound size={18} />
                {loading ? 'Estableciendo contraseña...' : 'Establecer Contraseña'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default SetPassword;
