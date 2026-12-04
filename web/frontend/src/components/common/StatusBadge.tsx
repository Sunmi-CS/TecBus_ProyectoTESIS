import React from 'react';

interface StatusBadgeProps {
  status: string;
}

const StatusBadge = ({ status }: StatusBadgeProps) => {
  let badgeClass = 'badge-gray';

  switch (status) {
    case 'En ruta':
    case 'En curso':
    case 'En servicio':
    case 'Activa':
    case 'Activo':
      badgeClass = 'badge-success';
      break;

    case 'Disponible':
    case 'Completado':
    case 'Finalizado':
    case 'Resuelto':
      badgeClass = 'badge-light-blue';
      break;

    case 'En espera':
    case 'Programada':
    case 'Programado':
    case 'En atención':
    case 'Pendiente':
    case 'Media':
      badgeClass = 'badge-warning';
      break;

    case 'Mantenimiento':
    case 'Inactivo':
    case 'Cancelado':
    case 'No disponible':
    case 'Alta':
    case 'Accidente':
    case 'Avería':
      badgeClass = 'badge-danger';
      break;

    case 'Baja':
      badgeClass = 'badge-primary';
      break;

    default:
      badgeClass = 'badge-gray';
      break;
  }

  // Inline fallback for danger badge color if badge-danger is not defined in CSS
  const isDanger = badgeClass === 'badge-danger';

  return (
    <span 
      className={`badge ${badgeClass}`} 
      style={isDanger ? { backgroundColor: 'rgba(231, 76, 60, 0.12)', color: 'var(--danger)' } : {}}
    >
      <span 
        style={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          backgroundColor: 'currentColor',
          display: 'inline-block'
        }}
      />
      {status}
    </span>
  );
};

export default StatusBadge;
