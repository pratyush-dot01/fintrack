import { createContext, useContext, useState, useCallback } from 'react'
import { loginUser, registerUser } from '../api/auth'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('ft_user')
      return stored ? JSON.parse(stored) : null
    } catch {
      return null
    }
  })

  const login = useCallback(async (email, password) => {
    const { data } = await loginUser(email, password)
    const profile = { _id: data._id, name: data.name, email: data.email }
    localStorage.setItem('ft_token', data.token)
    localStorage.setItem('ft_user', JSON.stringify(profile))
    setUser(profile)
    return profile
  }, [])

  const register = useCallback(async (name, email, password) => {
    const { data } = await registerUser(name, email, password)
    const profile = { _id: data._id, name: data.name, email: data.email }
    localStorage.setItem('ft_token', data.token)
    localStorage.setItem('ft_user', JSON.stringify(profile))
    setUser(profile)
    return profile
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('ft_token')
    localStorage.removeItem('ft_user')
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider value={{ user, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
