// src/components/Features/Features.tsx
import React from 'react';
import './Features.css';

const Features = () => {
  const features = [
  {
    title: 'User Input Parameters',
    description:
      'Enter site details like address, roof type, open space, and existing borewell status to assess feasibility.',
    icon: '🏠',
  },
  {
    title: 'Auto-Fetched Data',
    description:
      'Seamlessly fetch rainfall normals, aquifer type, groundwater depth, soil class, and slope from government datasets.',
    icon: '🌧️',
  },
  {
    title: 'DPR & Recommendations',
    description:
      'Get a detailed Decision Project Report with harvestable volume, structure type, BoQ, cost estimate, subsidies, and payback.',
    icon: '📑',
  },
  {
    title: 'Vendor & AMC Network',
    description:
      'Connect with trusted local vendors, budget bands, and AMC support for long-term sustainability.',
    icon: '🤝',
  },
];


  return (
    <section id="features" className="features">
      <div className="features-container">
        <h2>Our Features</h2>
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
