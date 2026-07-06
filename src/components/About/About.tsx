// src/components/About/About.tsx
import React from 'react';
import { motion } from 'framer-motion';
import { Droplets, Target } from 'lucide-react'; // Droplets unused but kept as in original
import './About.css';
import { Eye } from 'react-feather';
import { useTranslation } from 'react-i18next';

const About: React.FC = () => {
  const { t } = useTranslation();

  const values = [
    t('aboutSection.values.complianceFirst'),
    t('aboutSection.values.sustainability'),
    t('aboutSection.values.accessibility'),
    t('aboutSection.values.integrity'),
  ];

  return (
    <section id="about" className="about">
      <div className="container">
        <motion.h2
          className="section-title"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          {t('aboutSection.title')}
        </motion.h2>

        <motion.p
          className="section-description"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          {t('aboutSection.description')}
        </motion.p>

        <div className="about-tabs">
          <div className="about-grid">
            <motion.div
              className="about-card"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              whileHover={{
                y: -5,
                boxShadow: '0 10px 20px rgba(0, 0, 0, 0.1)',
                transition: { duration: 0.2 },
              }}
            >
              <div className="about-icon">
                <Target className="icon" />
              </div>
              <h3 className="about-title">{t('aboutSection.missionTitle')}</h3>
              <p className="about-text">
                {t('aboutSection.missionText')}
              </p>
            </motion.div>

            <motion.div
              className="about-card"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              whileHover={{
                y: -5,
                boxShadow: '0 10px 20px rgba(0, 0, 0, 0.1)',
                transition: { duration: 0.2 },
              }}
            >
              <div className="about-icon">
                <Eye className="icon" />
              </div>
              <h3 className="about-title">{t('aboutSection.visionTitle')}</h3>
              <p className="about-text">
                {t('aboutSection.visionText')}
              </p>
            </motion.div>
          </div>
        </div>

        <motion.div
          className="core-values"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          <h3 className="values-title">{t('aboutSection.valuesTitle')}</h3>
          <div className="values-grid">
            {values.map((value, index) => (
              <motion.div
                key={value}
                className="value-card"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.6 + index * 0.1 }}
              >
                {value}
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default About;
