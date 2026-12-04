import React from 'react';
import { Bus, Map, Users, AlertTriangle } from 'lucide-react';
import { StatItem } from '../../data/dashboardData';

const icons = {
  bus: <Bus size={24} />,
  trip: <Map size={24} />,
  users: <Users size={24} />,
  alert: <AlertTriangle size={24} color="var(--danger)" />
};

const StatCard = ({ stat }: { stat: StatItem }) => {
  return (
    <div className="stat-card">
      <div className="stat-title">{stat.title}</div>
      <div className="stat-content">
        <div className="stat-icon" style={stat.type === 'alert' ? {backgroundColor: 'rgba(231, 76, 60, 0.1)', color: 'var(--danger)'} : {}}>
          {icons[stat.type]}
        </div>
        <div>
          <div className="stat-value" style={stat.type === 'alert' ? {color: 'var(--danger)'} : {}}>{stat.value}</div>
          <div className="stat-subtitle">{stat.subtitle}</div>
        </div>
      </div>
    </div>
  );
};

export default StatCard;
