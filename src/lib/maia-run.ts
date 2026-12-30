import type * as Ort from "onnxruntime-web/wasm";
import type { Maia } from "./maia";

export async function runMaia(ort: typeof Ort, model: Uint8Array): Promise<Maia> {
  const session = await ort.InferenceSession.create(model, { executionProviders: ["wasm"] });
  // The network can only hold one question at a time, so the rest wait in line.
  let last: Promise<unknown> = Promise.resolve();
  const ask: Maia = async ({ tokens, level }) => {
    // The network also asks how strong the opponent is. Assume a fair fight.
    const elo = () => new ort.Tensor("int64", BigInt64Array.of(BigInt(level)), [1]);
    const out = await session.run({
      tokens: new ort.Tensor("float32", tokens, [1, 64, 96]),
      self_elo: elo(),
      oppo_elo: elo(),
    });
    return out.logits_move.data as Float32Array;
  };
  return (question) => {
    const answer = last.then(() => ask(question));
    last = answer.catch(() => {});
    return answer;
  };
}
