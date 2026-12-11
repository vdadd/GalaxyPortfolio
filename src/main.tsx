import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// No <StrictMode>: its double-run effects break drei's <Html> labels.
createRoot(document.getElementById('root')!).render(<App />)
