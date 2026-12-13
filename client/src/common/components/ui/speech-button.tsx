import { LoaderCircle, Play, Square } from "lucide-react";

type SpeechStatus = "idle" | "queued" | "loading" | "playing";

const speechLabels = {
  idle: { name: "音声を再生", text: "" },
  queued: { name: "再生待ちをキャンセル", text: "再生待ち" },
  loading: { name: "音声生成をキャンセル", text: "生成中… キャンセル" },
  playing: { name: "再生を停止", text: "停止" },
};

type SpeechButtonProps = {
  text: string;
  status: SpeechStatus;
  error: string | null;
  play: (text: string) => Promise<void>;
  stop: () => void;
};

export function SpeechButton({ text, status, error, play, stop }: SpeechButtonProps) {
  return (
    <div>
      <button
        type="button"
        disabled={status === "idle" && !text}
        aria-label={speechLabels[status].name}
        onClick={() => {
          if (status !== "idle") stop();
          else void play(text);
        }}
        className="mt-1 flex cursor-pointer items-center gap-1 rounded-full text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {status === "loading" ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
          : status === "queued" || status === "playing" ? <Square className="h-4 w-4" fill="currentColor" aria-hidden="true" />
          : <Play className="h-4 w-4" fill="currentColor" aria-hidden="true" />}
        {status !== "idle" && <span className="text-xs">{speechLabels[status].text}</span>}
      </button>
      {error && <p role="alert" className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}
