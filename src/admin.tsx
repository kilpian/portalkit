// Admin-only chunk. Loaded with import() only after /api/auth/me says is_admin,
// so these pages and their route names never ship in the main bundle.
import { Routes, Route } from 'react-router-dom'
import { NavItem } from './components/DashboardLayout'
import ContentEngine from './pages/dashboard/ContentEngine'
import Customers from './pages/dashboard/Customers'

export function AdminRoutes() {
  return (
    <Routes>
      <Route path="content" element={<ContentEngine />} />
      <Route path="customers" element={<Customers />} />
    </Routes>
  )
}

export function AdminNav({ collapsed, onClick }: { collapsed: boolean; onClick: () => void }) {
  return (
    <>
      <NavItem
        to="/dashboard/content"
        label="Content"
        collapsed={collapsed}
        onClick={onClick}
        icon={<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>}
      />
      <NavItem
        to="/dashboard/customers"
        label="Customers"
        collapsed={collapsed}
        onClick={onClick}
        icon={<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>}
      />
    </>
  )
}
