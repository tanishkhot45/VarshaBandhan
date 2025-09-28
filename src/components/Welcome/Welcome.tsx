// src/components/Welcome/Welcome.tsx
import React from 'react';
import './Welcome.css';

const Welcome: React.FC = () => {
  return (
    <section className="welcome">
      <div className="welcome-container">
        <h1>Welcome to Varsha Bandhan</h1>
        <p>One-stop platform for rooftop rainwater harvesting feasibility, auto-fetched hydro data and DPR generation.</p>
        <div className="hero-image">
          <img
            src="/images/solar-panel-hero.jpg"
            alt="Solar panels on a modern house"
          />
        </div>
      </div>
    </section>
  );
};

export default Welcome;
