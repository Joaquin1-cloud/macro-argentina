import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar'
import Home from './pages/Home'
// import ThematicPage from './pages/ThematicPage'  // disponible para uso futuro

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
        <Navbar />
        <Routes>
          <Route path="/" element={<Home />} />
          {/* Rutas temáticas desactivadas — código disponible para uso futuro
          <Route
            path="/agregados"
            element={
              <ThematicPage
                title="Agregados Monetarios"
                description="Base monetaria, M1, M2, M3, depósitos — promedios mensuales en millones de $"
                categoria="Agregados Monetarios"
              />
            }
          />
          <Route
            path="/tasas"
            element={
              <ThematicPage
                title="Tasas de Interés"
                description="Principales tasas de interés internas — promedios mensuales en % nominal anual"
                categoria="Tasas de Interés"
              />
            }
          />
          <Route
            path="/reservas"
            element={
              <ThematicPage
                title="Reservas Internacionales y Pasivos BCRA"
                description="Reservas internacionales del BCRA y pasivos en millones de USD"
                categoria="Reservas Internacionales"
              />
            }
          />
          <Route
            path="/tipos-de-cambio"
            element={
              <ThematicPage
                title="Tipos de Cambio Históricos"
                description="Tipos de cambio nominales y multilaterales"
                categoria="Tipos de Cambio"
              />
            }
          />
          */}
        </Routes>
      </div>
    </BrowserRouter>
  )
}
