import React, { ReactNode } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import Login from '../pages/Login/Login';
import ForgotPassword from '../pages/ForgotPassword/ForgotPassword';
import SetPassword from '../pages/SetPassword/SetPassword';
import Dashboard from '../pages/Dashboard/Dashboard';
import Buses from '../pages/Buses/Buses';
import Rutas from '../pages/Rutas/Rutas';
import Pasajeros from '../pages/Pasajeros/Pasajeros';
import Conductores from '../pages/Conductores/Conductores';
import Viajes from '../pages/Viajes/Viajes';
import Incidencias from '../pages/Incidencias/Incidencias';
import Reportes from '../pages/Reportes/Reportes';
import Configuracion from '../pages/Configuracion/Configuracion';
import Perfil from '../pages/Perfil/Perfil';
import ErrorBoundary from '../components/common/ErrorBoundary';

const PrivateRoute = ({ children }: { children: ReactNode }) => {
  const { user, loading } = useAuth();
  const session = localStorage.getItem('tecbus_admin_session');

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#f5f7fb' }}>
        <div style={{ width: 36, height: 36, border: '3px solid #e3e7f0', borderTopColor: '#00a6d6', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (session || user) ? <ErrorBoundary>{children}</ErrorBoundary> : <Navigate to='/login' replace />;
};

const AppRoutes = () => {
  return (
    <Routes>
      <Route path='/' element={<Navigate to='/login' replace />} />
      <Route path='/login' element={<Login />} />
      <Route path='/forgot-password' element={<ForgotPassword />} />
      <Route path='/set-password' element={<SetPassword />} />

      <Route path='/dashboard' element={<PrivateRoute><Dashboard /></PrivateRoute>} />
      <Route path='/buses' element={<PrivateRoute><Buses /></PrivateRoute>} />
      <Route path='/rutas' element={<PrivateRoute><Rutas /></PrivateRoute>} />
      <Route path='/pasajeros' element={<PrivateRoute><Pasajeros /></PrivateRoute>} />
      <Route path='/conductores' element={<PrivateRoute><Conductores /></PrivateRoute>} />
      <Route path='/viajes' element={<PrivateRoute><Viajes /></PrivateRoute>} />
      <Route path='/incidencias' element={<PrivateRoute><Incidencias /></PrivateRoute>} />
      <Route path='/reportes' element={<PrivateRoute><Reportes /></PrivateRoute>} />
      <Route path='/configuracion' element={<PrivateRoute><Configuracion /></PrivateRoute>} />
      <Route path='/perfil' element={<PrivateRoute><Perfil /></PrivateRoute>} />

      <Route path='*' element={<Navigate to='/dashboard' replace />} />
    </Routes>
  );
};

export default AppRoutes;
