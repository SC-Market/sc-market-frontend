import { useGetUserProfileQuery } from "../../profile/api/profileApi"
import { useSearchParams } from "react-router-dom"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { authErrorMessage } from "../util/authErrorMessage"

export interface UsePageSignUpResult {
  isAuthenticated: boolean
  isLoading: boolean
  errorMessage: string | null
  clearError: () => void
}

export function usePageSignUp(): UsePageSignUpResult {
  const profile = useGetUserProfileQuery()
  const [searchParams, setSearchParams] = useSearchParams()
  const { t } = useTranslation()
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    const error = searchParams.get("error")
    if (!error) {
      setErrorMessage(null)
      return
    }

    // Never the URL's error_description: see authErrorMessage.
    const message = authErrorMessage(error, t)

    if (message) {
      setErrorMessage(message)
      // Clear error from URL after displaying
      searchParams.delete("error")
      searchParams.delete("error_description")
      setSearchParams(searchParams, { replace: true })
    }
  }, [searchParams, setSearchParams, t])

  return {
    isAuthenticated: !!profile.data,
    isLoading: profile.isLoading,
    errorMessage,
    clearError: () => setErrorMessage(null),
  }
}
