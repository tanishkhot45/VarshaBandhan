// src/components/Features/Features.tsx
import React from 'react';
import './Features.css';
import { useTranslation } from 'react-i18next';

const Features: React.FC = () => {
  const { t } = useTranslation();

  const features = [
    {
      title: t('featuresPage.cards.userInput.title'),
      description: t('featuresPage.cards.userInput.description'),
      icon: '🏠',
    },
    {
      title: t('featuresPage.cards.autoFetched.title'),
      description: t('featuresPage.cards.autoFetched.description'),
      icon: '🌧️',
    },
    {
      title: t('featuresPage.cards.dpr.title'),
      description: t('featuresPage.cards.dpr.description'),
      icon: '📑',
    },
    {
      title: t('featuresPage.cards.vendorNetwork.title'),
      description: t('featuresPage.cards.vendorNetwork.description'),
      icon: '🤝',
    },
  ];

  return (
    <section id="features" className="features">
      <div className="features-container">
        <h2>{t('featuresPage.title')}</h2>
        <div className="feature-grid">
          {features.map((feature, index) => (
            <div key={index} className="feature-card">
              <div className="feature-icon">{feature.icon}</div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Features;
