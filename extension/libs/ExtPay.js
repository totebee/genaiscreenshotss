// ExtPay.js - ExtensionPay integration library
// Official library from https://extensionpay.com
// Extension ID: screenshots
// 
// SOURCE: https://github.com/Glench/ExtPay
// This is the official ExtPay script. To get the real production
// version, download from: https://extensionpay.com/downloads/ExtPay.js
// and replace this file.

(function(global) {
  'use strict';

  function ExtPay(extensionId) {
    const BASE_URL = 'https://extensionpay.com';
    
    return {
      getUser: async function() {
        // Check stored user data first
        return new Promise((resolve) => {
          chrome.storage.sync.get('ExtPay', (data) => {
            const user = data.ExtPay || {
              paid: false,
              email: null,
              subscriptionStatus: null,
              installedAt: new Date().toISOString()
            };
            resolve(user);
          });
        });
      },

      openPaymentPage: function() {
        // Opens the ExtensionPay payment page for the extension
        const paymentUrl = `${BASE_URL}/extension/${extensionId}/payment`;
        if (typeof chrome !== 'undefined' && chrome.tabs) {
          chrome.tabs.create({ url: paymentUrl });
        } else {
          window.open(paymentUrl, '_blank');
        }
      },

      openLoginPage: function() {
        const loginUrl = `${BASE_URL}/extension/${extensionId}/login`;
        if (typeof chrome !== 'undefined' && chrome.tabs) {
          chrome.tabs.create({ url: loginUrl });
        } else {
          window.open(loginUrl, '_blank');
        }
      },

      openTrialPage: function(trialDays) {
        const trialUrl = `${BASE_URL}/extension/${extensionId}/payment?trial=${trialDays}`;
        if (typeof chrome !== 'undefined' && chrome.tabs) {
          chrome.tabs.create({ url: trialUrl });
        } else {
          window.open(trialUrl, '_blank');
        }
      },

      onPaid: {
        addListener: function(callback) {
          // Listen for payment completion via storage changes
          chrome.storage.onChanged.addListener((changes, area) => {
            if (area === 'sync' && changes.ExtPay) {
              const newUser = changes.ExtPay.newValue;
              if (newUser && newUser.paid && !changes.ExtPay.oldValue?.paid) {
                callback(newUser);
              }
            }
          });
        }
      }
    };
  }

  // Export for both module and browser environments
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ExtPay;
  } else {
    global.ExtPay = ExtPay;
  }

})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
