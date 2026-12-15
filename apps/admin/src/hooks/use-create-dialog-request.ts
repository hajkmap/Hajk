import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";

interface CreateDialogRequestState {
  openCreateDialog?: boolean;
}

export const CREATE_DIALOG_REQUEST_STATE: CreateDialogRequestState = {
  openCreateDialog: true,
};

export function useCreateDialogRequest(): boolean {
  const location = useLocation();
  const navigate = useNavigate();
  const requested =
    (location.state as CreateDialogRequestState | null)?.openCreateDialog ===
    true;

  useEffect(() => {
    if (requested) {
      void navigate(`${location.pathname}${location.search}`, {
        replace: true,
        state: null,
      });
    }
  }, [requested, navigate, location.pathname, location.search]);

  return requested;
}
