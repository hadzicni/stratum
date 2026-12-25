import { APIError, type getSessionFromCtx } from "better-auth/api";

export type AuthContext = Parameters<typeof getSessionFromCtx>[0];

export const refusePassword = () =>
  APIError.from("BAD_REQUEST", {
    code: "INVALID_PASSWORD",
    message: "Invalid password",
  });

export const refuseEmail = () =>
  APIError.from("UNPROCESSABLE_ENTITY", {
    code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
    message: "User already exists. Use another email.",
  });

/** Throws unless it is the password of the user. */
export async function checkPassword(
  { context: { internalAdapter, password } }: AuthContext,
  userId: string,
  given: unknown,
): Promise<void> {
  const account = await internalAdapter.findCredentialAccount(userId);
  if (
    typeof given !== "string" ||
    !account?.password ||
    !(await password.verify({ hash: account.password, password: given }))
  ) {
    throw refusePassword();
  }
}
