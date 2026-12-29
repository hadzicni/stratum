import { setSignUpOpenAction } from "@/actions/admin";
import { SwitchSetting } from "@/components/shared/switch-setting";

/** Opens or closes the registration for everyone. */
export const SignUpSetting = ({ open }: { open: boolean }) => (
  <SwitchSetting
    title="Open registration"
    on={open}
    whenOn="Anyone who can reach this address can create an account."
    whenOff="Only admins can create an account."
    onChange={setSignUpOpenAction}
  />
);
