import type { ReactNode } from "react";

import { BirthDateField } from "@/components/birth-date-field";
import { ChangeEmail } from "@/components/change-email";
import { ChangePasswordForm } from "@/components/change-password-form";
import { DeleteAccount } from "@/components/delete-account";
import { Devices } from "@/components/devices";
import { SignOutButton } from "@/components/sign-out-button";
import { UserData } from "@/components/user-data";
import { UserNameField } from "@/components/user-name-field";
import { ViewSection } from "@/components/view-section";
import { getBirthDate, listDevices } from "@/db/account";
import { countExported } from "@/db/export";
import { getPictureId } from "@/db/picture";
import { describeDevice } from "@/lib/device";
import { formatDueDate } from "@/lib/due-date";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";
import { toDateString } from "@/lib/today";

/** What belongs to the user, on every device. */
export async function ProfileView(): Promise<ReactNode> {
  const { id, name, email, sessionId } = await requireUser();
  const [{ today, timeZone }, counts, devices, pictureId, birthDate] =
    await Promise.all([
      getToday(),
      countExported(id),
      listDevices(id),
      getPictureId(id),
      getBirthDate(id),
    ]);
  const listedDevices = devices.map((device) => {
    const usedOn = toDateString(device.usedAt, timeZone);
    return {
      id: device.id,
      ...describeDevice(device.userAgent),
      current: device.id === sessionId,
      usedOn,
      usedDay: usedOn === today ? "Today" : formatDueDate(usedOn, today),
    };
  });

  return (
    <>
      <header className="mb-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-5 md:mb-12">
        <UserNameField name={name} email={email} pictureId={pictureId} />
        <SignOutButton />
      </header>
      <div className="divide-y *:py-8 *:first:pt-0">
        <ViewSection
          title="Date of birth"
          description="Optional, and only shown to you."
        >
          <BirthDateField birthDate={birthDate} today={today} />
        </ViewSection>
        <ViewSection title="Email" description="What you sign in with.">
          <ChangeEmail email={email} />
        </ViewSection>
        <ViewSection
          title="Password"
          description="Changing it signs out all your other devices."
        >
          <ChangePasswordForm email={email} />
        </ViewSection>
        <ViewSection title="Devices" description="Where you are signed in.">
          <Devices
            devices={[
              ...listedDevices.filter(({ current }) => current),
              ...listedDevices.filter(({ current }) => !current),
            ]}
          />
        </ViewSection>
        <UserData {...counts} />
        <ViewSection
          title="Delete account"
          description="With everything in it, for good."
        >
          <DeleteAccount
            email={email}
            losses={`${countOf(counts.pages, "page")}, ${countOf(counts.tasks, "task")} and everything else`}
          />
        </ViewSection>
      </div>
    </>
  );
}

const countOf = (value: number, name: string) =>
  `${value} ${name}${value === 1 ? "" : "s"}`;
