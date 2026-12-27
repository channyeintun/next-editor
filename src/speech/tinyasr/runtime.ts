import { SPEECH_SAMPLE_RATE, type TimedText } from "../transcription";

/** Subset of include/{tinyasr,tinylid}.h used by the single-threaded WASM build. */
interface TinyAsrExports {
  memory: WebAssembly.Memory;
  tinyasr_alloc(bytes: number): number;
  tinyasr_dealloc(pointer: number, bytes: number): void;
  tinylid_load(data: number, size: number): number;
  tinylid_set_vad(lid: number, data: number, size: number): number;
  tinylid_detect(
    lid: number,
    audio: number,
    count: number,
    candidates: number,
    result: number,
    size: number,
    probability: number,
  ): number;
  tinylid_free(lid: number): void;
  tinyasr_load(
    data: number,
    size: number,
    vad: number,
    vadSize: number,
    error: number,
    errorSize: number,
  ): number;
  tinyasr_file_new(
    model: number,
    language: number,
    beam: number,
    error: number,
    errorSize: number,
  ): number;
  tinyasr_file_set_context(
    file: number,
    title: number,
    description: number,
    caption: number,
    score: number,
  ): void;
  tinyasr_file_push(file: number, samples: number, count: number): void;
  tinyasr_file_finish(file: number): void;
  tinyasr_file_next(file: number): number;
  tinyasr_file_position(file: number): number;
  tinyasr_file_free(file: number): void;
}

export interface TinyAsrWord extends TimedText {
  /** No space between this word and its predecessor. */
  join?: boolean;
}

export async function createTinyAsrRuntime(wasm: ArrayBuffer, vad: ArrayBuffer) {
  const { instance } = await WebAssembly.instantiate(wasm, {
    env: { now: () => performance.now() / 1000 },
  });
  const x = instance.exports as unknown as TinyAsrExports;
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();

  // Any call into Rust can grow memory, invalidating earlier typed array views.
  function read(pointer: number) {
    const bytes = new Uint8Array(x.memory.buffer);
    return decoder.decode(bytes.subarray(pointer, bytes.indexOf(0, pointer)));
  }

  function withBuffer<T>(
    value: ArrayBuffer | ArrayBufferView | string | number,
    run: (p: number, size: number) => T,
  ): T {
    const data = typeof value === "string" ? encoder.encode(value + "\0") : value;
    const size = typeof data === "number" ? data : data.byteLength;
    const p = x.tinyasr_alloc(size);
    try {
      const target = new Uint8Array(x.memory.buffer, p, size);
      if (typeof data === "number") target.fill(0);
      else
        target.set(
          ArrayBuffer.isView(data)
            ? new Uint8Array(data.buffer, data.byteOffset, size)
            : new Uint8Array(data),
        );
      return run(p, size);
    } finally {
      x.tinyasr_dealloc(p, size);
    }
  }

  function checked(create: (error: number, size: number) => number) {
    return withBuffer(512, (error, size) => {
      const handle = create(error, size);
      if (!handle) throw new Error(`TinyASR: ${read(error) || "could not initialize recognition"}`);
      return handle;
    });
  }

  function detectLanguage(lidBytes: ArrayBuffer, samples: Float32Array): string | null {
    const lid = withBuffer(lidBytes, x.tinylid_load);
    if (!lid) throw new Error("TinyASR could not load language detection.");
    try {
      if (withBuffer(vad, (p, n) => x.tinylid_set_vad(lid, p, n)) !== 0) {
        throw new Error("TinyASR could not load speech detection.");
      }
      // Skip silent opening minutes. TinyLID listens to up to 30 s of actual speech.
      const minute = 60 * SPEECH_SAMPLE_RATE;
      for (let i = 0; i < samples.length; i += minute) {
        const slice = samples.subarray(i, i + minute);
        const language = withBuffer(slice, (audio) =>
          withBuffer(32, (out, size) => {
            const status = x.tinylid_detect(lid, audio, slice.length, 0, out, size, 0);
            if (status < 0) throw new Error("TinyASR language detection failed.");
            return status === 1 ? read(out) : null;
          }),
        );
        if (language) return language;
      }
      return null;
    } finally {
      x.tinylid_free(lid);
    }
  }

  // One language pack per worker. The model lives until its worker terminates.
  function loadModel(bytes: ArrayBuffer, code: string) {
    const model = withBuffer(bytes, (data, size) =>
      withBuffer(vad, (v, n) => checked((err, len) => x.tinyasr_load(data, size, v, n, err, len))),
    );
    return (samples: Float32Array, prompt?: string, onProgress?: (fraction: number) => void) => {
      const file = withBuffer(code, (lang) =>
        checked((err, len) => x.tinyasr_file_new(model, lang, 0, err, len)),
      );
      try {
        if (prompt) withBuffer(prompt, (p) => x.tinyasr_file_set_context(file, 0, 0, p, 0));
        const words: TinyAsrWord[] = [];
        function drain() {
          for (let p = x.tinyasr_file_next(file); p; p = x.tinyasr_file_next(file)) {
            words.push(...JSON.parse(read(p)));
            onProgress?.(
              Math.min(1, (x.tinyasr_file_position(file) * SPEECH_SAMPLE_RATE) / samples.length),
            );
          }
        }
        const chunk = 5 * SPEECH_SAMPLE_RATE;
        for (let i = 0; i < samples.length; i += chunk) {
          const slice = samples.subarray(i, i + chunk);
          withBuffer(slice, (p) => x.tinyasr_file_push(file, p, slice.length));
          drain();
        }
        x.tinyasr_file_finish(file);
        drain();
        onProgress?.(1);
        return words;
      } finally {
        x.tinyasr_file_free(file);
      }
    };
  }
  return { detectLanguage, loadModel };
}
