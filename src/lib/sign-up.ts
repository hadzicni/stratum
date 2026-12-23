/** Registration is open unless DISABLE_SIGN_UP is "true". */
export function isSignUpEnabled(): boolean {
  return process.env.DISABLE_SIGN_UP !== "true";
}
