import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { AppProvider } from './context/AppContext'
import { auth } from './services/firebase'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Home from './pages/Home'
import PlantDetail from './pages/PlantDetail'
import Scan from './pages/Scan'
import CalendarPage from './pages/CalendarPage'
import Health from './pages/Health'
import Community from './pages/Community'
import MapPage from './pages/MapPage'
import Profile from './pages/Profile'
import Tree from './pages/Tree'
import Admin from './pages/Admin'
import AdminLogin from './pages/AdminLogin'
import ScrollToTop from './components/ScrollToTop'
import './App.css'
import Gallery from './pages/Gallery'
import PlantCatalog from './pages/PlantCatalog'
import MyGarden from './pages/MyGarden'
import AIChat from './pages/AIChat'
import Favorites from './pages/Favorites'

function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  )
}

function AppRoutes() {
  const location = useLocation()
  const { pathname } = location
  const isAdminRoute = pathname.startsWith('/admin')
  const isPublicRoute = pathname === '/profile' || pathname === '/community' || isAdminRoute
  const [authUser, setAuthUser] = useState(() => auth?.currentUser || null)
  const [authReady, setAuthReady] = useState(!auth)

  useEffect(() => {
    if (!auth) return undefined
    return onAuthStateChanged(auth, (user) => {
      setAuthUser(user)
      setAuthReady(true)
    })
  }, [])

  if (!isPublicRoute && !authReady) {
    return <main className="page-section"><div className="container empty-state" role="status">Проверяем вход…</div></main>
  }

  if (!isPublicRoute && !authUser) {
    return <Navigate to="/profile" replace state={{ from: location }} />
  }

  return <>
    <ScrollToTop />
    {!isAdminRoute && <Navbar />}
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/plants" element={<PlantCatalog />} />
      <Route path="/catalog" element={<PlantCatalog />} />
      <Route path="/plants/:id" element={<PlantDetail />} />
      <Route path="/scan" element={<Scan />} />
      <Route path="/ai-scan" element={<Scan />} />
      <Route path="/garden" element={<MyGarden />} />
      <Route path="/my-garden" element={<MyGarden />} />
      <Route path="/calendar" element={<CalendarPage />} />
      <Route path="/health" element={<Health />} />
      <Route path="/community" element={<Community />} />
      <Route path="/map" element={<MapPage />} />
      <Route path="/eco-map" element={<MapPage />} />
      <Route path="/profile" element={<Profile />} />
      <Route path="/tree" element={<Tree />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/gallery" element={<Gallery />} />
      <Route path="/ai-chat" element={<AIChat />} />
      <Route path="/favorites" element={<Favorites />} />
    </Routes>
    {!isAdminRoute && <Footer />}
  </>
}

export default App
