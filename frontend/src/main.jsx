import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import LandingSide from './pages/LandingSide.jsx'
import SokSide from './pages/SokSide.jsx'
import ProfilSide from './pages/ProfilSide.jsx'
import VerifiserSide from './pages/VerifiserSide.jsx'
import OmrådeSide from './pages/OmrådeSide.jsx'
import AdminSide from './pages/AdminSide.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingSide />} />
        <Route path="/sok" element={<SokSide />} />
        <Route path="/fysioterapeut/:slug" element={<ProfilSide />} />
        <Route path="/fysioterapeuter/:sted" element={<OmrådeSide type="sted" />} />
        <Route path="/fysioterapeuter/:sted/:spesialitet" element={<OmrådeSide type="kombinasjon" />} />
        <Route path="/fylke/:fylke" element={<OmrådeSide type="fylke" />} />
        <Route path="/spesialitet/:spesialitet" element={<OmrådeSide type="spesialitet" />} />
        <Route path="/verifiser/:token" element={<VerifiserSide />} />
        <Route path="/admin" element={<AdminSide />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
)
