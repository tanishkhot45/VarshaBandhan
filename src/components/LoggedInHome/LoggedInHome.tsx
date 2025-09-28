import React, { useEffect } from 'react';
import "./LoggedInHome.css";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

const LoggedInHome: React.FC = () => {
  // Core features — only text & emojis changed
  const features = [
    {
      icon: <span className="emoji-icon">💧</span>,
      title: "Rain Harvest Calculator",
      description: "Estimate annual harvestable volume and peak runoff for design storms—ready for sizing and compliance.",
    },
    {
      icon: <span className="emoji-icon">🪨</span>,
      title: "Aquifer & Groundwater",
      description: "Fetch principal aquifer and pre/post-monsoon groundwater depths from official sources for feasibility.",
    },
    {
      icon: <span className="emoji-icon">⛰️</span>,
      title: "Soil & Slope Intelligence",
      description: "Use soil/permeability class and DEM slope/drainage to choose the right recharge structure.",
    },
    {
      icon: <span className="emoji-icon">🧾</span>,
      title: "DPR & Vendor-Ready BoQ",
      description: "Download a detailed DPR with structure type/dimensions, filter stack, first-flush, BoQ, payback & AMC.",
    },
  ];

  // Journey steps — only text & emojis changed
  const journeySteps = [
    {
      emoji: "📍",
      title: "Locate & Capture Roof",
      description: "Enter address/PIN + geotag. Auto-detect roof area, edit downpipes/orientation, and confirm property details.",
    },
    {
      emoji: "☔",
      title: "Auto-Fetch Official Data",
      description: "Pull IMD rainfall normals, aquifer & hydrogeology, groundwater levels, soil class, and DEM slope/drainage.",
    },
    {
      emoji: "🧮",
      title: "Compute & Design",
      description: "Calculate harvestable volume and peak runoff; size first-flush, pipes, and select pit/trench/shaft/borewell recharge.",
    },
    {
      emoji: "🧾",
      title: "Get Your DPR",
      description: "Download a comprehensive report with structure dimensions, BoQ & costs, subsidy notes, payback, and AMC.",
    },
  ];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="logged-in-home">
      {/* Hero Section */}
      <section className="hero">
        <div className="container">
          <div>
            <h1 className="hero-title">
              Capture the Rain, Recharge the Ground with <span className="gradient-text">VarshaBandhan</span>
            </h1>
            <p className="hero-description">
              Plan a compliant rooftop rainwater harvesting system. We auto-fetch rainfall normals, aquifer & groundwater data,
              soil class, and DEM slope to size the right structure and BoQ fast and accurately.
            </p>
            <div className="hero-buttons">
              <Link to="/calculator" className="btn btn-primary">
                Start Assessment <ChevronRight className="btn-icon" />
              </Link>
            </div>
          </div>
          <div className="hero-image-wrapper">
            <img
              src="/images/house.jpg"
              alt="Rainwater harvesting on a rooftop"
              className="hero-image"
            />
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="features">
        <div className="container">
          <h2 className="section-title">What VarshaBandhan Checks</h2>
          <div className="features-grid">
            {features.map((feature, index) => (
              <div key={index} className="feature-card">
                {feature.icon}
                <h3 className="feature-title">{feature.title}</h3>
                <p className="feature-description">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Journey Section (4 Cards with Emojis) */}
      <section id="journey" className="journey-section">
        <div className="container">
          <h2 className="journey-title">Your RWH Journey</h2>
        <p className="journey-subtitle">
            From site capture to a vendor-ready DPR, VarshaBandhan guides you step-by-step with authoritative datasets.
          </p>
          <div className="journey-grid">
            {journeySteps.map((step, index) => (
              <div key={index} className="journey-card">
                <div className="journey-emoji">{step.emoji}</div>
                <h3 className="journey-card-title">{step.title}</h3>
                <p className="journey-card-description">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="cta">
        <div className="container">
          <h2 className="cta-title">Ready to Recharge Your Plot?</h2>
          <p className="cta-description">
            Generate a detailed DPR with structure sizing, BoQ, and payback analysis tailored to your site.
          </p>
          <Link to="/calculator" className="btn btn-primary">
            Get Your DPR <ChevronRight className="btn-icon" />
          </Link>
        </div>
      </section>
    </div>
  );
};

export default LoggedInHome;
