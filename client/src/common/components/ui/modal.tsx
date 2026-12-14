import { useUiMessages } from "@/common/data/uiMessages";
import { Modal, type ModalContainerProps } from "@heroui/react";
import type { ReactNode } from "react";

type AppModalProps = {
  trigger: ReactNode;
  title: string;
  children: ReactNode;
  footer?: (close: () => void) => ReactNode;
  size?: ModalContainerProps["size"];
  closeLabel?: string;
  onOpenChange?: (isOpen: boolean) => void;
};

export default function AppModal({
  trigger, title, children, footer, size = "md", closeLabel, onOpenChange,
}: AppModalProps) {
  const labels = useUiMessages();
  return (
    <Modal onOpenChange={onOpenChange}>
      {trigger}
      <Modal.Backdrop>
        <Modal.Container size={size} placement="center" scroll="inside">
          <Modal.Dialog className="rounded-button border border-button-border bg-button-surface text-button-text shadow-secondary">
            {({ close }) => (
              <>
                <Modal.CloseTrigger aria-label={closeLabel ?? labels.close} />
                <Modal.Header>
                  <Modal.Heading className="pr-8 text-lg font-bold">{title}</Modal.Heading>
                </Modal.Header>
                <Modal.Body>{children}</Modal.Body>
                {footer && <Modal.Footer className="flex-wrap">{footer(close)}</Modal.Footer>}
              </>
            )}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
