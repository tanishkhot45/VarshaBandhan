import React from "react"
import "./Footer.css"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
  faFacebookF,
  faTwitter,
  faInstagram,
} from "@fortawesome/free-brands-svg-icons"
import { useTranslation } from "react-i18next"

const Footer: React.FC = () => {
  const { t } = useTranslation()

  const year = new Date().getFullYear()

  return (
    <footer className="footer" id="contact">
      <div className="footer-content">
        {/* Brand Section */}
        <div className="footer-section">
          <h3>{t("footer.brandName")}</h3>
          <p>{t("footer.tagline")}</p>
        </div>

        {/* Quick Links */}
        <div className="footer-section">
          <h3>{t("footer.quickLinks")}</h3>
          <ul>
            <li>
              <a href="/#features">{t("nav.features")}</a>
            </li>
            <li>
              <a href="/#about">{t("footer.aboutUs")}</a>
            </li>
            <li>
              <a href="/#contact">{t("footer.contact")}</a>
            </li>
          </ul>
        </div>

        {/* Social Media */}
        <div className="footer-section">
          <h3>{t("footer.connect")}</h3>
          <ul className="social-links">
            <li>
              <a
                href="https://www.facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("footer.facebook")}
              >
                <FontAwesomeIcon icon={faFacebookF} />
              </a>
            </li>
            <li>
              <a
                href="https://www.twitter.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("footer.twitter")}
              >
                <FontAwesomeIcon icon={faTwitter} />
              </a>
            </li>
            <li>
              <a
                href="https://www.instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("footer.instagram")}
              >
                <FontAwesomeIcon icon={faInstagram} />
              </a>
            </li>
          </ul>
        </div>
      </div>

      {/* Footer Bottom */}
      <div className="footer-bottom">
        <p>
          &copy; {year} {t("footer.brandName")}. {t("footer.rights")}
        </p>
      </div>
    </footer>
  )
}

export default Footer
