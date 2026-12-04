import React, { ReactNode } from 'react';
import { Plus } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  subtitle: string;
  buttonLabel?: string;
  buttonIcon?: ReactNode;
  onButtonClick?: () => void;
  extraActions?: ReactNode;
}

const PageHeader = ({
  title,
  subtitle,
  buttonLabel,
  buttonIcon = <Plus size={18} />,
  onButtonClick,
  extraActions
}: PageHeaderProps) => {
  return (
    <div className="page-header">
      <div className="page-header-info">
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        {extraActions}
        {buttonLabel && onButtonClick && (
          <button className="primary-btn" onClick={onButtonClick}>
            {buttonIcon}
            <span>{buttonLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default PageHeader;
