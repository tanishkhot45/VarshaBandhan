// src/components/CallToAction/CallToAction.tsx
import React from 'react';
import './CallToAction.css';

const CallToAction = () => {
  return (
    <section className="cta">
      <h2>Ready to Recharge with Varsha Bandhan?</h2>
      <p>Check your site’s feasibility and generate a DPR tailored to your roof and location.</p>
      <a href="/calculator">
        <button className="cta-button">Generate My DPR</button>
      </a>
    </section>
  );
};

export default CallToAction;
