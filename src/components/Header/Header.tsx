import React, { useState, useEffect } from "react"
import { Link } from "react-router-dom"
import { HashLink } from "react-router-hash-link"
import { Menu, X, User } from "react-feather"
import { auth } from "../../firebase"
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth"
import { useTranslation } from "react-i18next"
import "./Header.css"

const Header: React.FC = () => {
  const [navActive, setNavActive] = useState(false)
  const [user, setUser] = useState<FirebaseUser | null>(null)

  const { t, i18n } = useTranslation("common")

  const toggleNav = () => setNavActive(!navActive)
  const closeNav = () => setNavActive(false)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, currentUser => {
      setUser(currentUser)
    })
    return () => unsubscribe()
  }, [])

  const scrollWithOffset = (el: HTMLElement) => {
    const yOffset = -80 // Adjust for header height
    const y = el.getBoundingClientRect().top + window.pageYOffset + yOffset
    window.scrollTo({ top: y, behavior: "smooth" })
  }

  const changeLanguage = (lng: "en" | "hi") => {
    i18n.changeLanguage(lng)
    localStorage.setItem("app_lang", lng)
  }
    const handleLanguageChange = (lng: "en" | "hi") => {
    i18n.changeLanguage(lng)  // 👈 changes global language + saves to localStorage
  }

  const currentLang = i18n.language?.startsWith("hi") ? "hi" : "en"

  return (
    <header className="header">
      <nav className={`nav ${navActive ? "active" : ""}`}>
        {/* Left Section - Logo */}
        <div className="logo">
          {/* Brand name can also be translated if you want */}
          <Link to={user ? "/home" : "/"}>VarshaBandhan</Link>
        </div>

        {/* Center Section - Navigation Links */}
        <ul className="nav-links">
          <li>
            <HashLink
              smooth
              to="/#features"
              scroll={el => scrollWithOffset(el)}
              onClick={closeNav}
            >
              {t("navbar.features")}
            </HashLink>
          </li>
          <li>
            <HashLink
              smooth
              to="/#services"
              scroll={el => scrollWithOffset(el)}
              onClick={closeNav}
            >
              {t("navbar.services")}
            </HashLink>
          </li>
          <li>
            <HashLink
              smooth
              to="/#about"
              scroll={el => scrollWithOffset(el)}
              onClick={closeNav}
            >
              {t("navbar.about")}
            </HashLink>
          </li>
          {user && (
            <li>
              <Link to="/calculator" onClick={closeNav}>
                {t("navbar.calculator")}
              </Link>
            </li>
          )}
        </ul>

        {/* Right Section - Auth Buttons + Language Switcher */}
        <div className="auth-section">
          {/* Language switcher (desktop) */}
          <div className="lang-switcher">
            <button
              type="button"
              className={`lang-btn ${currentLang === "en" ? "active" : ""}`}
              onClick={() => changeLanguage("en")}
            >
              EN
            </button>
            <span className="lang-separator">|</span>
            <button
              type="button"
              className={`lang-btn ${currentLang === "hi" ? "active" : ""}`}
              onClick={() => changeLanguage("hi")}
            >
              हिंदी
            </button>
          </div>

          {user ? (
            <Link to="/dashboard" className="user-icon">
              <User size={24} />
            </Link>
          ) : (
            <div className="auth-buttons">
              <Link to="/login">
                <button className="login-btn">{t("navbar.login")}</button>
              </Link>
            </div>
          )}
        </div>

        {/* Hamburger Menu */}
        <button className="nav-toggle" onClick={toggleNav}>
          {navActive ? <X size={32} /> : <Menu size={32} />}
        </button>

        {/* Mobile Menu */}
        <ul className={`nav-mobile ${navActive ? "show" : ""}`}>
          <li>
            <HashLink
              smooth
              to="/#features"
              scroll={el => scrollWithOffset(el)}
              onClick={closeNav}
            >
              {t("navbar.features")}
            </HashLink>
          </li>
          <li>
            <HashLink
              smooth
              to="/#services"
              scroll={el => scrollWithOffset(el)}
              onClick={closeNav}
            >
              {t("navbar.services")}
            </HashLink>
          </li>
          <li>
            <HashLink
              smooth
              to="/#about"
              scroll={el => scrollWithOffset(el)}
              onClick={closeNav}
            >
              {t("navbar.about")}
            </HashLink>
          </li>
          {user ? (
            <>
              <li>
                <Link to="/calculator" onClick={closeNav}>
                  {t("navbar.calculator")}
                </Link>
              </li>
              <li>
                <Link to="/dashboard" onClick={closeNav}>
                  {t("navbar.dashboard")}
                </Link>
              </li>
            </>
          ) : (
            <>
              <li>
                <Link to="/login" onClick={closeNav}>
                  {t("navbar.login")}
                </Link>
              </li>
              <li>
                <Link to="/signup" onClick={closeNav}>
                  {t("navbar.signup")}
                </Link>
              </li>
            </>
          )}

          {/* Language switcher (mobile) */}
          <li className="nav-mobile-lang">
            <button
              type="button"
              className={`lang-btn ${currentLang === "en" ? "active" : ""}`}
              onClick={() => changeLanguage("en")}
            >
              EN
            </button>
            <span className="lang-separator">|</span>
            <button
              type="button"
              className={`lang-btn ${currentLang === "hi" ? "active" : ""}`}
              onClick={() => changeLanguage("hi")}
            >
              हिंदी
            </button>
          </li>
        </ul>
      </nav>
    </header>
  )
}

export default Header
