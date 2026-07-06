// src/components/MinimalHeader/MinimalHeader.tsx
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import './MinimalHeader.css';
import { useTranslation } from 'react-i18next';

const MinimalHeader: React.FC = () => {
  const location = useLocation();
  const { t } = useTranslation();

  return (
    <nav className="minimal-header">
      <Link to="/" className="minimal-header-logo">
        {t('brand.urjaShakti')}
      </Link>
      {location.pathname === '/login' ? (
        <Link to="/signup" className="minimal-header-link">
          {t('navbar.signup')}
        </Link>
      ) : (
        <Link to="/login" className="minimal-header-link">
          {t('navbar.login')}
        </Link>
      )}
    </nav>
  );
};

export default MinimalHeader;
