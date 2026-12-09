import { Spinner } from "@heroui/react";
import { useEffect, useRef, useState } from "react";
import AppButton from "@/common/components/ui/button";
import { generateChallenge, verifyTranscript, type ChallengeGenre } from "./challenges";
import {
  cancelVoiceCapture, finishVoiceCapture, getVoiceCaptureStatus, markVoicePrompt,
  startVoiceCapture, type VoiceTake,
} from "./voiceCapture";
import type { VoiceRegistrationSetup } from "./VoiceRegistrationPreparation";

const REQUIRED_READINGS = 5;
const RETRY_MESSAGE = "今回は確認できませんでした。次の文章を読み上げてください。";

type ReadingState =
  | { kind: "preparing" }
  | { kind: "recording"; id: string; text: string; ready: boolean; speechStarted: boolean }
  | { kind: "verifying"; text: string }
  | { kind: "error"; message: string };

type VoiceReadingProps = {
  setup: VoiceRegistrationSetup;
  onComplete: (takes: VoiceTake[]) => void;
  onCancel: () => void;
};

export default function VoiceReading({ setup, onComplete, onCancel }: VoiceReadingProps) {
  const [reading, setReading] = useState<ReadingState>({ kind: "preparing" });
  const [attempt, setAttempt] = useState(0);
  const [passed, setPassed] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const previousGenre = useRef<ChallengeGenre | null>(null);
  const accepted = useRef<VoiceTake[]>([]);
  const activeCapture = useRef<string | null>(null);
  const finishing = useRef(false);
  const captureId = reading.kind === "recording" ? reading.id : null;
  const { microphone, whisperModel } = setup;

  useEffect(() => {
    const id = crypto.randomUUID();
    activeCapture.current = id;

    void startVoiceCapture(id, microphone.id, whisperModel.id).then(() => {
      if (activeCapture.current !== id) return cancelVoiceCapture(id);
      const challenge = generateChallenge(previousGenre.current);
      previousGenre.current = challenge.genre;
      setReading({ kind: "recording", id, text: challenge.text, ready: false, speechStarted: false });
    }).catch((cause: unknown) => {
      if (activeCapture.current === id) setReading({ kind: "error", message: String(cause) });
    });

    return () => {
      activeCapture.current = null;
      void cancelVoiceCapture(id).catch(() => {});
    };
  }, [attempt, microphone.id, whisperModel.id]);

  useEffect(() => {
    if (!captureId) return;
    let disposed = false;
    let timer: number | undefined;
    const isActive = () => !disposed && activeCapture.current === captureId && !finishing.current;

    async function poll() {
      if (!captureId || !isActive()) return;
      const status = await getVoiceCaptureStatus(captureId);
      if (!isActive()) return;
      if (status.expired) {
        finishing.current = true;
        try {
          await cancelVoiceCapture(captureId);
        } finally {
          finishing.current = false;
        }
        if (!isActive()) return;
        setFeedback(RETRY_MESSAGE);
        setReading({ kind: "preparing" });
        setAttempt((value) => value + 1);
        return;
      }
      if (status.speechStarted) {
        setReading((current) => current.kind === "recording" && !current.speechStarted
          ? { ...current, speechStarted: true }
          : current);
      }
      timer = window.setTimeout(() => void poll().catch(handleError), 120);
    }

    function handleError(cause: unknown) {
      if (!isActive()) return;
      setReading({ kind: "error", message: String(cause) });
      if (captureId) void cancelVoiceCapture(captureId).catch(() => {});
    }

    const frame = requestAnimationFrame(() => {
      void markVoicePrompt(captureId).then(() => {
        if (!isActive()) return;
        setReading((current) => current.kind === "recording" ? { ...current, ready: true } : current);
        return poll();
      }).catch(handleError);
    });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [captureId]);

  function nextAttempt() {
    setReading({ kind: "preparing" });
    setAttempt((value) => value + 1);
  }

  async function finishReading() {
    if (reading.kind !== "recording" || !reading.ready || finishing.current) return;
    const { id, text } = reading;
    finishing.current = true;
    setReading({ kind: "verifying", text });
    setFeedback(null);
    try {
      const result = await finishVoiceCapture(id);
      if (activeCapture.current !== id) return;
      if (!result || !verifyTranscript(text, result.transcript, whisperModel.id, result.responseTimeMs)) {
        setFeedback(RETRY_MESSAGE);
        nextAttempt();
        return;
      }
      accepted.current.push({ samples: new Float32Array(result.samples), sampleRate: result.sampleRate });
      const count = accepted.current.length;
      setPassed(count);
      if (count === REQUIRED_READINGS) {
        onComplete(accepted.current);
        return;
      }
      setFeedback("合格しました。次の文章を読み上げてください。");
      nextAttempt();
    } catch (cause) {
      if (activeCapture.current === id) setReading({ kind: "error", message: String(cause) });
    } finally {
      finishing.current = false;
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">文章を読み上げる</h2>
        <p className="text-sm font-semibold tabular-nums">{REQUIRED_READINGS}文中 {passed}文 合格</p>
      </div>
      <p className="text-sm text-slate-600">
        文章が表示されたら5秒以内に読み始め、読み終えたら確認ボタンを押してください。
      </p>
      <p className="text-sm text-slate-600 wrap-anywhere">
        マイク {microphone.name} ／ 認識モデル {whisperModel.name}
      </p>
      {feedback && <p role="status" className="text-sm text-button-text">{feedback}</p>}
      {(reading.kind === "recording" || reading.kind === "verifying") && (
        <p
          aria-label="読み上げる文章"
          className="select-none rounded-button border border-button-border bg-button-muted p-5 text-xl font-bold leading-relaxed"
          onCopy={(event) => event.preventDefault()}
          onContextMenu={(event) => event.preventDefault()}
        >
          {reading.text}
        </p>
      )}
      {reading.kind === "preparing" && <p role="status" className="text-sm">録音を準備中…</p>}
      {reading.kind === "recording" && (
        <p role="status" className="text-sm">{reading.speechStarted ? "読み上げを録音中" : "録音中"}</p>
      )}
      {reading.kind === "verifying" && (
        <p role="status" className="flex items-center gap-2 text-sm">
          <Spinner aria-hidden="true" size="sm" color="current" />
          読み上げを確認中…
        </p>
      )}
      {reading.kind === "error" && <p role="alert" className="text-sm text-red-700 wrap-anywhere">{reading.message}</p>}
      <div className="flex flex-wrap gap-3">
        {reading.kind === "recording" && (
          <AppButton isDisabled={!reading.ready} onPress={() => void finishReading()}>
            読み上げを確認
          </AppButton>
        )}
        {reading.kind === "error" && <AppButton onPress={nextAttempt}>再試行</AppButton>}
        <AppButton variant="secondary" isDisabled={reading.kind === "verifying"} onPress={onCancel}>中止</AppButton>
      </div>
    </div>
  );
}
