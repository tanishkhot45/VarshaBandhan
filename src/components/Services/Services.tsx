// src/components/Services/Services.tsx
import React from 'react';
import { Droplets, Database, FileText, Leaf } from 'lucide-react';
import { Calculator, Sun, BarChart, Users, Shield, Globe } from 'lucide-react';
import './Services.css';
import { useTranslation } from 'react-i18next';

const Services: React.FC = () => {
  const { t } = useTranslation();

  const services = [
    {
      icon: <Droplets className="icon" />,
      title: t('servicesPage.cards.feasibility.title'),
      description: t('servicesPage.cards.feasibility.description'),
    },
    {
      icon: <Database className="icon" />,
      title: t('servicesPage.cards.autoFetchCompliance.title'),
      description: t('servicesPage.cards.autoFetchCompliance.description'),
    },
    {
      icon: <FileText className="icon" />,
      title: t('servicesPage.cards.dprBoq.title'),
      description: t('servicesPage.cards.dprBoq.description'),
    },
    {
      icon: <Leaf className="icon" />,
      title: t('servicesPage.cards.environmentImpact.title'),
      description: t('servicesPage.cards.environmentImpact.description'),
    },
  ];

  return (
    <section id="services" className="-services">
      <div className="container">
        <h2 className="section-title">{t('servicesPage.title')}</h2>
        <p className="section-description">
          {t('servicesPage.subtitle')}
        </p>
        <div className="services-grid">
          {services.map((service, index) => (
            <div key={index} className="service-card">
              <div className="service-icon">{service.icon}</div>
              <h3 className="service-title">{service.title}</h3>
              <p className="service-description">{service.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Services;
