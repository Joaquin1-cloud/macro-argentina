import { Link, NavLink } from 'react-router-dom'
import { Sun, Moon, Activity } from 'lucide-react'
import { useDarkMode } from '../hooks/useDarkMode'

const NAV_LINKS = [
  { to: '/', label: 'Inicio' },
]

export default function Navbar() {
  const { dark, toggle } = useDarkMode()

  return (
    <header className="sticky top-0 z-50 bg-white/90 dark:bg-gray-950/90 backdrop-blur border-b border-gray-200 dark:border-gray-800">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-6">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 font-semibold text-gray-900 dark:text-white shrink-0">
          <Activity size={20} className="text-brand-500" />
          Macro Argentina
        </Link>

        {/* Nav */}
        <nav className="hidden md:flex items-center gap-1 flex-1">
          {NAV_LINKS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-500 text-white'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Right side */}
        <div className="ml-auto flex items-center gap-3">
          <UpdateIndicator />
          <button
            onClick={toggle}
            className="p-2 rounded-md text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            aria-label="Toggle dark mode"
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </div>
    </header>
  )
}

function UpdateIndicator() {
  const now = new Date()
  const formatted = now.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
  return (
    <span className="hidden sm:flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
      <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
      Actualizado hoy {formatted}hs
    </span>
  )
}
