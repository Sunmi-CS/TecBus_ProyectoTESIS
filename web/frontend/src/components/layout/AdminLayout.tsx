import React, { ReactNode } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';
import ToastContainer from '../common/Toast';
import '../../styles/dashboard.css';
import '../../styles/modules.css';

interface AdminLayoutProps {
  children: ReactNode;
}

const AdminLayout = ({ children }: AdminLayoutProps) => {
  return (
    <div className='admin-layout'>
      <Sidebar />
      <div className='main-content'>
        <Header />
        <div className='dashboard-container'>
          {children}
        </div>
      </div>
      <ToastContainer />
    </div>
  );
};

export default AdminLayout;
