# Maia-3 5M

A neural network that guesses what a person of a given rating would play, by the University of Toronto's [Computational Social Science Lab](https://github.com/CSSLab/maia3).

`maia3-5m-int8.onnx` is **modified**: it is the 5M model as exported to ONNX in the npm package [`maia3-js`](https://www.npmjs.com/package/maia3-js) 0.2.0, with its weights stored as 8-bit numbers. That shrinks it from 22.5 MB to 8 MB. On 240 test positions its favourite move matched the original's 94% of the time.

## Making it again

```sh
npm pack maia3-js@0.2.0 && tar xzf maia3-js-0.2.0.tgz
pip install onnx==1.24.0 onnxruntime==1.32.0
python -c '
from onnxruntime.quantization import quantize_dynamic, QuantType
quantize_dynamic("package/models/maia3_5m.onnx", "maia3-5m-int8.onnx",
    weight_type=QuantType.QInt8, per_channel=True, op_types_to_quantize=["MatMul", "Gemm"])'
```

## Licence

The Maia-3 repository is AGPL-3.0 (`COPYING.txt`). Its authors haven't stated separate terms for the model files, so this folder is treated as AGPL-3.0 too. The `maia3-js` package itself is MIT, © 2026 Cem Unuvar.

> Daniel Monroe, George Eilender, Philip Chalmers, Zhenwei Tang and Ashton Anderson. _Chessformer: A Unified Architecture for Chess Modeling_. ICLR 2026.
