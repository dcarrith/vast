import '../css/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import V3App from './V3App';

const isServerlessCapsule =
    typeof window !== 'undefined' &&
    (window.__VAST_SERVERLESS_DAPP__ === true ||
        window.location.pathname.startsWith('/dApp') ||
        window.location.protocol === 'file:');

const container = document.getElementById('root');
if (container) {
    createRoot(container).render(
        <StrictMode>
            <V3App serverlessBanner={isServerlessCapsule} />
        </StrictMode>
    );
}
