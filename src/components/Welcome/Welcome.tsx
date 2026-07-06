// src/components/Welcome/Welcome.tsx
import React from 'react';
import './Welcome.css';
import { useTranslation } from 'react-i18next';

const Welcome: React.FC = () => {
  const { t } = useTranslation();

  return (
    <section className="welcome">
      <div className="welcome-container">
        <h1>{t('welcomeSection.title')}</h1>
        <p>{t('welcomeSection.description')}</p>
        <div className="hero-image">
          <img
            src="/images/solar-panel-hero.jpg"
            alt={t('welcomeSection.heroAlt')}
          />
        </div>
      </div>
    </section>
  );
};

export default Welcome;
