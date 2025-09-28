// src/components/TidioChatbot.tsx
import React, { useEffect } from 'react';

const TidioChatbot: React.FC = () => {
  useEffect(() => {
    // Check if the Tidio script is already present
    if (!document.getElementById('tidio-chatbot-script')) {
      const script = document.createElement('script');
      script.id = 'tidio-chatbot-script';
      script.src = '//code.tidio.co/jj4gv40mldmxtoyxmblxajt8z0fmnxfg.js';
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  return null; // This component doesn't render anything visible
};

export default TidioChatbot;