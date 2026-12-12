import { createRoot } from 'react-dom/client'
import '@fontsource/luckiest-guy/latin.css'
import '@fontsource-variable/fredoka/index.css'
import '@fontsource/m-plus-rounded-1c/latin-800.css'
import './index.css'
import App from './App.tsx'

// No <StrictMode>: its double-run effects break drei's <Html> labels.
createRoot(document.getElementById('root')!).render(<App />)
