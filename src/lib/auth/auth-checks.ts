import { APIError, type getSessionFromCtx } from "better-auth/api";

import { parseUserName } from "@/lib/account/user-name";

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

export const refuseName = () =>
  APIError.from("BAD_REQUEST", {
    code: "INVALID_NAME",
    message: "Invalid name",
  });

/** Better Auth takes a name of any length. Returns the ones that were sent, on one line. */
export function checkNames(body: Record<string, unknown>) {
  const names: Record<string, string> = {};
  for (const key of ["name", "lastName"]) {
    if (body[key] !== undefined) {
      const name = parseUserName(body[key]);
      if (!name) {
        throw refuseName();
      }
      names[key] = name;
    }
  }
  return names;
}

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
