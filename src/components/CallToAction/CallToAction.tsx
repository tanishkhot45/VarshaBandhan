// src/components/CallToAction/CallToAction.tsx
import React from 'react';
import './CallToAction.css';
import { useTranslation } from 'react-i18next';

const CallToAction: React.FC = () => {
  const { t } = useTranslation();

  return (
    <section className="cta">
      <h2>{t('callToActionSection.title')}</h2>
      <p>{t('callToActionSection.description')}</p>
      <a href="/calculator">
        <button className="cta-button">
          {t('callToActionSection.button')}
        </button>
      </a>
    </section>
  );
};

export default CallToAction;
