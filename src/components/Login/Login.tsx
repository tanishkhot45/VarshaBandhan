// src/components/Login/Login.tsx
import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import './Login.css';
import { auth, db } from '../../firebase';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import Notification from '../Notification/Notification';
import { useTranslation } from 'react-i18next';

const Login: React.FC = () => {
  const { t } = useTranslation();

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  const [errors, setErrors] = useState({
    email: '',
    password: '',
  });

  const [notification, setNotification] = useState<{
    message: string;
    type: 'error';
  } | null>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as any)?.from?.pathname || '/home';

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target;
    setFormData({ ...formData, [id]: value });
    setErrors({ ...errors, [id]: '' });
  };

  const validateForm = () => {
    const newErrors = {
      email: '',
      password: '',
    };

    if (!formData.email.trim()) {
      newErrors.email = t('loginPage.errors.emailRequired');
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = t('loginPage.errors.emailInvalid');
    }
    if (!formData.password.trim()) {
      newErrors.password = t('loginPage.errors.passwordRequired');
    }

    setErrors(newErrors);
    return Object.values(newErrors).every((error) => error === '');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validateForm()) {
      try {
        const userCredential = await signInWithEmailAndPassword(
          auth,
          formData.email,
          formData.password
        );

        const userDoc = doc(db, 'users', userCredential.user.uid);
        const userSnapshot = await getDoc(userDoc);

        if (userSnapshot.exists()) {
          const userData = userSnapshot.data();
          console.log('User Data:', userData);
        }

        navigate(from, { replace: true });
      } catch (error: any) {
        if (error.code === 'auth/user-not-found') {
          setNotification({
            message: t('loginPage.notifications.userNotFound'),
            type: 'error',
          });
        } else if (error.code === 'auth/wrong-password') {
          setNotification({
            message: t('loginPage.notifications.wrongPassword'),
            type: 'error',
          });
        } else {
          setNotification({
            message: t('loginPage.notifications.genericError'),
            type: 'error',
          });
        }
      }
    }
  };

  const handleCloseNotification = () => {
    setNotification(null);
  };

  return (
    <div className="login-page">
      {notification && (
        <Notification
          message={notification.message}
          type={notification.type}
          onClose={handleCloseNotification}
        />
      )}
      <div className="login-container">
        <div className="login-card">
          <h2 className="login-title">{t('loginPage.title')}</h2>
          <p className="login-description">
            {t('loginPage.description')}
          </p>
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label htmlFor="email">{t('loginPage.emailLabel')}</label>
              <input
                id="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder={t('loginPage.emailPlaceholder')}
              />
              {errors.email && <p className="error-text">{errors.email}</p>}
            </div>
            <div className="form-group">
              <label htmlFor="password">{t('loginPage.passwordLabel')}</label>
              <input
                id="password"
                type="password"
                value={formData.password}
                onChange={handleInputChange}
                placeholder={t('loginPage.passwordPlaceholder')}
              />
              {errors.password && (
                <p className="error-text">{errors.password}</p>
              )}
            </div>
            <button type="submit" className="login-button">
              {t('loginPage.button')}
            </button>
          </form>
          <p className="login-footer">
            {t('loginPage.footerText')}{' '}
            <Link to="/signup" className="login-footer-link">
              {t('loginPage.footerLink')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
