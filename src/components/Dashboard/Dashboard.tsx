import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, db } from '../../firebase';
import { doc, getDoc } from 'firebase/firestore';
import { LogOut, User } from 'react-feather';
import './Dashboard.css';
import { useTranslation } from 'react-i18next';

interface UserData {
  firstName: string;
  lastName: string;
  email: string;
}

const Dashboard: React.FC = () => {
  const [userData, setUserData] = useState<UserData | null>(null);
  const navigate = useNavigate();
  const { t } = useTranslation();

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        try {
          const userDoc = doc(db, 'users', user.uid);
          const userDataSnapshot = await getDoc(userDoc);

          if (userDataSnapshot.exists()) {
            setUserData(userDataSnapshot.data() as UserData);
          }
        } catch (error) {
          console.error('Error fetching user data:', error);
        }
      } else {
        navigate('/login'); // Redirect to login if not authenticated
      }
    });

    return () => unsubscribe();
  }, [navigate]);

  const handleLogout = async () => {
    try {
      await auth.signOut();
      navigate('/login');
    } catch (error) {
      console.error('Error logging out:', error);
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return t('dashboard.greeting.morning');
    if (hour < 18) return t('dashboard.greeting.afternoon');
    return t('dashboard.greeting.evening');
  };

  if (!userData) {
    return <p>{t('dashboard.loading')}</p>; // Show loading state while fetching data
  }

  return (
    <div className="dashboard">
      <div className="dashboard-container">
        {/* Header Section */}
        <div className="dashboard-header">
          {/* User Icon */}
          <div className="user-icon">
            <User size={24} />
          </div>

          {/* Greeting and Welcome Message */}
          <div className="user-info">
            <h1>
              {getGreeting()}, {userData.firstName}
            </h1>
            <p className="welcome-message">{t('dashboard.welcomeMessage')}</p>
          </div>

          {/* Logout Button */}
          <button className="logout-button" onClick={handleLogout}>
            <LogOut size={16} />
            {t('dashboard.logout')}
          </button>
        </div>

        {/* Main Section */}
        <div className="dashboard-main">
          <div className="profile-section">
            <h2>{t('dashboard.userDetailsTitle')}</h2>
            <div className="profile-details">
              <p>
                <strong>{t('dashboard.fullNameLabel')}</strong> {userData.firstName}{' '}
                {userData.lastName}
              </p>
              <p>
                <strong>{t('dashboard.emailLabel')}</strong> {userData.email}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
