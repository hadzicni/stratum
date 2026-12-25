import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";

type AuthError = { status: number; code?: string };

/** Returns the message to show for an error from the auth API. */
export function getAuthErrorMessage({ status, code }: AuthError): string {
  if (status === 429) {
    return "Too many attempts. Wait a few seconds and try again.";
  }
  switch (code) {
    // The email is the only field the browser and the server may judge differently.
    case "VALIDATION_ERROR":
    case "INVALID_EMAIL":
      return "Enter a valid email address.";
    case "INVALID_EMAIL_OR_PASSWORD":
      return "Incorrect email or password.";
    case "INVALID_PASSWORD":
      return "Your password is incorrect.";
    case "PASSWORD_TOO_SHORT":
      return `Use at least ${MIN_PASSWORD_LENGTH} characters for the password.`;
    case "PASSWORD_TOO_LONG":
      return "The password is too long.";
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "An account with this email already exists.";
    case "EMAIL_PASSWORD_SIGN_UP_DISABLED":
      return "Registration is closed. Ask an admin for an account.";
    case "LAST_ADMIN":
      return "You are the only admin, and the other accounts need one.";
    case "ACCOUNT_BLOCKED":
      return "This account is blocked. Ask an admin.";
    case "ACCOUNT_NOT_FOUND":
      return "This account cannot be changed anymore. Reload the page.";
    case "INVALID_NAME":
      return "Enter a first and last name.";
    default:
      return status === 401
        ? "Your session has ended. Sign in again."
        : "Something went wrong. Try again.";
  }
}
