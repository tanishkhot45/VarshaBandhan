// src/components/About/About.tsx
import React from 'react';
import { motion } from 'framer-motion';
import { Droplets, Target } from 'lucide-react'; // Changed icons
import './About.css';
import { Eye } from 'react-feather';

const About: React.FC = () => {
  return (
    <section id="about" className="about">
      <div className="container">
        <motion.h2
          className="section-title"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          About VarshaBandhan
        </motion.h2>

        <motion.p
          className="section-description"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          Enabling sustainable groundwater recharge through site-specific feasibility, auto-fetched datasets, and vendor-ready DPRs.
        </motion.p>

        <div className="about-tabs">
          <div className="about-grid">
            <motion.div
              className="about-card"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              whileHover={{ y: -5, boxShadow: '0 10px 20px rgba(0, 0, 0, 0.1)', transition: { duration: 0.2 } }}
            >
              <div className="about-icon">
                <Target className="icon" />
              </div>
              <h3 className="about-title">Our Mission</h3>
              <p className="about-text">
                To make rooftop rainwater harvesting accessible, compliant and affordable reducing tanker dependence and restoring aquifers for resilient communities.
              </p>
            </motion.div>

            <motion.div
              className="about-card"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              whileHover={{ y: -5, boxShadow: '0 10px 20px rgba(0, 0, 0, 0.1)', transition: { duration: 0.2 } }}
            >
              <div className="about-icon">
                <Eye className="icon" />
              </div>
              <h3 className="about-title">Our Vision</h3>
              <p className="about-text">
                A future where every monsoon drop is captured and recharged ensuring safe groundwater levels and sustainable water for all.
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
          <h3 className="values-title">Our Values</h3>
          <div className="values-grid">
            {['Compliance-first', 'Sustainability', 'Accessibility', 'Integrity'].map((value, index) => (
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
