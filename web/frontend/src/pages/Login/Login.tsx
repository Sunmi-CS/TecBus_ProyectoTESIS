import React, { useState, FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth, translateFirebaseError } from '../../contexts/AuthContext';
import '../../styles/login.css';

/* =========================================================
   PORTADA ANIMADA (solo diseño) — incluida en este mismo archivo
   Coordenadas basadas en el Figma (lienzo 400 x 440)
   ========================================================= */
const ROUTE =
  'M -10 120 C 50 128 105 150 134 172 S 180 215 198 232 S 240 262 268 280 S 306 290 304 312 S 276 330 290 346 S 318 358 332 362 S 380 386 420 410 S 480 450 520 480';

const PINS = [
  { x: 134, y: 172, delay: '0s' },
  { x: 268, y: 280, delay: '1.2s' },
  { x: 332, y: 362, delay: '2.4s' },
];

const PARTICLES = [
  { x: 40, y: 400, r: 1.4, d: '0s', t: '9s' },
  { x: 100, y: 300, r: 1.2, d: '2s', t: '11s' },
  { x: 250, y: 120, r: 1.6, d: '1s', t: '10s' },
  { x: 330, y: 220, r: 1.2, d: '3s', t: '12s' },
  { x: 60, y: 60, r: 1.4, d: '4s', t: '9.5s' },
  { x: 430, y: 330, r: 1.2, d: '1.5s', t: '13s' },
  { x: 380, y: 60, r: 1.2, d: '2.5s', t: '10.5s' },
  { x: 200, y: 380, r: 1.2, d: '3.5s', t: '11.5s' },
];

const COVER_CSS = `
/* --- Proporción del Figma: panel izquierdo ~60% / derecho ~40% --- */
.login-container { grid-template-columns: 60% 40%; }
.login-container .login-left { flex: 0 0 60%; width: 60%; max-width: 60%; position: relative; overflow: hidden; }
.login-container .login-right { flex: 1 1 40%; width: 40%; }

/* El isotipo ahora se dibuja dentro de la portada (debajo de la ruta) */
.login-left .login-left-top-logo { display: none; }
.login-left .login-left-content { position: relative; z-index: 2; }

.cover-bg {
  position: absolute; inset: 0; z-index: 0; pointer-events: none;
  background: linear-gradient(160deg, #1a2a63 0%, #17265a 55%, #121d49 100%);
}
.cover-svg { width: 100%; height: 100%; display: block; }
/* El origen de transformación solo se aplica a los elementos que se animan */
.cover-pulse, .cover-bus-halo, .cover-particle { transform-box: fill-box; transform-origin: center; }
.cover-pin { transform-box: fill-box; }

.cover-breathe { animation: cover-breathe 8s ease-in-out infinite; }

/* T transparente del Figma */
.cover-isotipo { opacity: 0.4; }

/* Calles */
.cover-streets rect { fill: #23367f; opacity: 0.32; }
.cover-streets { animation: cover-drift 30s linear infinite; }

/* Ruta */
.cover-route-glow, .cover-route-base, .cover-route-flow, .cover-route-comet {
  fill: none; stroke-linecap: round; stroke-linejoin: round;
}
.cover-route-glow { stroke: #00b5e2; stroke-width: 7; opacity: 0.45; animation: cover-breathe 4s ease-in-out infinite; }
.cover-route-base { stroke: #00b5e2; stroke-width: 1.8; opacity: 0.6; }
.cover-route-flow { stroke: #bff3ff; stroke-width: 1.8; stroke-dasharray: 1 7; animation: cover-flow 1.2s linear infinite; }
.cover-route-comet { stroke-width: 3.2; stroke-dasharray: 90 910; animation: cover-comet 5s cubic-bezier(0.45, 0, 0.55, 1) infinite; }

/* Paradas */
.cover-pin-body { fill: none; stroke: #00b5e2; stroke-width: 2.6; }
.cover-pin-dot { fill: #00b5e2; }
.cover-pin { transform-origin: 50% 100%; animation: cover-bounce 3.6s ease-in-out infinite; }
.cover-pulse { fill: none; stroke: #00b5e2; stroke-width: 1.2; opacity: 0; animation: cover-pulse 3.6s ease-out infinite; }
.cover-pulse-2 { animation-delay: 0.6s !important; }

/* Bus */
.cover-bus-halo { fill: #00b5e2; opacity: 0.25; animation: cover-halo 2.2s ease-in-out infinite; }
.cover-bus-bg { fill: #00b5e2; }
.cover-bus-icon rect, .cover-bus-icon line { fill: none; stroke: #14204f; stroke-width: 1.5; stroke-linecap: round; }
.cover-bus-icon circle { fill: #14204f; }

.cover-particle { fill: #7fe6ff; opacity: 0; animation: cover-float ease-in-out infinite; }


/* ===== Formulario: aspecto profesional ===== */
.login-right .login-form-wrapper { width: 100%; max-width: 460px; }

.login-right .login-title {
  font-size: 28px; font-weight: 700; color: #1b2a5e;
  letter-spacing: -0.3px; margin: 0 0 8px; text-align: center;
}
.login-right .login-subtitle {
  font-size: 15px; line-height: 1.55; color: #6b7694;
  margin: 0 auto 30px; max-width: 380px; text-align: center;
}

.login-right .form-group { margin-bottom: 18px; }
.login-right .form-group label {
  display: block; font-size: 13px; font-weight: 600; color: #1b2a5e;
  letter-spacing: 0.2px; margin-bottom: 8px;
}
.login-right .input-wrapper { position: relative; width: 100%; }
.login-right .input-wrapper input {
  width: 100%; height: 50px; box-sizing: border-box;
  padding: 0 46px 0 16px;
  font-size: 15px; font-family: inherit; color: #1b2a5e;
  background: #f6f8fc; border: 1.5px solid #dde2ee; border-radius: 12px;
  outline: none; transition: border-color .2s, box-shadow .2s, background .2s;
}
.login-right .input-wrapper input::placeholder { color: #9aa4bd; }
.login-right .input-wrapper input:hover { border-color: #c5cde0; }
.login-right .input-wrapper input:focus {
  background: #fff; border-color: #00a6d6;
  box-shadow: 0 0 0 4px rgba(0, 181, 226, 0.15);
}
.login-right .input-icon-right {
  position: absolute; right: 8px; top: 50%; transform: translateY(-50%);
  width: 36px; height: 36px; display: flex; align-items: center; justify-content: center;
  background: transparent; border: 0; border-radius: 8px; cursor: pointer;
  color: #8792ad; transition: color .2s, background .2s;
}
.login-right .input-icon-right:hover { color: #1b2a5e; background: rgba(27, 42, 94, 0.06); }

.login-right .error-message {
  display: block; margin-top: 8px; font-size: 13px; font-weight: 500; color: #d93a4a;
}

.login-right .forgot-link {
  display: block; text-align: right; margin: 2px 0 24px;
  font-size: 13.5px; font-weight: 500; color: #0a8fc0; text-decoration: none;
  transition: color .2s;
}
.login-right .forgot-link:hover { color: #1b2a5e; text-decoration: underline; }

.login-right .btn-primary {
  width: 100%; height: 52px; border: 0; border-radius: 12px; cursor: pointer;
  font-family: inherit; font-size: 15px; font-weight: 600; letter-spacing: 0.3px; color: #fff;
  background: linear-gradient(135deg, #1b2a5e 0%, #2a3f93 100%);
  box-shadow: 0 10px 22px -10px rgba(27, 42, 94, 0.75);
  transition: transform .15s, box-shadow .2s, filter .2s;
}
.login-right .btn-primary:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.1); box-shadow: 0 14px 26px -10px rgba(27, 42, 94, 0.8); }
.login-right .btn-primary:active:not(:disabled) { transform: translateY(0); box-shadow: 0 6px 14px -8px rgba(27, 42, 94, 0.8); }
.login-right .btn-primary:focus-visible { outline: none; box-shadow: 0 0 0 4px rgba(0, 181, 226, 0.3); }
.login-right .btn-primary:disabled { opacity: 0.7; cursor: not-allowed; }

.login-right .divider {
  position: relative; display: flex; align-items: center; gap: 14px;
  height: auto; margin: 24px 0; padding: 0; background: none; border: 0;
}
.login-right .divider::before, .login-right .divider::after {
  content: ""; flex: 1; position: static; width: auto; height: 1px; margin: 0;
  background: #e3e7f0; border: 0; transform: none;
}
.login-right .divider-circle {
  position: static; flex: none; width: 6px; height: 6px; margin: 0;
  border-radius: 50%; background: #cfd6e6; border: 0;
}

.login-right .btn-google {
  width: 100%; height: 52px; display: flex; align-items: center; justify-content: center; gap: 12px;
  font-family: inherit; font-size: 15px; font-weight: 500; color: #2b3550;
  background: #fff; border: 1.5px solid #dde2ee; border-radius: 12px; cursor: pointer;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.05);
  transition: background .2s, border-color .2s, box-shadow .2s, transform .15s;
}
.login-right .btn-google:hover:not(:disabled) {
  background: #f8f9fc; border-color: #c5cde0; box-shadow: 0 4px 12px -4px rgba(16, 24, 40, 0.12);
  transform: translateY(-1px);
}
.login-right .btn-google:active:not(:disabled) { transform: translateY(0); }
.login-right .btn-google:focus-visible { outline: none; box-shadow: 0 0 0 4px rgba(0, 181, 226, 0.25); }
.login-right .btn-google:disabled { opacity: 0.75; cursor: not-allowed; }
.login-right .google-icon { width: 20px; height: 20px; flex: none; }

@keyframes cover-flow { to { stroke-dashoffset: -8; } }
@keyframes cover-comet {
  0% { stroke-dashoffset: 90; opacity: 0; }
  10% { opacity: 1; }
  90% { opacity: 1; }
  100% { stroke-dashoffset: -1000; opacity: 0; }
}
@keyframes cover-pulse {
  0% { transform: scale(0.4); opacity: 0.8; }
  70% { opacity: 0; }
  100% { transform: scale(3); opacity: 0; }
}
@keyframes cover-bounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-2.5px); } }
@keyframes cover-halo {
  0%, 100% { transform: scale(0.85); opacity: 0.35; }
  50% { transform: scale(1.25); opacity: 0.08; }
}
@keyframes cover-breathe { 0%, 100% { opacity: 0.6; } 50% { opacity: 1; } }
@keyframes cover-drift { from { transform: translate(0, 0); } to { transform: translate(90px, 70px); } }
@keyframes cover-float {
  0% { transform: translateY(0); opacity: 0; }
  25% { opacity: 0.9; }
  75% { opacity: 0.9; }
  100% { transform: translateY(-28px); opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .cover-svg, .cover-svg * { animation: none !important; }
}
`;

const LoginCover: React.FC = () => (
  <div className="cover-bg" aria-hidden="true">
    <style>{COVER_CSS}</style>
    <svg
      className="cover-svg"
      viewBox="0 0 400 440"
      preserveAspectRatio="xMinYMid meet"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id="cover-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#24398a" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#14204f" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cover-comet" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#00b5e2" stopOpacity="0" />
          <stop offset="100%" stopColor="#7fe6ff" stopOpacity="1" />
        </linearGradient>
        <filter id="cover-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
        {/* Tiñe el isotipo de azul claro conservando su transparencia */}
        <filter id="cover-tint" colorInterpolationFilters="sRGB">
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0.25  0 0 0 0 0.36  0 0 0 0 0.75  0 0 0 1 0"
          />
        </filter>
        <path id="cover-route" d={ROUTE} />
      </defs>

      <rect x="-300" y="-300" width="1400" height="1000" fill="url(#cover-glow)" className="cover-breathe" />

      {/* Calles (se mueven en bucle continuo) */}
      <g transform="rotate(-30 200 220)">
        <g className="cover-streets">
          {Array.from({ length: 18 }).map((_, i) => (
            <rect key={`h${i}`} x="-600" y={-500 + i * 70} width="1600" height="8" rx="1.5" />
          ))}
          {Array.from({ length: 16 }).map((_, i) => (
            <rect key={`v${i}`} x={-500 + i * 90} y="-600" width="7" height="1600" rx="1.5" />
          ))}
        </g>
      </g>

      {/* T gigante transparente, anclada a la izquierda como en el Figma */}
      <image
        href="/tecsup-isotipo.png"
        x="-114"
        y="32"
        width="289"
        height="360"
        preserveAspectRatio="xMidYMid meet"
        filter="url(#cover-tint)"
        className="cover-isotipo"
      />

      {/* Ruta */}
      <use href="#cover-route" className="cover-route-glow" filter="url(#cover-blur)" />
      <use href="#cover-route" className="cover-route-base" />
      <use href="#cover-route" className="cover-route-flow" />
      <path d={ROUTE} pathLength={1000} className="cover-route-comet" stroke="url(#cover-comet)" />

      {/* Paradas */}
      {PINS.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y})`}>
          <ellipse className="cover-pulse" cx="0" cy="0" rx="9" ry="3.5" style={{ animationDelay: p.delay }} />
          <ellipse className="cover-pulse cover-pulse-2" cx="0" cy="0" rx="9" ry="3.5" style={{ animationDelay: p.delay }} />
          <g transform="scale(0.55)">
            <g className="cover-pin" style={{ animationDelay: p.delay }}>
              <path d="M0,0 C-9,-12 -11,-18 -11,-23 A11 11 0 1 1 11,-23 C11,-18 9,-12 0,0Z" className="cover-pin-body" />
              <circle cx="0" cy="-23" r="4" className="cover-pin-dot" />
            </g>
          </g>
        </g>
      ))}

      {/* Bus recorriendo la ruta */}
      <g>
        <animateMotion dur="16s" repeatCount="indefinite" rotate="0" calcMode="linear">
          <mpath href="#cover-route" />
        </animateMotion>
        <circle r="22" className="cover-bus-halo" />
        <circle r="14" className="cover-bus-bg" />
        <g className="cover-bus-icon">
          <rect x="-6" y="-6.5" width="12" height="10" rx="2.6" />
          <line x1="-6" y1="-2" x2="6" y2="-2" />
          <circle cx="-3.4" cy="5.6" r="1.1" />
          <circle cx="3.4" cy="5.6" r="1.1" />
        </g>
      </g>

      {/* Partículas */}
      {PARTICLES.map((p, i) => (
        <circle
          key={i}
          cx={p.x}
          cy={p.y}
          r={p.r}
          className="cover-particle"
          style={{ animationDelay: p.d, animationDuration: p.t }}
        />
      ))}
    </svg>
  </div>
);

/* =========================================================
   LOGIN CON AUTENTICACIÓN GOOGLE & CORREO
   ========================================================= */
const Login: React.FC = () => {
  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [loadingGoogle, setLoadingGoogle] = useState<boolean>(false);
  const [loadingEmail, setLoadingEmail] = useState<boolean>(false);

  const navigate = useNavigate();
  const { signInWithGoogle, signInWithEmail, signOut } = useAuth();

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    if (!username || !password) {
      setError('Campo obligatorio');
      return;
    }

    setLoadingEmail(true);
    try {
      // Única cuenta administrador autorizada
      const ADMIN_EMAIL = 'admin@tecsup.edu.pe';
      const cleanUsername = username.trim().toLowerCase();

      // Validación de correo administrador autorizado
      if (cleanUsername !== ADMIN_EMAIL) {
        setError('Acceso restringido. Solo el administrador autorizado puede ingresar.');
        return;
      }

      await signInWithEmail(cleanUsername, password.trim());
      localStorage.setItem('tecbus_admin_session', 'true');
      localStorage.setItem('tecbus_admin_profile', JSON.stringify({
        nombre: 'Administrador Tecsup',
        correo: ADMIN_EMAIL,
        rol: 'Administrador del Sistema',
      }));
      navigate('/dashboard');
    } catch (err: any) {
      console.error('Error al iniciar sesión:', err);
      setError(translateFirebaseError(err));
    } finally {
      setLoadingEmail(false);
    }
  };

  const handleGoogleClick = async () => {
    setError('');
    setLoadingGoogle(true);

    const ADMIN_EMAIL = 'admin@tecsup.edu.pe';

    try {
      // Autenticación 100% con Google Popup
      const result = await signInWithGoogle();
      const user = result.user;

      // ── Verificar que solo el administrador autorizado pueda entrar ─────────
      if (user.email !== ADMIN_EMAIL) {
        // Cerrar sesión de Firebase para no dejar sesión abierta con cuenta incorrecta
        await signOut();
        setError(`Acceso denegado. Solo puede ingresar ${ADMIN_EMAIL}.`);
        return;
      }

      // Guardar sesión activa
      localStorage.setItem('tecbus_admin_session', 'true');

      // Guardar datos reales del perfil obtenidos desde la cuenta de Google
      const profileData = {
        nombre: user.displayName || 'Administrador Tecsup',
        correo: user.email || ADMIN_EMAIL,
        foto: user.photoURL || '',
        rol: 'Administrador del Sistema',
        uid: user.uid,
        ultimoAcceso: 'Hoy ' + new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
      };
      localStorage.setItem('tecbus_admin_profile', JSON.stringify(profileData));

      // Sincronización en segundo plano con la base de datos PostgreSQL si está corriendo
      try {
        const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';
        await fetch(`${backendUrl}/api/pg/usuarios`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            uid: user.uid,
            nombre: profileData.nombre,
            email: user.email,
            foto_url: user.photoURL,
            rol: 'admin'
          })
        });
      } catch (syncErr) {
        // No bloqueante si el backend no está disponible
        console.warn('Sincronización opcional de usuario en PostgreSQL:', syncErr);
      }

      navigate('/dashboard');
    } catch (err: any) {
      console.error('Error al iniciar sesión con Google:', err);
      setError(translateFirebaseError(err));
    } finally {
      setLoadingGoogle(false);
    }
  };

  return (
    <div className="login-container">
      {/* LEFT PANEL - isotipo real de Tecsup */}
      <div className="login-left">
        <LoginCover />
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

      {/* RIGHT PANEL */}
      <div className="login-right">
        <div className="login-form-wrapper">
          {/* Logo completo real de Tecsup */}
          <div className="logo-tecsup-wrapper">
            <img src="/tecsup-logo.png" alt="Tecsup Logo" className="tecsup-logo-img" />
          </div>

          <h2 className="login-title">Portal de Administración</h2>
          <p className="login-subtitle">Ingresa para administrar y supervisar el transporte institucional.</p>

          <form onSubmit={handleLogin} style={{ width: '100%' }}>
            <div className="form-group">
              <label>Usuario / Correo</label>
              <div className="input-wrapper">
                <input
                  id="login-username"
                  type="text"
                  placeholder="admin@tecsup.edu.pe"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={loadingEmail || loadingGoogle}
                />
              </div>
            </div>

            <div className="form-group">
              <label>Contraseña</label>
              <div className="input-wrapper">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loadingEmail || loadingGoogle}
                />
                <button
                  type="button"
                  className="input-icon-right"
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={loadingEmail || loadingGoogle}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {error && <span className="error-message">{error}</span>}
            </div>

            <Link to="/forgot-password" className="forgot-link">¿Olvidaste tu contraseña?</Link>

            <button
              type="submit"
              className="btn-primary"
              disabled={loadingEmail || loadingGoogle}
            >
              {loadingEmail ? 'Iniciando sesión...' : 'Iniciar sesión'}
            </button>
          </form>

          <div className="divider">
            <div className="divider-circle"></div>
          </div>

          <button
            type="button"
            className="btn-google"
            onClick={handleGoogleClick}
            disabled={loadingGoogle || loadingEmail}
          >
            {loadingGoogle ? (
              <span>Conectando con Google...</span>
            ) : (
              <>
                <svg className="google-icon" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                Continuar con Google
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Login;
