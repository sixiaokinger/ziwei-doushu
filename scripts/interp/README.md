# v4.0 离线解读数据

首次开发、静态导出或 Tauri 打包前，先运行一次：

```
npm run build:interp -- --in <原始 dataset-v4 目录>
```

需要支持 Zstandard 的 Node.js 24。默认输入为 `.cache/interp-v4-src/`；仅缺失文件会从官方 v4.0-13d release 下载。源文件逐个验证 SHA256SUMS；77 个标准窗口、level 19 分片逐片通过 fzstd 解压和文本抽样还原，再生成 manifest。

`public/interp-v4/` 约 110 MB，已忽略，不进入 git。未挂接 prebuild；必须在 `npm run build` 前生成完整数据，Next.js 静态导出会把 public 资源带进 out，Tauri 随前端产物内置。运行时只读取本站 `/interp-v4/`，不调用远程解读 API。

数据源：https://github.com/Renhuai123/ziwei-doushu/releases/tag/v4.0-13d

解读文本来自紫微斗数开源解读数据集 v4.0（2026-10-15，CC BY 4.0，王多鱼AI），内容版本 ca268829f7a9。分片只做可逆去重与压缩。许可证：https://creativecommons.org/licenses/by/4.0/
