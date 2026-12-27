import base from "./vite.anim.config";
export default { ...(base as object), cacheDir: "/tmp/vite-" + (process.env.TAG ?? "x"), server: { ...(base as any).server, port: Number(process.env.PORT ?? 5318), strictPort: true, host: "127.0.0.1", hmr: false, fs: { strict: false } } };
