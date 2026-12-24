"use client";

import { useOptimistic } from "react";

import { saveBirthDateAction } from "@/app/account-actions";
import { BirthDatePicker } from "@/components/birth-date-picker";
import { useServerChange } from "@/lib/use-server-change";

/** The date of birth of the user, or none. It saves itself. */
export function BirthDateField({
  birthDate,
  today,
}: {
  birthDate: string | null;
  today: string;
}) {
  const [shown, setShown] = useOptimistic(birthDate);
  const [, change] = useServerChange();

  return (
    <div className="max-w-sm">
      <BirthDatePicker
        value={shown}
        today={today}
        onChange={(date) =>
          change(async () => {
            setShown(date);
            await saveBirthDateAction(date);
          })
        }
      />
    </div>
  );
}
