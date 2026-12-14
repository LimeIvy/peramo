import { LoaderCircle, Play, Square } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useUiMessages } from "@/common/data/uiMessages";

type SpeechStatus = "idle" | "queued" | "loading" | "playing";

type SpeechButtonProps = {
  text: string;
  status: SpeechStatus;
  error: string | null;
  play: (text: string) => Promise<void>;
  stop: () => void;
};

export function SpeechButton({ text, status, error, play, stop }: SpeechButtonProps) {
  const labels = useUiMessages();
  const reduceMotion = useReducedMotion();
  const disabled = status === "idle" && !text;
  const speechLabels = {
    idle: { name: labels.play, text: "" },
    queued: { name: labels.cancelQueued, text: labels.queued },
    loading: { name: labels.cancelGeneration, text: labels.generating },
    playing: { name: labels.stopPlayback, text: labels.stop },
  };
  return (
    <div>
      <motion.span
        className="inline-flex"
        whileTap={reduceMotion || disabled ? undefined : { scale: 0.92 }}
        transition={{ type: "spring", stiffness: 500, damping: 32 }}
      >
        <button
          type="button"
          disabled={disabled}
          aria-label={speechLabels[status].name}
          onClick={() => {
            if (status !== "idle") stop();
            else void play(text);
          }}
          className="flex h-9 min-w-9 cursor-pointer items-center justify-center gap-1 rounded-full px-2 text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {status === "loading" ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
            : status === "queued" || status === "playing" ? <Square className="h-4 w-4" fill="currentColor" aria-hidden="true" />
            : <Play className="h-4 w-4" fill="currentColor" aria-hidden="true" />}
          {status !== "idle" && <span className="text-xs">{speechLabels[status].text}</span>}
        </button>
      </motion.span>
      {error && <p role="alert" className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}
