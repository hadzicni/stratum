import type { ReactNode } from "react";
import { KeyRoundIcon, MailIcon } from "lucide-react";

import { BirthDateField } from "@/components/account/birth-date-field";
import { ChangeEmail } from "@/components/account/change-email";
import { ChangePassword } from "@/components/account/change-password";
import { DeleteAccount } from "@/components/account/delete-account";
import { Devices } from "@/components/account/devices";
import { ProfileRow } from "@/components/account/profile-row";
import { SignOutButton } from "@/components/account/sign-out-button";
import { UserData } from "@/components/account/user-data";
import { UserNameField } from "@/components/account/user-name-field";
import { DateSync } from "@/components/shared/date-sync";
import { ViewSection } from "@/components/shared/view-section";
import { getBirthDate, listDevices } from "@/db/account/account";
import { getPictureId } from "@/db/account/picture";
import { countExported } from "@/db/files/export";
import { getUsedBytes } from "@/db/files/files";
import { describeDevice } from "@/lib/account/device";
import { requireUser } from "@/lib/auth/session";
import { formatDueDate } from "@/lib/dates/due-date";
import { getToday } from "@/lib/dates/request-date";
import { formatTime, toDateString } from "@/lib/dates/today";

/** What belongs to the user, on every device. */
export async function ProfileView(): Promise<ReactNode> {
  const { id, firstName, lastName, email, sessionId } = await requireUser();
  const [
    { today, timeZone, storedTimeZone, clock },
    counts,
    usedBytes,
    devices,
    pictureId,
    birthDate,
  ] = await Promise.all([
    getToday(),
    countExported(id),
    getUsedBytes(id),
    listDevices(id),
    getPictureId(id),
    getBirthDate(id),
  ]);
  const toDay = (instant: Date) => {
    const date = toDateString(instant, timeZone);
    return {
      date,
      name: date === today ? "Today" : formatDueDate(date, today),
    };
  };
  const listedDevices = devices.map((device) => ({
    id: device.id,
    ...describeDevice(device.userAgent),
    current: device.id === sessionId,
    used: toDay(device.usedAt),
    signedIn: {
      ...toDay(device.signedInAt),
      time: formatTime(device.signedInAt, timeZone, clock),
    },
  }));

  return (
    <>
      <DateSync today={today} timeZone={storedTimeZone} />
      <header className="mb-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-5 md:mb-12">
        <UserNameField
          firstName={firstName}
          lastName={lastName}
          email={email}
          pictureId={pictureId}
        />
        <SignOutButton />
      </header>
      <div className="divide-y *:py-8 *:first:pt-0">
        <ViewSection
          title="Date of birth"
          description="Optional, and only shown to you."
        >
          <BirthDateField birthDate={birthDate} today={today} />
        </ViewSection>
        <ViewSection
          title="Sign-in"
          description="What you need on a new device."
        >
          <ul className="-my-2">
            <ProfileRow icon={MailIcon} title="Email" detail={email}>
              <ChangeEmail email={email} />
            </ProfileRow>
            <ProfileRow
              icon={KeyRoundIcon}
              title="Password"
              detail="A new one signs out all your other devices."
            >
              <ChangePassword email={email} />
            </ProfileRow>
          </ul>
        </ViewSection>
        <ViewSection title="Devices" description="Where you are signed in.">
          <Devices
            devices={[
              ...listedDevices.filter(({ current }) => current),
              ...listedDevices.filter(({ current }) => !current),
            ]}
          />
        </ViewSection>
        <UserData {...counts} usedBytes={usedBytes} />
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
