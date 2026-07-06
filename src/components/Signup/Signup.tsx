// src/components/Signup/Signup.tsx
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './Signup.css';
import { auth, db } from '../../firebase';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import Notification from '../Notification/Notification';
import { useTranslation } from 'react-i18next';

const Signup: React.FC = () => {
  const { t } = useTranslation();

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
  });

  const [errors, setErrors] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
  });

  const [loading, setLoading] = useState(false);

  const [notification, setNotification] = useState<{
    message: string;
    type: 'error';
  } | null>(null);

  const navigate = useNavigate();

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target;
    setFormData({ ...formData, [id]: value });
    setErrors({ ...errors, [id]: '' });
  };

  const validateForm = () => {
    const newErrors = {
      firstName: '',
      lastName: '',
      email: '',
      password: '',
    };

    if (!formData.firstName.trim()) {
      newErrors.firstName = t('signupPage.errors.firstNameRequired');
    }
    if (!formData.lastName.trim()) {
      newErrors.lastName = t('signupPage.errors.lastNameRequired');
    }
    if (!formData.email.trim()) {
      newErrors.email = t('signupPage.errors.emailRequired');
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = t('signupPage.errors.emailInvalid');
    }
    if (!formData.password.trim()) {
      newErrors.password = t('signupPage.errors.passwordRequired');
    } else if (formData.password.length < 6) {
      newErrors.password = t('signupPage.errors.passwordMinLength');
    }

    setErrors(newErrors);
    return Object.values(newErrors).every((error) => error === '');
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validateForm()) {
      setLoading(true);
      try {
        const userCredential = await createUserWithEmailAndPassword(
          auth,
          formData.email,
          formData.password
        );

        const userDocRef = doc(db, 'users', userCredential.user.uid);
        await setDoc(userDocRef, {
          firstName: formData.firstName,
          lastName: formData.lastName,
          email: formData.email,
          createdAt: serverTimestamp(),
        });

        navigate('/login');
      } catch (error: any) {
        console.error('Error during signup:', error);
        if (error.code === 'auth/email-already-in-use') {
          setNotification({
            message: t('signupPage.notifications.emailInUse'),
            type: 'error',
          });
        } else {
          setNotification({
            message: t('signupPage.notifications.genericError'),
            type: 'error',
          });
        }
      } finally {
        setLoading(false);
      }
    }
  };

  const handleCloseNotification = () => {
    setNotification(null);
  };

  return (
    <div className="signup-page">
      {notification && (
        <Notification
          message={notification.message}
          type={notification.type}
          onClose={handleCloseNotification}
        />
      )}
      <div className="signup-container">
        <div className="signup-card">
          <h2 className="signup-title">{t('signupPage.title')}</h2>
          <p className="signup-description">
            {t('signupPage.description')}
          </p>
          <form onSubmit={handleSignup}>
            <div className="form-group">
              <label htmlFor="firstName">
                {t('signupPage.firstNameLabel')}
              </label>
              <input
                id="firstName"
                type="text"
                value={formData.firstName}
                onChange={handleInputChange}
                placeholder={t('signupPage.firstNamePlaceholder')}
              />
              {errors.firstName && (
                <p className="error-text">{errors.firstName}</p>
              )}
            </div>
            <div className="form-group">
              <label htmlFor="lastName">
                {t('signupPage.lastNameLabel')}
              </label>
              <input
                id="lastName"
                type="text"
                value={formData.lastName}
                onChange={handleInputChange}
                placeholder={t('signupPage.lastNamePlaceholder')}
              />
              {errors.lastName && (
                <p className="error-text">{errors.lastName}</p>
              )}
            </div>
            <div className="form-group">
              <label htmlFor="email">
                {t('signupPage.emailLabel')}
              </label>
              <input
                id="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder={t('signupPage.emailPlaceholder')}
              />
              {errors.email && (
                <p className="error-text">{errors.email}</p>
              )}
            </div>
            <div className="form-group">
              <label htmlFor="password">
                {t('signupPage.passwordLabel')}
              </label>
              <input
                id="password"
                type="password"
                value={formData.password}
                onChange={handleInputChange}
                placeholder={t('signupPage.passwordPlaceholder')}
              />
              {errors.password && (
                <p className="error-text">{errors.password}</p>
              )}
            </div>
            <button
              type="submit"
              className="signup-button"
              disabled={loading}
            >
              {loading
                ? t('signupPage.buttonLoading')
                : t('signupPage.button')}
            </button>
          </form>
          <p className="signup-footer">
            {t('signupPage.footerText')}{' '}
            <Link to="/login" className="signup-footer-link">
              {t('signupPage.footerLink')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Signup;
