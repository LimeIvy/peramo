import { Spinner } from "@heroui/react";
import { useEffect, useState } from "react";
import AppButton from "@/common/components/ui/button";
import { useSpeech } from "@/common/tts/useSpeech";
import {
  deleteVoiceProfile, listVoiceProfiles, selectVoiceProfile, type VoiceProfileLibrary,
} from "@/common/tts/voiceProfiles";

const dateFormat = new Intl.DateTimeFormat("ja-JP", { dateStyle: "medium", timeStyle: "medium" });
const selectStyle = "min-h-10 min-w-24 px-3 text-sm";
const previewText = "こちらは音声プロファイルの試聴です。";

export default function VoiceProfileList({ onCreate }: { onCreate: () => void }) {
  const [library, setLibrary] = useState<VoiceProfileLibrary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const { play, stop, status, error: previewError } = useSpeech("ja-JP");

  useEffect(() => {
    let active = true;
    void listVoiceProfiles().then((result) => {
      if (active) setLibrary(result);
    }).catch((cause: unknown) => {
      if (active) setError(String(cause));
    }).finally(() => {
      if (active) setIsLoading(false);
    });
    return () => { active = false; };
  }, [reload]);

  async function changeProfiles(action: () => Promise<VoiceProfileLibrary>) {
    setIsMutating(true);
    setError(null);
    try {
      setLibrary(await action());
      setDeleteId(null);
    } catch (cause) {
      setError(String(cause));
      const current = await listVoiceProfiles().catch(() => null);
      if (current) {
        setLibrary(current);
        setDeleteId((id) => current.profiles.some((profile) => profile.id === id) ? id : null);
      }
    } finally {
      setIsMutating(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-black">音声プロファイル</h1>
        <AppButton isDisabled={isMutating} onPress={onCreate}>新しく作成</AppButton>
      </div>

      <section aria-label="保存済みの音声プロファイル" className="space-y-3">
        <h2 className="text-base font-bold">保存済みの音声プロファイル</h2>
        {error && <p role="alert" className="text-sm text-red-700 wrap-anywhere">{error}</p>}
        {isLoading && (
          <p role="status" className="flex items-center gap-2 text-sm">
            <Spinner aria-hidden="true" size="sm" color="current" />
            一覧を読み込み中…
          </p>
        )}
        {!library && !isLoading && (
          <AppButton variant="secondary" onPress={() => {
            setError(null);
            setIsLoading(true);
            setReload((value) => value + 1);
          }}>
            一覧を再取得
          </AppButton>
        )}
        {library?.profiles.length === 0 && (
          <p className="rounded-button border border-button-border bg-button-surface px-5 py-4 text-sm text-slate-600">
            保存済みの音声プロファイルはありません。
          </p>
        )}
        {library && library.profiles.length > 0 && (
          <ul className="divide-y divide-button-border overflow-hidden rounded-3xl border border-button-border bg-button-surface shadow-secondary">
            {library.profiles.map((profile) => {
              const isSelected = library.selectedId === profile.id;
              const isConfirming = deleteId === profile.id;
              const isPreview = previewId === profile.id;
              const isGenerating = isPreview && status === "loading";
              const isPlaying = isPreview && status === "playing";
              const previewAction = isGenerating ? "中止" : isPlaying ? "停止" : "試聴";
              const confirmId = `delete-profile-${profile.id}`;
              return (
                <li key={profile.id} aria-current={isSelected ? true : undefined} className="space-y-3 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-[1_1_10rem] space-y-1">
                      <h3 className="font-bold wrap-anywhere">{profile.name}</h3>
                      <time className="block text-xs text-slate-600" dateTime={new Date(profile.createdAt).toISOString()}>
                        {dateFormat.format(profile.createdAt)}
                      </time>
                    </div>
                    <div className="ml-auto flex flex-wrap gap-2">
                      <AppButton
                        variant="secondary"
                        className={selectStyle}
                        isDisabled={isMutating}
                        aria-label={isGenerating || isPlaying
                          ? `${profile.name} の試聴を${previewAction}`
                          : `${profile.name} を試聴`}
                        onPress={() => {
                          if (isGenerating || isPlaying) {
                            stop();
                            setPreviewId(null);
                          } else {
                            setPreviewId(profile.id);
                            void play(previewText, { profileId: profile.id });
                          }
                        }}
                      >
                        {previewAction}
                      </AppButton>
                      <AppButton
                        variant="secondary"
                        className={`${selectStyle}${isSelected ? " border-slate-200 bg-slate-100 disabled:opacity-100" : ""}`}
                        isDisabled={isSelected || isMutating}
                        aria-label={isSelected ? `${profile.name} は選択中` : `${profile.name} を選択`}
                        onPress={() => void changeProfiles(() => selectVoiceProfile(profile.id))}
                      >
                        {isSelected ? "選択中" : "選択"}
                      </AppButton>
                      <AppButton
                        variant="secondary"
                        className="min-h-10 px-3 text-sm shadow-none"
                        isDisabled={isMutating}
                        aria-label={`${profile.name} を削除`}
                        aria-expanded={isConfirming}
                        aria-controls={isConfirming ? confirmId : undefined}
                        onPress={() => setDeleteId(isConfirming ? null : profile.id)}
                      >
                        削除
                      </AppButton>
                    </div>
                  </div>
                  {isGenerating && (
                    <p role="status" className="flex items-center gap-2 text-sm">
                      <Spinner aria-hidden="true" size="sm" color="current" />
                      試聴音声を生成中…
                    </p>
                  )}
                  {isPreview && previewError && (
                    <p role="alert" className="text-sm text-red-700 wrap-anywhere">{previewError}</p>
                  )}
                  {isConfirming && (
                    <div id={confirmId} className="space-y-3 rounded-button border border-red-200 bg-red-50 p-3">
                      <p className="text-sm font-semibold text-red-800 wrap-anywhere">「{profile.name}」を削除しますか？</p>
                      {isSelected && library.profiles.length > 1 && (
                        <p className="text-sm text-red-800">削除後は、残っている中で最新のプロファイルが選択されます。</p>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <AppButton variant="secondary" isDisabled={isMutating} onPress={() => setDeleteId(null)}>
                          キャンセル
                        </AppButton>
                        <AppButton
                          variant="secondary"
                          className="border-red-200 text-red-700 shadow-none"
                          isDisabled={isMutating}
                          onPress={() => {
                            if (isPreview) {
                              stop();
                              setPreviewId(null);
                            }
                            void changeProfiles(() => deleteVoiceProfile(profile.id));
                          }}
                        >
                          削除する
                        </AppButton>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
