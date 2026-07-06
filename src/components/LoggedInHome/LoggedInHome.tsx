import React, { useEffect } from "react"
import "./LoggedInHome.css"
import { ChevronRight } from "lucide-react"
import { Link } from "react-router-dom"
import { useTranslation } from "react-i18next"

const LoggedInHome: React.FC = () => {
  const { t } = useTranslation()

  // Core features — text pulled from i18n
  const features = [
    {
      icon: <span className="emoji-icon">💧</span>,
      title: t("loggedInHome.features.rainHarvest.title"),
      description: t("loggedInHome.features.rainHarvest.description"),
    },
    {
      icon: <span className="emoji-icon">🪨</span>,
      title: t("loggedInHome.features.aquifer.title"),
      description: t("loggedInHome.features.aquifer.description"),
    },
    {
      icon: <span className="emoji-icon">⛰️</span>,
      title: t("loggedInHome.features.soilSlope.title"),
      description: t("loggedInHome.features.soilSlope.description"),
    },
    {
      icon: <span className="emoji-icon">🧾</span>,
      title: t("loggedInHome.features.dprBoq.title"),
      description: t("loggedInHome.features.dprBoq.description"),
    },
  ]

  // Types of rainwater harvesting — text pulled from i18n
  const harvestingTypes = [
    {
      emoji: "🪣",
      title: t("loggedInHome.harvestingTypes.surfaceImpoundment.title"),
      summary: t("loggedInHome.harvestingTypes.surfaceImpoundment.summary"),
      points: [
        t("loggedInHome.harvestingTypes.surfaceImpoundment.points.p1"),
        t("loggedInHome.harvestingTypes.surfaceImpoundment.points.p2"),
        t("loggedInHome.harvestingTypes.surfaceImpoundment.points.p3"),
        t("loggedInHome.harvestingTypes.surfaceImpoundment.points.p4"),
      ],
    },
    {
      emoji: "🌧️",
      title: t("loggedInHome.harvestingTypes.artificialRecharge.title"),
      summary: t("loggedInHome.harvestingTypes.artificialRecharge.summary"),
      points: [
        t("loggedInHome.harvestingTypes.artificialRecharge.points.p1"),
        t("loggedInHome.harvestingTypes.artificialRecharge.points.p2"),
        t("loggedInHome.harvestingTypes.artificialRecharge.points.p3"),
        t("loggedInHome.harvestingTypes.artificialRecharge.points.p4"),
      ],
    },
  ]

  // Journey steps — text pulled from i18n
  const journeySteps = [
    {
      emoji: "📍",
      title: t("loggedInHome.journey.locateCapture.title"),
      description: t("loggedInHome.journey.locateCapture.description"),
    },
    {
      emoji: "☔",
      title: t("loggedInHome.journey.autoFetch.title"),
      description: t("loggedInHome.journey.autoFetch.description"),
    },
    {
      emoji: "🧮",
      title: t("loggedInHome.journey.computeDesign.title"),
      description: t("loggedInHome.journey.computeDesign.description"),
    },
    {
      emoji: "🧾",
      title: t("loggedInHome.journey.getDpr.title"),
      description: t("loggedInHome.journey.getDpr.description"),
    },
  ]

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <div className="logged-in-home">
      {/* Hero Section */}
      <section className="hero">
        <div className="container">
          <div>
            <h1 className="hero-title">
              {t("loggedInHome.heroTitlePrefix")}{" "}
              <span className="gradient-text">VarshaBandhan</span>
            </h1>
            <p className="hero-description">
              {t("loggedInHome.heroDescription")}
            </p>
            <div className="hero-buttons">
              <Link to="/calculator" className="btn btn-primary">
                {t("loggedInHome.heroButton")}{" "}
                <ChevronRight className="btn-icon" />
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
          <h2 className="section-title">
            {t("loggedInHome.featuresSectionTitle")}
          </h2>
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

      {/* Types of Rainwater Harvesting */}
      <section className="harvesting-types">
        <div className="container">
          <h2 className="section-title">
            {t("loggedInHome.harvestingSectionTitle")}
          </h2>
          <p className="harvesting-subtitle">
            {t("loggedInHome.harvestingSectionSubtitle")}
          </p>

          <div className="harvesting-grid">
            {harvestingTypes.map((type, index) => (
              <div key={index} className="harvesting-card">
                <div className="harvesting-emoji">{type.emoji}</div>
                <h3 className="harvesting-title">{type.title}</h3>

                <div className="harvesting-content">
                  <p className="harvesting-summary">{type.summary}</p>
                  <ul className="harvesting-list">
                    {type.points.map((point, idx) => (
                      <li key={idx}>{point}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Journey Section */}
      <section id="journey" className="journey-section">
        <div className="container">
          <h2 className="journey-title">
            {t("loggedInHome.journeySectionTitle")}
          </h2>
          <p className="journey-subtitle">
            {t("loggedInHome.journeySectionSubtitle")}
          </p>
          <div className="journey-grid">
            {journeySteps.map((step, index) => (
              <div key={index} className="journey-card">
                <div className="journey-emoji">{step.emoji}</div>
                <h3 className="journey-card-title">{step.title}</h3>
                <p className="journey-card-description">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="cta">
        <div className="container">
          <div className="cta-banner">
            <h2 className="cta-title">{t("loggedInHome.ctaTitle")}</h2>

            <Link to="/calculator" className="btn btn-primary">
              {t("loggedInHome.ctaButton")}{" "}
              <ChevronRight className="btn-icon" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}

export default LoggedInHome
