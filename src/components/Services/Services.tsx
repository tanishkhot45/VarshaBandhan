// src/components/Services/Services.tsx
import React from 'react';
import { Droplets, Database, FileText, Leaf } from 'lucide-react';
import { Calculator, Sun, BarChart, Users, Shield, Globe } from 'lucide-react';
import './Services.css';

const services = [
  {
    icon: <Droplets className="icon" />,
    title: 'Feasibility Calculator',
    description: 'Estimate harvestable rainwater, peak runoff, and feasibility based on your site inputs.',
  },
  {
    icon: <Database className="icon" />,
    title: 'Auto-Fetch & Compliance',
    description: 'Pull rainfall normals, aquifer details, and groundwater data from IMD/CGWB datasets for compliance.',
  },
  {
    icon: <FileText className="icon" />,
    title: 'DPR & BoQ Generation',
    description: 'Get a detailed Decision Project Report with structure design, dimensions, bill of quantities, and payback.',
  },
  {
    icon: <Leaf className="icon" />,
    title: 'Environmental Impact',
    description: 'See your recharge volume, % runoff retained, subsidy eligibility, and annual AMC for long-term sustainability.',
  },
];


const Services: React.FC = () => {
  return (
    <section id="services" className="-services">
      <div className="container">
        <h2 className="section-title">Our  Services</h2>
        <p className="section-description">
          Discover how UrjaShakti can help you harness the power of solar energy with our comprehensive suite of services.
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
