import { sha256Hex } from "../../shared/sha256Hex";
import { loadSpeechFile } from "../modelFile";
import { packs } from "./manifest";
import { MODEL_REVISION, RUNTIME_REVISION } from "./revisions";

const CACHE = "next-editor-tinyasr-v1";
const RUNTIME = `https://raw.githubusercontent.com/dkaraush/tinyasr/${RUNTIME_REVISION}/web/tinyasr.wasm`;
const MODELS = `https://huggingface.co/TelegramMessenger/TinyASR/resolve/${MODEL_REVISION}/models`;
const assets: Record<string, [number, string]> = {
  wasm: [885977, "feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7"],
  "tinylid.bin": [3877996, "40237963d6012b31ac8a62a3efe887f0a1a1a07ed6dd99bf0b3e48b739029876"],
  "silero_vad.onnx": [1936861, "4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13"],
};

export async function loadTinyAsrAsset(
  name: string,
  onProgress: (fraction: number) => void,
): Promise<ArrayBuffer> {
  const [size, digest] = assets[name] ?? packs[name];
  const url = name === "wasm" ? RUNTIME : `${MODELS}/${name}${packs[name] ? ".tzf" : ""}.gz`;
  let received = 0;
  const data = await loadSpeechFile(
    CACHE,
    url,
    (bytes) => {
      received += bytes;
      onProgress(Math.min(received / size, 1));
    },
    undefined,
    async (bytes) => {
      if (bytes.byteLength !== size || (await sha256Hex(bytes)) !== digest) {
        throw new Error(`TinyASR could not verify the downloaded ${name} file. Please retry.`);
      }
    },
  );
  if (name === "wasm") return data;
  const stream = new Response(data).body!.pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).arrayBuffer();
}
