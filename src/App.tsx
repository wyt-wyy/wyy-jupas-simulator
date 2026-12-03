import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { AppProvider } from './context/AppContext'
import { Explorer } from './pages/Explorer'
import { Guide } from './pages/Guide'
import { Landing } from './pages/Landing'
import { Marks } from './pages/Marks'
import { ProgrammeDetail } from './pages/ProgrammeDetail'
import { Shortlist } from './pages/Shortlist'
import { TeacherData } from './pages/TeacherData'

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Landing />} />
            <Route path="explorer" element={<Explorer />} />
            <Route path="programme/:id" element={<ProgrammeDetail />} />
            <Route path="marks" element={<Marks />} />
            <Route path="shortlist" element={<Shortlist />} />
            <Route path="guide" element={<Guide />} />
            <Route path="teacher" element={<TeacherData />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppProvider>
  )
}
