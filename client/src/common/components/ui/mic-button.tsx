import { useUiMessages } from "@/common/data/uiMessages";
import { Spinner } from "@heroui/react";
import { AudioLines, Square } from "lucide-react";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/common/lib/utils";
import AppButton, { type AppButtonProps } from "./button";

type MicButtonProps = Omit<AppButtonProps, "children" | "onPress"> & {
  isLoading?: boolean;
  isRecording?: boolean;
  onRecordingChange?: (isRecording: boolean) => void;
};

export default function MicButton({
  isLoading = false,
  isRecording: controlledIsRecording,
  onRecordingChange,
  ...props
}: MicButtonProps) {
  const [localIsRecording, setLocalIsRecording] = useState(false);
  const isRecording = controlledIsRecording ?? localIsRecording;
  const toggleRecording = () => {
    const nextValue = !isRecording;
    if (controlledIsRecording === undefined) {
      setLocalIsRecording(nextValue);
    }
    onRecordingChange?.(nextValue);
  };

  const labels = useUiMessages();
  return (
    <AppButton
      {...props}
      isIconOnly
      isDisabled={isLoading || props.isDisabled}
      variant="primary"
      className={cn(
        "size-14 min-w-14 rounded-full p-0 shadow-conversation-action! disabled:shadow-none! [--conversation-action-edge:var(--primary-shadow)]",
        props.className,
      )}
      aria-label={isRecording ? labels.stopRecording : labels.startRecording}
      aria-pressed={isRecording}
      aria-busy={isLoading}
      onPress={isLoading ? undefined : toggleRecording}
    >
      {isLoading ? (
        <Spinner size="md" color="current" />
      ) : (
        <span className="relative inline-flex h-11 w-11 items-center justify-center">
          <AnimatePresence initial={false} mode="wait">
            {isRecording ? (
              <motion.span
                key="stop"
                className="absolute inline-flex items-center justify-center"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.1, ease: "easeOut" }}
              >
                <Square
                  aria-hidden="true"
                  size={22}
                  style={{ width: 22, height: 22 }}
                  strokeWidth={2}
                  fill="currentColor"
                />
              </motion.span>
            ) : (
              <motion.span
                key="waveform"
                className="absolute inline-flex items-center justify-center"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.1, ease: "easeOut" }}
              >
                <AudioLines
                  aria-hidden="true"
                  size={26}
                  style={{ width: 26, height: 26 }}
                  strokeWidth={2}
                />
              </motion.span>
            )}
          </AnimatePresence>
        </span>
      )}
    </AppButton>
  );
}
