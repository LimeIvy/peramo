import { afterEach, expect, it, vi } from "vitest";
import { generateSpeech, getSpeechCacheKey, requestSpeech } from "./ttsApi";
import { extractZonosEmbedding, streamZonosSpeech } from "./zonosApi";

const zonosRequest = {
  provider: "zonos3",
  text: "hello",
  language: "en-US",
  speaker: {
    baseUrl: "http://127.0.0.1:1919",
    sessionId: "zonos-session",
    speakerId: "zonos-speaker",
  },
} as const;

afterEach(() => vi.unstubAllGlobals());

it("sends trimmed text and the cancellation signal, then returns audio", async () => {
  const audio = new Blob(["RIFF"], { type: "audio/wav" });
  const fetchMock = vi.fn().mockResolvedValue(new Response(audio));
  vi.stubGlobal("fetch", fetchMock);
  const controller = new AbortController();
  const result = await generateSpeech(" hello ", controller.signal);
  expect(await result.text()).toBe("RIFF");
  expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/api\/v1\/tts$/), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: "hello" }),
    signal: controller.signal,
  });
});

it("rejects empty text without sending a request", async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  await expect(generateSpeech("  ")).rejects.toThrow("文章がありません");
  expect(fetchMock).not.toHaveBeenCalled();
});

it("reports a backend timeout", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 504 })));
  await expect(generateSpeech("hello")).rejects.toThrow("タイムアウト");
});

it("uses the CosyVoice endpoint for the cloud provider", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(new Blob(["RIFF"])));
  vi.stubGlobal("fetch", fetchMock);

  await requestSpeech({ provider: "cosyvoice", text: " hello ", language: "en-US" });

  expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/api\/v1\/tts$/), expect.objectContaining({
    body: JSON.stringify({ text: "hello" }),
  }));
});

it.each([
  { language: "en-US", zonosLanguage: "en_us", sampling: {} },
  { language: "ja-JP", zonosLanguage: "ja", sampling: { temperature: 0.55 } },
] as const)("generates ZONOS3 WAV for $language with the registered speaker", async ({ language, zonosLanguage, sampling }) => {
  const wav = new Blob([new Uint8Array(50)], { type: "audio/wav" });
  const fetchMock = vi.fn().mockResolvedValue(new Response(wav));
  vi.stubGlobal("fetch", fetchMock);
  const { signal } = new AbortController();

  await expect(requestSpeech({ ...zonosRequest, language }, signal)).resolves.toMatchObject({ size: 50, type: "audio/wav" });
  expect(fetchMock).toHaveBeenCalledWith("http://127.0.0.1:1919/v2/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-TTS-Session-ID": "zonos-session" },
    body: JSON.stringify({
      text: "hello", language: zonosLanguage, speaker_mode: "embedding",
      speaker_embedding_id: "zonos-speaker", speaker_cfg_scale: 1.5, ...sampling,
      stream: false, format: "wav",
    }),
    signal,
  });
});

it("extracts a named voice embedding in the session that received the reference WAV", async () => {
  const embedding = Array(192).fill(0.125);
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(JSON.stringify({ id: "new-voice" })))
    .mockResolvedValueOnce(new Response(JSON.stringify({ id: "new-voice", embedding })));
  vi.stubGlobal("fetch", fetchMock);

  await expect(extractZonosEmbedding("http://127.0.0.1:1919", "自分の声", new Uint8Array([1, 2, 3])))
    .resolves.toEqual(embedding);
  const [[postUrl, post], [getUrl, get]] = fetchMock.mock.calls;
  expect(postUrl).toBe("http://127.0.0.1:1919/v2/speakers");
  expect(JSON.parse(post.body)).toEqual({
    label: "自分の声", speaker_audio_base64: "AQID", speaker_audio_name: "reference.wav",
  });
  expect(getUrl).toBe("http://127.0.0.1:1919/v2/speakers/new-voice/embedding");
  expect(get.method).toBe("GET");
  expect(get.headers["X-TTS-Session-ID"]).toBe(post.headers["X-TTS-Session-ID"]);
});

it("streams complete Float32 samples across split chunks with all codebooks", async () => {
  const pcm = new Uint8Array(12);
  const view = new DataView(pcm.buffer);
  [0.25, -0.5, 0.75].forEach((sample, index) => view.setFloat32(index * 4, sample, true));
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(pcm.slice(0, 3));
      controller.enqueue(pcm.slice(3, 9));
      controller.enqueue(pcm.slice(9));
      controller.close();
    },
  });
  const fetchMock = vi.fn().mockResolvedValue(new Response(body, {
    headers: { "Content-Type": "audio/pcm" },
  }));
  vi.stubGlobal("fetch", fetchMock);
  const controller = new AbortController();

  const stream = streamZonosSpeech(zonosRequest.speaker, " hello ", "ja-JP", controller.signal);
  expect(await stream.next()).toEqual({ done: false, value: new Float32Array([0.25, -0.5]) });
  expect(await stream.next()).toEqual({ done: false, value: new Float32Array([0.75]) });
  expect((await stream.next()).done).toBe(true);
  const [, request] = fetchMock.mock.calls[0];
  expect(request.signal).toBe(controller.signal);
  expect(JSON.parse(request.body)).toEqual({
    text: "hello", language: "ja", speaker_mode: "embedding",
    speaker_embedding_id: "zonos-speaker", speaker_cfg_scale: 1.5, temperature: 0.55,
    stream: true, format: "pcm", stream_decode: "prefix", stream_codebooks: 10,
  });
});

it("rejects a truncated PCM sample at the end of a stream", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(new Uint8Array(5), {
    headers: { "Content-Type": "audio/pcm" },
  })));
  const stream = streamZonosSpeech(zonosRequest.speaker, "hello", "en-US");
  expect((await stream.next()).value).toEqual(new Float32Array([0]));
  await expect(stream.next()).rejects.toThrow("不完全");
});

it("separates cached audio by engine, language, speaker and session", () => {
  const key = getSpeechCacheKey(zonosRequest);
  expect(getSpeechCacheKey({ ...zonosRequest, text: " hello " })).toBe(key);
  expect(getSpeechCacheKey({ provider: "cosyvoice", text: "hello", language: "en-US" })).not.toBe(key);
  expect(getSpeechCacheKey({ ...zonosRequest, language: "ja-JP" })).not.toBe(key);
  expect(getSpeechCacheKey({ ...zonosRequest, speaker: { ...zonosRequest.speaker, speakerId: "other" } })).not.toBe(key);
  expect(getSpeechCacheKey({ ...zonosRequest, speaker: { ...zonosRequest.speaker, sessionId: "restarted" } })).not.toBe(key);
});
