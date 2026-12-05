import { Route, Routes } from 'react-router'
import AppShell from './components/AppShell'
import Shell from './components/Shell'
import { GuestOnly, RequireAuth } from './lib/auth'
import AssumedList from './pages/AssumedList'
import Help from './pages/help'
import Dashboard from './pages/Dashboard'
import Landing from './pages/Landing'
import Login from './pages/Login'
import ManualSubscription from './pages/ManualSubscription'
import NotFound from './pages/NotFound'
import Payments from './pages/Payments'
import Signup from './pages/Signup'
import Subscriptions from './pages/Subscriptions'
import Privacy from './pages/Privacy'

export default function App() {
  return (
    <Routes>
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="subscriptions" element={<Subscriptions />} />
          <Route path="subscriptions/assumed" element={<AssumedList />} />
          <Route path="subscriptions/new" element={<ManualSubscription />} />
          <Route path="subscriptions/:id/edit" element={<ManualSubscription />} />
          <Route path="payments" element={<Payments />} />
          <Route path="help" element={<Help />} />
          <Route path="privacy" element={<Privacy />} />
        </Route>
      </Route>
      <Route element={<GuestOnly />}>
        <Route index element={<Landing />} />
      </Route>
      <Route element={<Shell />}>
        <Route element={<GuestOnly />}>
          <Route path="login" element={<Login />} />
          <Route path="signup" element={<Signup />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
