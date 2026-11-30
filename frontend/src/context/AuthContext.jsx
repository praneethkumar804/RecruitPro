import { createContext, useContext, useEffect, useState } from 'react'
import api, { login, logout, register } from '../api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)

  useEffect(() => {
    if (!localStorage.getItem('access_token')) {
      setAuthLoading(false)
      return
    }
    api.get('/auth/me/')
      .then(({ data }) => setUser(data))
      .catch(() => {
        logout()
        setUser(null)
      })
      .finally(() => setAuthLoading(false))
  }, [])

  async function loginUser(email, password) {
    await login(email, password)
    const { data } = await api.get('/auth/me/')
    setUser(data)
    return data
  }

  async function registerUser(userData) {
    return await register(userData)
  }

  function logoutUser() {
    logout()
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        authLoading,
        loginUser,
        registerUser,
        logoutUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
