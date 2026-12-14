import type { TFunction } from "i18next"
import { isCitizenIdEnabled } from "../../../util/constants"

/** Login error codes the backend sends, and the message (i18n key, fallback) for each. */
const AUTH_ERROR_MESSAGES: Record<string, readonly [string, string]> = {
  account_not_found: [
    "auth.accountNotFound",
    "No account found. Please sign up first.",
  ],
  account_already_exists: [
    "auth.accountAlreadyExists",
    "An account already exists. Please sign in instead.",
  ],
  citizenid_account_not_verified: [
    "auth.citizenidAccountNotVerified",
    "Your Citizen iD account must be verified to sign up or log in.",
  ],
  citizenid_auth_failed: [
    "auth.authFailed",
    "Authentication failed. Please try again.",
  ],
  citizenid_login_failed: [
    "auth.loginFailed",
    "Failed to sign in. Please try again.",
  ],
  citizenid_oauth_error: [
    "auth.oauthError",
    "An error occurred during authentication. Please try again.",
  ],
}

/**
 * The message for an `?error=<code>` on return from sign-in. Only text we
 * wrote: `error_description` is URL text (anyone can link to
 * `/login?error=x&error_description=<anything>`), so it is never shown.
 */
export function authErrorMessage(code: string, t: TFunction): string {
  const known = AUTH_ERROR_MESSAGES[code]
  const citizenId = code.startsWith("citizenid_")
  if (known && (!citizenId || isCitizenIdEnabled)) {
    return t(known[0], known[1])
  }
  if (citizenId) {
    return t(
      "auth.genericAuthError",
      "An authentication error occurred. Please try again or contact support if the problem persists.",
    )
  }
  return t("auth.genericError", "An error occurred. Please try again.")
}
