import { setTrashExpiresAction } from "@/actions/account";
import { SwitchSetting } from "@/components/shared/switch-setting";
import { TRASH_DAYS } from "@/lib/pages/trash-days";

/** Says how long things stay in the trash, and changes that. */
export const TrashSetting = ({ expires }: { expires: boolean }) => (
  <div className="mb-8 border-b pb-6">
    <SwitchSetting
      title={`Delete after ${TRASH_DAYS} days`}
      on={expires}
      whenOn={`What has been in here for ${TRASH_DAYS} days is deleted for good.`}
      whenOff="Everything stays here until you delete it for good."
      onChange={setTrashExpiresAction}
    />
  </div>
);
