import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import './index.css'

const legacyHash = window.location.hash;
if (legacyHash.startsWith('#/')) {
  const [legacyPath, ...legacyFragment] = legacyHash.slice(2).split('#');
  const fragment = legacyFragment.length > 0 ? `#${legacyFragment.join('#')}` : '';
  window.history.replaceState(null, '', `${import.meta.env.BASE_URL}${legacyPath}${fragment}`);
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
